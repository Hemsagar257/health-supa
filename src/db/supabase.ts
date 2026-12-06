import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFallbackDb, writeFallbackDb } from './localFallback.ts';

interface SupabaseConfigFile {
  projectId?: string;
  url?: string;
  publishableKey?: string;
}

interface ResolvedSupabaseConfig {
  projectId: string | null;
  url: string | null;
  apiKey: string | null;
  keyKind: 'service_role' | 'publishable' | 'missing';
}

function loadSupabaseConfigFile(): SupabaseConfigFile {
  try {
    const configPath = path.resolve(process.cwd(), 'supabase-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8');
      return JSON.parse(raw) as SupabaseConfigFile;
    }
  } catch {
    // ignore invalid or missing config file
  }
  return {};
}

function normalizeSupabaseUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/\/+$/, '');
  }
  if (/^[a-z0-9-]+$/i.test(trimmed)) {
    return `https://${trimmed}.supabase.co`;
  }
  return `https://${trimmed.replace(/^\/+|\/+$/g, '')}`;
}

export function resolveSupabaseConfig(): ResolvedSupabaseConfig {
  const fileCfg = loadSupabaseConfigFile();
  const envUrl = normalizeSupabaseUrl(process.env.SUPABASE_URL);
  const fileUrl = normalizeSupabaseUrl(fileCfg.url || fileCfg.projectId);
  const url = envUrl || fileUrl;

  const envServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const envGenericKey = process.env.SUPABASE_KEY?.trim();
  const envPublishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();

  let apiKey: string | null = null;
  let keyKind: ResolvedSupabaseConfig['keyKind'] = 'missing';

  if (envServiceKey) {
    apiKey = envServiceKey;
    keyKind = 'service_role';
  } else if (envGenericKey) {
    apiKey = envGenericKey;
    keyKind = envGenericKey.startsWith('sb_publishable_') ? 'publishable' : 'service_role';
  } else if (envPublishableKey) {
    apiKey = envPublishableKey;
    keyKind = 'publishable';
  } else if (fileCfg.publishableKey?.trim()) {
    apiKey = fileCfg.publishableKey.trim();
    keyKind = 'publishable';
  }

  let projectId = fileCfg.projectId?.trim() || null;
  if (!projectId && url) {
    try {
      const host = new URL(url).hostname;
      projectId = host.split('.')[0] || null;
    } catch {
      projectId = null;
    }
  }

  return { projectId, url, apiKey, keyKind };
}

declare global {
  var _supabaseClient: SupabaseClient | undefined;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (global._supabaseClient) {
    return global._supabaseClient;
  }

  const cfg = resolveSupabaseConfig();
  if (!cfg.url || !cfg.apiKey) {
    return null;
  }

  global._supabaseClient = createClient(cfg.url, cfg.apiKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return global._supabaseClient;
}

const loggedWarnings = new Set<string>();

export function isSupabaseSchemaMissingOrBlocked(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string };
  const code = String(err.code ?? '');
  const msg = String(err.message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42P01' ||
    code === '42703' ||
    code === '42501' ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache') ||
    msg.includes('row-level security') ||
    msg.includes('permission denied')
  );
}

export function warnSupabaseFallbackOnce(scope: string, error: unknown): void {
  const errObj = error as { code?: string; message?: string; details?: string } | null;
  const code = String(errObj?.code ?? 'unknown');
  const message = String(errObj?.message ?? (error instanceof Error ? error.message : 'unavailable'));
  const key = `${scope}:${code}`;
  if (loggedWarnings.has(key)) return;
  loggedWarnings.add(key);

  const isRls =
    code === '42501' || message.toLowerCase().includes('row-level security');

  if (isRls) {
    console.warn(
      `[Supabase] Row-Level Security (RLS) blocked writes on "${scope}" (${code}: ${message}). ` +
        `Run the RLS policy SQL in supabase/schema.sql (or add SUPABASE_SERVICE_ROLE_KEY in Secrets). Buffered locally until unlocked.`,
    );
    return;
  }

  console.warn(
    `[Supabase] Falling back to local store for "${scope}" (${code}: ${message}).`,
  );
}

export function warnMissingTableOnce(tableName: string, error: unknown): void {
  warnSupabaseFallbackOnce(tableName, error);
}

