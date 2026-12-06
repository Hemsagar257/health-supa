import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Shield,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  PatientRecord,
  ScheduledVisit,
  VisitNotificationRecord,
} from '../types/portal';
import { ASHA_PROFILE, DEMO_TODAY } from '../data/seedData';
import { detectSchedulingConflicts } from '../utils/scheduling';
import { useLanguage } from '../i18n/LanguageContext';

export function getVisitCategoryMeta(
  category: ScheduledVisit['category'],
  t: (k: any) => string
) {
  if (category === 'Urgent') {
    return {
      label: t('urgentOnly'),
      textClass: 'text-[var(--color-status-error-text)] font-semibold',
      badgeClass: 'bg-[var(--color-status-error-bg)] text-[var(--color-status-error-text)] border-[var(--color-status-error-border)] font-semibold',
      dotClass: 'bg-[var(--color-status-error-solid)]',
    };
  }
  if (category === 'Follow-up') {
    return {
      label: t('followUpLabel'),
      textClass: 'text-[var(--color-status-warning-text)] font-semibold',
      badgeClass: 'bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-text)] border-[var(--color-status-warning-border)] font-semibold',
      dotClass: 'bg-[var(--color-status-warning-solid)]',
    };
  }
  return {
    label: t('routineOnly'),
    textClass: 'text-[var(--color-status-success-text)] font-semibold',
    badgeClass: 'bg-[var(--color-status-success-bg)] text-[var(--color-status-success-text)] border-[var(--color-status-success-border)] font-semibold',
    dotClass: 'bg-[var(--color-status-success-solid)]',
  };
}

export function getVisitStatusMeta(
  status: ScheduledVisit['status'],
  t: (k: any) => string
) {
  switch (status) {
    case 'Completed':
      return {
        label: t('statusCompleted'),
        textClass: 'text-[var(--color-status-success-text)] font-semibold',
        badgeClass: 'bg-[var(--color-status-success-bg)] text-[var(--color-status-success-text)] border-[var(--color-status-success-border)] font-semibold',
      };
    case 'Missed':
      return {
        label: t('statusMissed'),
        textClass: 'text-[var(--color-status-error-text)] font-semibold',
        badgeClass: 'bg-[var(--color-status-error-bg)] text-[var(--color-status-error-text)] border-[var(--color-status-error-border)] font-semibold',
      };
    case 'Rescheduled':
      return {
        label: t('statusRescheduled'),
        textClass: 'text-[var(--color-status-warning-text)] font-semibold',
        badgeClass: 'bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-text)] border-[var(--color-status-warning-border)] font-semibold',
      };
    case 'Cancelled':
      return {
        label: t('statusCancelled'),
        textClass: 'text-[var(--color-text-tertiary)] font-medium line-through',
        badgeClass: 'bg-[var(--color-status-neutral-bg)] text-[var(--color-text-tertiary)] border-[var(--color-border-subtle)] line-through',
      };
    default:
      return {
        label: t('statusScheduled'),
        textClass: 'text-[var(--color-status-info-text)] font-semibold',
        badgeClass: 'bg-[var(--color-status-info-bg)] text-[var(--color-status-info-text)] border-[var(--color-status-info-border)] font-semibold',
      };
  }
}

export function formatPatientDisplayName(
  visit: ScheduledVisit,
  patient: PatientRecord | undefined,
  isAuthorizedUnlocked: boolean
): string {
  if (isAuthorizedUnlocked && patient?.fullName) {
    return patient.fullName;
  }
  return patient?.pseudonym || visit.patientAlias;
}

