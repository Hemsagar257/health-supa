// ============================================================================
// Maternal Health Connect — Unified Shared Data Models & Types
// Single schema shared across Auth, Pregnancy Portal (General, Baby Tracker,
// Stress & Physio), and ASHA Worker Portal.
// ============================================================================

export type UserRole = 'patient' | 'asha';

export type AppLanguage = 'en' | 'hi' | 'kn';
export type AshaLanguage = 'en' | 'kn';

export interface AuthSession {
  userId: string;
  role: UserRole;
  name: string;
  phone: string;
  patientId?: string;
  ashaId?: string;
  workerId?: string;
}

// ----------------------------------------------------------------------------
// Pregnancy & Maternal Stages
// ----------------------------------------------------------------------------
export type PregnancyStage =
  | 'trimester_1'
  | 'trimester_2'
  | 'trimester_3'
  | 'postpartum';

export type MaternalStage =
  | 'Trimester 1'
  | 'Trimester 2'
  | 'Trimester 3'
  | 'Postpartum Recovery';

export type RiskLevel = 'low' | 'moderate' | 'high';
export type FollowUpPriority = 'urgent' | 'follow_up' | 'routine';
export type ObstetricRiskLevel = 'high' | 'moderate' | 'low';
export type MentalWellnessTier =
  | 'safety_alert'
  | 'elevated'
  | 'watch'
  | 'normal'
  | 'unscreened';
export type AdminFollowUpStatus =
  | 'overdue'
  | 'due_today'
  | 'referral_pending'
  | 'on_track';

export type AllergyType = 'nuts' | 'dairy' | 'gluten' | 'eggs' | 'seafood';
export type DietaryPreference =
  | 'vegetarian'
  | 'vegan'
  | 'jain'
  | 'eggetarian';

// ----------------------------------------------------------------------------
// ASHA / Clinical Timeline, Visits, EPDS, Escalations, Benefits
// ----------------------------------------------------------------------------
export interface JourneyMilestone {
  id: string;
  label: string;
  stage: string;
  targetDate: string;
  status: 'completed' | 'current' | 'upcoming' | 'missed';
  notes?: string;
}

export interface VisitChecklistItem {
  id: string;
  labelEn: string;
  labelKn: string;
  completed: boolean;
  isCustom?: boolean;
}

export interface VisitRecord {
  id: string;
  patientId: string;
  date: string;
  type:
    | 'Routine ANC'
    | 'Urgent Follow-up'
    | 'Postpartum Check'
    | 'Mental Wellness Check';
  status: 'Completed' | 'Missed' | 'Rescheduled';
  bloodPressure?: string;
  hemoglobin?: string;
  weightKg?: number;
  notes: string;
  questionsOrConcerns?: string;
  referralRequired?: boolean;
  checklistResponses?: VisitChecklistItem[];
  recordedBy: string;
  syncStatus: 'synced' | 'offline_draft' | 'conflict' | 'failed';
  createdAt: string;
}

export interface EpdsScreeningRecord {
  id: string;
  patientId: string;
  date: string;
  answers: number[];
  itemScores: number[];
  totalScore: number;
  q10Score: number;
  safetyAlertTriggered: boolean;
  riskTier: 'low' | 'moderate' | 'elevated' | 'safety_alert';
  recommendedFollowUp: string;
  followUpDate: string;
  referralCreatedId?: string;
  administeredBy: string;
  notes?: string;
}

export interface PendingFollowUpTask {
  id: string;
  title: string;
  category:
    | 'Obstetric'
    | 'Mental Wellness'
    | 'Nutrition'
    | 'Immunization'
    | 'Referral';
  dueDate: string;
  priority: FollowUpPriority;
  completed: boolean;
}

export type EscalationStatus = 'Pending' | 'Reviewed' | 'Resolved';

export interface EscalationHistoryEntry {
  id: string;
  date: string;
  status: EscalationStatus;
  note: string;
  actor: string;
}