const REQUIRED_TABLES = [
  'users',
  'portal_states',
  'pregnancy_profiles',
  'ultrasound_reports',
  'appointments',
  'form_submissions',
] as const;

export async function flushLocalFallbackToSupabase(): Promise<{
  syncedUsers: number;
  syncedStates: number;
  syncedProfiles: number;
  syncedReports: number;
  syncedAppointments: number;
  syncedForms: number;
  rlsBlocked: boolean;
}> {
  const result = {
    syncedUsers: 0,
    syncedStates: 0,
    syncedProfiles: 0,
    syncedReports: 0,
    syncedAppointments: 0,
    syncedForms: 0,
    rlsBlocked: false,
  };

  const client = getSupabaseClient();
  if (!client) return result;

  const fb = readFallbackDb();
  const hasAny =
    fb.users.length > 0 ||
    fb.portalStates.length > 0 ||
    fb.pregnancyProfiles.length > 0 ||
    fb.ultrasoundReports.length > 0 ||
    fb.appointments.length > 0 ||
    fb.formSubmissions.length > 0;

  if (!hasAny) return result;

  const uidToRemoteUserId = new Map<string, number>();
  const localIdToRemoteUserId = new Map<number, number>();

  for (const u of fb.users) {
    const { data, error } = await client
      .from('users')
      .upsert(
        {
          uid: u.uid,
          email: u.email,
          display_name: u.displayName,
          role: u.role,
          linked_patient_id: u.linkedPatientId,
          asha_id: u.ashaId,
          worker_id: u.workerId,
          phone: u.phone,
          updated_at: u.updatedAt,
        },
        { onConflict: 'uid' },
      )
      .select('id, uid')
      .single<{ id: number; uid: string }>();

    if (error) {
      if (String(error.code) === '42501') {
        result.rlsBlocked = true;
      }
      warnSupabaseFallbackOnce('users', error);
      return result;
    }

    uidToRemoteUserId.set(data.uid, Number(data.id));
    localIdToRemoteUserId.set(u.id, Number(data.id));
    result.syncedUsers++;
  }

  for (const s of fb.portalStates) {
    const remoteUserId =
      uidToRemoteUserId.get(s.ownerUid) ?? localIdToRemoteUserId.get(s.userId);
    if (!remoteUserId) continue;
    const { error } = await client.from('portal_states').upsert(
      {
        user_id: remoteUserId,
        owner_uid: s.ownerUid,
        state_json: s.stateJson,
        updated_at: s.updatedAt,
      },
      { onConflict: 'owner_uid' },
    );
    if (error) {
      if (String(error.code) === '42501') result.rlsBlocked = true;
      warnSupabaseFallbackOnce('portal_states', error);
      return result;
    }
    result.syncedStates++;
  }

  for (const p of fb.pregnancyProfiles) {
    const remoteUserId =
      uidToRemoteUserId.get(p.ownerUid) ?? localIdToRemoteUserId.get(p.userId);
    if (!remoteUserId) continue;
    const { error } = await client.from('pregnancy_profiles').upsert(
      {
        user_id: remoteUserId,
        owner_uid: p.ownerUid,
        patient_id: p.patientId,
        mother_name: p.motherName,
        gestational_weeks: p.gestationalWeeks,
        gestational_days: p.gestationalDays,
        due_date: p.dueDate,
        updated_at: p.updatedAt,
      },
      { onConflict: 'user_id,patient_id' },
    );
    if (error) {
      if (String(error.code) === '42501') result.rlsBlocked = true;
      warnSupabaseFallbackOnce('pregnancy_profiles', error);
      return result;
    }
    result.syncedProfiles++;
  }

  for (const r of fb.ultrasoundReports) {
    const remoteUserId =
      uidToRemoteUserId.get(r.ownerUid) ?? localIdToRemoteUserId.get(r.userId);
    if (!remoteUserId) continue;
    const { error } = await client.from('ultrasound_reports').upsert(
      {
        id: r.id,
        user_id: remoteUserId,
        owner_uid: r.ownerUid,
        patient_id: r.patientId,
        report_name: r.reportName,
        original_file_name: r.originalFileName,
        stored_file_name: r.storedFileName,
        mime_type: r.mimeType,
        file_size_bytes: r.fileSizeBytes,
        upload_date: r.uploadDate,
        measurements: r.measurements,
        ai_explanation: r.aiExplanation,
      },
      { onConflict: 'id' },
    );
    if (error) {
      if (String(error.code) === '42501') result.rlsBlocked = true;
      warnSupabaseFallbackOnce('ultrasound_reports', error);
      return result;
    }
    result.syncedReports++;
  }

  for (const a of fb.appointments) {
    const { error } = await client.from('appointments').upsert(
      {
        id: a.id,
        owner_uid: a.ownerUid,
        patient_id: a.patientId,
        patient_name: a.patientName,
        doctor_id: a.doctorId,
        doctor_name: a.doctorName,
        hospital_name: a.hospitalName,
        appointment_type: a.appointmentType,
        appointment_date: a.appointmentDate,
        appointment_time: a.appointmentTime,
        status: a.status,
        notes: a.notes,
        reminder_enabled: a.reminderEnabled,
        synced: a.synced,
        payload: a.payload,
        updated_at: a.updatedAt,
      },
      { onConflict: 'id' },
    );
    if (error) {
      if (String(error.code) === '42501') result.rlsBlocked = true;
      warnSupabaseFallbackOnce('appointments', error);
      return result;
    }
    result.syncedAppointments++;
  }

  for (const f of fb.formSubmissions) {
    const { error } = await client.from('form_submissions').upsert(
      {
        id: f.id,
        owner_uid: f.ownerUid,
        form_type: f.formType,
        patient_id: f.patientId,
        patient_name: f.patientName,
        submitted_by_email: f.submittedByEmail,
        submitted_by_role: f.submittedByRole,
        summary: f.summary,
        payload: f.payload,
      },
      { onConflict: 'id' },
    );
    if (error) {
      if (String(error.code) === '42501') result.rlsBlocked = true;
      warnSupabaseFallbackOnce('form_submissions', error);
      return result;
    }
    result.syncedForms++;
  }

  writeFallbackDb({
    nextUserId: fb.nextUserId,
    nextStateId: fb.nextStateId,
    nextProfileId: fb.nextProfileId,
    users: [],
    portalStates: [],
    pregnancyProfiles: [],
    ultrasoundReports: [],
    appointments: [],
    formSubmissions: [],
  });

  console.log('[Supabase] Backfilled buffered local records to Supabase:', result);
  return result;
}

