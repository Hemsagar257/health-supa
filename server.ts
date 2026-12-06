import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { getOrCreateUser, updateUserProfile } from './src/db/users.ts';
import { checkSupabaseHealth, flushLocalFallbackToSupabase } from './src/db/supabase.ts';
import {
  createFormSubmission,
  createUltrasoundReport,
  deleteUltrasoundReport,
  getPortalState,
  getPregnancyProfile,
  getUltrasoundReportById,
  listAppointments,
  listFormSubmissions,
  listUltrasoundReports,
  updateUltrasoundReportExplanation,
  upsertAppointment,
  upsertPortalState,
  upsertPregnancyProfile,
} from './src/db/maternalRepo.ts';
import type {
  DbStoredExplanation,
  DbStoredMeasurements,
} from './src/db/schema.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Confined server storage directories for ultrasound drafts & uploaded documents
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DRAFTS_DIR = path.resolve(DATA_DIR, 'drafts');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(DRAFTS_DIR, { recursive: true });

function computeDefaultDueDate(weeks: number, days: number): string {
  const remainingDays = 280 - (weeks * 7 + days);
  const dt = new Date();
  dt.setHours(0, 0, 0, 0);
  dt.setDate(dt.getDate() + remainingDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripBase64Prefix(dataUrl: string): { base64: string; mimeType: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: 'image/jpeg', base64: dataUrl };
}

function detectValidatedMimeType(
  buffer: Buffer,
  _declaredMime: string,
): {
  mime: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  ext: '.pdf' | '.jpg' | '.png' | '.webp';
} | null {
  if (buffer.length < 8) return null;

  const pdfHeaderSlice = buffer.subarray(0, Math.min(buffer.length, 1024));
  if (pdfHeaderSlice.includes(Buffer.from('%PDF-'))) {
    return { mime: 'application/pdf', ext: '.pdf' };
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png' };
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }

  return null;
}

function formatGeminiError(err: unknown, fallbackMessage: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('gemini_api_key')) {
    return {
      status: 400,
      message: 'Your Gemini API key appears invalid or missing. Please check Settings > Secrets and try again.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Access to the AI analysis service was denied. Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'The AI analysis service is temporarily busy (rate limit reached). Please wait a moment and try again.',
    };
  }
  if (lower.includes('timeout') || lower.includes('aborted') || lower.includes('deadline')) {
    return {
      status: 504,
      message: 'Analysis took too long. Please try again with a clearer image, smaller PDF, or pasted report text.',
    };
  }
  return { status: 500, message: fallbackMessage };
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('unavailable') ||
        msg.includes('econnreset') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * attempt));
    }
  }
  throw lastErr;
}

function resolveConfinedPath(baseDir: string, fileName: string): string {
  const safeBase = path.resolve(baseDir);
  const resolved = path.resolve(safeBase, path.basename(fileName));
  if (!resolved.startsWith(safeBase + path.sep)) {
    throw new Error('Invalid file path');
  }
  return resolved;
}

function sanitizeDisplayFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\s]/g, '_').slice(0, 120) || 'ultrasound-report';
}

function parseNullableNumber(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Number(num.toFixed(2));
}

function parseNullableString(value: unknown, maxLen = 240): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || /^not available|n\/a|none|unknown|null$/i.test(trimmed)) return null;
  return trimmed.slice(0, maxLen);
}

function parseNullableDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return null;
}

function normalizeMeasurements(input: Record<string, unknown>): DbStoredMeasurements {
  const efwGrams = parseNullableNumber(input.efwGrams, 1, 7000);
  const rawSource = input.efwSource;
  const efwSource: 'extracted' | 'calculated_hadlock' | null =
    efwGrams == null
      ? null
      : rawSource === 'calculated_hadlock'
        ? 'calculated_hadlock'
        : 'extracted';

  return {
    scanDate: parseNullableDate(input.scanDate),
    gestationalAgeWeeks:
      parseNullableNumber(input.gestationalAgeWeeks, 4, 43) !== null
        ? Math.round(Number(input.gestationalAgeWeeks))
        : null,
    gestationalAgeDays:
      parseNullableNumber(input.gestationalAgeDays, 0, 6) !== null
        ? Math.round(Number(input.gestationalAgeDays))
        : null,
    bpdMm: parseNullableNumber(input.bpdMm, 5, 130),
    hcMm: parseNullableNumber(input.hcMm, 20, 450),
    acMm: parseNullableNumber(input.acMm, 20, 480),
    flMm: parseNullableNumber(input.flMm, 2, 110),
    crlMm: parseNullableNumber(input.crlMm, 2, 650),
    efwGrams: efwGrams !== null ? Math.round(efwGrams) : null,
    efwSource,
    fhrBpm:
      parseNullableNumber(input.fhrBpm, 60, 240) !== null
        ? Math.round(Number(input.fhrBpm))
        : null,
    placentalPosition: parseNullableString(input.placentalPosition, 160),
    amnioticFluid: parseNullableString(input.amnioticFluid, 160),
    rawNotes: parseNullableString(input.rawNotes, 600),
  };
}

interface PendingDraft {
  ownerUid: string;
  storedFileName: string;
  originalFileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'text/plain';
  fileSizeBytes: number;
  createdAt: number;
}
const pendingDrafts = new Map<string, PendingDraft>();

function saveDraftMeta(token: string, draft: PendingDraft) {
  pendingDrafts.set(token, draft);
  try {
    const metaPath = resolveConfinedPath(DRAFTS_DIR, `${token}.meta.json`);
    fs.writeFileSync(metaPath, JSON.stringify(draft), 'utf8');
  } catch {
    // non-fatal
  }
}