export interface EscalationRecord {
  id: string;
  patientId: string;
  householdCode: string;
  patientAlias: string;
  reason: string;
  referralDate: string;
  priority: 'Urgent' | 'High' | 'Standard';
  facility: string;
  responsibleClinician?: string;
  status: EscalationStatus;
  followUpNotes: string;
  history: EscalationHistoryEntry[];
}

export type NotificationDeliveryStatus =
  | 'Not Sent'
  | 'Preview Confirmed (Manual Send)'
  | 'In-App Queued';

export interface VisitNotificationRecord {
  status: NotificationDeliveryStatus;
  channel: 'In-App' | 'Manual SMS' | 'WhatsApp (Unconfigured)';
  consentConfirmed: boolean;
  preparedAt?: string;
  messageEn: string;
  messageKn: string;
}

export interface ScheduledVisit {
  id: string;
  patientId: string;
  householdCode: string;
  patientAlias: string;
  scheduledDate: string;
  scheduledTime: string;
  category: 'Urgent' | 'Follow-up' | 'Routine';
  status: 'Scheduled' | 'Completed' | 'Missed' | 'Rescheduled' | 'Cancelled';
  purpose: string;
  notes?: string;
  patientAvailability: string;
  villageCluster: string;
  distanceKm: number | null;
  hasReliableLocation: boolean;
  assignedAshaId?: string;
  assignedAshaName?: string;
  notification?: VisitNotificationRecord;
  suggestedEarlierDate?: string;
  suggestedEarlierTime?: string;
  suggestionReason?: string;
  suggestionDismissed?: boolean;
  visitOrderIndex?: number;
}

export type BenefitDistributionStatus =
  | 'Received'
  | 'Partial'
  | 'Not Received';

export interface BenefitSchemeItem {
  id: string;
  nameEn: string;
  nameKn: string;
  unitEn: string;
  unitKn: string;
  defaultQuantity: number;
  frequencyEn: string;
  frequencyKn: string;
  applicablePhases: ('Antenatal' | 'Postpartum')[];
  schemeReference: string;
}

export interface BenefitAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  previousStatus?: BenefitDistributionStatus;
  previousReceivedQuantity?: number;
  newStatus: BenefitDistributionStatus;
  newReceivedQuantity: number;
  reason: string;
}

export interface BenefitDistributionRecord {
  id: string;
  patientId: string;
  householdCode: string;
  patientAlias: string;
  schemeItemId: string;
  itemNameEn: string;
  itemNameKn: string;
  unitEn: string;
  eligibleQuantity: number;
  receivedQuantity: number;
  distributionDate: string;
  dueDate?: string;
  status: BenefitDistributionStatus;
  remarks: string;
  verificationMethod: string;
  recordedBy: string;
  syncStatus: 'synced' | 'offline_draft' | 'conflict' | 'failed';
  auditHistory: BenefitAuditEntry[];
}

// ----------------------------------------------------------------------------
// Pregnancy Portal Models (General, Baby Tracker, Stress & Physio)
// ----------------------------------------------------------------------------
export interface EpdsAnswerEntry {
  questionId: string;
  answerIndex: number;
  score: number;
}

export interface MoodCheckIn {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  moodEmoji: '😊' | '😌' | '😴' | '😟' | '😢';
  ppdScreenAnswers: EpdsAnswerEntry[];
  flaggedForFollowup: boolean;
  notes?: string;
}

export type OilLevel = 'low' | 'medium' | 'high';

export interface NutritionLog {
  id: string;
  patientId: string;
  date: string;
  fruits: number;
  greens: number;
  protein: number;
  grains: number;
  dairy: number;
  nuts: number;
  junkFood: number;
  oilLevel: OilLevel;
  waterGlasses: number;
  ironTaken: boolean;
  calciumTaken: boolean;
  synced?: boolean;
  updatedAt?: string;
}

