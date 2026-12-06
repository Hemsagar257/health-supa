import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  Clock,
  Edit3,
  HeartHandshake,
  Lock,
  PackageCheck,
  Phone,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import {
  BenefitDistributionRecord,
  EscalationRecord,
  FollowUpPriority,
  ObstetricRiskLevel,
  PatientRecord,
} from '../types/portal';
import {
  getAdminFollowUpLabel,
  getLatestEpds,
  getMentalWellnessIndicator,
  getObstetricRiskLabel,
  getPreviousEpds,
  getPriorityLabel,
} from '../utils/triage';
import { useLanguage } from '../i18n/LanguageContext';
import { useUnifiedStore } from '@/shared/store/UnifiedStoreContext';

interface PatientProfileProps {
  patient: PatientRecord;
  escalations: EscalationRecord[];
  benefitDistributions: BenefitDistributionRecord[];
  isAuthorizedUnlocked: boolean;
  onUnlockRequest: () => void;
  onLockPrivacy: () => void;
  onBack: () => void;
  onQuickVisit: (patient: PatientRecord) => void;
  onStartEpds: (patient: PatientRecord) => void;
  onUpdatePatient: (patientId: string, patch: Partial<PatientRecord>) => void;
  onToggleFollowUp: (patientId: string, followUpId: string) => void;
  onCreateReferral: (patient: PatientRecord, defaultReason?: string) => void;
  onRecordBenefit: (patientId: string) => void;
}

