import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getAuthHeaders } from '@/lib/authToken';
import {
  ASHA_PROFILE,
  DEFAULT_PORTAL_SETTINGS,
  DEMO_TODAY,
  INITIAL_APPOINTMENTS,
  INITIAL_BENEFIT_DISTRIBUTIONS,
  INITIAL_ESCALATIONS,
  INITIAL_MOOD_CHECKINS,
  INITIAL_NOTIFICATIONS,
  INITIAL_NUTRITION_LOGS,
  INITIAL_OFFLINE_DRAFTS,
  INITIAL_PATIENTS,
  INITIAL_RISK_FLAGS,
  INITIAL_SCHEDULED_VISITS,
  INITIAL_VISIT_REQUESTS,
  INITIAL_VOICE_MESSAGES,
  SAMPLE_ASHA_WORKERS,
  SAMPLE_DOCTORS,
} from './seedUnifiedData';
import {
  deriveStageFromWeek,
  type AllergyType,
  type AppLanguage,
  type Appointment,
  type AshaWorker,
  type BenefitDistributionRecord,
  type DietaryPreference,
  type DoctorProfile,
  type EpdsScreeningRecord,
  type EscalationRecord,
  type EscalationStatus,
  type MealPlanningState,
  type MealSlot,
  type MoodCheckIn,
  type NutritionLog,
  type OfflineDraft,
  type PendingFollowUpTask,
  type PortalNotification,
  type PortalSettings,
  type RiskFlag,
  type ScheduledVisit,
  type SessionReportData,
  type UltrasoundReport,
  type UnifiedPatient,
  type VisitNotificationRecord,
  type VisitRecord,
  type VisitRequest,
  type VoiceMessage,
  type WaterReminderSettings,
} from '../types/unified';
import type { RecipeItem } from '@/pregnancy-portal/general/data/mealPlanningData';
import { reconcileAppointmentsWithDate } from '@/pregnancy-portal/general/utils/appointments';
import {
  buildMealPlanningState,
  generateDailyMealPlan,
  getLocalIsoDate,
} from '@/pregnancy-portal/general/utils/mealPlanner';
import { detectConsistentNutritionGap } from '@/pregnancy-portal/general/utils/stageNutrition';
import { DEFAULT_WATER_REMINDER_TIMES } from '@/pregnancy-portal/general/utils/waterReminders';
import {
  approveSuggestedReschedule,
  dismissSuggestedReschedule,
} from '@/asha-portal/utils/scheduling';
import {
  type ConflictResolutionStrategy,
  processOfflineSyncQueue,
  resolveSyncConflict,
} from '@/asha-portal/utils/sync';
import {
  loadStateFromOfflineStore,
  saveStateToOfflineStore,
} from '@/asha-portal/utils/offlineDb';

const UNIFIED_STORAGE_KEY = 'mhc_unified_portal_store_v1';

interface PersistedUnifiedState {
  patients: UnifiedPatient[];
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  riskFlags: RiskFlag[];
  appointments: Appointment[];
  visitRequests: VisitRequest[];
  voiceMessages: VoiceMessage[];
  scheduledVisits: ScheduledVisit[];
  escalations: EscalationRecord[];
  benefitDistributions: BenefitDistributionRecord[];
  notifications: PortalNotification[];
  offlineDrafts: OfflineDraft[];
  lastSuccessfulSyncAt: string | null;
  settings: PortalSettings;
  patientLang: AppLanguage;
  waterReminders: WaterReminderSettings;
  mealPlanningByPatient: Record<string, MealPlanningState>;
  linkedAshaOverrides: Record<string, AshaWorker | null>;
  linkedDoctorOverrides: Record<string, DoctorProfile | null>;
  physioSessions: SessionReportData[];
}

function createEmptyTodayNutrition(
  patientId: string,
  date: string,
  isOnline = true,
): NutritionLog {
  return {
    id: `nut_${patientId}_${date}`,
    patientId,
    date,
    fruits: 0,
    greens: 0,
    protein: 0,
    grains: 0,
    dairy: 0,
    nuts: 0,
    junkFood: 0,
    oilLevel: 'medium',
    waterGlasses: 0,
    ironTaken: false,
    calciumTaken: false,
    synced: isOnline,
  };
}

function normalizePersistedState(
  parsed: Partial<PersistedUnifiedState> | null | undefined,
  todayIso: string,
  now: Date,
): PersistedUnifiedState {
  if (parsed && Array.isArray(parsed.patients) && parsed.patients.length > 0) {
    return {
      patients: parsed.patients,
      moodLogs: Array.isArray(parsed.moodLogs) ? parsed.moodLogs : INITIAL_MOOD_CHECKINS,
      nutritionLogs: Array.isArray(parsed.nutritionLogs)
        ? parsed.nutritionLogs
        : INITIAL_NUTRITION_LOGS,
      riskFlags: Array.isArray(parsed.riskFlags) ? parsed.riskFlags : INITIAL_RISK_FLAGS,
      appointments: reconcileAppointmentsWithDate(
        Array.isArray(parsed.appointments) ? parsed.appointments : INITIAL_APPOINTMENTS,
        todayIso,
      ),
      visitRequests: Array.isArray(parsed.visitRequests)
        ? parsed.visitRequests
        : INITIAL_VISIT_REQUESTS,
      voiceMessages: Array.isArray(parsed.voiceMessages)
        ? parsed.voiceMessages
        : INITIAL_VOICE_MESSAGES,
      scheduledVisits: Array.isArray(parsed.scheduledVisits)
        ? parsed.scheduledVisits
        : INITIAL_SCHEDULED_VISITS,
      escalations: Array.isArray(parsed.escalations)
        ? parsed.escalations
        : INITIAL_ESCALATIONS,
      benefitDistributions: Array.isArray(parsed.benefitDistributions)
        ? parsed.benefitDistributions
        : INITIAL_BENEFIT_DISTRIBUTIONS,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : INITIAL_NOTIFICATIONS,
      offlineDrafts: Array.isArray(parsed.offlineDrafts)
        ? parsed.offlineDrafts
        : INITIAL_OFFLINE_DRAFTS,
      lastSuccessfulSyncAt: parsed.lastSuccessfulSyncAt ?? '2026-12-05T08:00:00.000Z',
      settings: { ...DEFAULT_PORTAL_SETTINGS, ...(parsed.settings || {}) },
      patientLang: parsed.patientLang || 'en',
      waterReminders: parsed.waterReminders || {
        enabled: false,
        times: DEFAULT_WATER_REMINDER_TIMES,
      },
      mealPlanningByPatient: parsed.mealPlanningByPatient || {},
      linkedAshaOverrides: parsed.linkedAshaOverrides || {},
      linkedDoctorOverrides: parsed.linkedDoctorOverrides || {},
      physioSessions: Array.isArray(parsed.physioSessions) ? parsed.physioSessions : [],
    };
  }

  return {
    patients: INITIAL_PATIENTS,
    moodLogs: INITIAL_MOOD_CHECKINS,
    nutritionLogs: INITIAL_NUTRITION_LOGS,
    riskFlags: INITIAL_RISK_FLAGS,
    appointments: reconcileAppointmentsWithDate(INITIAL_APPOINTMENTS, todayIso),
    visitRequests: INITIAL_VISIT_REQUESTS,
    voiceMessages: INITIAL_VOICE_MESSAGES,
    scheduledVisits: INITIAL_SCHEDULED_VISITS,
    escalations: INITIAL_ESCALATIONS,
    benefitDistributions: INITIAL_BENEFIT_DISTRIBUTIONS,
    notifications: INITIAL_NOTIFICATIONS,
    offlineDrafts: INITIAL_OFFLINE_DRAFTS,
    lastSuccessfulSyncAt: '2026-12-05T08:00:00.000Z',
    settings: DEFAULT_PORTAL_SETTINGS,
    patientLang: 'en',
    waterReminders: {
      enabled: false,
      times: DEFAULT_WATER_REMINDER_TIMES,
    },
    mealPlanningByPatient: {
      'pat-kavita': buildMealPlanningState(INITIAL_PATIENTS[0], now, 'en'),
    },
    linkedAshaOverrides: {
      'pat-kavita': SAMPLE_ASHA_WORKERS[0],
    },
    linkedDoctorOverrides: {
      'pat-kavita': SAMPLE_DOCTORS[0],
    },
    physioSessions: [],
  };
}

function createInitialUnifiedState(): PersistedUnifiedState {
  const now = new Date();
  const todayIso = getLocalIsoDate(now);
  try {
    const raw = window.localStorage.getItem(UNIFIED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedUnifiedState>;
      return normalizePersistedState(parsed, todayIso, now);
    }
  } catch {
    // fallback to clean seed state
  }
  return normalizePersistedState(null, todayIso, now);
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits;
}

interface UnifiedStoreValue {
  state: PersistedUnifiedState;
  isOnline: boolean;
  ultrasoundReports: UltrasoundReport[];
  reportsLoading: boolean;
  getPatientById: (id?: string) => UnifiedPatient;
  findPatientByPhone: (phone: string) => UnifiedPatient | undefined;
  registerOrFindPatientAccount: (phone: string, name?: string) => UnifiedPatient;
  getMealPlanningForPatient: (patient: UnifiedPatient) => MealPlanningState;
  getLinkedAshaForPatient: (patient: UnifiedPatient) => AshaWorker | null;
  getEffectiveDoctors: (patient: UnifiedPatient) => DoctorProfile[];