export interface RiskFlag {
  id: string;
  patientId: string;
  createdAt: string;
  source: 'mood_checkin' | 'self_reported' | 'asha_observation' | 'nutrition';
  severity: RiskLevel;
  category: 'emotional' | 'hydration' | 'nutrition' | 'physical_comfort';
  summaryForAsha: string;
  gentleNudgeForMother: string;
  gentleNudgeHi?: string;
  gentleNudgeKn?: string;
  resolved: boolean;
  selfReported?: boolean;
}

export interface AshaWorker {
  id: string;
  name: string;
  village: string;
  centerName: string;
  phone: string;
  photoUrl: string;
  nextVisitDay: string;
  languages: string[];
}

export interface DoctorProfile {
  id: string;
  name: string;
  clinicName: string;
  phone: string;
}

export interface VisitRequest {
  id: string;
  patientId: string;
  ashaId: string;
  preferredSlot: 'today_evening' | 'tomorrow_morning' | 'friday_visit';
  reasonIcon: 'chat' | 'checkup' | 'nutrition' | 'rest';
  createdAt: string;
  status: 'requested' | 'confirmed';
}

export interface VoiceMessage {
  id: string;
  patientId: string;
  ashaId: string;
  durationSeconds: number;
  createdAt: string;
  topicLabel: string;
  audioUrl?: string;
}

export interface WaterReminderSettings {
  enabled: boolean;
  times: string[];
  lastNotifiedSlot?: string;
}

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type MealNutrientFocus =
  | 'iron'
  | 'calcium'
  | 'protein'
  | 'folate'
  | 'dha'
  | 'vitamin_d';

export interface DailyMealPlan {
  breakfast: string;
  lunch: string;
  snack: string;
  dinner: string;
  eaten: MealSlot[];
  variationSeed?: number;
}

export interface WeeklyFocusItem {
  day: string;
  date: string;
  dayIndex: number;
  nutrientFocus: MealNutrientFocus;
  label: string;
}

export interface MealPlanningState {
  patientId: string;
  date: string;
  pregnancyWeek: number;
  trimester: 1 | 2 | 3 | 'postpartum';
  allergies: AllergyType[];
  dietaryRestrictions: DietaryPreference[];
  dailyMealPlan: DailyMealPlan;
  weeklyFocus: WeeklyFocusItem[];
}

export type AppointmentType =
  | 'routine checkup'
  | 'ultrasound'
  | 'vaccination'
  | 'high-risk follow-up'
  | 'postpartum visit';

export type AppointmentStatus =
  | 'upcoming'
  | 'completed'
  | 'missed'
  | 'cancelled';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  ashaId: string;
  date: string;
  time: string;
  type: AppointmentType;
  location: string;
  status: AppointmentStatus;
  notes: string;
  reminderSent: boolean;
  confirmationStatus?: 'awaiting_confirmation' | 'confirmed';
  voiceNoteLabel?: string;
  voiceNoteDurationSec?: number;
  synced?: boolean;
  updatedAt?: string;
}

// Baby Tracker (Ultrasound & 3D)
export interface PregnancyProfile {
  id: number;
  patientId?: string;
  motherName: string;
  gestationalWeeks: number;
  gestationalDays: number;
  dueDate: string;
  updatedAt: string;
}

export interface BiometricMeasurements {
  scanDate: string | null;
  gestationalAgeWeeks: number | null;
  gestationalAgeDays: number | null;
  bpdMm: number | null;
  hcMm: number | null;
  acMm: number | null;
  flMm: number | null;
  crlMm: number | null;
  efwGrams: number | null;
  efwSource: 'extracted' | 'calculated_hadlock' | null;
  fhrBpm: number | null;
  placentalPosition: string | null;
  amnioticFluid: string | null;
  rawNotes: string | null;
}

export interface MeasurementExplanationItem {
  term: string;
  valueDisplay: string;
  meaning: string;
}

export interface TerminologyItem {
  term: string;
  explanation: string;
}

