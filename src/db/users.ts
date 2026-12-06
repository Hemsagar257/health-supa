import {
  getSupabaseClient,
  warnSupabaseFallbackOnce,
} from './supabase.ts';
import {
  readFallbackDb,
  writeFallbackDb,
  type FallbackUserRow,
} from './localFallback.ts';

export interface UserRoleUpdateInput {
  displayName?: string | null;
  role?: 'patient' | 'asha';
  linkedPatientId?: string | null;
  ashaId?: string | null;
  workerId?: string | null;
  phone?: string | null;
}

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
  linkedPatientId: string | null;
  ashaId: string | null;
  workerId: string | null;
  phone: string | null;
  createdAt: string;
  updatedAt: string;
}

interface SupabaseUserRow {
  id: number;
  uid: string;
  email: string;
  display_name: string | null;
  role: string;
  linked_patient_id: string | null;
  asha_id: string | null;
  worker_id: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

function mapSupabaseUser(row: SupabaseUserRow): DbUser {
  return {
    id: Number(row.id),
    uid: row.uid,
    email: row.email,
    displayName: row.display_name ?? null,
    role: row.role || 'patient',
    linkedPatientId: row.linked_patient_id ?? 'pat-kavita',
    ashaId: row.asha_id ?? 'asha-sunita',
    workerId: row.worker_id ?? null,
    phone: row.phone ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fallbackGetOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
): DbUser {
  const db = readFallbackDb();
  const now = new Date().toISOString();
  const existing = db.users.find((u) => u.uid === uid);
  if (existing) {
    existing.email = email;
    if (displayName) existing.displayName = displayName;
    existing.updatedAt = now;
    writeFallbackDb(db);
    return existing;
  }

  const created: FallbackUserRow = {
    id: db.nextUserId++,
    uid,
    email,
    displayName: displayName ?? null,
    role: 'patient',
    linkedPatientId: 'pat-kavita',
    ashaId: 'asha-sunita',
    workerId: null,
    phone: null,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(created);
  writeFallbackDb(db);
  return created;
}

function fallbackUpdateUserProfile(uid: string, patch: UserRoleUpdateInput): DbUser | null {
  const db = readFallbackDb();
  const existing = db.users.find((u) => u.uid === uid);
  if (!existing) return null;

  if (patch.displayName !== undefined) existing.displayName = patch.displayName;
  if (patch.role === 'patient' || patch.role === 'asha') existing.role = patch.role;
  if (patch.linkedPatientId !== undefined) existing.linkedPatientId = patch.linkedPatientId;
  if (patch.ashaId !== undefined) existing.ashaId = patch.ashaId;
  if (patch.workerId !== undefined) existing.workerId = patch.workerId;
  if (patch.phone !== undefined) existing.phone = patch.phone;
  existing.updatedAt = new Date().toISOString();

  writeFallbackDb(db);
  return existing;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
): Promise<DbUser> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return fallbackGetOrCreateUser(uid, email, displayName);
  }

  try {
    const now = new Date().toISOString();
    const upsertPayload: Record<string, unknown> = {
      uid,
      email,
      updated_at: now,
    };
    if (displayName) {
      upsertPayload.display_name = displayName;
    }

    const { data, error } = await supabase
      .from('users')
      .upsert(upsertPayload, { onConflict: 'uid' })
      .select('*')
      .single<SupabaseUserRow>();

    if (error || !data) {
      warnSupabaseFallbackOnce('users', error);
      return fallbackGetOrCreateUser(uid, email, displayName);
    }

    return mapSupabaseUser(data);
  } catch (error) {
    warnSupabaseFallbackOnce('users', error);
    return fallbackGetOrCreateUser(uid, email, displayName);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: UserRoleUpdateInput,
): Promise<DbUser | null> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return fallbackUpdateUserProfile(uid, patch);
  }

  try {
    const updateSet: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.displayName !== undefined) updateSet.display_name = patch.displayName;
    if (patch.role === 'patient' || patch.role === 'asha') updateSet.role = patch.role;
    if (patch.linkedPatientId !== undefined) updateSet.linked_patient_id = patch.linkedPatientId;
    if (patch.ashaId !== undefined) updateSet.asha_id = patch.ashaId;
    if (patch.workerId !== undefined) updateSet.worker_id = patch.workerId;
    if (patch.phone !== undefined) updateSet.phone = patch.phone;

    const { data, error } = await supabase
      .from('users')
      .update(updateSet)
      .eq('uid', uid)
      .select('*')
      .maybeSingle<SupabaseUserRow>();

    if (error) {
      warnSupabaseFallbackOnce('users', error);
      return fallbackUpdateUserProfile(uid, patch);
    }

    return data ? mapSupabaseUser(data) : fallbackUpdateUserProfile(uid, patch);
  } catch (error) {
    warnSupabaseFallbackOnce('users', error);
    return fallbackUpdateUserProfile(uid, patch);
  }
}