  // Patient Portal actions
  setPatientLang: (lang: AppLanguage) => void;
  setWaterReminders: (next: WaterReminderSettings) => void;
  upsertNutritionForDate: (patientId: string, updated: NutritionLog) => void;
  quickAddWater: (patientId: string) => void;
  saveDailyCheckIn: (
    patientId: string,
    mood: MoodCheckIn,
    nutrition: NutritionLog,
    selfReportedFlag?: RiskFlag,
  ) => void;
  savePatientProfile: (updatedPatient: UnifiedPatient) => void;
  updateGestationalProgress: (
    patientId: string,
    weeks: number,
    days: number,
    dueDate: string,
  ) => Promise<void>;
  markMealEaten: (patientId: string, slot: MealSlot, recipe: RecipeItem) => void;
  swapSlotRecipe: (patientId: string, slot: MealSlot, recipeId: string) => void;
  regenerateMealPlan: (patientId: string) => void;
  updateDietaryPreferences: (
    patientId: string,
    allergies: AllergyType[],
    dietaryRestrictions: DietaryPreference[],
  ) => void;
  bookAppointment: (appt: Appointment) => void;
  updateAppointment: (updated: Appointment) => void;
  setLinkedAshaDetails: (
    patientId: string,
    nextAsha: AshaWorker,
    nextDoctor: DoctorProfile | null,
  ) => void;
  clearLinkedAshaDetails: (patientId: string) => void;
  createVisitRequest: (req: VisitRequest) => void;
  sendVoiceMessage: (msg: VoiceMessage) => void;
  addPhysioSession: (session: SessionReportData) => void;
  refreshUltrasoundReports: (patientId?: string) => Promise<void>;
  setUltrasoundReports: React.Dispatch<React.SetStateAction<UltrasoundReport[]>>;

  // ASHA Portal actions
  updateSettings: (patch: Partial<PortalSettings>) => void;
  registerPatient: (newPatient: UnifiedPatient) => { offline: boolean };
  saveChecklistVisit: (args: {
    patientId: string;
    scheduledVisitId?: string;
    visitRecord: VisitRecord;
    nextScheduledVisit: string;
    saveAsOfflineDraft: boolean;
    createFollowUpReferral?: boolean;
  }) => void;
  saveFollowUp: (args: {
    patientId: string;
    task: PendingFollowUpTask;
    saveAsOfflineDraft: boolean;
  }) => void;
  updatePatient: (patientId: string, patch: Partial<UnifiedPatient>) => { offline: boolean };
  toggleFollowUp: (patientId: string, followUpId: string) => void;
  resolveRiskFlag: (flagId: string) => void;
  completeEpds: (args: {
    patientId: string;
    screening: EpdsScreeningRecord;
    newFollowUpTask: PendingFollowUpTask;
    escalationToCreate?: Omit<EscalationRecord, 'id' | 'history'>;
  }) => string | undefined;
  completeHomeTask: (args: {
    sourceKind: 'scheduled_visit' | 'followup_task';
    sourceId: string;
    patientId: string;
  }) => void;
  recordBenefitDistribution: (
    record: BenefitDistributionRecord,
    saveAsOfflineDraft: boolean,
  ) => void;
  correctBenefitDistribution: (updatedRecord: BenefitDistributionRecord) => void;
  approveScheduleSuggestion: (visitId: string) => void;
  dismissScheduleSuggestion: (visitId: string) => void;
  applyVisitOrder: (orderedIds: string[]) => void;
  updateVisitStatus: (visitId: string, status: ScheduledVisit['status']) => void;
  manualRescheduleVisit: (visitId: string, newDate: string, newTime: string) => void;
  scheduleVisit: (newVisit: ScheduledVisit) => void;
  editVisit: (updatedVisit: ScheduledVisit) => void;
  saveVisitNotification: (visitId: string, notification: VisitNotificationRecord) => void;
  updateEscalation: (
    escalationId: string,
    nextStatus: EscalationStatus,
    note: string,
  ) => void;
  createEscalation: (payload: Omit<EscalationRecord, 'id' | 'history'>) => void;
  syncOfflineQueue: (simulateFailureForId?: string) => {
    syncedCount: number;
    conflictCount: number;
    failedCount: number;
  };
  resolveOfflineConflict: (draftId: string, strategy: ConflictResolutionStrategy) => void;
  discardOfflineDraft: (draftId: string) => void;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  resetAllDemoData: () => void;
}

const UnifiedStoreContext = createContext<UnifiedStoreValue | null>(null);