export interface ReportAIExplanation {
  summary: string;
  gestationalAgeContext: string;
  weightContext: string;
  growthInformation: string;
  measurementsExplained: MeasurementExplanationItem[];
  terminology: TerminologyItem[];
  doctorDiscussionNote: string;
  generatedAt: string;
}

export interface UltrasoundReport {
  id: string;
  patientId?: string;
  reportName: string;
  originalFileName: string;
  mimeType:
    | 'application/pdf'
    | 'image/jpeg'
    | 'image/png'
    | 'image/webp'
    | 'text/plain';
  fileSizeBytes: number;
  uploadDate: string;
  measurements: BiometricMeasurements;
  aiExplanation: ReportAIExplanation | null;
  fileUrl: string;
}

export interface ExtractionDraftResponse {
  draftToken: string;
  originalFileName: string;
  mimeType:
    | 'application/pdf'
    | 'image/jpeg'
    | 'image/png'
    | 'image/webp'
    | 'text/plain';
  fileSizeBytes: number;
  measurements: BiometricMeasurements;
  extractionNotes: string;
}

// Stress & Physio Studio
export type VoiceLanguage = 'en-IN' | 'kn-IN' | 'hi-IN';
export type CameraFramingMode = 'full-body' | 'upper-body' | 'lower-body';
export type ExercisePhase =
  | 'Ready'
  | 'Starting movement'
  | 'Correcting position'
  | 'Holding'
  | 'Returning'
  | 'Repetition completed'
  | 'Resting';
export type FeedbackSeverity = 'green' | 'amber' | 'coral' | 'insufficient';
export type VisibleBodyRegion =
  | 'none'
  | 'arm-only'
  | 'upper-body'
  | 'lower-body'
  | 'partial'
  | 'full-body';

export interface JointAngles {
  spineAngle: number | null;
  shoulderTilt: number | null;
  kneeFlexion: number | null;
  hipAngle: number | null;
  elbowAngle: number | null;
  shoulderAngle: number | null;
  neckInclination: number | null;
}

export interface PostureAnalysisResult {
  alignmentGrade: string;
  overallAssessment: string;
  keyObservations: string[];
  modificationTip: string;
  breathCue: string;
  limitations: string;
  safetyCheck: string;
}

export interface SessionReportData {
  id: string;
  patientId?: string;
  userName: string;
  exerciseName: string;
  sanskritName: string;
  stage: MaternalStage;
  sessionDateIso: string;
  durationSeconds: number;
  completedReps: number;
  targetReps: number;
  averageAlignmentScore: number | null;
  bestAlignmentScore: number | null;
  jointAngles: JointAngles;
  correctionFeedback: string[];
  completionStatus: 'Completed' | 'In Progress';
  improvementObservation: string;
  safetyNotes: string;
  snapshotDataUrl?: string | null;
}

// ----------------------------------------------------------------------------
// Unified Patient Record (Single Schema used by BOTH ASHA & Pregnancy Portals)
// ----------------------------------------------------------------------------
export interface UnifiedPatient {
  id: string;
  sharedPatientId?: string;
  householdCode: string;
  pseudonym: string;
  firstName: string;
  fullName: string;
  name: string;
  age: number;
  phone: string;
  village: string;
  villageCluster: string;
  guardianName: string;
  addressDetail: string;
  distanceKm: number | null;
  hasReliableLocation: boolean;
  registrationDate?: string;
  assignedAshaId?: string;
  assignedAshaName?: string;
  linkedAshaId: string;
  linkedDoctorId: string;

  // Pregnancy / Stage metadata synced across General, Baby Tracker, Stress & ASHA
  pregnancyStage: string;
  phase: 'Antenatal' | 'Postpartum';
  trimester: 1 | 2 | 3 | 'postpartum';
  stage: PregnancyStage;
  pregnancyWeek: number;
  gestationalDays: number;
  gestationWeeksOrPostpartumDays: number;
  dueDate: string;
  lmpOrDeliveryDate: string;
  eddOrNextMilestoneDate: string;