export const PatientProfile: React.FC<PatientProfileProps> = ({
  patient,
  escalations,
  benefitDistributions,
  isAuthorizedUnlocked,
  onUnlockRequest,
  onLockPrivacy,
  onBack,
  onQuickVisit,
  onStartEpds,
  onUpdatePatient,
  onToggleFollowUp,
  onCreateReferral,
  onRecordBenefit,
}) => {
  const { lang, t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [editAvailability, setEditAvailability] = useState(patient.homeAvailability);
  const [editStage, setEditStage] = useState(patient.pregnancyStage);
  const [editObstetricRisk, setEditObstetricRisk] = useState<ObstetricRiskLevel>(patient.obstetricRisk);
  const [editPriority, setEditPriority] = useState<FollowUpPriority>(patient.followUpPriority);
  const [editObstetricNotes, setEditObstetricNotes] = useState(patient.obstetricNotes);
  const [editPhone, setEditPhone] = useState(patient.phone);

  const patientEscalations = useMemo(
    () => escalations.filter((e) => e.patientId === patient.id),
    [escalations, patient.id]
  );

  const patientBenefits = useMemo(
    () => benefitDistributions.filter((b) => b.patientId === patient.id),
    [benefitDistributions, patient.id]
  );

  const latestEpds = getLatestEpds(patient);
  const previousEpds = getPreviousEpds(patient);
  const mentalIndicator = getMentalWellnessIndicator(patient);

  const { state: unifiedState, ultrasoundReports, resolveRiskFlag } = useUnifiedStore();
  const scoreDelta =
    latestEpds && previousEpds ? latestEpds.totalScore - previousEpds.totalScore : null;

  const portalMoods = useMemo(
    () =>
      unifiedState.moodLogs
        .filter((m) => m.patientId === patient.id)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5),
    [unifiedState.moodLogs, patient.id]
  );

  const portalNutrition = useMemo(
    () =>
      unifiedState.nutritionLogs
        .filter((n) => n.patientId === patient.id)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 3),
    [unifiedState.nutritionLogs, patient.id]
  );

  const portalFlags = useMemo(
    () => unifiedState.riskFlags.filter((f) => f.patientId === patient.id),
    [unifiedState.riskFlags, patient.id]
  );

  const portalScans = useMemo(
    () => ultrasoundReports.filter((r) => !r.patientId || r.patientId === patient.id),
    [ultrasoundReports, patient.id]
  );

  const portalPhysio = useMemo(
    () => unifiedState.physioSessions.filter((s) => !s.patientId || s.patientId === patient.id),
    [unifiedState.physioSessions, patient.id]
  );

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePatient(patient.id, {
      homeAvailability: editAvailability.trim() || patient.homeAvailability,
      pregnancyStage: editStage.trim() || patient.pregnancyStage,
      obstetricRisk: editObstetricRisk,
      followUpPriority: editPriority,
      obstetricNotes: editObstetricNotes.trim(),
      phone: editPhone.trim() || patient.phone,
    });
    setIsEditing(false);
  };

  return (
    <div className="space-y-6 mhc-fade-up">
      {/* Back Navigation & Privacy Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="mhc-btn-secondary min-h-[44px] px-3.5 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
          {t('backToList')}
        </button>

        {isAuthorizedUnlocked ? (
          <button
            type="button"
            onClick={onLockPrivacy}
            className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[var(--color-text-brand)] bg-[var(--color-bg-brand-subtle)] border border-[var(--color-berry-200)] rounded-xl inline-flex items-center gap-1.5 hover:bg-[var(--color-bg-brand-muted)] transition-colors cursor-pointer"
          >
            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
            {t('unlocked')} · {t('privacyLock')}
          </button>
        ) : (
          <button
            type="button"
            onClick={onUnlockRequest}
            className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[var(--color-text-on-accent)] bg-[var(--color-bg-accent)] border border-[var(--color-border-brand)] rounded-xl inline-flex items-center gap-1.5 hover:bg-[var(--color-lime-400)] transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {t('unlockAuthorizedView')}
          </button>
        )}
      </div>

      {/* Patient Identity Header Card */}
      <section className="mhc-hero p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-tertiary)] font-mono tabular-nums">
              <span className="font-semibold text-[var(--color-text-brand)]">{patient.householdCode}</span>
              <span aria-hidden="true">·</span>
              <span>{patient.villageCluster}</span>
              <span aria-hidden="true">·</span>
              <span>
                {patient.hasReliableLocation && patient.distanceKm !== null
                  ? `${patient.distanceKm.toFixed(1)} km`
                  : 'Distance approximate'}
              </span>
              {patient.sharedPatientId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--color-text-secondary)]">{patient.sharedPatientId}</span>
                </>
              )}
            </div>

            <h2 className="text-2xl font-display font-bold text-[var(--color-text-brand)] text-balance">
              {isAuthorizedUnlocked ? patient.fullName : patient.pseudonym}
            </h2>

            <p className="text-sm text-[var(--color-text-secondary)]">
              {patient.pregnancyStage}
              <span className="mx-2 text-[var(--color-text-brand)]" aria-hidden="true">·</span>
              <span>Age {patient.age} yrs</span>
              <span className="mx-2 text-[var(--color-text-brand)]" aria-hidden="true">·</span>
              <span className="font-semibold text-[var(--color-text-primary)]">{getPriorityLabel(patient.followUpPriority)}</span>
            </p>
            <p className="text-xs text-[var(--color-text-tertiary)] font-mono tabular-nums">
              {lang === 'kn' ? 'ನೋಂದಣಿ ದಿನಾಂಕ' : 'Registered'}: {patient.registrationDate || patient.lmpOrDeliveryDate}
              <span className="mx-2 text-[var(--color-text-brand)]" aria-hidden="true">·</span>
              {lang === 'kn' ? 'ನಿಯೋಜಿತ ಆಶಾ' : 'Assigned ASHA'}: {patient.assignedAshaName || 'Sunita Verma'}
              <span className="mx-2 text-[var(--color-text-brand)]" aria-hidden="true">·</span>
              EDD / Milestone: {patient.eddOrNextMilestoneDate}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onQuickVisit(patient)}
              className="mhc-btn-primary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardPlus className="w-4 h-4" aria-hidden="true" />
              {t('logVisit')}
            </button>
            <button
              type="button"
              onClick={() => onStartEpds(patient)}
              className="mhc-btn-secondary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
              {t('guidedEpds')}
            </button>
            <button
              type="button"
              onClick={() => onRecordBenefit(patient.id)}
              className="mhc-btn-secondary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PackageCheck className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
              {t('recordBenefit')}
            </button>
            <button
              type="button"
              onClick={() => onCreateReferral(patient)}
              className="mhc-btn-secondary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('referEscalate')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditAvailability(patient.homeAvailability);
                setEditStage(patient.pregnancyStage);
                setEditObstetricRisk(patient.obstetricRisk);
                setEditPriority(patient.followUpPriority);
                setEditObstetricNotes(patient.obstetricNotes);
                setEditPhone(patient.phone);
                setIsEditing((prev) => !prev);
              }}
              className="mhc-btn-secondary min-h-[44px] px-3.5 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
              {isEditing ? t('cancelEdit') : t('editProfile')}
            </button>
          </div>
        </div>

        {/* Decoupled Clinical & Availability Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[var(--color-border-subtle)] text-sm">
          <div>
            <span className="text-xs text-[var(--color-text-tertiary)] block">{t('homeAvailabilityLabel')}</span>
            <span className="font-semibold text-[var(--color-text-primary)] mt-1 flex items-start gap-1.5">
              <Clock className="w-4 h-4 text-[var(--color-text-brand)] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{patient.homeAvailability}</span>
            </span>
          </div>

          <div>
            <span className="text-xs text-[var(--color-text-tertiary)] block">{t('obstetricRisk')}</span>
            <span className="font-semibold mt-1 block text-[var(--color-text-brand)]">
              {getObstetricRiskLabel(patient.obstetricRisk)}
            </span>
            <span className="text-xs text-[var(--color-text-secondary)] mt-0.5 block">{patient.obstetricNotes}</span>
          </div>

          <div>
            <span className="text-xs text-[var(--color-text-tertiary)] block">{t('mentalWellness')}</span>
            <span className="font-semibold mt-1 flex items-center gap-1.5 text-[var(--color-text-brand)]">
              {mentalIndicator.safetyAlert && <ShieldAlert className="w-4 h-4 shrink-0 text-[var(--color-text-brand)]" aria-hidden="true" />}
              {mentalIndicator.label}
            </span>
            <span className="text-xs text-[var(--color-text-tertiary)] mt-0.5 block">{t('screeningDisclaimer')}</span>
          </div>

          <div>
            <span className="text-xs text-[var(--color-text-tertiary)] block">{t('followUpStatus')}</span>
            <span className="font-semibold text-[var(--color-text-primary)] mt-1 block">
              {getAdminFollowUpLabel(patient.adminStatus)}
            </span>
            <span className="text-xs text-[var(--color-text-secondary)] font-mono tabular-nums mt-0.5 block">
              Last: {patient.lastVisitDate} · Next: {patient.nextScheduledVisit}
            </span>
          </div>
        </div>

        {/* Restricted Personal Information Block */}
        <div className="bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl p-4">
          {isAuthorizedUnlocked ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <span className="text-xs text-[var(--color-text-tertiary)] block">Authorized Full Name</span>
                <span className="font-semibold text-[var(--color-text-primary)]">{patient.fullName}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--color-text-tertiary)] block">Phone &amp; Guardian</span>
                <span className="font-mono tabular-nums text-[var(--color-text-brand)] inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
                  {patient.phone}
                </span>
                <span className="block text-xs text-[var(--color-text-secondary)]">{patient.guardianName}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--color-text-tertiary)] block">Verified Address</span>
                <span className="text-[var(--color-text-primary)]">{patient.addressDetail}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--color-text-brand)] shrink-0" aria-hidden="true" />
                <span>
                  Personal contact details (full name, phone number, guardian, house address) and itemized EPDS mental wellness responses are restricted.
                </span>
              </div>
              <button
                type="button"
                onClick={onUnlockRequest}
                className="font-semibold text-[var(--color-text-brand)] hover:underline whitespace-nowrap shrink-0 text-left cursor-pointer"
              >
                {t('unlockAuthorizedView')}
              </button>
            </div>
          )}
        </div>

        {/* Inline Edit Profile Form */}
        {isEditing && (
          <form onSubmit={handleSaveEdit} className="border-t border-[var(--color-border-subtle)] pt-5 space-y-4">
            <h3 className="text-base font-display font-bold text-[var(--color-text-brand)]">{t('editProfile')}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-availability" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  {t('homeAvailabilityLabel')}
                </label>
                <input
                  id="edit-availability"
                  type="text"
                  value={editAvailability}
                  onChange={(e) => setEditAvailability(e.target.value)}
                  required
                  className="mhc-input w-full min-h-[44px] px-3 py-2 text-sm rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="edit-stage" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Pregnancy / Postpartum Stage
                </label>
                <input
                  id="edit-stage"
                  type="text"
                  value={editStage}
                  onChange={(e) => setEditStage(e.target.value)}
                  required
                  className="mhc-input w-full min-h-[44px] px-3 py-2 text-sm rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="edit-priority" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Follow-up Priority
                </label>
                <select
                  id="edit-priority"
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as FollowUpPriority)}
                  className="mhc-input w-full min-h-[44px] px-3 py-2 text-sm rounded-xl"
                >
                  <option value="urgent">{t('urgentAttention')}</option>
                  <option value="follow_up">{t('followUpRequired')}</option>
                  <option value="routine">{t('routineMonitoring')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-ob-risk" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  {t('obstetricRisk')}
                </label>
                <select
                  id="edit-ob-risk"
                  value={editObstetricRisk}
                  onChange={(e) => setEditObstetricRisk(e.target.value as ObstetricRiskLevel)}
                  className="mhc-input w-full min-h-[44px] px-3 py-2 text-sm rounded-xl"
                >
                  <option value="high">High Obstetric Risk</option>
                  <option value="moderate">Moderate Risk</option>
                  <option value="low">Low Obstetric Risk</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-phone" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Contact Phone
                </label>
                <input
                  id="edit-phone"
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mhc-input w-full min-h-[44px] px-3 py-2 text-sm rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="edit-notes" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Obstetric Clinical Notes
                </label>
                <input
                  id="edit-notes"
                  type="text"
                  value={editObstetricNotes}
                  onChange={(e) => setEditObstetricNotes(e.target.value)}
                  className="mhc-input w-full min-h-[44px] px-3 py-2 text-sm rounded-xl"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="mhc-btn-primary min-h-[44px] px-5 py-2 text-sm font-semibold rounded-xl cursor-pointer"
              >
                {t('saveProfileChanges')}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="mhc-btn-secondary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer"
              >
                {t('cancel')}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Pregnancy / Postpartum Journey Timeline */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-display font-bold text-[var(--color-text-brand)]">{t('journeyTimelineTitle')}</h3>
          <span className="text-xs font-mono tabular-nums text-[var(--color-text-tertiary)]">
            {patient.phase} · {patient.eddOrNextMilestoneDate}
          </span>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {patient.journeyTimeline.map((milestone) => {
            const statusColor =
              milestone.status === 'completed'
                ? 'text-[var(--color-text-brand)]'
                : milestone.status === 'current'
                ? 'text-[var(--color-text-on-accent)] bg-[var(--color-bg-accent)] px-2 py-0.5 rounded-md'
                : milestone.status === 'missed'
                ? 'text-[var(--color-text-on-accent)] bg-[var(--color-bg-surface-sunken)] px-2 py-0.5 rounded-md'
                : 'text-[var(--color-text-tertiary)]';
            const cardBg =
              milestone.status === 'current'
                ? 'bg-[var(--color-bg-brand-subtle)] border-[var(--color-border-brand)]'
                : milestone.status === 'missed'
                ? 'bg-[var(--color-bg-surface-sunken)] border-[var(--color-berry-200)]'
                : 'bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-subtle)]';

            return (
              <li key={milestone.id} className={`border rounded-xl p-3.5 space-y-1 ${cardBg}`}>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="font-semibold text-[var(--color-text-tertiary)]">{milestone.stage}</span>
                  <span className={`font-semibold capitalize ${statusColor}`}>{milestone.status}</span>
                </div>
                <div className="text-sm font-semibold text-[var(--color-text-primary)]">{milestone.label}</div>
                <div className="text-xs text-[var(--color-text-tertiary)] font-mono tabular-nums">Target: {milestone.targetDate}</div>
                {milestone.notes && <p className="text-xs text-[var(--color-text-secondary)] pt-1">{milestone.notes}</p>}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Government Benefit Distribution History */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-display font-bold text-[var(--color-text-brand)]">{t('benefitHistoryTitle')}</h3>
          <button
            type="button"
            onClick={() => onRecordBenefit(patient.id)}
            className="mhc-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-xl cursor-pointer"
          >
            + {t('recordBenefit')}
          </button>
        </div>

        {patientBenefits.length === 0 ? (
          <p className="text-sm text-[var(--color-text-tertiary)]">
            {lang === 'kn'
              ? 'ಈ ಫಲಾನುಭವಿಗೆ ಇನ್ನೂ ಯಾವುದೇ ಸೌಲಭ್ಯ ವಿತರಣೆ ದಾಖಲಾಗಿಲ್ಲ.'
              : 'No government benefit distributions recorded yet for this household.'}
          </p>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {patientBenefits.map((b) => (
              <li key={b.id} className="p-3.5 rounded-xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] text-xs space-y-1.5">
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-[var(--color-text-tertiary)]">{b.distributionDate}</span>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-md ${
                      b.status === 'Received'
                        ? 'bg-[var(--color-bg-brand-subtle)] text-[var(--color-text-brand)]'
                        : b.status === 'Partial'
                        ? 'bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)]'
                        : 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)]'
                    }`}
                  >
                    {b.status} ({b.receivedQuantity}/{b.eligibleQuantity} {b.unitEn})
                  </span>
                </div>
                <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {lang === 'kn' ? b.itemNameKn : b.itemNameEn}
                </div>
                {b.remarks && <p className="text-[var(--color-text-secondary)]">{b.remarks}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Two-Column Grid: EPDS Screening Comparison & Pending Follow-Ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* EPDS Screening History & Score Comparison */}
        <section className="mhc-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-display font-bold text-[var(--color-text-brand)]">{t('epdsHistoryTitle')}</h3>
              <p className="text-xs text-[var(--color-text-tertiary)] mt-0.5">{t('screeningDisclaimer')}</p>
            </div>
            <button
              type="button"
              onClick={() => onStartEpds(patient)}
              className="mhc-btn-secondary min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('guidedEpds')}
            </button>
          </div>

          {!isAuthorizedUnlocked ? (
            <div className="p-4 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]">
                <Lock className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
                Mental Wellness Records Restricted
              </div>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Latest screening tier: <span className="font-semibold text-[var(--color-text-brand)]">{mentalIndicator.shortLabel}</span>.
                Verify ASHA authorized access to review score comparisons, dates, and itemized responses.
              </p>
              <button
                type="button"
                onClick={onUnlockRequest}
                className="mhc-btn-primary min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-xl cursor-pointer"
              >
                {t('unlockAuthorizedView')}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl p-3.5">
                <div>
                  <span className="text-xs text-[var(--color-text-tertiary)] block">Previous Score</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-[var(--color-text-primary)] mt-0.5 block">
                    {previousEpds ? `${previousEpds.totalScore}/30` : '—'}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-tertiary)] font-mono">
                    {previousEpds ? previousEpds.date : 'First screen'}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-[var(--color-text-tertiary)] block">Current Score</span>
                  <span className="text-lg font-bold font-mono tabular-nums mt-0.5 block text-[var(--color-text-brand)]">
                    {latestEpds ? `${latestEpds.totalScore}/30` : '—'}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-tertiary)] font-mono">
                    {latestEpds ? latestEpds.date : 'Not screened'}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-[var(--color-text-tertiary)] block">Comparison</span>
                  {scoreDelta === null ? (
                    <span className="text-sm font-medium text-[var(--color-text-secondary)] mt-1 block">Baseline</span>
                  ) : (
                    <span className="text-sm font-semibold font-mono tabular-nums mt-1 flex items-center gap-1 text-[var(--color-text-brand)]">
                      {scoreDelta > 0 ? (
                        <TrendingUp className="w-4 h-4" aria-hidden="true" />
                      ) : scoreDelta < 0 ? (
                        <TrendingDown className="w-4 h-4" aria-hidden="true" />
                      ) : null}
                      {scoreDelta > 0 ? `+${scoreDelta} pts` : scoreDelta < 0 ? `${scoreDelta} pts` : 'No change'}
                    </span>
                  )}
                </div>
              </div>

              {patient.epdsHistory.length === 0 ? (
                <p className="text-sm text-[var(--color-text-tertiary)] py-3">No EPDS screenings recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--color-border-subtle)]">
                  {patient.epdsHistory.map((screen) => (
                    <li key={screen.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono tabular-nums font-semibold text-[var(--color-text-primary)]">{screen.date}</span>
                        <span className="font-semibold font-mono tabular-nums text-[var(--color-text-brand)]">
                          Score {screen.totalScore}/30
                          {screen.safetyAlertTriggered ? ` · Q10 Alert (${screen.q10Score}/3)` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--color-text-secondary)]">{screen.recommendedFollowUp}</p>
                      {screen.notes && <p className="text-xs text-[var(--color-text-tertiary)]">{screen.notes}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* Pending Follow-ups */}
        <section className="mhc-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-display font-bold text-[var(--color-text-brand)]">{t('pendingFollowUpsTitle')}</h3>
            <span className="text-xs text-[var(--color-text-brand)] font-mono tabular-nums">
              {patient.pendingFollowUps.filter((tItem) => !tItem.completed).length} open
            </span>
          </div>

          {patient.pendingFollowUps.length === 0 ? (
            <p className="text-sm text-[var(--color-text-tertiary)]">No pending follow-up tasks.</p>
          ) : (
            <ul className="space-y-2.5">
              {patient.pendingFollowUps.map((task) => (
                <li
                  key={task.id}
                  className="flex items-start gap-3 p-3 rounded-xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleFollowUp(patient.id, task.id)}
                    aria-label={task.completed ? `Mark '${task.title}' incomplete` : `Mark '${task.title}' complete`}
                    className={`w-6 h-6 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      task.completed
                        ? 'bg-[var(--color-bg-accent)] border-[var(--color-border-brand)] text-[var(--color-text-on-accent)]'
                        : 'bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-brand)] hover:border-[var(--color-border-brand)]'
                    }`}
                  >
                    {task.completed && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        task.completed ? 'line-through text-[var(--color-text-tertiary)]' : 'text-[var(--color-text-primary)]'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-[var(--color-text-tertiary)] mt-0.5 font-mono tabular-nums">
                      <span>{task.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Due {task.dueDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className={task.priority === 'urgent' ? 'text-[var(--color-text-brand)] font-bold' : ''}>
                        {task.priority === 'urgent' ? t('urgentFilter') : task.priority === 'follow_up' ? t('followUpFilter') : t('routineFilter')}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Two-Column Grid: Complete Visit History & Doctor Referral History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="mhc-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-display font-bold text-[var(--color-text-brand)]">{t('visitHistoryTitle')}</h3>
            <span className="text-xs text-[var(--color-text-tertiary)] font-mono tabular-nums">
              {patient.visitHistory.length} visits
            </span>
          </div>

          {patient.visitHistory.length === 0 ? (
            <p className="text-sm text-[var(--color-text-tertiary)]">No visits logged yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border-subtle)]">
              {patient.visitHistory.map((visit) => (
                <li key={visit.id} className="py-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono tabular-nums font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
                      {visit.date} · {visit.type}
                    </span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded-md ${
                        visit.status === 'Completed'
                          ? 'bg-[var(--color-bg-brand-subtle)] text-[var(--color-text-brand)]'
                          : visit.status === 'Missed'
                          ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)]'
                          : 'bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-secondary)]'
                      }`}
                    >
                      {visit.status}
                      {visit.syncStatus === 'offline_draft' && ` (${t('draftQueued')})`}
                      {visit.syncStatus === 'conflict' && ' (Sync Conflict)'}
                    </span>
                  </div>
                  {(visit.bloodPressure || visit.hemoglobin || visit.weightKg) && (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[var(--color-text-brand)]">
                      {visit.bloodPressure && <span>BP: {visit.bloodPressure} mmHg</span>}
                      {visit.hemoglobin && <span>Hb: {visit.hemoglobin}</span>}
                      {visit.weightKg && <span>Wt: {visit.weightKg} kg</span>}
                    </div>
                  )}
                  <p className="text-sm text-[var(--color-text-primary)]">{visit.notes}</p>
                  {visit.questionsOrConcerns && (
                    <p className="text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg px-2.5 py-1.5">
                      <span className="font-semibold text-[var(--color-text-brand)]">{t('questionsConcernsLabel')}:</span>{' '}
                      {visit.questionsOrConcerns}
                    </p>
                  )}
                  {(visit.checklistResponses?.length || visit.referralRequired) && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums pt-0.5">
                      {visit.checklistResponses && visit.checklistResponses.length > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--color-bg-brand-subtle)] text-[var(--color-text-brand)] border border-[var(--color-berry-200)]">
                          Checklist: {visit.checklistResponses.filter((c) => c.completed).length}/
                          {visit.checklistResponses.length}
                        </span>
                      )}
                      {visit.referralRequired && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] font-bold">
                          PHC/CHC Referral Flagged
                        </span>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mhc-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-display font-bold text-[var(--color-text-brand)]">{t('referralHistoryTitle')}</h3>
            <button
              type="button"
              onClick={() => onCreateReferral(patient)}
              className="mhc-btn-secondary min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              + {t('newReferral')}
            </button>
          </div>

          {patientEscalations.length === 0 ? (
            <p className="text-sm text-[var(--color-text-tertiary)]">No medical officer referrals or escalations recorded.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border-subtle)]">
              {patientEscalations.map((esc) => (
                <li key={esc.id} className="py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-[var(--color-text-tertiary)]">
                      {esc.referralDate} · {esc.priority} Priority
                    </span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded-md ${
                        esc.status === 'Pending'
                          ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)]'
                          : esc.status === 'Reviewed'
                          ? 'bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-secondary)] border border-[var(--color-berry-200)]'
                          : 'bg-[var(--color-bg-brand-subtle)] text-[var(--color-text-brand)]'
                      }`}
                    >
                      {esc.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[var(--color-text-primary)]">{esc.reason}</div>
                  <div className="text-xs text-[var(--color-text-secondary)]">Facility: {esc.facility}</div>
                  <p className="text-xs text-[var(--color-text-tertiary)]">{esc.followUpNotes}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Live Connected Mother Portal Activity */}
      <section className="mhc-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-display font-bold text-[var(--color-text-brand)]">
              {lang === 'kn' ? 'ತಾಯಿಯ ಪೋರ್ಟಲ್ ಲೈವ್ ನವೀಕರಣಗಳು' : 'Mother Portal Sync · Mood, Nutrition, Scans & Wellness'}
            </h3>
            <p className="text-xs text-[var(--color-text-tertiary)] mt-0.5">
              Entries logged directly by the mother in the Pregnancy Portal appear here immediately.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[var(--color-text-brand)] bg-[var(--color-bg-brand-subtle)] border border-[var(--color-berry-200)] px-2.5 py-1 rounded-xl font-semibold">
            {portalMoods.length} mood · {portalNutrition.length} nutrition · {portalScans.length} scan(s)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Mood & Active Risk Flags */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-brand)]">
              Recent Mood Check-Ins &amp; Flags
            </div>
            {portalMoods.length === 0 ? (
              <p className="text-xs text-[var(--color-text-tertiary)]">No self-logged mood check-ins recorded yet.</p>
            ) : (
              <ul className="space-y-2">
                {portalMoods.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 text-xs bg-[var(--color-bg-surface)] px-3 py-2 rounded-lg border border-[var(--color-border-subtle)]"
                  >
                    <span className="flex items-center gap-2 font-medium text-[var(--color-text-primary)]">
                      <span className="text-base">{m.moodEmoji}</span>
                      <span className="font-mono">{m.date}</span>
                    </span>
                    <span
                      className={`font-semibold ${
                        m.flaggedForFollowup ? 'text-[var(--color-text-brand)]' : 'text-[var(--color-text-secondary)]'
                      }`}
                    >
                      {m.flaggedForFollowup ? 'Follow-up flagged' : 'Logged'}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {portalFlags.length > 0 && (
              <div className="pt-2 border-t border-[var(--color-border-subtle)] space-y-2">
                <div className="text-[11px] font-semibold text-[var(--color-text-brand)]">Clinical Risk Flags</div>
                {portalFlags.map((flag) => (
                  <div
                    key={flag.id}
                    className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                      flag.resolved
                        ? 'bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-tertiary)]'
                        : flag.severity === 'high'
                        ? 'bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-brand)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-surface)] border-[var(--color-berry-200)] text-[var(--color-text-primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold text-[var(--color-text-brand)]">
                      <span className="capitalize">
                        {flag.category.replace('_', ' ')} ({flag.severity})
                      </span>
                      {!flag.resolved ? (
                        <button
                          type="button"
                          onClick={() => resolveRiskFlag(flag.id)}
                          className="text-[11px] underline font-semibold text-[var(--color-text-brand)] hover:text-[var(--color-text-primary)] cursor-pointer"
                        >
                          Mark Resolved
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--color-text-brand)]">Resolved</span>
                      )}
                    </div>
                    <p>{flag.summaryForAsha}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daily Nutrition & Hydration */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-brand)]">
              Recent Nutrition &amp; Hydration Logs
            </div>
            {portalNutrition.length === 0 ? (
              <p className="text-xs text-[var(--color-text-tertiary)]">No nutrition entries logged yet.</p>
            ) : (
              <ul className="space-y-2">
                {portalNutrition.map((n) => (
                  <li
                    key={n.id}
                    className="p-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-mono text-[var(--color-text-primary)] font-semibold">
                      <span>{n.date}</span>
                      <span className="text-[var(--color-text-brand)]">{n.waterGlasses}/8 water</span>
                    </div>
                    <div className="text-[var(--color-text-secondary)]">
                      Greens: {n.greens} · Protein: {n.protein} · Fruits: {n.fruits} · Dairy: {n.dairy}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--color-text-brand)]">
                      IFA: {n.ironTaken ? 'Taken' : 'Pending'} · Calcium: {n.calciumTaken ? 'Taken' : 'Pending'}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Ultrasound Reports & Physio Wellness */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-brand)]">
              Ultrasound Scans &amp; Prenatal Yoga
            </div>
            {portalScans.length === 0 ? (
              <p className="text-xs text-[var(--color-text-tertiary)]">No ultrasound scans uploaded yet.</p>
            ) : (
              <ul className="space-y-2">
                {portalScans.slice(0, 2).map((scan) => (
                  <li
                    key={scan.id}
                    className="p-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs space-y-1"
                  >
                    <div className="font-semibold text-[var(--color-text-primary)]">{scan.reportName}</div>
                    <div className="font-mono text-[var(--color-text-brand)]">
                      {scan.measurements.scanDate || scan.uploadDate.slice(0, 10)} ·{' '}
                      {scan.measurements.gestationalAgeWeeks
                        ? `${scan.measurements.gestationalAgeWeeks}w ${scan.measurements.gestationalAgeDays ?? 0}d`
                        : 'GA n/a'}
                    </div>
                    <div className="text-[var(--color-text-secondary)]">
                      {scan.measurements.efwGrams ? `EFW: ${scan.measurements.efwGrams}g` : ''}
                      {scan.measurements.fhrBpm ? ` · FHR: ${scan.measurements.fhrBpm} bpm` : ''}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {portalPhysio.length > 0 && (
              <div className="pt-2 border-t border-[var(--color-border-subtle)] space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--color-text-brand)]">Latest Yoga / Physio Sessions</div>
                {portalPhysio.slice(0, 2).map((sess) => (
                  <div
                    key={sess.id}
                    className="p-2 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs"
                  >
                    <div className="font-semibold text-[var(--color-text-primary)]">{sess.exerciseName}</div>
                    <div className="text-[var(--color-text-secondary)] font-mono">
                      {sess.completedReps}/{sess.targetReps} reps
                      {sess.averageAlignmentScore !== null ? ` · Alignment ${sess.averageAlignmentScore}%` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
