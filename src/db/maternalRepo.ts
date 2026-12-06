import crypto from 'node:crypto';
import type { DbStoredExplanation, DbStoredMeasurements } from './schema.ts';
import {
  getSupabaseClient,
  warnSupabaseFallbackOnce,
} from './supabase.ts';
import {
  readFallbackDb,
  writeFallbackDb,
  type StoredAppointmentRecord,
  type StoredFormSubmissionRecord,
} from './localFallback.ts';

export interface DbPregnancyProfile {
  id: number;
  userId: number;
  patientId: string;
  motherName: string;
  gestationalWeeks: number;
  gestationalDays: number;
  dueDate: string;
  updatedAt: string;
}

export interface DbUltrasoundReport {
  id: string;
  userId: number;
  patientId: string;
  reportName: string;
  originalFileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadDate: string;
  measurements: DbStoredMeasurements;
  aiExplanation: DbStoredExplanation | null;
  createdAt?: string;
}

export interface DbPortalState {
  id: number;
  userId: number;
  stateJson: Record<string, unknown>;
  updatedAt: string;
}

interface SupabasePregnancyProfileRow {
  id: number;
  user_id: number;
  owner_uid: string;
  patient_id: string;
  mother_name: string;
  gestational_weeks: number;
  gestational_days: number;
  due_date: string;
  updated_at: string;
}

interface SupabaseUltrasoundReportRow {
  id: string;
  user_id: number;
  owner_uid: string;
  patient_id: string;
  report_name: string;
  original_file_name: string;
  stored_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  upload_date: string;
  measurements: DbStoredMeasurements;
  ai_explanation: DbStoredExplanation | null;
  created_at: string;
}

interface SupabasePortalStateRow {
  id: number;
  user_id: number;
  owner_uid: string;
  state_json: Record<string, unknown>;
  updated_at: string;
}

interface SupabaseAppointmentRow {
  id: string;
  owner_uid: string;
  patient_id: string;
  patient_name: string | null;
  doctor_id: string | null;
  doctor_name: string | null;
  hospital_name: string | null;
  appointment_type: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  notes: string | null;
  reminder_enabled: boolean;
  synced: boolean;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

interface SupabaseFormSubmissionRow {
  id: string;
  owner_uid: string;
  form_type: string;
  patient_id: string | null;
  patient_name: string | null;
  submitted_by_email: string | null;
  submitted_by_role: string;
  summary: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

function mapProfile(row: SupabasePregnancyProfileRow): DbPregnancyProfile {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    patientId: row.patient_id,
    motherName: row.mother_name,
    gestationalWeeks: Number(row.gestational_weeks),
    gestationalDays: Number(row.gestational_days),
    dueDate: row.due_date,
    updatedAt: row.updated_at,
  };
}

function mapReport(row: SupabaseUltrasoundReportRow): DbUltrasoundReport {
  return {
    id: row.id,
    userId: Number(row.user_id),
    patientId: row.patient_id,
    reportName: row.report_name,
    originalFileName: row.original_file_name,
    storedFileName: row.stored_file_name,
    mimeType: row.mime_type,
    fileSizeBytes: Number(row.file_size_bytes),
    uploadDate: row.upload_date,
    measurements: row.measurements,
    aiExplanation: row.ai_explanation ?? null,
    createdAt: row.created_at,
  };
}

function mapPortalState(row: SupabasePortalStateRow): DbPortalState {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    stateJson: row.state_json,
    updatedAt: row.updated_at,
  };
}