  lastVisitDate: string;
  nextScheduledVisit: string;
  homeAvailability: string;
  availabilityDays: string[];
  followUpPriority: FollowUpPriority;
  obstetricRisk: ObstetricRiskLevel;
  riskLevel: RiskLevel;
  obstetricNotes: string;
  adminStatus: AdminFollowUpStatus;

  allergies: AllergyType[];
  dietaryRestrictions: DietaryPreference[];
  updatedAt: string;

  journeyTimeline: JourneyMilestone[];
  visitHistory: VisitRecord[];
  epdsHistory: EpdsScreeningRecord[];
  pendingFollowUps: PendingFollowUpTask[];
}

export interface PortalNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  category: 'Safety Alert' | 'Urgent Visit' | 'Escalation' | 'Sync' | 'Benefit';
  read: boolean;
  targetView?:
    | 'home'
    | 'beneficiaries'
    | 'dashboard'
    | 'patient'
    | 'calendar'
    | 'benefits'
    | 'escalations'
    | 'reports'
    | 'sync';
  targetPatientId?: string;
}

export interface OfflineDraft {
  id: string;
  idempotencyKey?: string;
  kind:
    | 'visit_log'
    | 'patient_update'
    | 'epds_screening'
    | 'patient_registration'
    | 'benefit_distribution'
    | 'checklist_completion'
    | 'followup_task';
  patientId: string;
  householdCode: string;
  summary: string;
  payload: Record<string, unknown>;
  baseUpdatedAt: string;
  createdAt: string;
  status: 'queued' | 'syncing' | 'conflict' | 'failed';
  errorReason?: string;
  serverRecordSnapshot?: {
    updatedAt: string;
    summary: string;
    obstetricNotes?: string;
    lastVisitDate?: string;
    nextScheduledVisit?: string;
  };
}

export interface PortalSettings {
  sidebarCollapsed: boolean;
  defaultCalendarView: 'monthly' | 'weekly' | 'daily';
  includeNutritionStepInChecklist: boolean;
  includeReferralStepInChecklist: boolean;
}

export type InfoCategory =
  | 'Nutrition'
  | 'Financial Benefits'
  | 'Immunization'
  | 'Emergency Contacts';

export interface GovernmentInfoCard {
  id: string;
  category: InfoCategory;
  title: string;
  titleKn?: string;
  simpleExplanation: string;
  simpleExplanationKn?: string;
  eligibility: string;
  eligibilityKn?: string;
  benefits: string;
  benefitsKn?: string;
  officialSource: string;
  lastVerifiedDate: string;
  helplineNumber?: string;
}

// Helper conversions between PregnancyStage and MaternalStage / PregnantWoman
export function toMaternalStageLabel(stage: PregnancyStage): MaternalStage {
  switch (stage) {
    case 'trimester_1':
      return 'Trimester 1';
    case 'trimester_2':
      return 'Trimester 2';
    case 'trimester_3':
      return 'Trimester 3';
    case 'postpartum':
      return 'Postpartum Recovery';
  }
}

export function deriveStageFromWeek(
  week: number,
  isPostpartum = false,
): {
  trimester: 1 | 2 | 3 | 'postpartum';
  stage: PregnancyStage;
  pregnancyStageLabel: string;
} {
  if (isPostpartum) {
    return {
      trimester: 'postpartum',
      stage: 'postpartum',
      pregnancyStageLabel: `Postpartum · Day ${Math.max(1, week * 7)}`,
    };
  }
  if (week <= 13) {
    return {
      trimester: 1,
      stage: 'trimester_1',
      pregnancyStageLabel: `${week} weeks · 1st Trimester`,
    };
  }
  if (week <= 27) {
    return {
      trimester: 2,
      stage: 'trimester_2',
      pregnancyStageLabel: `${week} weeks · 2nd Trimester`,
    };
  }
  return {
    trimester: 3,
    stage: 'trimester_3',
    pregnancyStageLabel: `${week} weeks · 3rd Trimester`,
  };
}