export const UnifiedStoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<PersistedUnifiedState>(createInitialUnifiedState);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [ultrasoundReports, setUltrasoundReports] = useState<UltrasoundReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState<boolean>(false);
  const hydratedRef = useRef(false);
  const cloudHydratedRef = useRef<boolean>(false);
  const lastSyncedHashRef = useRef<string>('');
  const stateRef = useRef<PersistedUnifiedState>(state);
  stateRef.current = state;

  const syncFormSubmissionToBackend = useCallback(
    (input: {
      formType: string;
      patientId?: string | null;
      patientName?: string | null;
      submittedByRole?: 'patient' | 'asha';
      summary: string;
      payload: Record<string, unknown>;
    }) => {
      const curState = stateRef.current;
      const matchedPatient = input.patientId
        ? curState.patients.find((p) => p.id === input.patientId)
        : undefined;

      void (async () => {
        try {
          await fetch('/api/forms', {
            method: 'POST',
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              formType: input.formType,
              patientId: input.patientId ?? null,
              patientName: input.patientName ?? matchedPatient?.fullName ?? null,
              submittedByRole: input.submittedByRole,
              summary: input.summary,
              payload: input.payload,
            }),
          });
        } catch {
          // non-fatal if offline; portal state sync will also preserve data
        }
      })();
    },
    [],
  );

  const syncAppointmentToBackend = useCallback(
    (method: 'POST' | 'PUT', appt: Appointment) => {
      const curState = stateRef.current;
      const patient = curState.patients.find((p) => p.id === appt.patientId);
      const overrideDoc = curState.linkedDoctorOverrides[appt.patientId];
      const matchedDoctor =
        (overrideDoc && overrideDoc.id === appt.doctorId ? overrideDoc : null) ||
        SAMPLE_DOCTORS.find((d) => d.id === appt.doctorId) ||
        overrideDoc ||
        null;

      const endpoint =
        method === 'POST'
          ? '/api/appointments'
          : `/api/appointments/${encodeURIComponent(appt.id)}`;

      void (async () => {
        try {
          await fetch(endpoint, {
            method,
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              appointment: appt,
              patientName: patient?.fullName ?? null,
              doctorName: matchedDoctor?.name ?? null,
              hospitalName: matchedDoctor?.clinicName ?? null,
            }),
          });
        } catch {
          // non-fatal if offline
        }
      })();
    },
    [],
  );



  // Hydrate ASHA offline IndexedDB snapshot if newer/present on first load
  useEffect(() => {
    let active = true;
    loadStateFromOfflineStore().then((stored) => {
      if (!active || hydratedRef.current) return;
      hydratedRef.current = true;
      const hasLocalUnified = Boolean(window.localStorage.getItem(UNIFIED_STORAGE_KEY));
      if (!hasLocalUnified && stored && Array.isArray(stored.patients) && stored.patients.length > 0) {
        setState((prev) => ({
          ...prev,
          scheduledVisits: stored.scheduledVisits || prev.scheduledVisits,
          escalations: stored.escalations || prev.escalations,
          notifications: stored.notifications || prev.notifications,
          offlineDrafts: stored.offlineDrafts || prev.offlineDrafts,
          benefitDistributions: stored.benefitDistributions || prev.benefitDistributions,
          lastSuccessfulSyncAt: stored.lastSuccessfulSyncAt ?? prev.lastSuccessfulSyncAt,
          settings: stored.settings ? { ...DEFAULT_PORTAL_SETTINGS, ...stored.settings } : prev.settings,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage & IndexedDB offline mirror
  useEffect(() => {
    try {
      window.localStorage.setItem(UNIFIED_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
    saveStateToOfflineStore({
      patients: state.patients,
      scheduledVisits: state.scheduledVisits,
      escalations: state.escalations,
      notifications: state.notifications,
      offlineDrafts: state.offlineDrafts,
      benefitDistributions: state.benefitDistributions,
      lastSuccessfulSyncAt: state.lastSuccessfulSyncAt,
      settings: state.settings,
    });
  }, [state]);

  // Browser online/offline tracking + automatic sync for nutrition/appointments
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setState((prev) => ({
        ...prev,
        nutritionLogs: prev.nutritionLogs.map((n) => (n.synced ? n : { ...n, synced: true })),
        appointments: prev.appointments.map((a) =>
          a.synced === false ? { ...a, synced: true } : a,
        ),
      }));
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const refreshUltrasoundReports = useCallback(async (patientId?: string) => {
    setReportsLoading(true);
    try {
      const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
      const res = await fetch(`/api/reports${qs}`, {
        headers: await getAuthHeaders(),
      });
      if (res.ok) {
        const data = (await res.json()) as UltrasoundReport[];
        setUltrasoundReports(Array.isArray(data) ? data : []);
      }
    } catch {
      // non-fatal when offline
    } finally {
      setReportsLoading(false);
    }
  }, []);

  // Hydrate unified portal state, appointments & ultrasound reports from Supabase on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await refreshUltrasoundReports();
      try {
        const headers = await getAuthHeaders();
        const [res, apptRes] = await Promise.all([
          fetch('/api/portal/state', { headers }),
          fetch('/api/appointments', { headers }).catch(() => null),
        ]);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          stateJson?: Partial<PersistedUnifiedState> | null;
        };
        const remoteAppointments: Appointment[] = [];
        if (apptRes && apptRes.ok) {
          const rows = (await apptRes.json()) as Array<{
            id: string;
            patientId: string;
            doctorId?: string | null;
            hospitalName?: string | null;
            appointmentType: string;
            appointmentDate: string;
            appointmentTime: string;
            status: string;
            notes?: string | null;
            reminderEnabled?: boolean;
            synced?: boolean;
            payload?: Partial<Appointment>;
          }>;
          if (Array.isArray(rows)) {
            for (const row of rows) {
              remoteAppointments.push({
                ...(row.payload || {}),
                id: row.id,
                patientId: row.patientId,
                doctorId: row.doctorId || row.payload?.doctorId || SAMPLE_DOCTORS[0].id,
                ashaId: row.payload?.ashaId || ASHA_PROFILE.id,
                type: (row.appointmentType as Appointment['type']) || 'routine checkup',
                date: row.appointmentDate,
                time: row.appointmentTime,
                location:
                  row.payload?.location ||
                  row.hospitalName ||
                  SAMPLE_DOCTORS[0].clinicName,
                status: (row.status as Appointment['status']) || 'upcoming',
                notes: row.notes ?? row.payload?.notes ?? '',
                reminderSent: row.payload?.reminderSent ?? false,
                synced: true,
              });
            }
          }
        }
        if (cancelled) return;

        if (
          data.stateJson &&
          Array.isArray(data.stateJson.patients) &&
          data.stateJson.patients.length > 0
        ) {
          const now = new Date();
          const hydrated = normalizePersistedState(
            data.stateJson,
            getLocalIsoDate(now),
            now,
          );
          if (remoteAppointments.length > 0) {
            const byId = new Map<string, Appointment>();
            for (const a of hydrated.appointments) byId.set(a.id, a);
            for (const a of remoteAppointments) byId.set(a.id, a);
            hydrated.appointments = reconcileAppointmentsWithDate(
              Array.from(byId.values()),
              getLocalIsoDate(now),
            );
          }
          lastSyncedHashRef.current = JSON.stringify(hydrated);
          cloudHydratedRef.current = true;
          setState(hydrated);
        } else {
          const initialSnapshot = stateRef.current;
          const serialized = JSON.stringify(initialSnapshot);
          lastSyncedHashRef.current = serialized;
          cloudHydratedRef.current = true;
          await fetch('/api/portal/state', {
            method: 'PUT',
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ state: initialSnapshot }),
          });
        }
      } catch {
        // remain interactive with local/offline snapshot if offline
        cloudHydratedRef.current = true;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshUltrasoundReports]);

  // Debounced background persistence to Supabase
  useEffect(() => {
    if (!cloudHydratedRef.current || !isOnline) {
      return;
    }
    const serialized = JSON.stringify(state);
    if (serialized === lastSyncedHashRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch('/api/portal/state', {
            method: 'PUT',
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ state }),
          });
          if (res.ok) {
            lastSyncedHashRef.current = serialized;
          }
        } catch {
          // keep local/IndexedDB copy and retry on next change or reconnect
        }
      })();
    }, 600);

    return () => window.clearTimeout(timer);
  }, [state, isOnline]);

  const getPatientById = useCallback(
    (id?: string): UnifiedPatient => {
      if (id) {
        const found = state.patients.find((p) => p.id === id);
        if (found) return found;
      }
      return state.patients[0];
    },
    [state.patients],
  );

  const findPatientByPhone = useCallback(
    (phone: string): UnifiedPatient | undefined => {
      const targetDigits = normalizePhoneDigits(phone);
      if (!targetDigits) return undefined;
      return state.patients.find((p) => normalizePhoneDigits(p.phone) === targetDigits);
    },
    [state.patients],
  );

  const registerOrFindPatientAccount = useCallback(
    (phone: string, name?: string): UnifiedPatient => {
      const existing = findPatientByPhone(phone);
      if (existing) return existing;

      const trimmedName = (name || '').trim() || 'Asha Beneficiary';
      const firstName = trimmedName.split(/\s+/)[0] || trimmedName;
      const digits = normalizePhoneDigits(phone) || String(Date.now()).slice(-4);
      const last4 = digits.slice(-4);
      const newId = `pat-${Date.now()}`;
      const householdCode = `HH-KLP-${last4}`;
      const nowIso = new Date().toISOString();
      const todayIso = getLocalIsoDate(new Date());
      const defaultWeek = 20;
      const stageMeta = deriveStageFromWeek(defaultWeek);

      const created: UnifiedPatient = {
        id: newId,
        sharedPatientId: `MC-${householdCode}-${last4}`,
        householdCode,
        pseudonym: `Patient ${firstName[0] || 'M'}-${last4} (${firstName})`,
        firstName,
        fullName: trimmedName,
        name: trimmedName,
        age: 24,
        phone: phone.trim(),
        village: 'Kalyanpur',
        villageCluster: 'Central Kalyanpur',
        guardianName: 'Family Member',
        addressDetail: 'Kalyanpur Village',
        distanceKm: 1.0,
        hasReliableLocation: true,
        registrationDate: todayIso,
        assignedAshaId: ASHA_PROFILE.id,
        assignedAshaName: ASHA_PROFILE.name,
        linkedAshaId: ASHA_PROFILE.id,
        linkedDoctorId: SAMPLE_DOCTORS[0].id,
        pregnancyStage: stageMeta.pregnancyStageLabel,
        phase: 'Antenatal',
        trimester: stageMeta.trimester,
        stage: stageMeta.stage,
        pregnancyWeek: defaultWeek,
        gestationalDays: 0,
        gestationWeeksOrPostpartumDays: defaultWeek,
        dueDate: '2027-04-25',
        lmpOrDeliveryDate: '2026-07-19',
        eddOrNextMilestoneDate: '2027-04-25',
        lastVisitDate: todayIso,
        nextScheduledVisit: DEMO_TODAY,
        homeAvailability: 'Morning 9:30 AM – 12:00 PM',
        availabilityDays: ['Mon', 'Wed', 'Fri'],
        followUpPriority: 'routine',
        obstetricRisk: 'low',
        riskLevel: 'low',
        obstetricNotes: 'Registered via Maternal Health Connect patient sign-in.',
        adminStatus: 'on_track',
        allergies: [],
        dietaryRestrictions: [],
        updatedAt: nowIso,
        journeyTimeline: [
          {
            id: `jm-${Date.now()}`,
            label: 'Portal Registration & Baseline Check',
            stage: `${defaultWeek} wks`,
            targetDate: todayIso,
            status: 'current',
          },
        ],
        visitHistory: [],
        epdsHistory: [],
        pendingFollowUps: [],
      };

      setState((prev) => ({
        ...prev,
        patients: [created, ...prev.patients],
        notifications: [
          {
            id: `not-reg-${Date.now()}`,
            title: `New Patient Connected · ${householdCode}`,
            message: `${trimmedName} (${phone.trim()}) signed into the Pregnancy Portal and linked with ${ASHA_PROFILE.name}.`,
            timestamp: `${todayIso} Now`,
            category: 'Sync',
            read: false,
            targetView: 'patient',
            targetPatientId: newId,
          },
          ...prev.notifications,
        ],
      }));
      return created;
    },
    [findPatientByPhone],
  );

  const getMealPlanningForPatient = useCallback(
    (patient: UnifiedPatient): MealPlanningState => {
      const existing = state.mealPlanningByPatient[patient.id];
      return buildMealPlanningState(patient, new Date(), state.patientLang, existing);
    },
    [state.mealPlanningByPatient, state.patientLang],
  );

  const getLinkedAshaForPatient = useCallback(
    (patient: UnifiedPatient): AshaWorker | null => {
      if (Object.prototype.hasOwnProperty.call(state.linkedAshaOverrides, patient.id)) {
        return state.linkedAshaOverrides[patient.id];
      }
      const match = SAMPLE_ASHA_WORKERS.find(
        (a) => a.id === patient.linkedAshaId || a.id === patient.assignedAshaId,
      );
      return match || SAMPLE_ASHA_WORKERS[0];
    },
    [state.linkedAshaOverrides],
  );

  const getEffectiveDoctors = useCallback(
    (patient: UnifiedPatient): DoctorProfile[] => {
      const override = state.linkedDoctorOverrides[patient.id];
      if (override) {
        return [override, ...SAMPLE_DOCTORS.filter((d) => d.id !== override.id)];
      }
      return SAMPLE_DOCTORS;
    },
    [state.linkedDoctorOverrides],
  );

  const setPatientLang = useCallback((lang: AppLanguage) => {
    setState((prev) => ({ ...prev, patientLang: lang }));
  }, []);

  const setWaterReminders = useCallback((next: WaterReminderSettings) => {
    setState((prev) => ({ ...prev, waterReminders: next }));
  }, []);

  const upsertNutritionForDate = useCallback(
    (patientId: string, updated: NutritionLog) => {
      const targetDate = updated.date || getLocalIsoDate(new Date());
      const stamped: NutritionLog = {
        ...updated,
        id: updated.id || `nut_${patientId}_${targetDate}`,
        patientId,
        date: targetDate,
        synced: isOnline,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => {
        const patient = prev.patients.find((p) => p.id === patientId) || prev.patients[0];
        const exists = prev.nutritionLogs.some(
          (n) => n.patientId === patientId && n.date === targetDate,
        );
        const nextLogs = exists
          ? prev.nutritionLogs.map((n) =>
              n.patientId === patientId && n.date === targetDate ? stamped : n,
            )
          : [...prev.nutritionLogs, stamped];

        const patientLogs = nextLogs.filter((n) => n.patientId === patientId);
        const autoGapFlag = detectConsistentNutritionGap(
          patientLogs,
          patient.pregnancyWeek,
          patient.stage,
          patientId,
        );
        const hasAutoFlagAlready =
          autoGapFlag && prev.riskFlags.some((f) => f.id === autoGapFlag.id);

        return {
          ...prev,
          nutritionLogs: nextLogs,
          riskFlags:
            autoGapFlag && !hasAutoFlagAlready
              ? [autoGapFlag, ...prev.riskFlags]
              : prev.riskFlags,
        };
      });

      syncFormSubmissionToBackend({
        formType: 'nutrition_log',
        patientId,
        submittedByRole: 'patient',
        summary: `Nutrition log (${targetDate}): water ${stamped.waterGlasses} glasses, fruits ${stamped.fruits}, greens ${stamped.greens}, protein ${stamped.protein}`,
        payload: { ...stamped },
      });
    },
    [isOnline, syncFormSubmissionToBackend],
  );

  const quickAddWater = useCallback(
    (patientId: string) => {
      const todayIso = getLocalIsoDate(new Date());
      const existing =
        state.nutritionLogs.find(
          (n) => n.patientId === patientId && n.date === todayIso,
        ) || createEmptyTodayNutrition(patientId, todayIso, isOnline);
      upsertNutritionForDate(patientId, {
        ...existing,
        date: todayIso,
        waterGlasses: Math.min(12, existing.waterGlasses + 1),
      });
    },
    [state.nutritionLogs, isOnline, upsertNutritionForDate],
  );

  const saveDailyCheckIn = useCallback(
    (
      patientId: string,
      mood: MoodCheckIn,
      nutrition: NutritionLog,
      selfReportedFlag?: RiskFlag,
    ) => {
      const todayIso = getLocalIsoDate(new Date());
      const moodDate = mood.date || todayIso;
      const nutDate = nutrition.date || todayIso;
      const stampedMood: MoodCheckIn = {
        ...mood,
        patientId,
        date: moodDate,
      };
      const stampedNutrition: NutritionLog = {
        ...nutrition,
        id: nutrition.id || `nut_${patientId}_${nutDate}`,
        patientId,
        date: nutDate,
        synced: isOnline,
        updatedAt: new Date().toISOString(),
      };

      setState((prev) => {
        const patient = prev.patients.find((p) => p.id === patientId) || prev.patients[0];
        const nextMoods = [
          ...prev.moodLogs.filter(
            (m) => !(m.patientId === patientId && m.date === stampedMood.date),
          ),
          stampedMood,
        ];
        const nextNutrition = [
          ...prev.nutritionLogs.filter(
            (n) => !(n.patientId === patientId && n.date === stampedNutrition.date),
          ),
          stampedNutrition,
        ];

        const patientLogs = nextNutrition.filter((n) => n.patientId === patientId);
        const autoGapFlag = detectConsistentNutritionGap(
          patientLogs,
          patient.pregnancyWeek,
          patient.stage,
          patientId,
        );

        let nextFlags = selfReportedFlag
          ? [selfReportedFlag, ...prev.riskFlags]
          : prev.riskFlags;
        if (autoGapFlag && !nextFlags.some((f) => f.id === autoGapFlag.id)) {
          nextFlags = [autoGapFlag, ...nextFlags];
        }

        const isSadOrDistressed =
          stampedMood.flaggedForFollowup ||
          stampedMood.moodEmoji === '😢' ||
          stampedMood.moodEmoji === '😟';

        let nextNotifications = prev.notifications;
        const nextPatients = prev.patients.map((p) => {
          if (p.id !== patientId) return p;
          const shouldElevate = isSadOrDistressed || Boolean(selfReportedFlag);
          const extraFollowUp: PendingFollowUpTask | null = shouldElevate
            ? {
                id: `pf-checkin-${Date.now()}`,
                title: selfReportedFlag
                  ? `Patient portal check-in: ${selfReportedFlag.summaryForAsha}`
                  : `Patient logged ${stampedMood.moodEmoji} mood check-in (${moodDate}) — supportive check-in advised`,
                category: 'Mental Wellness',
                dueDate: todayIso,
                priority: stampedMood.flaggedForFollowup ? 'urgent' : 'follow_up',
                completed: false,
              }
            : null;
          return {
            ...p,
            followUpPriority: stampedMood.flaggedForFollowup
              ? ('urgent' as const)
              : shouldElevate && p.followUpPriority === 'routine'
                ? ('follow_up' as const)
                : p.followUpPriority,
            updatedAt: new Date().toISOString(),
            pendingFollowUps: extraFollowUp
              ? [extraFollowUp, ...p.pendingFollowUps]
              : p.pendingFollowUps,
          };
        });

        if (isSadOrDistressed || selfReportedFlag) {
          nextNotifications = [
            {
              id: `not-mood-${Date.now()}`,
              title: `Patient Mood Check-in · ${patient.householdCode}`,
              message: selfReportedFlag
                ? selfReportedFlag.summaryForAsha
                : `${patient.fullName} logged ${stampedMood.moodEmoji} in the Pregnancy Portal check-in.`,
              timestamp: `${todayIso} Now`,
              category: stampedMood.flaggedForFollowup ? 'Safety Alert' : 'Urgent Visit',
              read: false,
              targetView: 'patient',
              targetPatientId: patientId,
            },
            ...prev.notifications,
          ];
        }

        return {
          ...prev,
          patients: nextPatients,
          moodLogs: nextMoods,
          nutritionLogs: nextNutrition,
          riskFlags: nextFlags,
          notifications: nextNotifications,
        };
      });

      syncFormSubmissionToBackend({
        formType: 'daily_checkin',
        patientId,
        submittedByRole: 'patient',
        summary: `Daily check-in (${moodDate}): mood ${stampedMood.moodEmoji}, flagged=${Boolean(stampedMood.flaggedForFollowup)}`,
        payload: {
          mood: stampedMood,
          nutrition: stampedNutrition,
          selfReportedFlag: selfReportedFlag ?? null,
        },
      });
    },
    [isOnline, syncFormSubmissionToBackend],
  );

  const savePatientProfile = useCallback((updatedPatient: UnifiedPatient) => {
    const isPostpartum = updatedPatient.stage === 'postpartum';
    const week = Math.max(1, Math.min(42, updatedPatient.pregnancyWeek));
    const derived = deriveStageFromWeek(week, isPostpartum);
    const fullName = (updatedPatient.name || updatedPatient.fullName || '').trim();
    const firstName = fullName.split(/\s+/)[0] || updatedPatient.firstName;
    const syncedPatient: UnifiedPatient = {
      ...updatedPatient,
      name: fullName,
      fullName,
      firstName,
      trimester: derived.trimester,
      stage: derived.stage,
      pregnancyStage: derived.pregnancyStageLabel,
      phase: isPostpartum ? 'Postpartum' : 'Antenatal',
      gestationWeeksOrPostpartumDays: isPostpartum
        ? Math.max(1, week * 7)
        : week,
      eddOrNextMilestoneDate: updatedPatient.dueDate,
      updatedAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) => (p.id === syncedPatient.id ? syncedPatient : p)),
      mealPlanningByPatient: {
        ...prev.mealPlanningByPatient,
        [syncedPatient.id]: buildMealPlanningState(
          syncedPatient,
          new Date(),
          prev.patientLang,
          prev.mealPlanningByPatient[syncedPatient.id],
        ),
      },
    }));

    // Keep Baby Tracker server profile & form log synced in Supabase
    syncFormSubmissionToBackend({
      formType: 'patient_profile',
      patientId: syncedPatient.id,
      patientName: syncedPatient.fullName,
      submittedByRole: 'patient',
      summary: `Profile updated: ${syncedPatient.fullName} (${syncedPatient.pregnancyStage})`,
      payload: {
        name: syncedPatient.fullName,
        age: syncedPatient.age,
        phone: syncedPatient.phone,
        village: syncedPatient.village,
        stage: syncedPatient.stage,
        pregnancyWeek: syncedPatient.pregnancyWeek,
        dueDate: syncedPatient.dueDate,
      },
    });

    void (async () => {
      try {
        await fetch('/api/profile', {
          method: 'PUT',
          headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            patientId: syncedPatient.id,
            motherName: syncedPatient.fullName,
            gestationalWeeks: Math.max(4, Math.min(42, week)),
            gestationalDays: syncedPatient.gestationalDays ?? 0,
            dueDate: syncedPatient.dueDate,
          }),
        });
      } catch {
        // non-fatal if offline
      }
    })();
  }, [syncFormSubmissionToBackend]);

  const updateGestationalProgress = useCallback(
    async (patientId: string, weeks: number, days: number, dueDate: string) => {
      const clampedWeeks = Math.max(4, Math.min(42, Math.round(weeks)));
      const clampedDays = Math.max(0, Math.min(6, Math.round(days)));
      const derived = deriveStageFromWeek(clampedWeeks, false);
      const nowIso = new Date().toISOString();

      let targetName = 'Kavita Sharma';
      setState((prev) => {
        const nextPatients = prev.patients.map((p) => {
          if (p.id !== patientId) return p;
          targetName = p.fullName;
          return {
            ...p,
            pregnancyWeek: clampedWeeks,
            gestationalDays: clampedDays,
            gestationWeeksOrPostpartumDays: clampedWeeks,
            dueDate,
            eddOrNextMilestoneDate: dueDate,
            trimester: derived.trimester,
            stage: derived.stage,
            phase: 'Antenatal' as const,
            pregnancyStage: `${clampedWeeks}w ${clampedDays}d · ${derived.trimester === 1 ? '1st' : derived.trimester === 2 ? '2nd' : '3rd'} Trimester`,
            updatedAt: nowIso,
          };
        });
        const updatedP = nextPatients.find((p) => p.id === patientId);
        return {
          ...prev,
          patients: nextPatients,
          mealPlanningByPatient: updatedP
            ? {
                ...prev.mealPlanningByPatient,
                [patientId]: buildMealPlanningState(
                  updatedP,
                  new Date(),
                  prev.patientLang,
                  prev.mealPlanningByPatient[patientId],
                ),
              }
            : prev.mealPlanningByPatient,
        };
      });

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          patientId,
          motherName: targetName,
          gestationalWeeks: clampedWeeks,
          gestationalDays: clampedDays,
          dueDate,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Unable to save gestational progress.');
      }
    },
    [],
  );

  const markMealEaten = useCallback(
    (patientId: string, slot: MealSlot, recipe: RecipeItem) => {
      const todayIso = getLocalIsoDate(new Date());
      setState((prev) => {
        const patient = prev.patients.find((p) => p.id === patientId) || prev.patients[0];
        const currentPlanState = buildMealPlanningState(
          patient,
          new Date(),
          prev.patientLang,
          prev.mealPlanningByPatient[patientId],
        );
        if (currentPlanState.dailyMealPlan.eaten.includes(slot)) {
          return prev;
        }
        const nextEaten: MealSlot[] = [...currentPlanState.dailyMealPlan.eaten, slot];
        const existingLog =
          prev.nutritionLogs.find((n) => n.patientId === patientId && n.date === todayIso) ||
          createEmptyTodayNutrition(patientId, todayIso, isOnline);
        const impact = recipe.nutritionImpact;
        const updatedLog: NutritionLog = {
          ...existingLog,
          patientId,
          date: todayIso,
          fruits: existingLog.fruits + (impact.fruits || 0),
          greens: existingLog.greens + (impact.greens || 0),
          protein: existingLog.protein + (impact.protein || 0),
          grains: existingLog.grains + (impact.grains || 0),
          dairy: existingLog.dairy + (impact.dairy || 0),
          nuts: existingLog.nuts + (impact.nuts || 0),
          synced: isOnline,
          updatedAt: new Date().toISOString(),
        };
        const hasLog = prev.nutritionLogs.some(
          (n) => n.patientId === patientId && n.date === todayIso,
        );
        const nextLogs = hasLog
          ? prev.nutritionLogs.map((n) =>
              n.patientId === patientId && n.date === todayIso ? updatedLog : n,
            )
          : [...prev.nutritionLogs, updatedLog];

        return {
          ...prev,
          nutritionLogs: nextLogs,
          mealPlanningByPatient: {
            ...prev.mealPlanningByPatient,
            [patientId]: {
              ...currentPlanState,
              dailyMealPlan: {
                ...currentPlanState.dailyMealPlan,
                eaten: nextEaten,
              },
            },
          },
        };
      });
    },
    [isOnline],
  );

  const swapSlotRecipe = useCallback(
    (patientId: string, slot: MealSlot, recipeId: string) => {
      setState((prev) => {
        const patient = prev.patients.find((p) => p.id === patientId) || prev.patients[0];
        const currentPlanState = buildMealPlanningState(
          patient,
          new Date(),
          prev.patientLang,
          prev.mealPlanningByPatient[patientId],
        );
        return {
          ...prev,
          mealPlanningByPatient: {
            ...prev.mealPlanningByPatient,
            [patientId]: {
              ...currentPlanState,
              dailyMealPlan: {
                ...currentPlanState.dailyMealPlan,
                [slot]: recipeId,
                eaten: currentPlanState.dailyMealPlan.eaten.filter((s) => s !== slot),
              },
            },
          },
        };
      });
    },
    [],
  );

  const regenerateMealPlan = useCallback((patientId: string) => {
    const todayIso = getLocalIsoDate(new Date());
    setState((prev) => {
      const patient = prev.patients.find((p) => p.id === patientId) || prev.patients[0];
      const currentPlanState = buildMealPlanningState(
        patient,
        new Date(),
        prev.patientLang,
        prev.mealPlanningByPatient[patientId],
      );
      const nextSeed = (currentPlanState.dailyMealPlan.variationSeed || 0) + 1;
      const freshPlan = generateDailyMealPlan(
        todayIso,
        patient.pregnancyWeek,
        patient.trimester,
        patient.allergies || [],
        patient.dietaryRestrictions || [],
        nextSeed,
      );
      return {
        ...prev,
        mealPlanningByPatient: {
          ...prev.mealPlanningByPatient,
          [patientId]: {
            ...currentPlanState,
            dailyMealPlan: freshPlan,
          },
        },
      };
    });
  }, []);

  const updateDietaryPreferences = useCallback(
    (
      patientId: string,
      allergies: AllergyType[],
      dietaryRestrictions: DietaryPreference[],
    ) => {
      setState((prev) => {
        const nextPatients = prev.patients.map((p) =>
          p.id === patientId
            ? { ...p, allergies, dietaryRestrictions, updatedAt: new Date().toISOString() }
            : p,
        );
        const updatedP = nextPatients.find((p) => p.id === patientId) || prev.patients[0];
        return {
          ...prev,
          patients: nextPatients,
          mealPlanningByPatient: {
            ...prev.mealPlanningByPatient,
            [patientId]: buildMealPlanningState(
              updatedP,
              new Date(),
              prev.patientLang,
              prev.mealPlanningByPatient[patientId],
            ),
          },
        };
      });

      syncFormSubmissionToBackend({
        formType: 'dietary_preferences',
        patientId,
        submittedByRole: 'patient',
        summary: `Dietary preferences updated (${allergies.length} allergies, ${dietaryRestrictions.length} restrictions)`,
        payload: { allergies, dietaryRestrictions },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const bookAppointment = useCallback(
    (appt: Appointment) => {
      const todayIso = getLocalIsoDate(new Date());
      setState((prev) => {
        const patient = prev.patients.find((p) => p.id === appt.patientId);
        return {
          ...prev,
          appointments: [appt, ...prev.appointments],
          notifications: [
            {
              id: `not-appt-${Date.now()}`,
              title: `New Clinic Appointment · ${patient?.householdCode || 'Patient'}`,
              message: `${patient?.fullName || 'Patient'} booked a ${appt.type} on ${appt.date} at ${appt.time}.`,
              timestamp: `${todayIso} Now`,
              category: 'Urgent Visit',
              read: false,
              targetView: 'patient',
              targetPatientId: appt.patientId,
            },
            ...prev.notifications,
          ],
        };
      });

      syncAppointmentToBackend('POST', appt);
    },
    [syncAppointmentToBackend],
  );

  const updateAppointment = useCallback(
    (updated: Appointment) => {
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) => (a.id === updated.id ? updated : a)),
      }));

      syncAppointmentToBackend('PUT', updated);
    },
    [syncAppointmentToBackend],
  );

  const setLinkedAshaDetails = useCallback(
    (patientId: string, nextAsha: AshaWorker, nextDoctor: DoctorProfile | null) => {
      setState((prev) => ({
        ...prev,
        linkedAshaOverrides: { ...prev.linkedAshaOverrides, [patientId]: nextAsha },
        linkedDoctorOverrides: { ...prev.linkedDoctorOverrides, [patientId]: nextDoctor },
        patients: prev.patients.map((p) =>
          p.id === patientId
            ? {
                ...p,
                linkedAshaId: nextAsha.id,
                assignedAshaId: nextAsha.id,
                assignedAshaName: nextAsha.name,
                linkedDoctorId: nextDoctor ? nextDoctor.id : p.linkedDoctorId,
              }
            : p,
        ),
      }));

      syncFormSubmissionToBackend({
        formType: 'asha_link',
        patientId,
        submittedByRole: 'patient',
        summary: `Linked ASHA ${nextAsha.name}${nextDoctor ? ` & Doctor ${nextDoctor.name}` : ''}`,
        payload: { asha: nextAsha, doctor: nextDoctor },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const clearLinkedAshaDetails = useCallback((patientId: string) => {
    setState((prev) => ({
      ...prev,
      linkedAshaOverrides: { ...prev.linkedAshaOverrides, [patientId]: null },
      linkedDoctorOverrides: { ...prev.linkedDoctorOverrides, [patientId]: null },
    }));
  }, []);

  const createVisitRequest = useCallback((req: VisitRequest) => {
    const todayIso = getLocalIsoDate(new Date());
    setState((prev) => {
      const patient = prev.patients.find((p) => p.id === req.patientId);
      const slotDate =
        req.preferredSlot === 'today_evening'
          ? todayIso
          : DEMO_TODAY;
      const slotTime =
        req.preferredSlot === 'today_evening'
          ? '17:00'
          : req.preferredSlot === 'tomorrow_morning'
            ? '10:00'
            : '10:30';

      const newScheduled: ScheduledVisit = {
        id: `sv-req-${Date.now()}`,
        patientId: req.patientId,
        householdCode: patient?.householdCode || 'HH-KLP',
        patientAlias: patient?.pseudonym || 'Patient',
        scheduledDate: slotDate,
        scheduledTime: slotTime,
        category: 'Follow-up',
        status: 'Scheduled',
        purpose: `Patient requested ASHA visit (${req.reasonIcon})`,
        patientAvailability: patient?.homeAvailability || 'Morning',
        villageCluster: patient?.villageCluster || 'Central Kalyanpur',
        distanceKm: patient?.distanceKm ?? 0.8,
        hasReliableLocation: patient?.hasReliableLocation ?? true,
        assignedAshaId: ASHA_PROFILE.id,
        assignedAshaName: ASHA_PROFILE.name,
      };

      return {
        ...prev,
        visitRequests: [req, ...prev.visitRequests],
        scheduledVisits: [newScheduled, ...prev.scheduledVisits],
        notifications: [
          {
            id: `not-vreq-${Date.now()}`,
            title: `Home Visit Requested · ${patient?.householdCode || 'Patient'}`,
            message: `${patient?.fullName || 'Patient'} requested a home visit (${req.reasonIcon}). Added to Visit Calendar.`,
            timestamp: `${todayIso} Now`,
            category: 'Urgent Visit',
            read: false,
            targetView: 'calendar',
            targetPatientId: req.patientId,
          },
          ...prev.notifications,
        ],
      };
    });

    syncFormSubmissionToBackend({
      formType: 'visit_request',
      patientId: req.patientId,
      submittedByRole: 'patient',
      summary: `Home visit request (${req.preferredSlot}): ${req.reasonIcon}`,
      payload: { ...req },
    });
  }, [syncFormSubmissionToBackend]);

  const sendVoiceMessage = useCallback(
    (msg: VoiceMessage) => {
      const todayIso = getLocalIsoDate(new Date());
      setState((prev) => {
        const patient = prev.patients.find((p) => p.id === msg.patientId);
        return {
          ...prev,
          voiceMessages: [...prev.voiceMessages, msg],
          notifications: [
            {
              id: `not-voice-${Date.now()}`,
              title: `Voice Note from ${patient?.householdCode || 'Patient'}`,
              message: `${patient?.fullName || 'Patient'} sent a ${msg.durationSeconds}s voice message (${msg.topicLabel}).`,
              timestamp: `${todayIso} Now`,
              category: 'Sync',
              read: false,
              targetView: 'patient',
              targetPatientId: msg.patientId,
            },
            ...prev.notifications,
          ],
        };
      });

      syncFormSubmissionToBackend({
        formType: 'voice_message',
        patientId: msg.patientId,
        submittedByRole: 'patient',
        summary: `Voice note (${msg.durationSeconds}s): ${msg.topicLabel}`,
        payload: { ...msg },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const addPhysioSession = useCallback(
    (session: SessionReportData) => {
      setState((prev) => ({
        ...prev,
        physioSessions: [session, ...prev.physioSessions].slice(0, 30),
      }));

      syncFormSubmissionToBackend({
        formType: 'physio_session',
        patientId: session.patientId ?? null,
        patientName: session.userName ?? null,
        submittedByRole: 'patient',
        summary: `Physio session: ${session.exerciseName} (${session.stage})`,
        payload: { ...session },
      });
    },
    [syncFormSubmissionToBackend],
  );

  // ---------------- ASHA Portal Actions ----------------

  const updateSettings = useCallback((patch: Partial<PortalSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const registerPatient = useCallback(
    (newPatient: UnifiedPatient): { offline: boolean } => {
      if (isOnline) {
        setState((prev) => ({
          ...prev,
          patients: [newPatient, ...prev.patients],
        }));
        syncFormSubmissionToBackend({
          formType: 'patient_registration',
          patientId: newPatient.id,
          patientName: newPatient.fullName,
          submittedByRole: 'asha',
          summary: `Registered patient ${newPatient.fullName} (${newPatient.householdCode})`,
          payload: { ...newPatient },
        });
        return { offline: false };
      }
      const draft: OfflineDraft = {
        id: `draft-reg-${Date.now()}`,
        idempotencyKey: `reg-${newPatient.householdCode}-${Date.now()}`,
        kind: 'patient_registration',
        patientId: newPatient.id,
        householdCode: newPatient.householdCode,
        summary: `Offline patient registration: ${newPatient.pseudonym}`,
        baseUpdatedAt: newPatient.updatedAt,
        createdAt: new Date().toISOString(),
        status: 'queued',
        payload: { patient: newPatient },
      };
      setState((prev) => ({
        ...prev,
        patients: [newPatient, ...prev.patients],
        offlineDrafts: [draft, ...prev.offlineDrafts],
      }));
      return { offline: true };
    },
    [isOnline, syncFormSubmissionToBackend],
  );

  const saveChecklistVisit = useCallback(
    ({
      patientId,
      scheduledVisitId,
      visitRecord,
      nextScheduledVisit,
      saveAsOfflineDraft,
      createFollowUpReferral,
    }: {
      patientId: string;
      scheduledVisitId?: string;
      visitRecord: VisitRecord;
      nextScheduledVisit: string;
      saveAsOfflineDraft: boolean;
      createFollowUpReferral?: boolean;
    }) => {
      setState((prev) => {
        const targetPatient = prev.patients.find((p) => p.id === patientId);
        if (!targetPatient) return prev;
        const nowIso = new Date().toISOString();

        let nextDrafts = prev.offlineDrafts;
        let nextLastSync = prev.lastSuccessfulSyncAt;
        let nextPatients = prev.patients;

        if (saveAsOfflineDraft) {
          const draft: OfflineDraft = {
            id: `draft-chk-${Date.now()}`,
            idempotencyKey: `chk-${visitRecord.id}`,
            kind: 'checklist_completion',
            patientId,
            householdCode: targetPatient.householdCode,
            summary: `Offline visit checklist: ${visitRecord.type} · ${visitRecord.notes.slice(0, 50)}`,
            baseUpdatedAt: targetPatient.updatedAt,
            createdAt: nowIso,
            status: 'queued',
            payload: { visitRecord, nextScheduledVisit },
          };
          nextDrafts = [draft, ...prev.offlineDrafts];
          nextPatients = prev.patients.map((p) =>
            p.id === patientId
              ? { ...p, visitHistory: [visitRecord, ...p.visitHistory] }
              : p,
          );
        } else {
          nextLastSync = nowIso;
          nextPatients = prev.patients.map((p) =>
            p.id === patientId
              ? {
                  ...p,
                  lastVisitDate: visitRecord.date,
                  nextScheduledVisit,
                  adminStatus: createFollowUpReferral ? 'referral_pending' : 'on_track',
                  updatedAt: nowIso,
                  visitHistory: [visitRecord, ...p.visitHistory],
                }
              : p,
          );
        }

        const nextScheduledVisits = scheduledVisitId
          ? prev.scheduledVisits.map((v) =>
              v.id === scheduledVisitId ? { ...v, status: 'Completed' as const } : v,
            )
          : prev.scheduledVisits;

        let nextEscalations = prev.escalations;
        if (createFollowUpReferral) {
          const newEsc: EscalationRecord = {
            id: `esc-${Date.now()}`,
            patientId: targetPatient.id,
            householdCode: targetPatient.householdCode,
            patientAlias: targetPatient.pseudonym,
            reason: `Flagged during ASHA home visit checklist (${visitRecord.type})`,
            referralDate: DEMO_TODAY,
            priority: 'High',
            facility: 'PHC Kalyanpur · Antenatal High-Risk Clinic',
            responsibleClinician: 'Dr. Ananya Rao (PHC Medical Officer)',
            status: 'Pending',
            followUpNotes: visitRecord.notes,
            history: [
              {
                id: `eh-${Date.now()}`,
                date: `${DEMO_TODAY} Created`,
                status: 'Pending',
                note: visitRecord.notes,
                actor: `${ASHA_PROFILE.name} (ASHA)`,
              },
            ],
          };
          nextEscalations = [newEsc, ...prev.escalations];
        }

        return {
          ...prev,
          patients: nextPatients,
          offlineDrafts: nextDrafts,
          scheduledVisits: nextScheduledVisits,
          escalations: nextEscalations,
          lastSuccessfulSyncAt: nextLastSync,
        };
      });

      syncFormSubmissionToBackend({
        formType: 'visit_checklist',
        patientId,
        submittedByRole: 'asha',
        summary: `Visit checklist (${visitRecord.type}) · next visit ${nextScheduledVisit}`,
        payload: {
          scheduledVisitId: scheduledVisitId ?? null,
          visitRecord,
          nextScheduledVisit,
          createFollowUpReferral: Boolean(createFollowUpReferral),
        },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const saveFollowUp = useCallback(
    ({
      patientId,
      task,
      saveAsOfflineDraft,
    }: {
      patientId: string;
      task: PendingFollowUpTask;
      saveAsOfflineDraft: boolean;
    }) => {
      setState((prev) => {
        const targetPatient = prev.patients.find((p) => p.id === patientId);
        if (!targetPatient) return prev;
        const nowIso = new Date().toISOString();

        if (saveAsOfflineDraft) {
          const draft: OfflineDraft = {
            id: `draft-fu-${Date.now()}`,
            idempotencyKey: `fu-${task.id}`,
            kind: 'followup_task',
            patientId,
            householdCode: targetPatient.householdCode,
            summary: `Offline follow-up task: ${task.title.slice(0, 60)}`,
            baseUpdatedAt: targetPatient.updatedAt,
            createdAt: nowIso,
            status: 'queued',
            payload: { followUpTask: task },
          };
          return {
            ...prev,
            offlineDrafts: [draft, ...prev.offlineDrafts],
            patients: prev.patients.map((p) =>
              p.id === patientId
                ? { ...p, pendingFollowUps: [task, ...p.pendingFollowUps] }
                : p,
            ),
          };
        }

        return {
          ...prev,
          lastSuccessfulSyncAt: nowIso,
          patients: prev.patients.map((p) =>
            p.id === patientId
              ? {
                  ...p,
                  updatedAt: nowIso,
                  pendingFollowUps: [task, ...p.pendingFollowUps],
                }
              : p,
          ),
        };
      });

      syncFormSubmissionToBackend({
        formType: 'follow_up_task',
        patientId,
        submittedByRole: 'asha',
        summary: `Follow-up task (${task.priority}): ${task.title}`,
        payload: { ...task },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const updatePatient = useCallback(
    (patientId: string, patch: Partial<UnifiedPatient>): { offline: boolean } => {
      if (!isOnline) {
        setState((prev) => {
          const target = prev.patients.find((p) => p.id === patientId);
          if (!target) return prev;
          const draft: OfflineDraft = {
            id: `draft-upd-${Date.now()}`,
            idempotencyKey: `upd-${patientId}-${Date.now()}`,
            kind: 'patient_update',
            patientId,
            householdCode: target.householdCode,
            summary: `Offline profile update for ${target.householdCode}`,
            baseUpdatedAt: target.updatedAt,
            createdAt: new Date().toISOString(),
            status: 'queued',
            payload: patch as Record<string, unknown>,
          };
          return {
            ...prev,
            offlineDrafts: [draft, ...prev.offlineDrafts],
            patients: prev.patients.map((p) =>
              p.id === patientId ? { ...p, ...patch } : p,
            ),
          };
        });
        return { offline: true };
      }

      setState((prev) => ({
        ...prev,
        patients: prev.patients.map((p) =>
          p.id === patientId
            ? { ...p, ...patch, updatedAt: new Date().toISOString() }
            : p,
        ),
      }));

      syncFormSubmissionToBackend({
        formType: 'patient_update',
        patientId,
        submittedByRole: 'asha',
        summary: `Updated patient profile fields (${Object.keys(patch).join(', ')})`,
        payload: patch as Record<string, unknown>,
      });
      return { offline: false };
    },
    [isOnline, syncFormSubmissionToBackend],
  );

  const toggleFollowUp = useCallback((patientId: string, followUpId: string) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) =>
        p.id === patientId
          ? {
              ...p,
              pendingFollowUps: p.pendingFollowUps.map((tItem) =>
                tItem.id === followUpId ? { ...tItem, completed: !tItem.completed } : tItem,
              ),
              updatedAt: new Date().toISOString(),
            }
          : p,
      ),
    }));
  }, []);

  const resolveRiskFlag = useCallback((flagId: string) => {
    setState((prev) => ({
      ...prev,
      riskFlags: prev.riskFlags.map((f) =>
        f.id === flagId ? { ...f, resolved: true } : f,
      ),
    }));
  }, []);

  const completeEpds = useCallback(
    ({
      patientId,
      screening,
      newFollowUpTask,
      escalationToCreate,
    }: {
      patientId: string;
      screening: EpdsScreeningRecord;
      newFollowUpTask: PendingFollowUpTask;
      escalationToCreate?: Omit<EscalationRecord, 'id' | 'history'>;
    }): string | undefined => {
      const createdEscId = escalationToCreate ? `esc-${Date.now()}` : undefined;
      setState((prev) => {
        let nextEscalations = prev.escalations;
        let nextNotifications = prev.notifications;

        if (escalationToCreate && createdEscId) {
          const newEsc: EscalationRecord = {
            ...escalationToCreate,
            responsibleClinician:
              escalationToCreate.responsibleClinician ||
              'Tele-MANAS / PHC Medical Officer',
            id: createdEscId,
            history: [
              {
                id: `eh-${Date.now()}`,
                date: `${DEMO_TODAY} 10:00`,
                status: 'Pending',
                note: escalationToCreate.followUpNotes,
                actor: `${ASHA_PROFILE.name} (ASHA)`,
              },
            ],
          };
          nextEscalations = [newEsc, ...prev.escalations];

          if (screening.safetyAlertTriggered) {
            const alertNotif: PortalNotification = {
              id: `not-${Date.now()}`,
              title: `EPDS Q10 Safety Alert · ${escalationToCreate.householdCode}`,
              message: `Immediate escalation created for ${escalationToCreate.facility}. Follow up within 24 hours.`,
              timestamp: `${DEMO_TODAY} Now`,
              category: 'Safety Alert',
              read: false,
              targetView: 'escalations',
              targetPatientId: patientId,
            };
            nextNotifications = [alertNotif, ...prev.notifications];
          }
        }

        const finalScreening: EpdsScreeningRecord = {
          ...screening,
          referralCreatedId: createdEscId,
        };

        const nextPatients = prev.patients.map((p) => {
          if (p.id !== patientId) return p;
          const nextPriority =
            screening.safetyAlertTriggered || screening.totalScore >= 13
              ? ('urgent' as const)
              : screening.totalScore >= 10 && p.followUpPriority === 'routine'
                ? ('follow_up' as const)
                : p.followUpPriority;
          return {
            ...p,
            followUpPriority: nextPriority,
            adminStatus: createdEscId ? ('referral_pending' as const) : p.adminStatus,
            updatedAt: new Date().toISOString(),
            epdsHistory: [finalScreening, ...p.epdsHistory],
            pendingFollowUps: [newFollowUpTask, ...p.pendingFollowUps],
          };
        });

        let nextRiskFlags = prev.riskFlags;
        if (screening.totalScore >= 10 || screening.safetyAlertTriggered) {
          nextRiskFlags = [
            {
              id: `flag-epds-${Date.now()}`,
              patientId,
              createdAt: screening.date,
              source: 'asha_observation',
              severity: screening.safetyAlertTriggered || screening.totalScore >= 13 ? 'high' : 'moderate',
              category: 'emotional',
              summaryForAsha: `EPDS screening ${screening.totalScore}/30 (${screening.riskTier.replace('_', ' ')}).`,
              gentleNudgeForMother:
                'Sunita Didi is here to listen and support you. Take gentle rest and stay connected with your family.',
              resolved: false,
            },
            ...prev.riskFlags,
          ];
        }

        return {
          ...prev,
          patients: nextPatients,
          escalations: nextEscalations,
          notifications: nextNotifications,
          riskFlags: nextRiskFlags,
        };
      });

      syncFormSubmissionToBackend({
        formType: 'epds_screening',
        patientId,
        submittedByRole: 'asha',
        summary: `EPDS screening score ${screening.totalScore}/30 (${screening.riskTier})`,
        payload: {
          screening,
          newFollowUpTask,
          escalationCreatedId: createdEscId ?? null,
        },
      });
      return createdEscId;
    },
    [syncFormSubmissionToBackend],
  );

  const completeHomeTask = useCallback(
    ({
      sourceKind,
      sourceId,
      patientId,
    }: {
      sourceKind: 'scheduled_visit' | 'followup_task';
      sourceId: string;
      patientId: string;
    }) => {
      if (sourceKind === 'scheduled_visit') {
        setState((prev) => ({
          ...prev,
          scheduledVisits: prev.scheduledVisits.map((v) =>
            v.id === sourceId ? { ...v, status: 'Completed' } : v,
          ),
          patients: prev.patients.map((p) =>
            p.id === patientId
              ? { ...p, lastVisitDate: DEMO_TODAY, adminStatus: 'on_track' }
              : p,
          ),
        }));
      } else {
        toggleFollowUp(patientId, sourceId);
      }
    },
    [toggleFollowUp],
  );

  const recordBenefitDistribution = useCallback(
    (record: BenefitDistributionRecord, saveAsOfflineDraft: boolean) => {
      setState((prev) => {
        if (saveAsOfflineDraft) {
          const targetPatient = prev.patients.find((p) => p.id === record.patientId);
          const draft: OfflineDraft = {
            id: `draft-ben-${Date.now()}`,
            idempotencyKey: record.id,
            kind: 'benefit_distribution',
            patientId: record.patientId,
            householdCode: record.householdCode,
            summary: `Offline benefit entry: ${record.itemNameEn} (${record.receivedQuantity}/${record.eligibleQuantity})`,
            baseUpdatedAt: targetPatient?.updatedAt || new Date().toISOString(),
            createdAt: new Date().toISOString(),
            status: 'queued',
            payload: { distributionRecord: record },
          };
          return {
            ...prev,
            benefitDistributions: [record, ...prev.benefitDistributions],
            offlineDrafts: [draft, ...prev.offlineDrafts],
          };
        }
        return {
          ...prev,
          benefitDistributions: [record, ...prev.benefitDistributions],
          lastSuccessfulSyncAt: new Date().toISOString(),
        };
      });

      syncFormSubmissionToBackend({
        formType: 'benefit_distribution',
        patientId: record.patientId,
        submittedByRole: 'asha',
        summary: `Benefit recorded: ${record.itemNameEn} (${record.receivedQuantity}/${record.eligibleQuantity})`,
        payload: { ...record },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const correctBenefitDistribution = useCallback(
    (updatedRecord: BenefitDistributionRecord) => {
      setState((prev) => ({
        ...prev,
        benefitDistributions: prev.benefitDistributions.map((b) =>
          b.id === updatedRecord.id ? updatedRecord : b,
        ),
      }));

      syncFormSubmissionToBackend({
        formType: 'benefit_distribution',
        patientId: updatedRecord.patientId,
        submittedByRole: 'asha',
        summary: `Benefit updated: ${updatedRecord.itemNameEn} (${updatedRecord.status})`,
        payload: { ...updatedRecord },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const approveScheduleSuggestion = useCallback((visitId: string) => {
    setState((prev) => ({
      ...prev,
      scheduledVisits: approveSuggestedReschedule(
        prev.scheduledVisits,
        visitId,
        prev.patients,
        DEMO_TODAY,
      ),
    }));
  }, []);

  const dismissScheduleSuggestion = useCallback((visitId: string) => {
    setState((prev) => ({
      ...prev,
      scheduledVisits: dismissSuggestedReschedule(prev.scheduledVisits, visitId),
    }));
  }, []);

  const applyVisitOrder = useCallback((orderedIds: string[]) => {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
    setState((prev) => ({
      ...prev,
      scheduledVisits: prev.scheduledVisits.map((v) =>
        orderMap.has(v.id) ? { ...v, visitOrderIndex: orderMap.get(v.id) } : v,
      ),
    }));
  }, []);

  const updateVisitStatus = useCallback(
    (visitId: string, status: ScheduledVisit['status']) => {
      setState((prev) => {
        const target = prev.scheduledVisits.find((v) => v.id === visitId);
        const nextVisits = prev.scheduledVisits.map((v) =>
          v.id === visitId ? { ...v, status } : v,
        );
        const nextNotifs =
          status === 'Missed' && target
            ? [
                {
                  id: `not-miss-${Date.now()}`,
                  title: `Missed Visit Marked · ${target.householdCode}`,
                  message: `${target.patientAlias} missed ${target.scheduledDate} visit. Please reschedule.`,
                  timestamp: `${DEMO_TODAY} Now`,
                  category: 'Urgent Visit' as const,
                  read: false,
                  targetView: 'calendar' as const,
                },
                ...prev.notifications,
              ]
            : prev.notifications;
        return {
          ...prev,
          scheduledVisits: nextVisits,
          notifications: nextNotifs,
        };
      });
    },
    [],
  );

  const manualRescheduleVisit = useCallback(
    (visitId: string, newDate: string, newTime: string) => {
      const target = stateRef.current.scheduledVisits.find((v) => v.id === visitId);
      setState((prev) => ({
        ...prev,
        scheduledVisits: prev.scheduledVisits.map((v) =>
          v.id === visitId
            ? {
                ...v,
                scheduledDate: newDate,
                scheduledTime: newTime,
                status: 'Rescheduled',
                suggestedEarlierDate: undefined,
                suggestedEarlierTime: undefined,
                suggestionReason: undefined,
              }
            : v,
        ),
      }));

      syncFormSubmissionToBackend({
        formType: 'scheduled_visit',
        patientId: target?.patientId ?? null,
        submittedByRole: 'asha',
        summary: `Visit rescheduled to ${newDate} at ${newTime}`,
        payload: { visitId, newDate, newTime, action: 'reschedule' },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const scheduleVisit = useCallback(
    (newVisit: ScheduledVisit) => {
      setState((prev) => ({
        ...prev,
        scheduledVisits: [newVisit, ...prev.scheduledVisits],
      }));

      syncFormSubmissionToBackend({
        formType: 'scheduled_visit',
        patientId: newVisit.patientId,
        submittedByRole: 'asha',
        summary: `Visit scheduled (${newVisit.category}) on ${newVisit.scheduledDate} at ${newVisit.scheduledTime}`,
        payload: { ...newVisit },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const editVisit = useCallback(
    (updatedVisit: ScheduledVisit) => {
      setState((prev) => ({
        ...prev,
        scheduledVisits: prev.scheduledVisits.map((v) =>
          v.id === updatedVisit.id ? updatedVisit : v,
        ),
      }));

      syncFormSubmissionToBackend({
        formType: 'scheduled_visit',
        patientId: updatedVisit.patientId,
        submittedByRole: 'asha',
        summary: `Visit updated (${updatedVisit.category}) on ${updatedVisit.scheduledDate} at ${updatedVisit.scheduledTime}`,
        payload: { ...updatedVisit },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const saveVisitNotification = useCallback(
    (visitId: string, notification: VisitNotificationRecord) => {
      setState((prev) => ({
        ...prev,
        scheduledVisits: prev.scheduledVisits.map((v) =>
          v.id === visitId ? { ...v, notification } : v,
        ),
      }));
    },
    [],
  );

  const updateEscalation = useCallback(
    (escalationId: string, nextStatus: EscalationStatus, note: string) => {
      const target = stateRef.current.escalations.find((e) => e.id === escalationId);
      setState((prev) => ({
        ...prev,
        escalations: prev.escalations.map((e) =>
          e.id === escalationId
            ? {
                ...e,
                status: nextStatus,
                followUpNotes: note,
                history: [
                  {
                    id: `eh-${Date.now()}`,
                    date: `${DEMO_TODAY} Updated`,
                    status: nextStatus,
                    note,
                    actor: `${ASHA_PROFILE.name} (ASHA)`,
                  },
                  ...e.history,
                ],
              }
            : e,
        ),
      }));

      syncFormSubmissionToBackend({
        formType: 'escalation_referral',
        patientId: target?.patientId ?? null,
        submittedByRole: 'asha',
        summary: `Escalation ${escalationId} marked ${nextStatus}`,
        payload: { escalationId, nextStatus, note },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const createEscalation = useCallback(
    (payload: Omit<EscalationRecord, 'id' | 'history'>) => {
      const newEsc: EscalationRecord = {
        ...payload,
        id: `esc-${Date.now()}`,
        history: [
          {
            id: `eh-${Date.now()}`,
            date: `${DEMO_TODAY} Created`,
            status: payload.status,
            note: payload.followUpNotes,
            actor: `${ASHA_PROFILE.name} (ASHA)`,
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        escalations: [newEsc, ...prev.escalations],
        patients: prev.patients.map((p) =>
          p.id === payload.patientId ? { ...p, adminStatus: 'referral_pending' } : p,
        ),
      }));

      syncFormSubmissionToBackend({
        formType: 'escalation_referral',
        patientId: payload.patientId,
        submittedByRole: 'asha',
        summary: `Referral created (${payload.priority}) to ${payload.facility}: ${payload.reason}`,
        payload: { ...newEsc },
      });
    },
    [syncFormSubmissionToBackend],
  );

  const syncOfflineQueue = useCallback(
    (simulateFailureForId?: string) => {
      const nowIso = new Date().toISOString();
      let summary = { syncedCount: 0, conflictCount: 0, failedCount: 0 };
      setState((prev) => {
        const outcome = processOfflineSyncQueue(prev.offlineDrafts, prev.patients, {
          isOnline,
          simulateNetworkFailureForId: simulateFailureForId,
          nowIso,
          benefitDistributions: prev.benefitDistributions,
        });
        summary = {
          syncedCount: outcome.syncedDraftIds.length,
          conflictCount: outcome.conflictCount,
          failedCount: outcome.failedCount,
        };
        return {
          ...prev,
          patients: outcome.updatedPatients,
          benefitDistributions: outcome.updatedBenefits,
          offlineDrafts: outcome.updatedDrafts,
          lastSuccessfulSyncAt:
            outcome.syncedDraftIds.length > 0 ? nowIso : prev.lastSuccessfulSyncAt,
        };
      });
      return summary;
    },
    [isOnline],
  );

  const resolveOfflineConflict = useCallback(
    (draftId: string, strategy: ConflictResolutionStrategy) => {
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const draft = prev.offlineDrafts.find((d) => d.id === draftId);
        if (!draft) return prev;
        const updatedPatients = resolveSyncConflict(draft, prev.patients, strategy, nowIso);
        return {
          ...prev,
          patients: updatedPatients,
          offlineDrafts: prev.offlineDrafts.filter((d) => d.id !== draftId),
          lastSuccessfulSyncAt: nowIso,
        };
      });
    },
    [],
  );

  const discardOfflineDraft = useCallback((draftId: string) => {
    setState((prev) => ({
      ...prev,
      offlineDrafts: prev.offlineDrafts.filter((d) => d.id !== draftId),
    }));
  }, []);

  const markNotificationRead = useCallback((notifId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notifId ? { ...n, read: true } : n,
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const resetAllDemoData = useCallback(() => {
    window.localStorage.removeItem(UNIFIED_STORAGE_KEY);
    const now = new Date();
    const todayIso = getLocalIsoDate(now);
    setState({
      patients: INITIAL_PATIENTS,
      moodLogs: INITIAL_MOOD_CHECKINS,
      nutritionLogs: INITIAL_NUTRITION_LOGS,
      riskFlags: INITIAL_RISK_FLAGS,
      appointments: reconcileAppointmentsWithDate(INITIAL_APPOINTMENTS, todayIso),
      visitRequests: INITIAL_VISIT_REQUESTS,
      voiceMessages: INITIAL_VOICE_MESSAGES,
      scheduledVisits: INITIAL_SCHEDULED_VISITS,
      escalations: INITIAL_ESCALATIONS,
      benefitDistributions: INITIAL_BENEFIT_DISTRIBUTIONS,
      notifications: INITIAL_NOTIFICATIONS,
      offlineDrafts: INITIAL_OFFLINE_DRAFTS,
      lastSuccessfulSyncAt: '2026-12-05T08:00:00.000Z',
      settings: DEFAULT_PORTAL_SETTINGS,
      patientLang: 'en',
      waterReminders: {
        enabled: false,
        times: DEFAULT_WATER_REMINDER_TIMES,
      },
      mealPlanningByPatient: {
        'pat-kavita': buildMealPlanningState(INITIAL_PATIENTS[0], now, 'en'),
      },
      linkedAshaOverrides: {
        'pat-kavita': SAMPLE_ASHA_WORKERS[0],
      },
      linkedDoctorOverrides: {
        'pat-kavita': SAMPLE_DOCTORS[0],
      },
      physioSessions: [],
    });
  }, []);

  const value = useMemo<UnifiedStoreValue>(
    () => ({
      state,
      isOnline,
      ultrasoundReports,
      reportsLoading,
      getPatientById,
      findPatientByPhone,
      registerOrFindPatientAccount,
      getMealPlanningForPatient,
      getLinkedAshaForPatient,
      getEffectiveDoctors,
      setPatientLang,
      setWaterReminders,
      upsertNutritionForDate,
      quickAddWater,
      saveDailyCheckIn,
      savePatientProfile,
      updateGestationalProgress,
      markMealEaten,
      swapSlotRecipe,
      regenerateMealPlan,
      updateDietaryPreferences,
      bookAppointment,
      updateAppointment,
      setLinkedAshaDetails,
      clearLinkedAshaDetails,
      createVisitRequest,
      sendVoiceMessage,
      addPhysioSession,
      refreshUltrasoundReports,
      setUltrasoundReports,
      updateSettings,
      registerPatient,
      saveChecklistVisit,
      saveFollowUp,
      updatePatient,
      toggleFollowUp,
      resolveRiskFlag,
      completeEpds,
      completeHomeTask,
      recordBenefitDistribution,
      correctBenefitDistribution,
      approveScheduleSuggestion,
      dismissScheduleSuggestion,
      applyVisitOrder,
      updateVisitStatus,
      manualRescheduleVisit,
      scheduleVisit,
      editVisit,
      saveVisitNotification,
      updateEscalation,
      createEscalation,
      syncOfflineQueue,
      resolveOfflineConflict,
      discardOfflineDraft,
      markNotificationRead,
      markAllNotificationsRead,
      resetAllDemoData,
    }),
    [
      state,
      isOnline,
      ultrasoundReports,
      reportsLoading,
      getPatientById,
      findPatientByPhone,
      registerOrFindPatientAccount,
      getMealPlanningForPatient,
      getLinkedAshaForPatient,
      getEffectiveDoctors,
      setPatientLang,
      setWaterReminders,
      upsertNutritionForDate,
      quickAddWater,
      saveDailyCheckIn,
      savePatientProfile,
      updateGestationalProgress,
      markMealEaten,
      swapSlotRecipe,
      regenerateMealPlan,
      updateDietaryPreferences,
      bookAppointment,
      updateAppointment,
      setLinkedAshaDetails,
      clearLinkedAshaDetails,
      createVisitRequest,
      sendVoiceMessage,
      addPhysioSession,
      refreshUltrasoundReports,
      updateSettings,
      registerPatient,
      saveChecklistVisit,
      saveFollowUp,
      updatePatient,
      toggleFollowUp,
      resolveRiskFlag,
      completeEpds,
      completeHomeTask,
      recordBenefitDistribution,
      correctBenefitDistribution,
      approveScheduleSuggestion,
      dismissScheduleSuggestion,
      applyVisitOrder,
      updateVisitStatus,
      manualRescheduleVisit,
      scheduleVisit,
      editVisit,
      saveVisitNotification,
      updateEscalation,
      createEscalation,
      syncOfflineQueue,
      resolveOfflineConflict,
      discardOfflineDraft,
      markNotificationRead,
      markAllNotificationsRead,
      resetAllDemoData,
    ],
  );

  return (
    <UnifiedStoreContext.Provider value={value}>
      {children}
    </UnifiedStoreContext.Provider>
  );
};

export function useUnifiedStore(): UnifiedStoreValue {
  const ctx = useContext(UnifiedStoreContext);
  if (!ctx) {
    throw new Error('useUnifiedStore must be used inside UnifiedStoreProvider');
  }
  return ctx;
}