function mapAppointment(row: SupabaseAppointmentRow): StoredAppointmentRecord {
  return {
    id: row.id,
    ownerUid: row.owner_uid,
    patientId: row.patient_id,
    patientName: row.patient_name,
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    hospitalName: row.hospital_name,
    appointmentType: row.appointment_type,
    appointmentDate: row.appointment_date,
    appointmentTime: row.appointment_time,
    status: row.status,
    notes: row.notes,
    reminderEnabled: Boolean(row.reminder_enabled),
    synced: Boolean(row.synced),
    payload: row.payload || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapFormSubmission(row: SupabaseFormSubmissionRow): StoredFormSubmissionRecord {
  return {
    id: row.id,
    ownerUid: row.owner_uid,
    formType: row.form_type,
    patientId: row.patient_id,
    patientName: row.patient_name,
    submittedByEmail: row.submitted_by_email,
    submittedByRole: row.submitted_by_role,
    summary: row.summary,
    payload: row.payload || {},
    createdAt: row.created_at,
  };
}

// ---------------------------------------------------------------------------
// Pregnancy Profiles
// ---------------------------------------------------------------------------

export async function getPregnancyProfile(
  userId: number,
  patientId: string,
): Promise<DbPregnancyProfile | null> {
  const supabase = getSupabaseClient();
  const fallback = () => {
    const db = readFallbackDb();
    return (
      db.pregnancyProfiles.find((p) => p.userId === userId && p.patientId === patientId) ??
      db.pregnancyProfiles.find((p) => p.userId === userId) ??
      null
    );
  };

  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('pregnancy_profiles')
      .select('*')
      .eq('user_id', userId)
      .eq('patient_id', patientId)
      .maybeSingle<SupabasePregnancyProfileRow>();

    if (error) {
      warnSupabaseFallbackOnce('pregnancy_profiles', error);
      return fallback();
    }

    if (data) return mapProfile(data);

    const { data: fallbackRow, error: fbError } = await supabase
      .from('pregnancy_profiles')
      .select('*')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle<SupabasePregnancyProfileRow>();

    if (fbError) {
      warnSupabaseFallbackOnce('pregnancy_profiles', fbError);
      return fallback();
    }

    return fallbackRow ? mapProfile(fallbackRow) : fallback();
  } catch (err) {
    warnSupabaseFallbackOnce('pregnancy_profiles', err);
    return fallback();
  }
}

export async function upsertPregnancyProfile(input: {
  userId: number;
  ownerUid?: string;
  patientId: string;
  motherName: string;
  gestationalWeeks: number;
  gestationalDays: number;
  dueDate: string;
}): Promise<DbPregnancyProfile> {
  const now = new Date().toISOString();
  const ownerUid = input.ownerUid || `uid-${input.userId}`;
  const fallback = (): DbPregnancyProfile => {
    const db = readFallbackDb();
    const existing = db.pregnancyProfiles.find(
      (p) => p.userId === input.userId && p.patientId === input.patientId,
    );
    if (existing) {
      existing.motherName = input.motherName;
      existing.gestationalWeeks = input.gestationalWeeks;
      existing.gestationalDays = input.gestationalDays;
      existing.dueDate = input.dueDate;
      existing.updatedAt = now;
      writeFallbackDb(db);
      return existing;
    }
    const created = {
      id: db.nextProfileId++,
      userId: input.userId,
      ownerUid,
      patientId: input.patientId,
      motherName: input.motherName,
      gestationalWeeks: input.gestationalWeeks,
      gestationalDays: input.gestationalDays,
      dueDate: input.dueDate,
      updatedAt: now,
    };
    db.pregnancyProfiles.push(created);
    writeFallbackDb(db);
    return created;
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('pregnancy_profiles')
      .upsert(
        {
          user_id: input.userId,
          owner_uid: ownerUid,
          patient_id: input.patientId,
          mother_name: input.motherName,
          gestational_weeks: input.gestationalWeeks,
          gestational_days: input.gestationalDays,
          due_date: input.dueDate,
          updated_at: now,
        },
        { onConflict: 'user_id,patient_id' },
      )
      .select('*')
      .single<SupabasePregnancyProfileRow>();

    if (error || !data) {
      warnSupabaseFallbackOnce('pregnancy_profiles', error);
      return fallback();
    }

    return mapProfile(data);
  } catch (err) {
    warnSupabaseFallbackOnce('pregnancy_profiles', err);
    return fallback();
  }
}

// ---------------------------------------------------------------------------
// Ultrasound Reports
// ---------------------------------------------------------------------------

export async function listUltrasoundReports(
  userId: number,
  patientId?: string | null,
): Promise<DbUltrasoundReport[]> {
  const fallback = () => {
    const db = readFallbackDb();
    return db.ultrasoundReports
      .filter((r) => r.userId === userId && (!patientId || r.patientId === patientId))
      .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    let query = supabase
      .from('ultrasound_reports')
      .select('*')
      .eq('user_id', userId)
      .order('upload_date', { ascending: false });

    if (patientId) {
      query = query.eq('patient_id', patientId);
    }

    const { data, error } = await query;
    if (error) {
      warnSupabaseFallbackOnce('ultrasound_reports', error);
      return fallback();
    }

    const remote = ((data ?? []) as SupabaseUltrasoundReportRow[]).map(mapReport);
    const local = fallback();
    if (local.length === 0) return remote;
    const merged = new Map<string, DbUltrasoundReport>();
    for (const r of local) merged.set(r.id, r);
    for (const r of remote) merged.set(r.id, r);
    return Array.from(merged.values()).sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));
  } catch (err) {
    warnSupabaseFallbackOnce('ultrasound_reports', err);
    return fallback();
  }
}