function getDraftMeta(token: string): PendingDraft | null {
  if (!/^[a-zA-Z0-9-]+$/.test(token)) return null;
  const cached = pendingDrafts.get(token);
  if (cached) return cached;
  try {
    const metaPath = resolveConfinedPath(DRAFTS_DIR, `${token}.meta.json`);
    if (fs.existsSync(metaPath)) {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as PendingDraft;
      const filePath = resolveConfinedPath(DRAFTS_DIR, parsed.storedFileName);
      if (fs.existsSync(filePath)) {
        pendingDrafts.set(token, parsed);
        return parsed;
      }
    }
  } catch {
    // ignore corrupt meta
  }
  return null;
}

function removeDraftMeta(token: string, removeFile: boolean) {
  const draft = getDraftMeta(token);
  pendingDrafts.delete(token);
  try {
    const metaPath = resolveConfinedPath(DRAFTS_DIR, `${token}.meta.json`);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    if (removeFile && draft) {
      const filePath = resolveConfinedPath(DRAFTS_DIR, draft.storedFileName);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  } catch {
    // ignore cleanup error
  }
}

function pruneStaleDrafts() {
  const cutoff = Date.now() - 45 * 60 * 1000;
  for (const [token, draft] of pendingDrafts.entries()) {
    if (draft.createdAt < cutoff) {
      removeDraftMeta(token, true);
    }
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 1,
  },
});

const ULTRASOUND_EXTRACTION_PROMPT = `You are a careful medical document OCR and data extraction engine for obstetric ultrasound reports.
Extract ONLY biometric measurements and clinical details that are EXPLICITLY printed or written in this report.

STRICT MEDICAL SAFETY RULES:
1. NEVER invent, estimate, guess, or fabricate ANY measurement that is not explicitly present in the report.
2. If a field is not visible or not mentioned in the report, you MUST return null for that field.
3. Convert centimeters (cm) to millimeters (mm) for BPD, HC, AC, FL, and CRL/fetal length if the report prints them in cm (multiply by 10). Keep EFW (estimated fetal weight) in grams (convert kg to grams if printed in kg, e.g., 1.45 kg -> 1450; convert lb/oz to grams if printed in pounds/ounces).
4. Extract fetal heart rate / heartbeat (FHR / heart rate / cardiac activity bpm) into fhrBpm when explicitly present, else null.
5. Extract Crown-Rump Length (CRL) or explicitly stated fetal length into crlMm (in millimeters) when present, else null.
6. For gestational age (GA), prefer the report's composite ultrasound gestational age (or clinical GA printed in the report) split into whole weeks and days (0–6). If only weeks are shown, set days to 0. If no GA is present, return null for both.
7. For scanDate, extract the examination/study date in YYYY-MM-DD format if clearly stated, else null.
8. For placentalPosition and amnioticFluid (e.g., AFI cm, MVP/SDP cm, or reported description), transcribe only what is written in the report, else null.
9. In extractionNotes, briefly confirm which readings (such as weight, length, heart rate, or biometry) were found, or note if the text/document appears partial or illegible.`;

const ULTRASOUND_EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    scanDate: { type: Type.STRING, nullable: true, description: 'YYYY-MM-DD scan date if present, else null' },
    gestationalAgeWeeks: { type: Type.INTEGER, nullable: true },
    gestationalAgeDays: { type: Type.INTEGER, nullable: true },
    bpdMm: { type: Type.NUMBER, nullable: true, description: 'Biparietal diameter in millimeters' },
    hcMm: { type: Type.NUMBER, nullable: true, description: 'Head circumference in millimeters' },
    acMm: { type: Type.NUMBER, nullable: true, description: 'Abdominal circumference in millimeters' },
    flMm: { type: Type.NUMBER, nullable: true, description: 'Femur length in millimeters' },
    crlMm: { type: Type.NUMBER, nullable: true, description: 'Crown-rump length or stated fetal length in millimeters if present' },
    efwGrams: { type: Type.NUMBER, nullable: true, description: 'Estimated fetal weight in grams if printed' },
    fhrBpm: { type: Type.INTEGER, nullable: true, description: 'Fetal heart rate in BPM if printed' },
    placentalPosition: { type: Type.STRING, nullable: true },
    amnioticFluid: { type: Type.STRING, nullable: true },
    rawNotes: { type: Type.STRING, nullable: true },
    extractionNotes: { type: Type.STRING },
  },
};

function parseExtractionResponseText(rawText: string): {
  measurements: DbStoredMeasurements;
  extractionNotes: string;
} {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(rawText.trim() || '{}') as Record<string, unknown>;
  } catch {
    parsed = {};
  }

  const measurements = normalizeMeasurements({
    ...parsed,
    efwSource: parsed.efwGrams != null ? 'extracted' : null,
  });

  const extractionNotes =
    parseNullableString(parsed.extractionNotes, 400) ??
    'Please verify each extracted field against your original ultrasound report before saving.';

  return { measurements, extractionNotes };
}