export function localizeVisitPurpose(purpose: string, lang: 'en' | 'kn'): string {
  if (lang !== 'kn') return purpose;
  const knownMap: Record<string, string> = {
    'ANC 3 + Repeat EPDS check (previous 12/30)': 'ANC 3 + ಮರು EPDS ಮಾನಸಿಕ ಆರೋಗ್ಯ ಪರೀಕ್ಷೆ (ಹಿಂದಿನದು 12/30)',
    'BP & Hb re-check + Elevated EPDS follow-up': 'ರಕ್ತದೊತ್ತಡ ಮತ್ತು ಹಿಮೋಗ್ಲೋಬಿನ್ ಮರುಪರಿಶೀಲನೆ + EPDS ಫಾಲೋ-ಅಪ್',
    'Q10 Safety Alert urgent check-in & newborn weight': 'Q10 ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ ತುರ್ತು ಭೇಟಿ ಮತ್ತು ನವಜಾತ ಶಿಶುವಿನ ತೂಕ',
    'Missed GDM clinic follow-up & glucose review': 'ತಪ್ಪಿದ GDM ಕ್ಲಿನಿಕ್ ಫಾಲೋ-ಅಪ್ ಮತ್ತು ಸಕ್ಕರೆ ಪ್ರಮಾಣ ಪರಿಶೀಲನೆ',
    'Postpartum C-section scar & lactation check': 'ಪ್ರಸವ ನಂತರದ ಸಿಜೇರಿಯನ್ ಗಾಯ ಮತ್ತು ಹಾಲುಣಿಸುವಿಕೆ ಪರಿಶೀಲನೆ',
    'Routine 18-week ANC & Td-2 reminder': 'ಸಾಮಾನ್ಯ 18-ವಾರದ ANC ಮತ್ತು Td-2 ಲಸಿಕೆ ಜ್ಞಾಪನೆ',
  };
  return knownMap[purpose] || purpose;
}

/* ============================================================================
 * 1. Visit Details Modal
 * ========================================================================== */
interface VisitDetailsModalProps {
  visit: ScheduledVisit | null;
  patient: PatientRecord | undefined;
  isAuthorizedUnlocked: boolean;
  onClose: () => void;
  onOpenPatient: (patientId: string) => void;
  onEditVisit: (visit: ScheduledVisit) => void;
  onReschedule: (visit: ScheduledVisit) => void;
  onUpdateStatus: (visitId: string, status: ScheduledVisit['status']) => void;
  onOpenNotify: (visit: ScheduledVisit) => void;
  onQuickVisitForScheduled: (visit: ScheduledVisit) => void;
}