export async function getUltrasoundReportById(
  userId: number,
  reportId: string,
): Promise<DbUltrasoundReport | null> {
  const fallback = () => {
    const db = readFallbackDb();
    return db.ultrasoundReports.find((r) => r.id === reportId && r.userId === userId) ?? null;
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('ultrasound_reports')
      .select('*')
      .eq('id', reportId)
      .eq('user_id', userId)
      .maybeSingle<SupabaseUltrasoundReportRow>();

    if (error) {
      warnSupabaseFallbackOnce('ultrasound_reports', error);
      return fallback();
    }

    return data ? mapReport(data) : fallback();
  } catch (err) {
    warnSupabaseFallbackOnce('ultrasound_reports', err);
    return fallback();
  }
}

export async function createUltrasoundReport(input: {
  id: string;
  userId: number;
  ownerUid?: string;
  patientId: string;
  reportName: string;
  originalFileName: string;
  storedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadDate: string;
  measurements: DbStoredMeasurements;
  aiExplanation: DbStoredExplanation | null;
}): Promise<DbUltrasoundReport> {
  const now = new Date().toISOString();
  const ownerUid = input.ownerUid || `uid-${input.userId}`;
  const fallback = (): DbUltrasoundReport => {
    const db = readFallbackDb();
    const row = {
      ...input,
      ownerUid,
      createdAt: now,
    };
    db.ultrasoundReports.unshift(row);
    writeFallbackDb(db);
    return row;
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('ultrasound_reports')
      .insert({
        id: input.id,
        user_id: input.userId,
        owner_uid: ownerUid,
        patient_id: input.patientId,
        report_name: input.reportName,
        original_file_name: input.originalFileName,
        stored_file_name: input.storedFileName,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes,
        upload_date: input.uploadDate,
        measurements: input.measurements,
        ai_explanation: input.aiExplanation,
      })
      .select('*')
      .single<SupabaseUltrasoundReportRow>();

    if (error || !data) {
      warnSupabaseFallbackOnce('ultrasound_reports', error);
      return fallback();
    }

    return mapReport(data);
  } catch (err) {
    warnSupabaseFallbackOnce('ultrasound_reports', err);
    return fallback();
  }
}

