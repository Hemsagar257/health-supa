import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Home,
  PackageCheck,
  RefreshCw,
  Settings as SettingsIcon,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '@/shared/components/AppShell';
import { useUnifiedStore } from '@/shared/store/UnifiedStoreContext';
import { ASHA_PROFILE, DEMO_TODAY } from './data/seedData';
import type {
  PatientRecord,
  PortalNotification,
} from './types/portal';
import { AshaHome, QuickActionKind } from './components/AshaHome';
import { PriorityDashboard } from './components/PriorityDashboard';
import { PatientProfile } from './components/PatientProfile';
import { EpdsWorkflow } from './components/EpdsWorkflow';
import { SmartCalendar } from './components/SmartCalendar';
import { BenefitTracker } from './components/BenefitTracker';
import { EscalationsView } from './components/EscalationsView';
import { GovernmentInfoCentre } from './components/GovernmentInfoCentre';
import { ReportsView } from './components/ReportsView';
import { HelpSupportView } from './components/HelpSupportView';
import { SettingsView } from './components/SettingsView';
import { VisitChecklistModal } from './components/VisitChecklistModal';
import {
  AddFollowUpModal,
  AuthUnlockModal,
  NotificationsDrawer,
  RegisterPatientModal,
  SyncConflictDrawer,
} from './components/Modals';
import {
  RescheduleVisitModal,
  ScheduleEditVisitModal,
} from './components/CalendarModals';
import { AshaTodayTask } from './utils/homeTasks';
import { useLanguage } from './i18n/LanguageContext';