export const VisitDetailsModal: React.FC<VisitDetailsModalProps> = ({
  visit,
  patient,
  isAuthorizedUnlocked,
  onClose,
  onOpenPatient,
  onEditVisit,
  onReschedule,
  onUpdateStatus,
  onOpenNotify,
  onQuickVisitForScheduled,
}) => {
  const { lang, t } = useLanguage();
  if (!visit) return null;

  const catMeta = getVisitCategoryMeta(visit.category, t);
  const statusMeta = getVisitStatusMeta(visit.status, t);
  const displayName = formatPatientDisplayName(visit, patient, isAuthorizedUnlocked);
  const notifStatus = visit.notification?.status || t('notifNotSent');

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--color-bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-details-modal-title"
      data-testid="visit-details-modal"
    >
      <div className="bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)] rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-2xl my-6">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
          <div>
            <div className="text-xs font-mono text-[var(--color-text-brand)]">
              {visit.householdCode}
              {patient?.pregnancyStage ? ` · ${patient.pregnancyStage}` : ''}
            </div>
            <h3 id="visit-details-modal-title" className="text-lg font-semibold text-[var(--color-text-primary)] mt-0.5">
              {t('visitDetailsTitle')} — {displayName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-lg hover:bg-[var(--color-bg-surface-sunken)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Status Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 ${catMeta.badgeClass}`}>
            <span className={`w-2 h-2 rounded-full ${catMeta.dotClass}`} aria-hidden="true" />
            {catMeta.label}
          </span>
          <span
            data-testid="visit-details-status"
            className={`px-2.5 py-1 rounded-md border ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
          <span className="px-2.5 py-1 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface-sunken)] font-mono tabular-nums text-[var(--color-text-secondary)]">
            {visit.scheduledDate} · {visit.scheduledTime}
          </span>
        </div>

        {/* Structured Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg p-3.5">
          <div>
            <div className="text-[var(--color-text-tertiary)]">{t('beneficiaryLabel')}</div>
            <div className="font-semibold text-[var(--color-text-primary)] mt-0.5">{displayName}</div>
            <div className="text-[var(--color-text-brand)] font-mono mt-0.5">{visit.householdCode}</div>
          </div>

          <div>
            <div className="text-[var(--color-text-tertiary)]">{t('villageHamletLabel')}</div>
            <div className="font-medium text-[var(--color-text-primary)] mt-0.5 inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
              {visit.villageCluster}
            </div>
            <div className="text-[var(--color-text-tertiary)] mt-0.5">
              {t('availableLabel')}: {visit.patientAvailability}
            </div>
          </div>

          <div>
            <div className="text-[var(--color-text-tertiary)]">{t('contactNumberLabel')}</div>
            <div className="mt-0.5 font-mono text-[var(--color-text-primary)] inline-flex items-center gap-1">
              {isAuthorizedUnlocked && patient?.phone ? (
                <>
                  <Phone className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
                  <span>{patient.phone}</span>
                </>
              ) : (
                <>
                  <Shield className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
                  <span className="text-[var(--color-text-secondary)] font-sans">{t('contactProtectedNotice')}</span>
                </>
              )}
            </div>
          </div>

          <div>
            <div className="text-[var(--color-text-tertiary)]">{t('notificationStatusLabel')}</div>
            <div className="mt-0.5 font-medium text-[var(--color-text-primary)] inline-flex items-center gap-1">
              <BellRing className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
              <span>{notifStatus}</span>
            </div>
            {visit.notification?.preparedAt && (
              <div className="text-[var(--color-text-tertiary)] font-mono mt-0.5">
                {visit.notification.channel} · {visit.notification.preparedAt}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <div>
            <div className="text-xs font-medium text-[var(--color-text-tertiary)]">{t('visitPurposeLabel').replace(' *', '')}</div>
            <p className="text-[var(--color-text-primary)] font-medium mt-0.5">
              {localizeVisitPurpose(visit.purpose, lang)}
            </p>
          </div>
          {visit.notes && (
            <div>
              <div className="text-xs font-medium text-[var(--color-text-tertiary)]">{t('notesLabel')}</div>
              <p className="text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg p-2.5 mt-0.5">
                {visit.notes}
              </p>
            </div>
          )}
        </div>

        {/* All Visit Actions */}
        <div className="space-y-2.5 pt-3 border-t border-[var(--color-border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            {visit.status !== 'Completed' && visit.status !== 'Cancelled' && (
              <button
                type="button"
                data-testid="detail-mark-completed-btn"
                onClick={() => {
                  onUpdateStatus(visit.id, 'Completed');
                }}
                className="min-h-[42px] px-3.5 py-2 text-xs font-semibold mhc-btn-primary rounded-lg inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t('markCompletedBtn')}
              </button>
            )}

            {visit.status !== 'Completed' && visit.status !== 'Cancelled' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onQuickVisitForScheduled(visit);
                }}
                className="min-h-[42px] px-3.5 py-2 text-xs font-semibold bg-[var(--color-bg-accent)] hover:bg-white text-[var(--color-text-on-accent)] rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {t('completeAndLog')}
              </button>
            )}

            <button
              type="button"
              data-testid="detail-view-patient-btn"
              onClick={() => {
                onClose();
                onOpenPatient(visit.patientId);
              }}
              className="min-h-[42px] px-3.5 py-2 text-xs font-medium mhc-btn-secondary rounded-lg inline-flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              {t('viewPatientBtn')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="detail-edit-visit-btn"
              onClick={() => onEditVisit(visit)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium mhc-btn-secondary rounded-lg inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              {t('editVisitBtn')}
            </button>

            <button
              type="button"
              data-testid="detail-reschedule-btn"
              onClick={() => onReschedule(visit)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium mhc-btn-secondary rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              {t('reschedule')}
            </button>

            <button
              type="button"
              data-testid="detail-notify-btn"
              onClick={() => onOpenNotify(visit)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] hover:bg-[var(--color-berry-700)] hover:text-white rounded-lg inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              {t('notifyHousehold')}
            </button>

            {visit.status !== 'Missed' && visit.status !== 'Completed' && visit.status !== 'Cancelled' && (
              <button
                type="button"
                data-testid="detail-mark-missed-btn"
                onClick={() => onUpdateStatus(visit.id, 'Missed')}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-brand)] bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] hover:bg-[var(--color-lime-400)] hover:text-[var(--color-text-on-accent)] rounded-lg inline-flex items-center gap-1 transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                {t('markMissed')}
              </button>
            )}

            {visit.status !== 'Cancelled' && visit.status !== 'Completed' && (
              <button
                type="button"
                data-testid="detail-cancel-visit-btn"
                onClick={() => onUpdateStatus(visit.id, 'Cancelled')}
                className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[var(--color-text-tertiary)] bg-[var(--color-bg-surface-sunken)] hover:bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg inline-flex items-center gap-1 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                {t('cancelVisitBtn')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Schedule / Edit Home Visit Modal (with conflict check)
 * ========================================================================== */
interface ScheduleEditVisitModalProps {
  isOpen: boolean;
  editingVisit: ScheduledVisit | null;
  initialDate: string;
  patients: PatientRecord[];
  existingVisits: ScheduledVisit[];
  isAuthorizedUnlocked: boolean;
  onClose: () => void;
  onSaveNew: (visit: ScheduledVisit) => void;
  onSaveEdit: (visit: ScheduledVisit) => void;
}

export const ScheduleEditVisitModal: React.FC<ScheduleEditVisitModalProps> = ({
  isOpen,
  editingVisit,
  initialDate,
  patients,
  existingVisits,
  isAuthorizedUnlocked,
  onClose,
  onSaveNew,
  onSaveEdit,
}) => {
  const { t } = useLanguage();
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState('10:30');
  const [category, setCategory] = useState<ScheduledVisit['category']>('Routine');
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingVisit) {
      setPatientId(editingVisit.patientId);
      setDate(editingVisit.scheduledDate);
      setTime(editingVisit.scheduledTime);
      setCategory(editingVisit.category);
      setPurpose(editingVisit.purpose);
      setNotes(editingVisit.notes || '');
    } else {
      setPatientId(patients[0]?.id || '');
      setDate(initialDate || DEMO_TODAY);
      setTime('10:30');
      setCategory('Routine');
      setPurpose('');
      setNotes('');
    }
  }, [isOpen, editingVisit, initialDate, patients]);

  const conflictInfo = useMemo(
    () => detectSchedulingConflicts(existingVisits, date, time, editingVisit?.id),
    [existingVisits, date, time, editingVisit?.id]
  );

  if (!isOpen) return null;

  const selectedPatient = patients.find((p) => p.id === patientId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !purpose.trim() || !date || !time) return;

    if (editingVisit) {
      const updated: ScheduledVisit = {
        ...editingVisit,
        patientId: selectedPatient.id,
        householdCode: selectedPatient.householdCode,
        patientAlias: selectedPatient.pseudonym,
        scheduledDate: date,
        scheduledTime: time,
        category,
        purpose: purpose.trim(),
        notes: notes.trim() || undefined,
        patientAvailability: selectedPatient.homeAvailability,
        villageCluster: selectedPatient.villageCluster,
        distanceKm: selectedPatient.distanceKm,
        hasReliableLocation: selectedPatient.hasReliableLocation,
      };
      onSaveEdit(updated);
    } else {
      const created: ScheduledVisit = {
        id: `sv-${Date.now()}`,
        patientId: selectedPatient.id,
        householdCode: selectedPatient.householdCode,
        patientAlias: selectedPatient.pseudonym,
        scheduledDate: date,
        scheduledTime: time,
        category,
        status: 'Scheduled',
        purpose: purpose.trim(),
        notes: notes.trim() || undefined,
        patientAvailability: selectedPatient.homeAvailability,
        villageCluster: selectedPatient.villageCluster,
        distanceKm: selectedPatient.distanceKm,
        hasReliableLocation: selectedPatient.hasReliableLocation,
        assignedAshaId: ASHA_PROFILE.workerId,
        assignedAshaName: ASHA_PROFILE.name,
      };
      onSaveNew(created);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--color-bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-visit-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl my-6"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-3">
          <h3 id="schedule-visit-title" className="text-base font-semibold text-[var(--color-text-brand)]">
            {editingVisit ? t('editVisitTitle') : t('scheduleNewVisit')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-lg hover:bg-[var(--color-bg-surface-sunken)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="sched-patient" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('beneficiaryLabel')}
            </label>
            <select
              id="sched-patient"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.householdCode} — {isAuthorizedUnlocked ? p.fullName : p.pseudonym} ({p.villageCluster})
                </option>
              ))}
            </select>
            {selectedPatient && (
              <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1 font-mono">
                {selectedPatient.villageCluster} ·{' '}
                {isAuthorizedUnlocked ? selectedPatient.phone : t('contactProtectedNotice')}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sched-date" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                {t('visitDateLabel')}
              </label>
              <input
                id="sched-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="sched-time" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                {t('visitTimeLabel')}
              </label>
              <input
                id="sched-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg font-mono"
              />
            </div>
          </div>

          {/* Non-blocking Conflict Warning or Same-day Info */}
          {conflictInfo.hasTimeConflict ? (
            <div
              role="alert"
              data-testid="scheduling-conflict-warning"
              className="p-3 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-brand)] text-xs text-[var(--color-text-brand)] space-y-1 mhc-mint-glow"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[var(--color-text-brand)] shrink-0" aria-hidden="true" />
                {t('conflictWarningTitle')}
              </div>
              <p className="text-[var(--color-text-secondary)]">{t('conflictSameTimeMsg')}</p>
              <p className="font-mono text-[var(--color-text-brand)]">
                {conflictInfo.conflictingVisits
                  .map((v) => `${v.householdCode} (${v.scheduledTime})`)
                  .join(', ')}
              </p>
            </div>
          ) : conflictInfo.sameDayVisits.length > 0 ? (
            <div className="p-2.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)]">
              <span className="font-mono font-semibold text-[var(--color-text-brand)]">{conflictInfo.sameDayVisits.length}</span>{' '}
              {t('sameDayVisitsNote')}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sched-cat" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                {t('visitPriorityLabel')}
              </label>
              <select
                id="sched-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ScheduledVisit['category'])}
                className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
              >
                <option value="Routine">{t('routineOnly')}</option>
                <option value="Follow-up">{t('followUpLabel')}</option>
                <option value="Urgent">{t('urgentOnly')}</option>
              </select>
            </div>
            <div>
              <div className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                {t('assignedAshaLabel')}
              </div>
              <div className="min-h-[44px] px-3 py-2 text-xs bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg flex items-center text-[var(--color-text-secondary)] font-mono">
                {ASHA_PROFILE.name} ({ASHA_PROFILE.workerId})
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="sched-purpose" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('visitPurposeLabel')}
            </label>
            <input
              id="sched-purpose"
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              required
              placeholder={t('visitPurposePlaceholder')}
              className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="sched-notes" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('additionalNotesLabel')}
            </label>
            <textarea
              id="sched-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('additionalNotesPlaceholder')}
              className="w-full px-3 py-2 text-sm mhc-input rounded-lg"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium mhc-btn-secondary rounded-lg"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            data-testid="save-schedule-visit-btn"
            className="min-h-[44px] px-5 py-2 text-sm font-semibold mhc-btn-primary rounded-lg"
          >
            {t('save')}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
 * 3. Manual Reschedule Dialog
 * ========================================================================== */
interface RescheduleVisitModalProps {
  visit: ScheduledVisit | null;
  existingVisits: ScheduledVisit[];
  onClose: () => void;
  onSave: (visitId: string, newDate: string, newTime: string) => void;
}

export const RescheduleVisitModal: React.FC<RescheduleVisitModalProps> = ({
  visit,
  existingVisits,
  onClose,
  onSave,
}) => {
  const { t } = useLanguage();
  const [newDateInput, setNewDateInput] = useState('');
  const [newTimeInput, setNewTimeInput] = useState('10:00');

  useEffect(() => {
    if (visit) {
      setNewDateInput(visit.scheduledDate);
      setNewTimeInput(visit.scheduledTime);
    }
  }, [visit]);

  const conflictInfo = useMemo(
    () =>
      visit
        ? detectSchedulingConflicts(existingVisits, newDateInput, newTimeInput, visit.id)
        : { hasTimeConflict: false, conflictingVisits: [], sameDayVisits: [] },
    [existingVisits, newDateInput, newTimeInput, visit]
  );

  if (!visit) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDateInput) return;
    onSave(visit.id, newDateInput, newTimeInput);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--color-bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-3">
          <h3 id="reschedule-title" className="text-base font-semibold text-[var(--color-text-brand)]">
            {t('reschedule')} · {visit.householdCode}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-lg hover:bg-[var(--color-bg-surface-sunken)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--color-text-tertiary)]">
          {t('homeAvailabilityLabel')}:{' '}
          <span className="font-medium text-[var(--color-text-primary)]">{visit.patientAvailability}</span>
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="resched-date" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('visitDateLabel')}
            </label>
            <input
              id="resched-date"
              type="date"
              value={newDateInput}
              onChange={(e) => setNewDateInput(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="resched-time" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('visitTimeLabel')}
            </label>
            <input
              id="resched-time"
              type="time"
              value={newTimeInput}
              onChange={(e) => setNewTimeInput(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg font-mono"
            />
          </div>
        </div>

        {conflictInfo.hasTimeConflict && (
          <div role="alert" className="p-2.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-brand)] text-xs text-[var(--color-text-brand)]">
            {t('conflictSameTimeMsg')}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium mhc-btn-secondary rounded-lg"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 text-sm font-semibold mhc-btn-primary rounded-lg inline-flex items-center gap-1.5"
          >
            <CalendarIcon className="w-4 h-4" aria-hidden="true" />
            {t('save')}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
 * 4. Household Visit Notification Modal
 * ========================================================================== */
interface VisitNotificationModalProps {
  visit: ScheduledVisit | null;
  patients: PatientRecord[];
  isAuthorizedUnlocked: boolean;
  onClose: () => void;
  onSaveNotification: (visitId: string, notification: VisitNotificationRecord) => void;
}

export const VisitNotificationModal: React.FC<VisitNotificationModalProps> = ({
  visit,
  patients,
  isAuthorizedUnlocked,
  onClose,
  onSaveNotification,
}) => {
  const { lang, t } = useLanguage();
  const [notifyChannel, setNotifyChannel] = useState<VisitNotificationRecord['channel']>('In-App');
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [copiedNotifyText, setCopiedNotifyText] = useState(false);

  useEffect(() => {
    if (visit) {
      setNotifyChannel(visit.notification?.channel || 'In-App');
      setConsentConfirmed(Boolean(visit.notification?.consentConfirmed));
      setCopiedNotifyText(false);
    }
  }, [visit]);

  if (!visit) return null;

  const msgs = {
    messageEn: `Namaskara! Your ASHA worker is scheduled to visit your home on ${visit.scheduledDate} at ${visit.scheduledTime}. Please be available. Thank you.`,
    messageKn: `ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಆಶಾ ಕಾರ್ಯಕರ್ತೆ ${visit.scheduledDate} ರಂದು ${visit.scheduledTime} ಕ್ಕೆ ನಿಮ್ಮ ಮನೆಗೆ ಭೇಟಿ ನೀಡಲಿದ್ದಾರೆ. ದಯವಿಟ್ಟು ಮನೆಯಲ್ಲಿ ಲಭ್ಯವಿರಿ. ಧನ್ಯವಾದಗಳು.`,
  };

  const handleSubmit = (mode: 'in_app' | 'manual_sms') => {
    if (!consentConfirmed) return;
    const status: VisitNotificationRecord['status'] =
      mode === 'in_app' ? 'In-App Queued' : 'Preview Confirmed (Manual Send)';

    const record: VisitNotificationRecord = {
      status,
      channel: mode === 'in_app' ? 'In-App' : 'Manual SMS',
      consentConfirmed: true,
      preparedAt: `${DEMO_TODAY} ${new Date().toTimeString().slice(0, 5)}`,
      messageEn: msgs.messageEn,
      messageKn: msgs.messageKn,
    };

    onSaveNotification(visit.id, record);
    if (mode === 'manual_sms') {
      const patient = patients.find((p) => p.id === visit.patientId);
      const bodyText = lang === 'kn' ? msgs.messageKn : msgs.messageEn;
      if (isAuthorizedUnlocked && patient?.phone) {
        const cleanNum = patient.phone.replace(/\s+/g, '');
        const link = document.createElement('a');
        link.href = `sms:${cleanNum}?body=${encodeURIComponent(bodyText)}`;
        link.click();
      }
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--color-bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notify-visit-title"
    >
      <div className="bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-3">
          <h3 id="notify-visit-title" className="text-base font-semibold text-[var(--color-text-brand)]">
            {t('prepareVisitNotificationTitle')} · {visit.householdCode}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-lg hover:bg-[var(--color-bg-surface-sunken)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs font-mono text-[var(--color-text-tertiary)]">
          {visit.scheduledDate} · {visit.scheduledTime} ·{' '}
          <span className="font-semibold text-[var(--color-text-primary)]">
            {visit.notification?.status || t('notifNotSent')}
          </span>
        </div>

        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] space-y-1.5">
            <div className="font-semibold text-[var(--color-text-brand)]">English Preview (No sensitive PII/EPDS included)</div>
            <p className="text-[var(--color-text-secondary)] leading-relaxed">{msgs.messageEn}</p>
          </div>

          <div className="p-3 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] space-y-1.5">
            <div className="font-semibold text-[var(--color-text-brand)]">ಕನ್ನಡ ಪೂರ್ವವೀಕ್ಷಣೆ (Kannada Preview)</div>
            <p className="text-[var(--color-text-secondary)] leading-relaxed">{msgs.messageKn}</p>
          </div>
        </div>

        <div>
          <label htmlFor="notify-channel" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
            {t('channelLabel')}
          </label>
          <select
            id="notify-channel"
            value={notifyChannel}
            onChange={(e) => setNotifyChannel(e.target.value as VisitNotificationRecord['channel'])}
            className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
          >
            <option value="In-App">In-App Reminder (Functional)</option>
            <option value="Manual SMS">Manual SMS Preview / Open Device SMS</option>
            <option value="WhatsApp (Unconfigured)">WhatsApp Business Gateway (Unconfigured)</option>
          </select>
          {notifyChannel === 'WhatsApp (Unconfigured)' && (
            <p className="text-xs text-[var(--color-text-brand)] bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] rounded-lg p-2.5 mt-2">
              External WhatsApp Business provider is not configured in this portal. Use Copy Text or Manual SMS instead — live WhatsApp delivery is never simulated.
            </p>
          )}
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[var(--color-text-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={consentConfirmed}
            onChange={(e) => setConsentConfirmed(e.target.checked)}
            className="w-4 h-4 mt-0.5 accent-[#902C4E] rounded shrink-0"
          />
          <span>{t('consentCheckLabel')}</span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
          <button
            type="button"
            onClick={async () => {
              const txt = `${msgs.messageEn}\n\n${msgs.messageKn}`;
              try {
                if (navigator.clipboard?.writeText) {
                  await navigator.clipboard.writeText(txt);
                }
              } catch {
                // Ignore clipboard fallback
              }
              setCopiedNotifyText(true);
            }}
            className="min-h-[40px] px-3 py-1.5 text-xs font-medium mhc-btn-secondary rounded-lg inline-flex items-center gap-1.5"
          >
            {copiedNotifyText ? <Check className="w-3.5 h-3.5 text-[var(--color-text-brand)]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedNotifyText ? 'Copied Bilingual Text' : 'Copy Bilingual Message'}
          </button>

          <button
            type="button"
            disabled={!consentConfirmed || notifyChannel === 'WhatsApp (Unconfigured)'}
            onClick={() => handleSubmit(notifyChannel === 'Manual SMS' ? 'manual_sms' : 'in_app')}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold mhc-btn-primary disabled:opacity-40 rounded-lg"
          >
            {notifyChannel === 'Manual SMS' ? t('openManualSms') : t('confirmInApp')}
          </button>
        </div>
      </div>
    </div>
  );
};