async function generateReportExplanation(
  measurements: DbStoredMeasurements,
): Promise<DbStoredExplanation> {
  const ai = getGeminiClient();

  const factSheet = {
    scanDate: measurements.scanDate ?? 'Not available in report',
    gestationalAge:
      measurements.gestationalAgeWeeks !== null
        ? `${measurements.gestationalAgeWeeks} weeks, ${measurements.gestationalAgeDays ?? 0} days`
        : 'Not available in report',
    bpdMm: measurements.bpdMm !== null ? `${measurements.bpdMm} mm` : 'Not available in report',
    hcMm: measurements.hcMm !== null ? `${measurements.hcMm} mm` : 'Not available in report',
    acMm: measurements.acMm !== null ? `${measurements.acMm} mm` : 'Not available in report',
    flMm: measurements.flMm !== null ? `${measurements.flMm} mm` : 'Not available in report',
    crlMm: measurements.crlMm !== null ? `${measurements.crlMm} mm` : 'Not available in report',
    efwGrams:
      measurements.efwGrams !== null
        ? `${measurements.efwGrams} g (${(measurements.efwGrams / 1000).toFixed(2)} kg)${
            measurements.efwSource === 'calculated_hadlock'
              ? ' [Calculated via Hadlock formula, ±10–15% clinical uncertainty]'
              : ' [Extracted from report, ±10–15% ultrasound estimation margin]'
          }`
        : 'Not available in report',
    fhrBpm: measurements.fhrBpm !== null ? `${measurements.fhrBpm} BPM` : 'Not available in report',
    placentalPosition: measurements.placentalPosition ?? 'Not available in report',
    amnioticFluid: measurements.amnioticFluid ?? 'Not available in report',
  };

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `Create a warm, clear, easy-to-understand educational explanation for an expecting parent reviewing these verified ultrasound report measurements:
${JSON.stringify(factSheet, null, 2)}

CRITICAL MEDICAL SAFETY RULES:
1. NEVER diagnose any medical condition and NEVER claim that the baby is "healthy", "normal", "unhealthy", or "abnormal" based on AI analysis.
2. NEVER invent measurements that say "Not available in report". If a measurement is missing, acknowledge that it was not included in the report and explain generally what that term means when clinicians measure it.
3. Explicitly note that ultrasound fetal weight estimates have an inherent ±10–15% clinical margin of uncertainty.
4. Keep language reassuring, plain, respectful, and informative.
5. Always recommend discussing these measurements and clinical context directly with their OB-GYN, midwife, or maternal-fetal medicine specialist.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: '2-3 sentence friendly plain-language overview of what is included in the report without diagnosing.',
            },
            gestationalAgeContext: {
              type: Type.STRING,
              description: 'Simple explanation of the gestational age reported (or what gestational age means if absent).',
            },
            weightContext: {
              type: Type.STRING,
              description: 'Simple explanation of the estimated fetal weight and ±10–15% estimation uncertainty.',
            },
            growthInformation: {
              type: Type.STRING,
              description: 'Clear explanation of how clinicians track these biometric measurements over time.',
            },
            measurementsExplained: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  valueDisplay: { type: Type.STRING },
                  meaning: { type: Type.STRING },
                },
                required: ['term', 'valueDisplay', 'meaning'],
              },
            },
            terminology: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['term', 'explanation'],
              },
            },
            doctorDiscussionNote: {
              type: Type.STRING,
              description: 'Supportive recommendation and 2-3 helpful questions the parent can ask their doctor or midwife.',
            },
          },
          required: [
            'summary',
            'gestationalAgeContext',
            'weightContext',
            'growthInformation',
            'measurementsExplained',
            'terminology',
            'doctorDiscussionNote',
          ],
        },
      },
    }),
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<DbStoredExplanation, 'generatedAt'>;

  return {
    summary: parsed.summary || 'Your confirmed measurements have been recorded for review with your care team.',
    gestationalAgeContext:
      parsed.gestationalAgeContext ||
      'Gestational age indicates how many weeks and days along the pregnancy is estimated to be.',
    weightContext:
      parsed.weightContext ||
      'Estimated fetal weight is derived from ultrasound biometry and typically carries a ±10–15% clinical margin of uncertainty.',
    growthInformation:
      parsed.growthInformation ||
      'Healthcare providers review head, abdominal, and femur measurements together over multiple scans to observe growth patterns.',
    measurementsExplained: Array.isArray(parsed.measurementsExplained) ? parsed.measurementsExplained : [],
    terminology: Array.isArray(parsed.terminology) ? parsed.terminology : [],
    doctorDiscussionNote:
      parsed.doctorDiscussionNote ||
      'Please share and review this ultrasound report with your qualified obstetrician or midwife, who can interpret these readings alongside your full medical history.',
    generatedAt: new Date().toISOString(),
  };
}

function serializeReport(r: {
  id: string;
  patientId: string;
  reportName: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadDate: string;
  measurements: DbStoredMeasurements;
  aiExplanation: DbStoredExplanation | null;
}) {
  return {
    id: r.id,
    patientId: r.patientId,
    reportName: r.reportName,
    originalFileName: r.originalFileName,
    mimeType: r.mimeType,
    fileSizeBytes: r.fileSizeBytes,
    uploadDate: r.uploadDate,
    measurements: r.measurements,
    aiExplanation: r.aiExplanation,
    fileUrl: `/api/reports/${r.id}/file`,
  };
}

const app = express();
app.use(express.json({ limit: '15mb' }));

// Security headers for API responses
app.use('/api', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Serve MediaPipe WASM runtime files locally so PoseLandmarker works reliably
const wasmDir = path.resolve(process.cwd(), 'node_modules/@mediapipe/tasks-vision/wasm');
if (fs.existsSync(wasmDir)) {
  app.use(
    '/mediapipe-wasm',
    express.static(wasmDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        } else if (filePath.endsWith('.js')) {
          res.setHeader('Content-Type', 'application/javascript');
        }
      },
    }),
  );
}

// 0a. GET /api/auth/me — Ensure workspace user exists in Supabase
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user?.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const displayName = typeof req.user?.name === 'string' ? req.user.name : null;
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    void flushLocalFallbackToSupabase().catch(() => undefined);
    const user = await getOrCreateUser(uid, email, displayName);
    res.json(user);
  } catch (err: unknown) {
    console.error('Failed to sync authenticated user:', err);
    res.status(500).json({ error: 'Unable to load account profile.' });
  }
});

// 0b. PUT /api/auth/me — Persist user role & linked patient/ASHA details in Supabase
app.put('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user?.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const tokenName = typeof req.user?.name === 'string' ? req.user.name : null;
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    await getOrCreateUser(uid, email, tokenName);

    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = body.role === 'asha' ? 'asha' : body.role === 'patient' ? 'patient' : undefined;
    const displayName = parseNullableString(body.displayName, 120) ?? undefined;
    const linkedPatientId = parseNullableString(body.linkedPatientId, 80) ?? undefined;
    const ashaId = parseNullableString(body.ashaId, 80) ?? undefined;
    const workerId = parseNullableString(body.workerId, 60) ?? undefined;
    const phone = parseNullableString(body.phone, 32) ?? undefined;

    const updated = await updateUserProfile(uid, {
      ...(displayName !== undefined ? { displayName } : {}),
      ...(role !== undefined ? { role } : {}),
      ...(linkedPatientId !== undefined ? { linkedPatientId } : {}),
      ...(ashaId !== undefined ? { ashaId } : {}),
      ...(workerId !== undefined ? { workerId } : {}),
      ...(phone !== undefined ? { phone } : {}),
    });

    res.json(updated);
  } catch (err: unknown) {
    console.error('Failed to update user role/profile:', err);
    res.status(500).json({ error: 'Unable to update user profile.' });
  }
});

// 0c. GET /api/portal/state — Load unified Maternal Health Connect state from Supabase
app.get('/api/portal/state', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const saved = await getPortalState(dbUser.id);
    res.json({
      stateJson: saved?.stateJson ?? null,
      updatedAt: saved?.updatedAt ?? null,
    });
  } catch (err: unknown) {
    console.error('Failed to fetch portal state:', err);
    res.status(500).json({ error: 'Unable to load portal data.' });
  }
});

// 0d. PUT /api/portal/state — Persist unified Maternal Health Connect state in Supabase
app.put('/api/portal/state', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const body = req.body as { state?: unknown };
    if (!body || typeof body.state !== 'object' || body.state === null || Array.isArray(body.state)) {
      res.status(400).json({ error: 'Valid portal state payload is required.' });
      return;
    }

    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const saved = await upsertPortalState(dbUser.id, body.state as Record<string, unknown>, uid);
    res.json({ ok: true, updatedAt: saved.updatedAt });
  } catch (err: unknown) {
    console.error('Failed to persist portal state:', err);
    res.status(500).json({ error: 'Unable to save portal data.' });
  }
});

// 0e. GET /api/supabase/health — Check Supabase table & write readiness for authenticated user
app.get('/api/supabase/health', requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const status = await checkSupabaseHealth();
    if (status.writesPermitted) {
      await flushLocalFallbackToSupabase();
    }
    res.json(status);
  } catch (err: unknown) {
    console.error('Failed to check Supabase health:', err);
    res.status(500).json({ error: 'Unable to verify database connection.' });
  }
});

const ALLOWED_FORM_TYPES = new Set([
  'appointment_booking',
  'appointment_update',
  'daily_checkin',
  'nutrition_log',
  'patient_profile',
  'dietary_preferences',
  'visit_request',
  'voice_message',
  'asha_link',
  'physio_session',
  'patient_registration',
  'visit_checklist',
  'follow_up_task',
  'patient_update',
  'epds_screening',
  'benefit_distribution',
  'scheduled_visit',
  'escalation_referral',
  'ultrasound_report',
]);

function sanitizeJsonObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

// 0f. GET /api/appointments — List booked appointments from Supabase
app.get('/api/appointments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const patientId =
      typeof req.query.patientId === 'string' && req.query.patientId.trim()
        ? req.query.patientId.trim().slice(0, 80)
        : null;
    const rows = await listAppointments(uid, patientId);
    res.json(rows);
  } catch (err: unknown) {
    console.error('Failed to list appointments:', err);
    res.status(500).json({ error: 'Unable to load appointments.' });
  }
});

// 0g. POST /api/appointments — Save newly booked appointment in Supabase (+ form_submissions log)
app.post('/api/appointments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const body = sanitizeJsonObject(req.body);
    const appointment = sanitizeJsonObject(body.appointment ?? body);

    const id = parseNullableString(appointment.id, 120) ?? `appt_${crypto.randomUUID()}`;
    const patientId = parseNullableString(appointment.patientId, 80);
    const appointmentType = parseNullableString(appointment.type, 100);
    const appointmentDate = parseNullableDate(appointment.date) ?? parseNullableString(appointment.date, 32);
    const appointmentTime = parseNullableString(appointment.time, 32);

    if (!patientId || !appointmentType || !appointmentDate || !appointmentTime) {
      res.status(400).json({
        error: 'patientId, type, date, and time are required to book an appointment.',
      });
      return;
    }

    const patientName = parseNullableString(body.patientName ?? appointment.patientName, 120);
    const doctorId = parseNullableString(appointment.doctorId, 80);
    const doctorName = parseNullableString(body.doctorName ?? appointment.doctorName, 120);
    const hospitalName = parseNullableString(body.hospitalName ?? appointment.hospitalName, 160);
    const status = parseNullableString(appointment.status, 40) ?? 'upcoming';
    const notes = parseNullableString(appointment.notes, 1000);
    const reminderEnabled = appointment.reminderEnabled !== false;
    const synced = appointment.synced !== false;

    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);

    const saved = await upsertAppointment({
      id,
      ownerUid: uid,
      patientId,
      patientName,
      doctorId,
      doctorName,
      hospitalName,
      appointmentType,
      appointmentDate,
      appointmentTime,
      status,
      notes,
      reminderEnabled,
      synced,
      payload: appointment,
    });

    await createFormSubmission({
      ownerUid: uid,
      formType: 'appointment_booking',
      patientId,
      patientName,
      submittedByEmail: email,
      submittedByRole: dbUser.role || 'patient',
      summary: `${appointmentType} on ${appointmentDate} at ${appointmentTime}${doctorName ? ` with ${doctorName}` : ''}`,
      payload: {
        appointmentId: id,
        doctorId,
        doctorName,
        hospitalName,
        type: appointmentType,
        date: appointmentDate,
        time: appointmentTime,
        status,
        notes,
        reminderEnabled,
      },
    });

    res.status(201).json(saved);
  } catch (err: unknown) {
    console.error('Failed to save appointment:', err);
    res.status(500).json({ error: 'Unable to save appointment.' });
  }
});

// 0h. PUT /api/appointments/:id — Update existing appointment in Supabase
app.put('/api/appointments/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const id = parseNullableString(req.params.id, 120);
    if (!id) {
      res.status(400).json({ error: 'Valid appointment id is required.' });
      return;
    }

    const body = sanitizeJsonObject(req.body);
    const appointment = sanitizeJsonObject(body.appointment ?? body);
    const patientId = parseNullableString(appointment.patientId, 80);
    const appointmentType = parseNullableString(appointment.type, 100) ?? 'routine checkup';
    const appointmentDate = parseNullableDate(appointment.date) ?? parseNullableString(appointment.date, 32);
    const appointmentTime = parseNullableString(appointment.time, 32);

    if (!patientId || !appointmentDate || !appointmentTime) {
      res.status(400).json({
        error: 'patientId, date, and time are required to update an appointment.',
      });
      return;
    }

    const patientName = parseNullableString(body.patientName ?? appointment.patientName, 120);
    const doctorId = parseNullableString(appointment.doctorId, 80);
    const doctorName = parseNullableString(body.doctorName ?? appointment.doctorName, 120);
    const hospitalName = parseNullableString(body.hospitalName ?? appointment.hospitalName, 160);
    const status = parseNullableString(appointment.status, 40) ?? 'upcoming';
    const notes = parseNullableString(appointment.notes, 1000);
    const reminderEnabled = appointment.reminderEnabled !== false;
    const synced = appointment.synced !== false;

    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);

    const saved = await upsertAppointment({
      id,
      ownerUid: uid,
      patientId,
      patientName,
      doctorId,
      doctorName,
      hospitalName,
      appointmentType,
      appointmentDate,
      appointmentTime,
      status,
      notes,
      reminderEnabled,
      synced,
      payload: appointment,
    });

    await createFormSubmission({
      ownerUid: uid,
      formType: 'appointment_update',
      patientId,
      patientName,
      submittedByEmail: email,
      submittedByRole: dbUser.role || 'patient',
      summary: `Appointment ${status}: ${appointmentType} on ${appointmentDate} at ${appointmentTime}`,
      payload: {
        appointmentId: id,
        doctorId,
        doctorName,
        hospitalName,
        type: appointmentType,
        date: appointmentDate,
        time: appointmentTime,
        status,
        notes,
        reminderEnabled,
      },
    });

    res.json(saved);
  } catch (err: unknown) {
    console.error('Failed to update appointment:', err);
    res.status(500).json({ error: 'Unable to update appointment.' });
  }
});

// 0i. GET /api/forms — List submitted forms from Supabase
app.get('/api/forms', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const rawType = typeof req.query.formType === 'string' ? req.query.formType.trim() : '';
    const formType = rawType && ALLOWED_FORM_TYPES.has(rawType) ? rawType : null;
    const limitParam = Number(req.query.limit);
    const limit = Number.isFinite(limitParam) ? limitParam : 100;
    const rows = await listFormSubmissions(uid, formType, limit);
    res.json(rows);
  } catch (err: unknown) {
    console.error('Failed to list form submissions:', err);
    res.status(500).json({ error: 'Unable to load form submissions.' });
  }
});

// 0j. POST /api/forms — Save any filled portal form to Supabase `form_submissions`
app.post('/api/forms', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const body = sanitizeJsonObject(req.body);
    const formType = parseNullableString(body.formType, 64);

    if (!formType || !ALLOWED_FORM_TYPES.has(formType)) {
      res.status(400).json({ error: 'Valid formType is required.' });
      return;
    }

    const payload = sanitizeJsonObject(body.payload);
    const payloadSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    if (payloadSize > 512 * 1024) {
      res.status(413).json({ error: 'Form submission payload is too large.' });
      return;
    }

    const patientId = parseNullableString(body.patientId, 80);
    const patientName = parseNullableString(body.patientName, 120);
    const summary = parseNullableString(body.summary, 400);
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const submittedByRole =
      body.submittedByRole === 'asha' || body.submittedByRole === 'patient'
        ? body.submittedByRole
        : dbUser.role || 'patient';

    const saved = await createFormSubmission({
      ownerUid: uid,
      formType,
      patientId,
      patientName,
      submittedByEmail: email,
      submittedByRole,
      summary,
      payload,
    });

    res.status(201).json(saved);
  } catch (err: unknown) {
    console.error('Failed to save form submission:', err);
    res.status(500).json({ error: 'Unable to save form submission.' });
  }
});

// 1. GET /api/profile
app.get('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const patientId =
      typeof req.query.patientId === 'string' && req.query.patientId.trim()
        ? req.query.patientId.trim()
        : 'pat-kavita';

    const existing = await getPregnancyProfile(dbUser.id, patientId);
    if (existing) {
      res.json(existing);
      return;
    }

    res.json({
      id: 1,
      userId: dbUser.id,
      patientId,
      motherName: dbUser.displayName || 'Kavita Sharma',
      gestationalWeeks: 24,
      gestationalDays: 3,
      dueDate: computeDefaultDueDate(24, 3),
      updatedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error('Failed to fetch pregnancy profile:', err);
    res.status(500).json({ error: 'Unable to fetch pregnancy profile.' });
  }
});

// 2. PUT /api/profile
app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const body = req.body as Record<string, unknown>;
    const patientId = parseNullableString(body.patientId, 80) ?? 'pat-kavita';
    const motherName = parseNullableString(body.motherName, 80) ?? 'Kavita Sharma';
    const gestationalWeeks = parseNullableNumber(body.gestationalWeeks, 4, 42);
    const gestationalDays = parseNullableNumber(body.gestationalDays, 0, 6);
    const dueDate = parseNullableDate(body.dueDate);

    if (gestationalWeeks === null || gestationalDays === null || !dueDate) {
      res.status(400).json({
        error: 'Valid gestational weeks (4–42), days (0–6), and due date (YYYY-MM-DD) are required.',
      });
      return;
    }

    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const updated = await upsertPregnancyProfile({
      userId: dbUser.id,
      ownerUid: uid,
      patientId,
      motherName,
      gestationalWeeks: Math.round(gestationalWeeks),
      gestationalDays: Math.round(gestationalDays),
      dueDate,
    });

    res.json(updated);
  } catch (err) {
    console.error('Failed to update profile:', err);
    res.status(500).json({ error: 'Unable to save pregnancy profile.' });
  }
});

// 3a. POST /api/reports/extract
app.post('/api/reports/extract', requireAuth, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    pruneStaleDrafts();

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload a PDF, JPG, JPEG, or PNG ultrasound report.' });
      return;
    }

    const validated = detectValidatedMimeType(file.buffer, file.mimetype);
    if (!validated) {
      res.status(400).json({
        error: 'Unsupported or invalid file format. Only authentic PDF, JPG, JPEG, and PNG documents are accepted.',
      });
      return;
    }

    const draftToken = crypto.randomUUID();
    const storedFileName = `${draftToken}${validated.ext}`;
    const draftPath = resolveConfinedPath(DRAFTS_DIR, storedFileName);
    fs.writeFileSync(draftPath, file.buffer);

    saveDraftMeta(draftToken, {
      ownerUid: req.user!.uid,
      storedFileName,
      originalFileName: sanitizeDisplayFileName(file.originalname),
      mimeType: validated.mime,
      fileSizeBytes: file.size,
      createdAt: Date.now(),
    });

    const ai = getGeminiClient();
    const base64Data = file.buffer.toString('base64');

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: validated.mime,
                data: base64Data,
              },
            },
            {
              text: ULTRASOUND_EXTRACTION_PROMPT,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: ULTRASOUND_EXTRACTION_SCHEMA,
        },
      }),
    );

    const { measurements, extractionNotes } = parseExtractionResponseText(response.text ?? '{}');

    res.json({
      draftToken,
      originalFileName: sanitizeDisplayFileName(file.originalname),
      mimeType: validated.mime,
      fileSizeBytes: file.size,
      measurements,
      extractionNotes,
    });
  } catch (err) {
    console.error('Ultrasound extraction failed:', err);
    const formatted = formatGeminiError(
      err,
      'Unable to analyze the uploaded ultrasound report. Please try again.',
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3b. POST /api/reports/extract-text
app.post('/api/reports/extract-text', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    pruneStaleDrafts();

    const body = req.body as { reportText?: unknown; reportTitle?: unknown };
    const reportText = typeof body.reportText === 'string' ? body.reportText.trim() : '';

    if (reportText.length < 10) {
      res.status(400).json({
        error: 'Please paste your ultrasound report text (at least a few lines or measurements) before analyzing.',
      });
      return;
    }

    if (Buffer.byteLength(reportText, 'utf8') > 100 * 1024) {
      res.status(413).json({
        error: 'Pasted report text is too large. Please keep pasted reports under 100 KB.',
      });
      return;
    }

    const customTitle = parseNullableString(body.reportTitle, 100);
    const displayFileName = sanitizeDisplayFileName(
      customTitle ? `${customTitle}.txt` : 'Pasted Ultrasound Report.txt',
    );
    const textBuffer = Buffer.from(reportText, 'utf8');

    const draftToken = crypto.randomUUID();
    const storedFileName = `${draftToken}.txt`;
    const draftPath = resolveConfinedPath(DRAFTS_DIR, storedFileName);
    fs.writeFileSync(draftPath, textBuffer);

    saveDraftMeta(draftToken, {
      ownerUid: req.user!.uid,
      storedFileName,
      originalFileName: displayFileName,
      mimeType: 'text/plain',
      fileSizeBytes: textBuffer.length,
      createdAt: Date.now(),
    });

    const ai = getGeminiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `${ULTRASOUND_EXTRACTION_PROMPT}

Here is the copy-pasted obstetric ultrasound report text to analyze:
"""
${reportText}
"""`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: ULTRASOUND_EXTRACTION_SCHEMA,
        },
      }),
    );

    const { measurements, extractionNotes } = parseExtractionResponseText(response.text ?? '{}');

    res.json({
      draftToken,
      originalFileName: displayFileName,
      mimeType: 'text/plain',
      fileSizeBytes: textBuffer.length,
      measurements,
      extractionNotes,
    });
  } catch (err) {
    console.error('Pasted ultrasound text extraction failed:', err);
    const formatted = formatGeminiError(
      err,
      'Unable to analyze the pasted ultrasound report. Please try again.',
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. DELETE /api/reports/draft/:token
app.delete('/api/reports/draft/:token', requireAuth, (req: AuthRequest, res: Response) => {
  const token = String(req.params.token);
  const draft = getDraftMeta(token);
  if (draft && draft.ownerUid !== req.user?.uid) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  removeDraftMeta(token, true);
  res.json({ discarded: true });
});

// 5. POST /api/reports
app.post('/api/reports', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const body = req.body as {
      draftToken?: string;
      reportName?: string;
      patientId?: string;
      measurements?: Record<string, unknown>;
      syncProfileGa?: boolean;
    };

    if (!body.draftToken || typeof body.draftToken !== 'string') {
      res.status(400).json({ error: 'Missing upload confirmation token. Please upload your report again.' });
      return;
    }

    const draft = getDraftMeta(body.draftToken);
    if (!draft) {
      res.status(404).json({
        error: 'Upload session expired or not found. Please upload or paste your ultrasound report again.',
      });
      return;
    }
    if (draft.ownerUid !== uid) {
      res.status(403).json({ error: 'Forbidden: Draft belongs to another user.' });
      return;
    }

    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const measurements = normalizeMeasurements(body.measurements ?? {});
    const reportId = crypto.randomUUID();
    const ext = path.extname(draft.storedFileName);
    const permanentFileName = `${reportId}${ext}`;

    const srcPath = resolveConfinedPath(DRAFTS_DIR, draft.storedFileName);
    const destPath = resolveConfinedPath(UPLOADS_DIR, permanentFileName);
    fs.renameSync(srcPath, destPath);
    removeDraftMeta(body.draftToken, false);

    const reportName =
      parseNullableString(body.reportName, 120) ??
      draft.originalFileName.replace(/\.[^.]+$/, '') ??
      'Ultrasound Scan Report';

    const patientId = parseNullableString(body.patientId, 80) ?? 'pat-kavita';

    let aiExplanation: DbStoredExplanation | null = null;
    try {
      aiExplanation = await generateReportExplanation(measurements);
    } catch (aiErr) {
      console.error('AI explanation generation warning:', aiErr);
      aiExplanation = null;
    }

    const uploadDate = new Date().toISOString();
    const storedReport = await createUltrasoundReport({
      id: reportId,
      userId: dbUser.id,
      ownerUid: uid,
      patientId,
      reportName,
      originalFileName: draft.originalFileName,
      storedFileName: permanentFileName,
      mimeType: draft.mimeType,
      fileSizeBytes: draft.fileSizeBytes,
      uploadDate,
      measurements,
      aiExplanation,
    });

    await createFormSubmission({
      ownerUid: uid,
      formType: 'ultrasound_report',
      patientId,
      patientName: dbUser.displayName ?? null,
      submittedByEmail: email,
      submittedByRole: dbUser.role || 'patient',
      summary: `Ultrasound report saved: ${reportName}`,
      payload: {
        reportId,
        reportName,
        originalFileName: draft.originalFileName,
        measurements,
      },
    });

    if (body.syncProfileGa && measurements.gestationalAgeWeeks !== null) {
      const weeks = Math.max(4, Math.min(42, measurements.gestationalAgeWeeks));
      const days = Math.max(0, Math.min(6, measurements.gestationalAgeDays ?? 0));
      const newDueDate = computeDefaultDueDate(weeks, days);
      const existingProfile = await getPregnancyProfile(dbUser.id, patientId);
      await upsertPregnancyProfile({
        userId: dbUser.id,
        ownerUid: uid,
        patientId,
        motherName: existingProfile?.motherName || dbUser.displayName || 'Kavita Sharma',
        gestationalWeeks: weeks,
        gestationalDays: days,
        dueDate: newDueDate,
      });
    }

    res.status(201).json(serializeReport(storedReport));
  } catch (err) {
    console.error('Failed to save report:', err);
    res.status(500).json({ error: 'Failed to save confirmed ultrasound report.' });
  }
});

// 6a. POST /api/reports/:id/explain
app.post('/api/reports/:id/explain', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const id = String(req.params.id);

    const report = await getUltrasoundReportById(dbUser.id, id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const explanation = await generateReportExplanation(report.measurements);
    await updateUltrasoundReportExplanation(dbUser.id, id, explanation);
    res.json(explanation);
  } catch (err) {
    console.error('Failed to generate explanation:', err);
    const formatted = formatGeminiError(
      err,
      'Unable to generate plain-language explanation. Please try again.',
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6b. POST /api/reports/:id/regenerate-explanation
app.post('/api/reports/:id/regenerate-explanation', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const id = String(req.params.id);

    const report = await getUltrasoundReportById(dbUser.id, id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const explanation = await generateReportExplanation(report.measurements);
    const updated = await updateUltrasoundReportExplanation(dbUser.id, id, explanation);
    res.json(serializeReport(updated ?? { ...report, aiExplanation: explanation }));
  } catch (err) {
    console.error('Failed to regenerate explanation:', err);
    const formatted = formatGeminiError(
      err,
      'Unable to generate plain-language explanation. Please try again.',
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 7. GET /api/reports
app.get('/api/reports', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const patientId =
      typeof req.query.patientId === 'string' && req.query.patientId.trim()
        ? req.query.patientId.trim()
        : null;

    const list = await listUltrasoundReports(dbUser.id, patientId);
    res.json(list.map(serializeReport));
  } catch (err) {
    console.error('Failed to list ultrasound reports:', err);
    res.status(500).json({ error: 'Unable to fetch ultrasound reports.' });
  }
});

// 8. GET /api/reports/:id/file
app.get('/api/reports/:id/file', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const id = String(req.params.id);

    const report = await getUltrasoundReportById(dbUser.id, id);
    if (!report) {
      res.status(404).json({ error: 'Report file not found.' });
      return;
    }

    const filePath = resolveConfinedPath(UPLOADS_DIR, report.storedFileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored file is no longer available.' });
      return;
    }

    const safeFileName = sanitizeDisplayFileName(report.originalFileName);
    res.setHeader('Content-Type', report.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  } catch (err) {
    console.error('Failed to serve report file:', err);
    res.status(500).json({ error: 'Unable to open stored ultrasound report.' });
  }
});

// 9. DELETE /api/reports/:id
app.delete('/api/reports/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user?.email || `${uid}@users.local`;
    const dbUser = await getOrCreateUser(uid, email, typeof req.user?.name === 'string' ? req.user.name : null);
    const id = String(req.params.id);

    const removed = await deleteUltrasoundReport(dbUser.id, id);
    if (!removed) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    try {
      const filePath = resolveConfinedPath(UPLOADS_DIR, removed.storedFileName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (unlinkErr) {
      console.error('Warning removing report file from disk:', unlinkErr);
    }

    res.json({ deleted: true, id });
  } catch (err) {
    console.error('Failed to delete report:', err);
    res.status(500).json({ error: 'Unable to delete report.' });
  }
});

// 10. POST /api/posture/analyze — Gemini Multimodal Yoga & Physiotherapy Snapshot Coach
app.post('/api/posture/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      imageBase64,
      mimeType,
      stage,
      routineName,
      routineTarget,
      jointAngles,
      alignmentScore,
      trackingConfidence,
      visibleRegion,
      framingMode,
      visibleLandmarkNames,
      missingLandmarkNames,
      language,
    } = req.body ?? {};

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Captured posture frame is required.' });
      return;
    }

    const ai = getGeminiClient();
    const parsed = stripBase64Prefix(imageBase64);
    const effectiveMime = mimeType || parsed.mimeType || 'image/jpeg';

    const formatAngle = (v: unknown) =>
      typeof v === 'number' ? `${v} degrees (camera estimate)` : 'Not reliably visible in frame';

    const promptText = `You are a board-certified women's health & pelvic floor physiotherapist reviewing a maternal posture snapshot for Maternal Health Connect.

Patient Stage: ${stage || 'Trimester 2'}
Selected Routine: ${routineName || 'Cat-Cow Pelvic Tilt'} (${routineTarget || 'Lumbar & pelvic mobility'})
Camera Framing Mode: ${framingMode || 'full-body'}
Detected Visible Region: ${visibleRegion || 'unknown'}
Preferred Coaching Language Note: ${language || 'English'}

MediaPipe Pose Landmark Visibility Summary:
- Reliably Visible Landmarks: ${Array.isArray(visibleLandmarkNames) && visibleLandmarkNames.length > 0 ? visibleLandmarkNames.join(', ') : 'None reliably confirmed'}
- Missing / Out-of-Frame Landmarks: ${Array.isArray(missingLandmarkNames) && missingLandmarkNames.length > 0 ? missingLandmarkNames.join(', ') : 'None'}
- Tracking Confidence: ${typeof trackingConfidence === 'number' ? `${trackingConfidence}%` : 'N/A'}
- Computed Alignment Score: ${typeof alignmentScore === 'number' ? `${alignmentScore}%` : 'Unable to score (missing required joints)'}

Camera-Estimated Joint Angles (only reliable joints are numeric):
- Spine / Torso Inclination: ${formatAngle(jointAngles?.spineAngle)}
- Shoulder Symmetry Tilt: ${formatAngle(jointAngles?.shoulderTilt)}
- Shoulder Angle: ${formatAngle(jointAngles?.shoulderAngle)}
- Elbow Angle: ${formatAngle(jointAngles?.elbowAngle)}
- Hip Angle: ${formatAngle(jointAngles?.hipAngle)}
- Knee Angle: ${formatAngle(jointAngles?.kneeFlexion)}
- Neck Inclination: ${formatAngle(jointAngles?.neckInclination)}

CRITICAL ACCURACY RULES:
1. Evaluate ONLY the posture and body parts actually visible in the image and MediaPipe telemetry.
2. NEVER invent, guess, or assume positions of hidden, cropped, or out-of-frame body parts.
3. Explicitly state any limitations caused by 2D camera angle, occlusion, lighting, or missing body parts in the "limitations" field.
4. Provide warm, clinically safe guidance tailored strictly to ${stage || 'Trimester 2'} without claiming a snapshot or score proves medical safety.
5. Keep all text plain prose without markdown or emojis.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: effectiveMime,
              data: parsed.base64,
            },
          },
          { text: promptText },
        ],
      },
      config: {
        systemInstruction:
          'You are a specialist prenatal and postpartum physiotherapist. Return strictly valid JSON matching the requested schema. Never invent invisible body positions, never output emojis, and never give unsafe abdominal crunch/prone instructions.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            alignmentGrade: {
              type: Type.STRING,
              description:
                'One of: Optimal, Needs Gentle Adjustment, Pause & Modify, Insufficient Framing',
            },
            overallAssessment: {
              type: Type.STRING,
              description:
                'Two-sentence clinical summary of the observed posture using only visible body parts.',
            },
            keyObservations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                'Three concise biomechanical observations strictly about visible joints and posture.',
            },
            modificationTip: {
              type: Type.STRING,
              description:
                'Exercise-specific prop or form correction safe for this stage.',
            },
            breathCue: {
              type: Type.STRING,
              description:
                'Coordinated inhalation/exhalation cue to avoid breath-holding.',
            },
            limitations: {
              type: Type.STRING,
              description:
                'Clear explanation of camera angle, 2D projection, or missing body part limitations.',
            },
            safetyCheck: {
              type: Type.STRING,
              description:
                'Stage-specific red-flag reminder and medical clearance note.',
            },
          },
          required: [
            'alignmentGrade',
            'overallAssessment',
            'keyObservations',
            'modificationTip',
            'breathCue',
            'limitations',
            'safetyCheck',
          ],
        },
      },
    });

    const jsonText = (response.text ?? '{}').trim();
    const result = JSON.parse(jsonText);
    res.json(result);
  } catch (error) {
    const formatted = formatGeminiError(error, 'Unable to analyze posture snapshot right now.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Multer error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File exceeds the 15 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  },
);

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Maternal Health Connect server listening on http://${HOST}:${PORT}`);
    void flushLocalFallbackToSupabase().catch(() => undefined);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