export async function updateUltrasoundReportExplanation(
  userId: number,
  reportId: string,
  aiExplanation: DbStoredExplanation,
): Promise<DbUltrasoundReport | null> {
  const fallback = () => {
    const db = readFallbackDb();
    const target = db.ultrasoundReports.find((r) => r.id === reportId && r.userId === userId);
    if (!target) return null;
    target.aiExplanation = aiExplanation;
    writeFallbackDb(db);
    return target;
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('ultrasound_reports')
      .update({ ai_explanation: aiExplanation })
      .eq('id', reportId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle<SupabaseUltrasoundReportRow>();

    if (error) {
      warnSupabaseFallbackOnce('ultrasound_reports', error);
      return fallback();
    }

    return data ? mapReport(data) : fallback();
  } catch (err) {
    warnSupabaseFallbackOnce('ultrasound_reports', err);
    return fallback();
  }
}

export async function deleteUltrasoundReport(
  userId: number,
  reportId: string,
): Promise<DbUltrasoundReport | null> {
  const fallback = () => {
    const db = readFallbackDb();
    const idx = db.ultrasoundReports.findIndex((r) => r.id === reportId && r.userId === userId);
    if (idx === -1) return null;
    const [removed] = db.ultrasoundReports.splice(idx, 1);
    writeFallbackDb(db);
    return removed;
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('ultrasound_reports')
      .delete()
      .eq('id', reportId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle<SupabaseUltrasoundReportRow>();

    if (error) {
      warnSupabaseFallbackOnce('ultrasound_reports', error);
      return fallback();
    }

    return data ? mapReport(data) : fallback();
  } catch (err) {
    warnSupabaseFallbackOnce('ultrasound_reports', err);
    return fallback();
  }
}

// ---------------------------------------------------------------------------
// Unified Portal State
// ---------------------------------------------------------------------------

export async function getPortalState(userId: number): Promise<DbPortalState | null> {
  const fallback = () => {
    const db = readFallbackDb();
    return db.portalStates.find((s) => s.userId === userId) ?? null;
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('portal_states')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle<SupabasePortalStateRow>();

    if (error) {
      warnSupabaseFallbackOnce('portal_states', error);
      return fallback();
    }

    return data ? mapPortalState(data) : fallback();
  } catch (err) {
    warnSupabaseFallbackOnce('portal_states', err);
    return fallback();
  }
}

export async function upsertPortalState(
  userId: number,
  stateJson: Record<string, unknown>,
  ownerUid?: string,
): Promise<DbPortalState> {
  const now = new Date().toISOString();
  const resolvedUid = ownerUid || `uid-${userId}`;
  const fallback = (): DbPortalState => {
    const db = readFallbackDb();
    const existing = db.portalStates.find((s) => s.userId === userId || s.ownerUid === resolvedUid);
    if (existing) {
      existing.userId = userId;
      existing.ownerUid = resolvedUid;
      existing.stateJson = stateJson;
      existing.updatedAt = now;
      writeFallbackDb(db);
      return existing;
    }
    const created = {
      id: db.nextStateId++,
      userId,
      ownerUid: resolvedUid,
      stateJson,
      updatedAt: now,
    };
    db.portalStates.push(created);
    writeFallbackDb(db);
    return created;
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('portal_states')
      .upsert(
        {
          user_id: userId,
          owner_uid: resolvedUid,
          state_json: stateJson,
          updated_at: now,
        },
        { onConflict: 'owner_uid' },
      )
      .select('*')
      .single<SupabasePortalStateRow>();

    if (error || !data) {
      warnSupabaseFallbackOnce('portal_states', error);
      return fallback();
    }

    return mapPortalState(data);
  } catch (err) {
    warnSupabaseFallbackOnce('portal_states', err);
    return fallback();
  }
}

// ---------------------------------------------------------------------------
// Appointments (Supabase `appointments` table)
// ---------------------------------------------------------------------------

export interface UpsertAppointmentInput {
  id: string;
  ownerUid: string;
  patientId: string;
  patientName: string | null;
  doctorId: string | null;
  doctorName: string | null;
  hospitalName: string | null;
  appointmentType: string;
  appointmentDate: string;
  appointmentTime: string;
  status: string;
  notes: string | null;
  reminderEnabled: boolean;
  synced: boolean;
  payload: Record<string, unknown>;
}

export async function listAppointments(
  ownerUid: string,
  patientId?: string | null,
): Promise<StoredAppointmentRecord[]> {
  const fallback = () => {
    const db = readFallbackDb();
    return db.appointments
      .filter((a) => a.ownerUid === ownerUid && (!patientId || a.patientId === patientId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    let query = supabase
      .from('appointments')
      .select('*')
      .eq('owner_uid', ownerUid)
      .order('created_at', { ascending: false });

    if (patientId) {
      query = query.eq('patient_id', patientId);
    }

    const { data, error } = await query;
    if (error) {
      warnSupabaseFallbackOnce('appointments', error);
      return fallback();
    }

    const remote = ((data ?? []) as SupabaseAppointmentRow[]).map(mapAppointment);
    const local = fallback();
    if (local.length === 0) return remote;
    const merged = new Map<string, StoredAppointmentRecord>();
    for (const a of local) merged.set(a.id, a);
    for (const a of remote) merged.set(a.id, a);
    return Array.from(merged.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    warnSupabaseFallbackOnce('appointments', err);
    return fallback();
  }
}

export async function upsertAppointment(
  input: UpsertAppointmentInput,
): Promise<{ record: StoredAppointmentRecord; persistedToSupabase: boolean }> {
  const now = new Date().toISOString();
  const fallback = (): { record: StoredAppointmentRecord; persistedToSupabase: boolean } => {
    const db = readFallbackDb();
    const existing = db.appointments.find(
      (a) => a.id === input.id && a.ownerUid === input.ownerUid,
    );
    if (existing) {
      Object.assign(existing, {
        ...input,
        updatedAt: now,
      });
      writeFallbackDb(db);
      return { record: existing, persistedToSupabase: false };
    }
    const created: StoredAppointmentRecord = {
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    db.appointments.unshift(created);
    writeFallbackDb(db);
    return { record: created, persistedToSupabase: false };
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('appointments')
      .upsert(
        {
          id: input.id,
          owner_uid: input.ownerUid,
          patient_id: input.patientId,
          patient_name: input.patientName,
          doctor_id: input.doctorId,
          doctor_name: input.doctorName,
          hospital_name: input.hospitalName,
          appointment_type: input.appointmentType,
          appointment_date: input.appointmentDate,
          appointment_time: input.appointmentTime,
          status: input.status,
          notes: input.notes,
          reminder_enabled: input.reminderEnabled,
          synced: input.synced,
          payload: input.payload,
          updated_at: now,
        },
        { onConflict: 'id' },
      )
      .select('*')
      .single<SupabaseAppointmentRow>();

    if (error || !data) {
      warnSupabaseFallbackOnce('appointments', error);
      return fallback();
    }

    return { record: mapAppointment(data), persistedToSupabase: true };
  } catch (err) {
    warnSupabaseFallbackOnce('appointments', err);
    return fallback();
  }
}

// ---------------------------------------------------------------------------
// Form Submissions (Supabase `form_submissions` table)
// ---------------------------------------------------------------------------

export interface CreateFormSubmissionInput {
  id?: string;
  ownerUid: string;
  formType: string;
  patientId: string | null;
  patientName: string | null;
  submittedByEmail: string | null;
  submittedByRole: string;
  summary: string | null;
  payload: Record<string, unknown>;
}

export async function listFormSubmissions(
  ownerUid: string,
  formType?: string | null,
  limit = 100,
): Promise<StoredFormSubmissionRecord[]> {
  const safeLimit = Math.max(1, Math.min(250, limit));
  const fallback = () => {
    const db = readFallbackDb();
    return db.formSubmissions
      .filter((f) => f.ownerUid === ownerUid && (!formType || f.formType === formType))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, safeLimit);
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    let query = supabase
      .from('form_submissions')
      .select('*')
      .eq('owner_uid', ownerUid)
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (formType) {
      query = query.eq('form_type', formType);
    }

    const { data, error } = await query;
    if (error) {
      warnSupabaseFallbackOnce('form_submissions', error);
      return fallback();
    }

    const remote = ((data ?? []) as SupabaseFormSubmissionRow[]).map(mapFormSubmission);
    const local = fallback();
    if (local.length === 0) return remote;
    const merged = new Map<string, StoredFormSubmissionRecord>();
    for (const f of local) merged.set(f.id, f);
    for (const f of remote) merged.set(f.id, f);
    return Array.from(merged.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, safeLimit);
  } catch (err) {
    warnSupabaseFallbackOnce('form_submissions', err);
    return fallback();
  }
}

export async function createFormSubmission(
  input: CreateFormSubmissionInput,
): Promise<{ record: StoredFormSubmissionRecord; persistedToSupabase: boolean }> {
  const now = new Date().toISOString();
  const id = input.id || `form_${crypto.randomUUID()}`;
  const fallback = (): { record: StoredFormSubmissionRecord; persistedToSupabase: boolean } => {
    const db = readFallbackDb();
    const created: StoredFormSubmissionRecord = {
      id,
      ownerUid: input.ownerUid,
      formType: input.formType,
      patientId: input.patientId,
      patientName: input.patientName,
      submittedByEmail: input.submittedByEmail,
      submittedByRole: input.submittedByRole,
      summary: input.summary,
      payload: input.payload,
      createdAt: now,
    };
    db.formSubmissions.unshift(created);
    writeFallbackDb(db);
    return { record: created, persistedToSupabase: false };
  };

  const supabase = getSupabaseClient();
  if (!supabase) return fallback();

  try {
    const { data, error } = await supabase
      .from('form_submissions')
      .insert({
        id,
        owner_uid: input.ownerUid,
        form_type: input.formType,
        patient_id: input.patientId,
        patient_name: input.patientName,
        submitted_by_email: input.submittedByEmail,
        submitted_by_role: input.submittedByRole,
        summary: input.summary,
        payload: input.payload,
      })
      .select('*')
      .single<SupabaseFormSubmissionRow>();

    if (error || !data) {
      warnSupabaseFallbackOnce('form_submissions', error);
      return fallback();
    }

    return { record: mapFormSubmission(data), persistedToSupabase: true };
  } catch (err) {
    warnSupabaseFallbackOnce('form_submissions', err);
    return fallback();
  }
}