export const AshaPortalApp: React.FC = () => {
  const { lang, setLang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const store = useUnifiedStore();
  const {
    patients,
    scheduledVisits,
    escalations,
    notifications,
    offlineDrafts,
    benefitDistributions,
    lastSuccessfulSyncAt,
    settings,
  } = store.state;

  const [offlineSimulation, setOfflineSimulation] = useState(false);
  const effectiveIsOnline = store.isOnline && !offlineSimulation;

  const [isAuthorizedUnlocked, setIsAuthorizedUnlocked] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [benefitPreselectPatientId, setBenefitPreselectPatientId] = useState<string | undefined>(
    undefined,
  );

  // Modals & Drawers
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showAddFollowUpModal, setShowAddFollowUpModal] = useState(false);
  const [showHomeScheduleModal, setShowHomeScheduleModal] = useState(false);
  const [homeRescheduleTarget, setHomeRescheduleTarget] = useState<
    (typeof scheduledVisits)[number] | null
  >(null);
  const [checklistTarget, setChecklistTarget] = useState<{
    patient: PatientRecord;
    scheduledVisitId?: string;
    initialPurpose?: string;
  } | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSyncDrawer, setShowSyncDrawer] = useState(false);
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  const openEscalationCount = useMemo(
    () => escalations.filter((e) => e.status !== 'Resolved').length,
    [escalations],
  );
  const pendingBenefitCount = useMemo(
    () => benefitDistributions.filter((b) => b.status !== 'Received').length,
    [benefitDistributions],
  );
  const conflictDraftCount = useMemo(
    () => offlineDrafts.filter((d) => d.status === 'conflict' || d.status === 'failed').length,
    [offlineDrafts],
  );

  const notifyBanner = (message: string) => {
    setStatusBanner(message);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === message ? null : cur));
    }, 4500);
  };

  const navigateToRoute = (path: string) => {
    if (path === '/asha/benefits') setBenefitPreselectPatientId(undefined);
    navigate(path);
    setMobileDrawerOpen(false);
  };

  const handleSelectPatient = (patientId: string) => {
    navigate(`/asha/patients/${patientId}`);
    setMobileDrawerOpen(false);
  };

  const handleStartEpds = (patient: PatientRecord) => {
    navigate(`/asha/patients/${patient.id}/epds`);
  };

  const handleStartHomeTaskVisit = (task: AshaTodayTask) => {
    const patient = patients.find((p) => p.id === task.patientId);
    if (!patient) return;
    setChecklistTarget({
      patient,
      scheduledVisitId: task.sourceKind === 'scheduled_visit' ? task.sourceId : undefined,
      initialPurpose: task.description,
    });
  };

  const handleCompleteHomeTask = (task: AshaTodayTask) => {
    store.completeHomeTask({
      sourceKind:
        task.sourceKind === 'follow_up_task' ? 'followup_task' : 'scheduled_visit',
      sourceId: task.sourceId,
      patientId: task.patientId,
    });
    notifyBanner(
      task.sourceKind === 'scheduled_visit'
        ? `Visit for ${task.householdCode} marked as Completed.`
        : `Follow-up task completed for ${task.householdCode}.`,
    );
  };

  const handleQuickAction = (action: QuickActionKind) => {
    if (action === 'register') {
      setShowRegisterModal(true);
    } else if (action === 'schedule') {
      setShowHomeScheduleModal(true);
    } else if (action === 'benefit') {
      setBenefitPreselectPatientId(undefined);
      navigate('/asha/benefits');
    } else if (action === 'followup') {
      setShowAddFollowUpModal(true);
    } else if (action === 'referral') {
      navigate('/asha/escalations');
    }
  };

  const handleOpenNotification = (notif: PortalNotification) => {
    store.markNotificationRead(notif.id);
    setShowNotificationsDrawer(false);
    if (notif.targetView === 'sync') {
      setShowSyncDrawer(true);
    } else if (notif.targetView === 'calendar') {
      navigate('/asha/calendar');
    } else if (notif.targetView === 'escalations') {
      navigate('/asha/escalations');
    } else if (notif.targetView === 'benefits') {
      navigate('/asha/benefits');
    } else if (notif.targetView === 'reports') {
      navigate('/asha/reports');
    } else if (notif.targetPatientId) {
      navigate(`/asha/patients/${notif.targetPatientId}`);
    }
  };

  const primaryNavItems: {
    path: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    count?: number;
    match: (pathname: string) => boolean;
  }[] = [
    {
      path: '/asha',
      label: t('navHome'),
      icon: Home,
      match: (p) => p === '/asha' || p === '/asha/',
    },
    {
      path: '/asha/patients',
      label: t('navPatients'),
      icon: Users,
      count: patients.length,
      match: (p) => p.startsWith('/asha/patients'),
    },
    {
      path: '/asha/calendar',
      label: t('navCalendar'),
      icon: Calendar,
      match: (p) => p.startsWith('/asha/calendar'),
    },
    {
      path: '/asha/benefits',
      label: t('navBenefits'),
      icon: PackageCheck,
      count: pendingBenefitCount,
      match: (p) => p.startsWith('/asha/benefits'),
    },
    {
      path: '/asha/escalations',
      label: t('navEscalations'),
      icon: AlertTriangle,
      count: openEscalationCount,
      match: (p) => p.startsWith('/asha/escalations'),
    },
    {
      path: '/asha/info',
      label: t('navInfo'),
      icon: BookOpen,
      match: (p) => p.startsWith('/asha/info'),
    },
    {
      path: '/asha/reports',
      label: t('navReports'),
      icon: BarChart3,
      match: (p) => p.startsWith('/asha/reports'),
    },
  ];

  const collapsed = settings.sidebarCollapsed;

  const PatientProfileRouteView: React.FC = () => {
    const { patientId } = useParams();
    const patient = store.getPatientById(patientId);
    return (
      <PatientProfile
        patient={patient}
        escalations={escalations}
        benefitDistributions={benefitDistributions}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        onUnlockRequest={() => setShowAuthModal(true)}
        onLockPrivacy={() => setIsAuthorizedUnlocked(false)}
        onBack={() => navigate('/asha/patients')}
        onQuickVisit={(p) => setChecklistTarget({ patient: p })}
        onStartEpds={handleStartEpds}
        onUpdatePatient={(id, patch) => {
          const res = store.updatePatient(id, patch);
          notifyBanner(
            res.offline
              ? `Profile update saved locally as offline draft.`
              : `Updated profile for ${patient.householdCode}.`,
          );
        }}
        onToggleFollowUp={store.toggleFollowUp}
        onCreateReferral={() => navigate('/asha/escalations')}
        onRecordBenefit={(id) => {
          setBenefitPreselectPatientId(id);
          navigate('/asha/benefits');
        }}
      />
    );
  };

  const EpdsRouteView: React.FC = () => {
    const { patientId } = useParams();
    const patient = store.getPatientById(patientId);
    return (
      <EpdsWorkflow
        patient={patient}
        onCancel={() => navigate(`/asha/patients/${patient.id}`)}
        onCompleteScreening={(payload) => {
          const createdEscId = store.completeEpds(payload);
          navigate(`/asha/patients/${patient.id}`);
          notifyBanner(
            createdEscId
              ? `EPDS saved (${payload.screening.totalScore}/30) and Pending Escalation created.`
              : `EPDS screening saved (${payload.screening.totalScore}/30) with follow-up reminder.`,
          );
        }}
      />
    );
  };

  return (
    <AppShell
      ashaControls={{
        isAuthorizedUnlocked,
        onTogglePrivacyLock: () =>
          isAuthorizedUnlocked
            ? setIsAuthorizedUnlocked(false)
            : setShowAuthModal(true),
        unreadNotifCount,
        onOpenNotifications: () => setShowNotificationsDrawer(true),
        pendingDraftCount: offlineDrafts.length,
        onOpenSyncDrawer: () => setShowSyncDrawer(true),
        onToggleMobileDrawer: () => setMobileDrawerOpen((prev) => !prev),
        ashaLang: lang,
        onToggleAshaLang: () => setLang(lang === 'en' ? 'kn' : 'en'),
      }}
    >
      <div className="flex-1 flex relative">
        {/* Mobile Slide-In Backdrop */}
        {mobileDrawerOpen && (
          <button
            type="button"
            aria-label={t('closeNavDrawer')}
            onClick={() => setMobileDrawerOpen(false)}
            className="lg:hidden fixed inset-0 z-30 bg-[var(--color-bg-overlay)]"
          />
        )}

        {/* Collapsible ASHA Field Sidebar (§10.8: 264px / 72px, #FFFFFF surface, berry-100 active) */}
        <aside
          data-testid="app-sidebar"
          aria-label="ASHA Saathi Sidebar"
          className={`fixed lg:sticky top-14 md:top-16 left-0 z-40 lg:z-20 h-[calc(100vh-3.5rem)] md:h-[calc(100vh-4rem)] bg-[var(--color-bg-surface)] border-r border-[var(--color-border-subtle)] flex flex-col transition-all duration-200 shrink-0 ${
            mobileDrawerOpen ? 'translate-x-0 w-[296px] shadow-[var(--shadow-xl)]' : '-translate-x-full w-[296px]'
          } lg:translate-x-0 ${collapsed ? 'lg:w-[72px]' : 'lg:w-[264px]'}`}
        >
          {/* Sidebar Header & Collapse Toggle */}
          <div className="p-4 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-2">
            <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
              <div className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--color-text-brand)] truncate">
                {t('brandName')}
              </div>
              <div className="text-xs text-[var(--color-text-tertiary)] truncate font-mono">{ASHA_PROFILE.workerId}</div>
            </div>

            {collapsed && (
              <div className="hidden lg:flex w-full justify-center">
                <span className="text-xs font-bold text-[var(--color-text-brand)]">AS</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => store.updateSettings({ sidebarCollapsed: !collapsed })}
              aria-label={collapsed ? t('expandSidebar') : t('collapseSidebar')}
              className="hidden lg:flex w-8 h-8 rounded-[var(--radius-md)] hover:bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label={t('closeNavDrawer')}
              className="lg:hidden w-9 h-9 rounded-[var(--radius-md)] hover:bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-secondary)] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="ASHA Portal Sidebar">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.match(location.pathname);

              return (
                <button
                  key={item.path}
                  type="button"
                  title={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigateToRoute(item.path)}
                  className={`relative w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] text-sm flex items-center transition-colors cursor-pointer ${
                    collapsed ? 'lg:justify-center' : 'justify-between'
                  } ${
                    isActive
                      ? 'bg-[var(--color-bg-brand-muted)] text-[var(--color-text-brand)] font-bold'
                      : 'text-[var(--color-text-secondary)] font-semibold hover:bg-[var(--color-bg-surface-hover)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--color-berry-600)]"
                    />
                  )}
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-5 h-5 shrink-0 ${isActive ? 'text-[var(--color-text-brand)]' : 'text-[var(--color-text-secondary)]'}`}
                      aria-hidden="true"
                    />
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-xs font-mono px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-[var(--color-berry-600)] text-[var(--color-text-inverse)]'
                          : 'bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-secondary)]'
                      } ${collapsed ? 'lg:hidden' : ''}`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom Sidebar Controls */}
          <div className="p-3 border-t border-[var(--color-border-subtle)] space-y-2">
            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                setShowSyncDrawer(true);
              }}
              className={`w-full min-h-[40px] px-3 py-2 rounded-[var(--radius-md)] border text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                collapsed ? 'lg:justify-center' : 'justify-between'
              } ${
                conflictDraftCount > 0
                  ? 'bg-[var(--color-status-error-bg)] border-[var(--color-status-error-border)] text-[var(--color-status-error-text)]'
                  : !effectiveIsOnline || offlineDrafts.length > 0
                    ? 'bg-[var(--color-status-warning-bg)] border-[var(--color-status-warning-border)] text-[var(--color-status-warning-text)]'
                    : 'bg-[var(--color-status-success-bg)] border-[var(--color-status-success-border)] text-[var(--color-status-success-text)] hover:brightness-95'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {effectiveIsOnline ? (
                  <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                  {conflictDraftCount > 0
                    ? `${conflictDraftCount} ${t('syncAttention')}`
                    : !effectiveIsOnline
                      ? `${t('offline')} · ${offlineDrafts.length}`
                      : offlineDrafts.length > 0
                        ? `${offlineDrafts.length} ${t('draftQueued')}`
                        : t('allSynced')}
                </span>
              </span>
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 opacity-80 ${collapsed ? 'lg:hidden' : ''}`}
                aria-hidden="true"
              />
            </button>

            <div className="space-y-1">
              <button
                type="button"
                aria-current={location.pathname.startsWith('/asha/help') ? 'page' : undefined}
                onClick={() => navigateToRoute('/asha/help')}
                className={`w-full min-h-[40px] px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                  collapsed ? 'lg:justify-center' : ''
                } ${
                  location.pathname.startsWith('/asha/help')
                    ? 'bg-[var(--color-bg-brand-muted)] text-[var(--color-text-brand)] font-bold'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface-hover)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{t('navHelp')}</span>
              </button>

              <button
                type="button"
                aria-current={location.pathname.startsWith('/asha/settings') ? 'page' : undefined}
                onClick={() => navigateToRoute('/asha/settings')}
                className={`w-full min-h-[40px] px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                  collapsed ? 'lg:justify-center' : ''
                } ${
                  location.pathname.startsWith('/asha/settings')
                    ? 'bg-[var(--color-bg-brand-muted)] text-[var(--color-text-brand)] font-bold'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface-hover)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <SettingsIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{t('navSettings')}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main ASHA Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {statusBanner && (
            <div
              role="status"
              className="nurture-alert-success px-4 py-3 text-sm flex items-center justify-between gap-2"
            >
              <span className="font-semibold text-[var(--color-status-success-text)]">{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-[var(--color-text-brand)] hover:text-[var(--color-text-brand-hover)] text-xs font-semibold shrink-0 cursor-pointer underline"
              >
                {t('dismiss')}
              </button>
            </div>
          )}

          <Routes>
            <Route
              index
              element={
                <AshaHome
                  patients={patients}
                  scheduledVisits={scheduledVisits}
                  benefitDistributions={benefitDistributions}
                  escalations={escalations}
                  isAuthorizedUnlocked={isAuthorizedUnlocked}
                  onNavigate={(dest) =>
                    navigateToRoute(dest === 'beneficiaries' ? '/asha/patients' : `/asha/${dest}`)
                  }
                  onOpenPatient={handleSelectPatient}
                  onStartVisit={handleStartHomeTaskVisit}
                  onCompleteTask={handleCompleteHomeTask}
                  onRescheduleTask={(visit) => setHomeRescheduleTarget(visit)}
                  onQuickAction={handleQuickAction}
                />
              }
            />
            <Route
              path="patients"
              element={
                <PriorityDashboard
                  mode="priority"
                  patients={patients}
                  escalations={escalations}
                  isAuthorizedUnlocked={isAuthorizedUnlocked}
                  onUnlockRequest={() => setShowAuthModal(true)}
                  onSelectPatient={handleSelectPatient}
                  onQuickVisit={(patient) => setChecklistTarget({ patient })}
                  onStartEpds={handleStartEpds}
                  onOpenRegister={() => setShowRegisterModal(true)}
                />
              }
            />
            <Route path="patients/:patientId" element={<PatientProfileRouteView />} />
            <Route path="patients/:patientId/epds" element={<EpdsRouteView />} />
            <Route
              path="calendar"
              element={
                <SmartCalendar
                  key={settings.defaultCalendarView}
                  visits={scheduledVisits}
                  patients={patients}
                  isAuthorizedUnlocked={isAuthorizedUnlocked}
                  defaultViewMode={settings.defaultCalendarView}
                  onApproveSuggestion={(id) => {
                    store.approveScheduleSuggestion(id);
                    notifyBanner('Reschedule approved and calendar updated.');
                  }}
                  onDismissSuggestion={store.dismissScheduleSuggestion}
                  onApplyVisitOrder={(ids) => {
                    store.applyVisitOrder(ids);
                    notifyBanner('Urgency-first proximity visit order applied.');
                  }}
                  onUpdateVisitStatus={(id, st) => {
                    store.updateVisitStatus(id, st);
                    notifyBanner(`Visit status updated to ${st}.`);
                  }}
                  onManualReschedule={(id, date, time) => {
                    store.manualRescheduleVisit(id, date, time);
                    notifyBanner(`Visit rescheduled to ${date} at ${time}.`);
                  }}
                  onScheduleVisit={(v) => {
                    store.scheduleVisit(v);
                    notifyBanner(`Scheduled home visit for ${v.householdCode} on ${v.scheduledDate}.`);
                  }}
                  onEditVisit={(v) => {
                    store.editVisit(v);
                    notifyBanner(`Updated visit details for ${v.householdCode}.`);
                  }}
                  onSaveVisitNotification={(id, notif) => {
                    store.saveVisitNotification(id, notif);
                    notifyBanner(`Household visit notification status: ${notif.status}.`);
                  }}
                  onOpenPatient={handleSelectPatient}
                  onQuickVisitForScheduled={(visit) => {
                    const pat = patients.find((p) => p.id === visit.patientId);
                    if (pat) {
                      setChecklistTarget({
                        patient: pat,
                        scheduledVisitId: visit.id,
                        initialPurpose: visit.purpose,
                      });
                    }
                  }}
                />
              }
            />
            <Route
              path="benefits"
              element={
                <BenefitTracker
                  distributions={benefitDistributions}
                  patients={patients}
                  isOnline={effectiveIsOnline}
                  preselectedPatientId={benefitPreselectPatientId}
                  onRecordDistribution={(rec, saveOffline) => {
                    store.recordBenefitDistribution(rec, saveOffline);
                    notifyBanner(
                      saveOffline
                        ? `Benefit entry saved locally offline for ${rec.householdCode}.`
                        : `Recorded benefit distribution for ${rec.householdCode}.`,
                    );
                  }}
                  onCorrectDistribution={(rec) => {
                    store.correctBenefitDistribution(rec);
                    notifyBanner(`Updated benefit record (${rec.householdCode}) with audit log.`);
                  }}
                  onOpenPatient={handleSelectPatient}
                />
              }
            />
            <Route
              path="escalations"
              element={
                <EscalationsView
                  escalations={escalations}
                  patients={patients}
                  scheduledVisits={scheduledVisits}
                  onUpdateEscalation={(id, st, note) => {
                    store.updateEscalation(id, st, note);
                    notifyBanner(`Escalation updated to ${st}.`);
                  }}
                  onCreateEscalation={(payload) => {
                    store.createEscalation(payload);
                    notifyBanner(`Created ${payload.priority} referral for ${payload.householdCode}.`);
                  }}
                  onSelectPatient={handleSelectPatient}
                />
              }
            />
            <Route path="info" element={<GovernmentInfoCentre />} />
            <Route
              path="reports"
              element={
                <ReportsView
                  patients={patients}
                  scheduledVisits={scheduledVisits}
                  escalations={escalations}
                  benefitDistributions={benefitDistributions}
                />
              }
            />
            <Route path="help" element={<HelpSupportView />} />
            <Route
              path="settings"
              element={
                <SettingsView
                  settings={settings}
                  onUpdateSettings={store.updateSettings}
                  isAuthorizedUnlocked={isAuthorizedUnlocked}
                  onRequestUnlock={() => setShowAuthModal(true)}
                  onLockPrivacy={() => setIsAuthorizedUnlocked(false)}
                  isOnline={effectiveIsOnline}
                  onToggleOnline={() => setOfflineSimulation((prev) => !prev)}
                  pendingDraftCount={offlineDrafts.length}
                  lastSuccessfulSyncAt={lastSuccessfulSyncAt}
                  onOpenSyncManager={() => setShowSyncDrawer(true)}
                />
              }
            />
          </Routes>
        </main>
      </div>

      {/* ASHA Modals & Drawers */}
      <RegisterPatientModal
        isOpen={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        onRegister={(newPat) => {
          const res = store.registerPatient(newPat);
          notifyBanner(
            res.offline
              ? `Saved ${newPat.householdCode} locally while offline. Queued for sync.`
              : `Registered ${newPat.householdCode} (${newPat.pseudonym}).`,
          );
        }}
        isOnline={effectiveIsOnline}
      />

      <VisitChecklistModal
        patient={checklistTarget?.patient || null}
        scheduledVisitId={checklistTarget?.scheduledVisitId}
        initialPurpose={checklistTarget?.initialPurpose}
        isOnline={effectiveIsOnline}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        settings={settings}
        onClose={() => setChecklistTarget(null)}
        onSaveVisit={(payload) => {
          store.saveChecklistVisit(payload);
          notifyBanner(
            payload.saveAsOfflineDraft
              ? 'Offline visit & checklist draft saved locally.'
              : 'Visit checklist saved and synced.',
          );
        }}
      />

      <AddFollowUpModal
        isOpen={showAddFollowUpModal}
        patients={patients}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        isOnline={effectiveIsOnline}
        onClose={() => setShowAddFollowUpModal(false)}
        onSaveFollowUp={(payload) => {
          store.saveFollowUp(payload);
          notifyBanner(
            payload.saveAsOfflineDraft ? t('followUpSavedOffline') : t('followUpSavedOnline'),
          );
        }}
      />

      <ScheduleEditVisitModal
        isOpen={showHomeScheduleModal}
        editingVisit={null}
        initialDate={DEMO_TODAY}
        patients={patients}
        existingVisits={scheduledVisits}
        isAuthorizedUnlocked={isAuthorizedUnlocked}
        onClose={() => setShowHomeScheduleModal(false)}
        onSaveNew={(newVisit) => {
          store.scheduleVisit(newVisit);
          setShowHomeScheduleModal(false);
          notifyBanner(`Scheduled home visit for ${newVisit.householdCode}.`);
        }}
        onSaveEdit={store.editVisit}
      />

      <RescheduleVisitModal
        visit={homeRescheduleTarget}
        existingVisits={scheduledVisits}
        onClose={() => setHomeRescheduleTarget(null)}
        onSave={(visitId, newDate, newTime) => {
          store.manualRescheduleVisit(visitId, newDate, newTime);
          setHomeRescheduleTarget(null);
          notifyBanner(`Visit rescheduled to ${newDate} at ${newTime}.`);
        }}
      />

      <AuthUnlockModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => {
          setIsAuthorizedUnlocked(true);
          notifyBanner('Authorized ASHA view unlocked.');
        }}
      />

      <SyncConflictDrawer
        isOpen={showSyncDrawer}
        onClose={() => setShowSyncDrawer(false)}
        isOnline={effectiveIsOnline}
        onToggleOnline={() => setOfflineSimulation((prev) => !prev)}
        drafts={offlineDrafts}
        lastSuccessfulSyncAt={lastSuccessfulSyncAt}
        onSyncNow={(simId) => {
          const outcome = store.syncOfflineQueue(simId);
          if (outcome.conflictCount > 0 || outcome.failedCount > 0) {
            notifyBanner(
              `Sync paused for ${outcome.conflictCount} conflict(s) and ${outcome.failedCount} failed draft(s).`,
            );
          } else if (outcome.syncedCount > 0) {
            notifyBanner(`Synchronized ${outcome.syncedCount} offline draft(s) cleanly.`);
          }
        }}
        onResolveConflict={(id, strategy) => {
          store.resolveOfflineConflict(id, strategy);
          notifyBanner(`Conflict resolved using "${strategy.replace('_', ' ')}" cleanly.`);
        }}
        onDiscardDraft={store.discardOfflineDraft}
      />

      <NotificationsDrawer
        isOpen={showNotificationsDrawer}
        onClose={() => setShowNotificationsDrawer(false)}
        notifications={notifications}
        onMarkAllRead={store.markAllNotificationsRead}
        onOpenNotification={handleOpenNotification}
      />
    </AppShell>
  );
};
