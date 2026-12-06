import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  Lock,
  Search,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import {
  EscalationRecord,
  FollowUpPriority,
  PatientRecord,
} from '../types/portal';
import {
  getAdminFollowUpLabel,
  getMentalWellnessIndicator,
  getObstetricRiskLabel,
  getPriorityLabel,
  sortPatientsByPriority,
} from '../utils/triage';
import { useLanguage } from '../i18n/LanguageContext';

import { ASHA_PROFILE } from '../data/seedData';

interface PriorityDashboardProps {
  patients: PatientRecord[];
  escalations: EscalationRecord[];
  isAuthorizedUnlocked: boolean;
  onUnlockRequest: () => void;
  onSelectPatient: (patientId: string) => void;
  onQuickVisit: (patient: PatientRecord) => void;
  onStartEpds: (patient: PatientRecord) => void;
  onOpenRegister: () => void;
  mode: 'priority' | 'directory';
}

export const PriorityDashboard: React.FC<PriorityDashboardProps> = ({
  patients,
  escalations,
  isAuthorizedUnlocked,
  onUnlockRequest,
  onSelectPatient,
  onQuickVisit,
  onStartEpds,
  onOpenRegister,
  mode,
}) => {
  const { lang, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | FollowUpPriority>('all');
  const [phaseFilter, setPhaseFilter] = useState<'all' | 'Antenatal' | 'Postpartum'>('all');
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [workerFilter, setWorkerFilter] = useState<string>('all');

  const sortedPatients = useMemo(() => sortPatientsByPriority(patients), [patients]);

  const villages = useMemo(
    () => Array.from(new Set(patients.map((p) => p.villageCluster))).sort(),
    [patients]
  );

  const workers = useMemo(
    () =>
      Array.from(
        new Set(patients.map((p) => p.assignedAshaName || ASHA_PROFILE.name))
      ).sort(),
    [patients]
  );

  const counts = useMemo(() => {
    return {
      urgent: patients.filter((p) => p.followUpPriority === 'urgent').length,
      followUp: patients.filter((p) => p.followUpPriority === 'follow_up').length,
      routine: patients.filter((p) => p.followUpPriority === 'routine').length,
      openEscalations: escalations.filter((e) => e.status !== 'Resolved').length,
    };
  }, [patients, escalations]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedPatients.filter((p) => {
      if (priorityFilter !== 'all' && p.followUpPriority !== priorityFilter) {
        return false;
      }
      if (phaseFilter !== 'all' && p.phase !== phaseFilter) {
        return false;
      }
      if (villageFilter !== 'all' && p.villageCluster !== villageFilter) {
        return false;
      }
      const workerName = p.assignedAshaName || ASHA_PROFILE.name;
      if (workerFilter !== 'all' && workerName !== workerFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const searchable = [
        p.householdCode,
        p.sharedPatientId || '',
        p.pseudonym,
        p.firstName,
        p.villageCluster,
        p.pregnancyStage,
        workerName,
        isAuthorizedUnlocked ? p.fullName : '',
      ]
        .join(' ')
        .toLowerCase();
      return searchable.includes(q);
    });
  }, [
    sortedPatients,
    searchQuery,
    priorityFilter,
    phaseFilter,
    villageFilter,
    workerFilter,
    isAuthorizedUnlocked,
  ]);

  const translatePriority = (priority: FollowUpPriority) => {
    if (lang === 'en') return getPriorityLabel(priority);
    if (priority === 'urgent') return t('urgentAttention');
    if (priority === 'follow_up') return t('followUpRequired');
    return t('routineMonitoring');
  };

  const translateObstetricRisk = (risk: PatientRecord['obstetricRisk']) => {
    if (lang === 'en') return getObstetricRiskLabel(risk);
    if (risk === 'high') return 'ಹೆಚ್ಚಿನ ಪ್ರಸೂತಿ ಅಪಾಯ';
    if (risk === 'moderate') return 'ಮಧ್ಯಮ ಅಪಾಯ';
    return 'ಕಡಿಮೆ ಪ್ರಸೂತಿ ಅಪಾಯ';
  };

  const translateAdminStatus = (status: PatientRecord['adminStatus']) => {
    if (lang === 'en') return getAdminFollowUpLabel(status);
    if (status === 'overdue') return 'ಭೇಟಿ ವಿಳಂಬವಾಗಿದೆ';
    if (status === 'due_today') return 'ಇಂದೇ ಭೇಟಿ';
    if (status === 'referral_pending') return 'ರೆಫರಲ್ ಬಾಕಿ ಇದೆ';
    return 'ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿದೆ';
  };

  return (
    <div className="space-y-6 mhc-fade-up">
      {/* Top KPI summary bar */}
      <section aria-label="Caseload Priority Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="mhc-card p-4 border-[var(--color-status-error-border)] bg-[var(--color-status-error-bg)]/40">
          <div className="text-xs font-semibold text-[var(--color-status-error-text)]">{t('urgentAttention')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold text-[var(--color-status-error-text)] font-mono tabular-nums">
              {counts.urgent}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--color-status-error-bg)] border border-[var(--color-status-error-border)] text-[var(--color-status-error-text)] flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              {t('priority1')}
            </span>
          </div>
        </div>

        <div className="mhc-card p-4 border-[var(--color-status-warning-border)] bg-[var(--color-status-warning-bg)]/35">
          <div className="text-xs font-semibold text-[var(--color-status-warning-text)]">{t('followUpRequired')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold text-[var(--color-status-warning-text)] font-mono tabular-nums">
              {counts.followUp}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--color-status-warning-bg)] border border-[var(--color-status-warning-border)] text-[var(--color-status-warning-text)]">
              {t('priority2')}
            </span>
          </div>
        </div>

        <div className="mhc-card p-4 border-[var(--color-status-success-border)] bg-[var(--color-status-success-bg)]/35">
          <div className="text-xs font-semibold text-[var(--color-status-success-text)]">{t('routineMonitoring')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold text-[var(--color-status-success-text)] font-mono tabular-nums">
              {counts.routine}
            </span>
            <span className="text-xs font-semibold text-[var(--color-status-success-text)] flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              {t('priority3')}
            </span>
          </div>
        </div>

        <div className="mhc-card p-4">
          <div className="text-xs font-semibold text-[var(--color-text-secondary)]">{t('openEscalations')}</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-bold text-[var(--color-text-brand)] font-mono tabular-nums">
              {counts.openEscalations}
            </span>
            <span className="text-xs font-medium text-[var(--color-text-tertiary)]">PHC / CHC</span>
          </div>
        </div>
      </section>

      {/* Search & Segmented Priority Filters */}
      <section className="mhc-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <label htmlFor="patient-search" className="sr-only">
              {t('searchPlaceholder')}
            </label>
            <Search
              className="w-4 h-4 text-[var(--color-text-brand)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="patient-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="mhc-input w-full min-h-[44px] pl-10 pr-4 py-2 text-sm rounded-xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRegister}
              className="mhc-btn-primary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              {t('registerPatient')}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--color-border-subtle)]">
          <div
            className="grid grid-cols-2 sm:flex sm:items-center gap-1 p-1 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl"
            role="group"
            aria-label="Filter by follow-up priority"
          >
            {(
              [
                { id: 'all', label: `${t('allFilter')} (${patients.length})` },
                { id: 'urgent', label: `${t('urgentFilter')} (${counts.urgent})` },
                { id: 'follow_up', label: `${t('followUpFilter')} (${counts.followUp})` },
                { id: 'routine', label: `${t('routineFilter')} (${counts.routine})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPriorityFilter(tab.id)}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  priorityFilter === tab.id
                    ? 'bg-[var(--color-berry-600)] text-white'
                    : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-brand-hover)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl self-start sm:self-auto"
            role="group"
            aria-label="Filter by maternity phase"
          >
            {(
              [
                { id: 'all', label: t('allStages') },
                { id: 'Antenatal', label: t('antenatal') },
                { id: 'Postpartum', label: t('postpartum') },
              ] as const
            ).map((phase) => (
              <button
                key={phase.id}
                type="button"
                onClick={() => setPhaseFilter(phase.id)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  phaseFilter === phase.id
                    ? 'bg-[var(--color-berry-600)] text-white'
                    : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-brand-hover)]'
                }`}
              >
                {phase.label}
              </button>
            ))}
          </div>
        </div>

        {/* Village & Assigned ASHA Worker Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--color-border-subtle)]">
          <div>
            <label htmlFor="beneficiary-village-filter" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              {t('villageFilterLabel')}
            </label>
            <select
              id="beneficiary-village-filter"
              data-testid="beneficiary-village-filter"
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              className="mhc-input w-full min-h-[42px] px-3 py-1.5 text-xs sm:text-sm rounded-xl"
            >
              <option value="all">{t('allVillages')}</option>
              {villages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="beneficiary-worker-filter" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              {t('workerFilterLabel')}
            </label>
            <select
              id="beneficiary-worker-filter"
              data-testid="beneficiary-worker-filter"
              value={workerFilter}
              onChange={(e) => setWorkerFilter(e.target.value)}
              className="mhc-input w-full min-h-[42px] px-3 py-1.5 text-xs sm:text-sm rounded-xl"
            >
              <option value="all">{t('allWorkers')}</option>
              {workers.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Privacy Notice Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl text-xs text-[var(--color-text-secondary)]">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[var(--color-text-brand)] shrink-0" aria-hidden="true" />
          <span>
            {isAuthorizedUnlocked ? t('privacyBannerUnlocked') : t('privacyBannerLocked')}
          </span>
        </div>
        {!isAuthorizedUnlocked && (
          <button
            type="button"
            onClick={onUnlockRequest}
            className="text-[var(--color-text-brand)] font-semibold hover:underline text-left sm:text-right whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('unlockAuthorizedView')}
          </button>
        )}
      </div>

      {/* Risk-Prioritized Patient Cards */}
      <section aria-label={mode === 'priority' ? t('navDashboard') : t('navPatients')}>
        {filteredPatients.length === 0 ? (
          <div className="mhc-card p-10 text-center space-y-3">
            <p className="text-base font-semibold text-[var(--color-text-primary)]">{t('noPatientsMatch')}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPriorityFilter('all');
                setPhaseFilter('all');
                setVillageFilter('all');
                setWorkerFilter('all');
              }}
              className="mhc-btn-primary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer"
            >
              {t('resetFilters')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4" data-testid="patient-card-list">
            {filteredPatients.map((patient) => {
              const mental = getMentalWellnessIndicator(patient);
              const priorityLabel = translatePriority(patient.followUpPriority);

              const priorityBadgeStyle =
                patient.followUpPriority === 'urgent'
                  ? 'bg-[var(--color-status-error-bg)] text-[var(--color-status-error-text)] border-[var(--color-status-error-border)]'
                  : patient.followUpPriority === 'follow_up'
                  ? 'bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-text)] border-[var(--color-status-warning-border)]'
                  : 'bg-[var(--color-status-success-bg)] text-[var(--color-status-success-text)] border-[var(--color-status-success-border)]';

              const obstetricStyle =
                patient.obstetricRisk === 'high'
                  ? 'text-[var(--color-status-error-text)]'
                  : patient.obstetricRisk === 'moderate'
                  ? 'text-[var(--color-status-warning-text)]'
                  : 'text-[var(--color-status-success-text)]';

              const mentalStyle =
                mental.tier === 'safety_alert' || mental.tier === 'elevated'
                  ? 'text-[var(--color-status-error-text)]'
                  : mental.tier === 'watch'
                  ? 'text-[var(--color-status-warning-text)]'
                  : mental.tier === 'unscreened'
                  ? 'text-[var(--color-text-tertiary)]'
                  : 'text-[var(--color-status-success-text)]';

              const adminStyle =
                patient.adminStatus === 'overdue'
                  ? 'text-[var(--color-status-error-text)]'
                  : patient.adminStatus === 'due_today' || patient.adminStatus === 'referral_pending'
                  ? 'text-[var(--color-status-warning-text)]'
                  : 'text-[var(--color-status-success-text)]';

              return (
                <article
                  key={patient.id}
                  data-testid={`patient-card-${patient.householdCode}`}
                  className="mhc-card mhc-card-hover p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top Metadata Line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-[var(--color-text-tertiary)] font-mono tabular-nums">
                        <span className="font-semibold text-[var(--color-text-primary)]">{patient.householdCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{patient.villageCluster}</span>
                        {patient.hasReliableLocation && patient.distanceKm !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{patient.distanceKm.toFixed(1)} km</span>
                          </>
                        )}
                      </div>
                      <span className={`font-semibold px-2.5 py-0.5 rounded-lg border inline-flex items-center gap-1.5 ${priorityBadgeStyle}`}>
                        {patient.followUpPriority === 'urgent' && (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {priorityLabel}
                      </span>
                    </div>

                    {/* Pseudonymous Name & Pregnancy Stage */}
                    <div>
                      <h3 className="text-lg font-display font-bold text-[var(--color-text-primary)] leading-snug">
                        {isAuthorizedUnlocked ? `${patient.firstName} · ${patient.fullName}` : patient.pseudonym}
                      </h3>
                      <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
                        {patient.pregnancyStage}
                        <span className="mx-2 text-[var(--color-text-brand)]" aria-hidden="true">·</span>
                        <span className="text-[var(--color-text-tertiary)]">
                          {t('availableLabel')}: {patient.homeAvailability}
                        </span>
                      </p>
                    </div>

                    {/* Visit Dates Row */}
                    <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-[var(--color-border-subtle)] text-xs">
                      <div>
                        <span className="text-[var(--color-text-tertiary)] block">{t('lastVisit')}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--color-text-primary)] mt-0.5 block">
                          {patient.lastVisitDate}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--color-text-tertiary)] block">{t('nextScheduledVisit')}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--color-text-brand)] mt-0.5 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
                          {patient.nextScheduledVisit}
                        </span>
                      </div>
                    </div>

                    {/* Three Explicitly Separate Indicators */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl px-3 py-2">
                        <span className="text-[var(--color-text-tertiary)] block">{t('obstetricRisk')}</span>
                        <span className={`font-semibold mt-0.5 block ${obstetricStyle}`}>
                          {translateObstetricRisk(patient.obstetricRisk)}
                        </span>
                      </div>

                      <div className="bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl px-3 py-2">
                        <span className="text-[var(--color-text-tertiary)] block">{t('mentalWellness')}</span>
                        <span className={`font-semibold mt-0.5 flex items-center gap-1 ${mentalStyle}`}>
                          {mental.safetyAlert && <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[var(--color-text-brand)]" aria-hidden="true" />}
                          {isAuthorizedUnlocked || !mental.safetyAlert
                            ? mental.shortLabel
                            : lang === 'kn'
                            ? 'ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ (ನಿರ್ಬಂಧಿತ)'
                            : 'Safety Alert (Restricted)'}
                        </span>
                      </div>

                      <div className="bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-xl px-3 py-2">
                        <span className="text-[var(--color-text-tertiary)] block">{t('followUpStatus')}</span>
                        <span className={`font-semibold mt-0.5 block ${adminStyle}`}>
                          {translateAdminStatus(patient.adminStatus)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onQuickVisit(patient)}
                        className="mhc-btn-primary min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ClipboardPlus className="w-4 h-4" aria-hidden="true" />
                        {t('quickVisitNow')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartEpds(patient)}
                        className="mhc-btn-secondary min-h-[44px] px-3.5 py-2 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t('epdsScreen')}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectPatient(patient.id)}
                      className="min-h-[44px] px-3 py-2 text-sm font-semibold text-[var(--color-text-brand)] hover:text-[var(--color-text-on-accent)] hover:bg-[var(--color-lime-400)] rounded-xl transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t('viewProfile')}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