export async function checkSupabaseHealth(): Promise<{
  configured: boolean;
  projectId: string | null;
  connected: boolean;
  writesPermitted: boolean;
  rlsBlocked: boolean;
  readyTables: string[];
  missingTables: string[];
}> {
  const cfg = resolveSupabaseConfig();
  const client = getSupabaseClient();
  if (!client) {
    return {
      configured: false,
      projectId: cfg.projectId,
      connected: false,
      writesPermitted: false,
      rlsBlocked: false,
      readyTables: [],
      missingTables: [...REQUIRED_TABLES],
    };
  }

  const readyTables: string[] = [];
  const missingTables: string[] = [];

  await Promise.all(
    REQUIRED_TABLES.map(async (table) => {
      const { error } = await client
        .from(table)
        .select('*', { head: true, count: 'exact' })
        .limit(1);
      if (!error) {
        readyTables.push(table);
      } else {
        missingTables.push(table);
      }
    }),
  );

  let writesPermitted = false;
  let rlsBlocked = false;

  if (readyTables.includes('form_submissions')) {
    const probeId = '__mhc_write_probe__';
    const { error: writeErr } = await client
      .from('form_submissions')
      .upsert(
        {
          id: probeId,
          owner_uid: '__probe__',
          form_type: 'health_probe',
          submitted_by_role: 'system',
          summary: 'Write check',
          payload: {},
        },
        { onConflict: 'id' },
      );

    if (!writeErr) {
      writesPermitted = true;
      await client.from('form_submissions').delete().eq('id', probeId);
    } else if (String(writeErr.code) === '42501') {
      rlsBlocked = true;
    }
  }

  return {
    configured: true,
    projectId: cfg.projectId,
    connected: readyTables.length === REQUIRED_TABLES.length && writesPermitted,
    writesPermitted,
    rlsBlocked,
    readyTables,
    missingTables,
  };
}
