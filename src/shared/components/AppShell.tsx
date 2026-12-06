import React from 'react';
import {
  ArrowLeftRight,
  Baby,
  Bell,
  HeartHandshake,
  Lock,
  Menu,
  RefreshCw,
  Stethoscope,
  Unlock,
  UserCog,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { useUnifiedStore } from '@/shared/store/UnifiedStoreContext';
import { UI_COPY } from '@/pregnancy-portal/general/data/i18n';
import type { AppLanguage } from '@/shared/types/unified';

export interface AppShellAshaControls {
  isAuthorizedUnlocked: boolean;
  onTogglePrivacyLock: () => void;
  unreadNotifCount: number;
  onOpenNotifications: () => void;
  pendingDraftCount: number;
  onOpenSyncDrawer: () => void;
  onToggleMobileDrawer: () => void;
  ashaLang: 'en' | 'kn';
  onToggleAshaLang: () => void;
}

interface AppShellProps {
  children: React.ReactNode;
  ashaControls?: AppShellAshaControls;
}

export const AppShell: React.FC<AppShellProps> = ({ children, ashaControls }) => {
  const { session, switchRole } = useAuth();
  const { state, isOnline, setPatientLang } = useUnifiedStore();
  const navigate = useNavigate();
  const location = useLocation();

  const isAsha = session.role === 'asha';
  const lang = state.patientLang;

  const patientNavItems = [
    { to: '/patient', label: UI_COPY.nav.home[lang], match: (p: string) => p === '/patient' || p === '/patient/' },
    { to: '/patient/checkin', label: UI_COPY.nav.checkin[lang], match: (p: string) => p.startsWith('/patient/checkin') },
    {
      to: '/patient/nutrition',
      label: UI_COPY.nav.nutrition[lang],
      match: (p: string) =>
        p.startsWith('/patient/nutrition') ||
        p.startsWith('/patient/food-summary') ||
        p.startsWith('/patient/stage-nutrition') ||
        p.startsWith('/patient/meal-planning'),
    },
    { to: '/patient/baby-tracker', label: 'Baby tracker', match: (p: string) => p.startsWith('/patient/baby-tracker') },
    { to: '/patient/wellness', label: 'Wellness & yoga', match: (p: string) => p.startsWith('/patient/wellness') },
    {
      to: '/patient/care',
      label: 'Care & ASHA',
      match: (p: string) =>
        p.startsWith('/patient/care') ||
        p.startsWith('/patient/appointments') ||
        p.startsWith('/patient/asha') ||
        p.startsWith('/patient/progress'),
    },
  ];

  const ashaTopNavItems = [
    { to: '/asha', label: 'Home', match: (p: string) => p === '/asha' || p === '/asha/' },
    {
      to: '/asha/patients',
      label: 'Patients',
      match: (p: string) => p.startsWith('/asha/patients'),
    },
    { to: '/asha/calendar', label: 'Calendar', match: (p: string) => p.startsWith('/asha/calendar') },
    { to: '/asha/benefits', label: 'Benefits', match: (p: string) => p.startsWith('/asha/benefits') },
    { to: '/asha/escalations', label: 'Escalations', match: (p: string) => p.startsWith('/asha/escalations') },
    { to: '/asha/reports', label: 'Reports', match: (p: string) => p.startsWith('/asha/reports') },
  ];

  const handleSwitchPortal = () => {
    const nextRole = isAsha ? 'patient' : 'asha';
    switchRole(nextRole);
    navigate(nextRole === 'asha' ? '/asha' : '/patient');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      {/* WCAG 2.4.1 Skip to main content link (§10.8 / §13.2) */}
      <a href="#main-content" className="nurture-skip-link">
        Skip to main content
      </a>

      {/* Nurture Top Bar (§10.8: #FFFFFF surface, 64px height, subtle bottom border) */}
      <header className="sticky top-0 z-30 mhc-glass-nav">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand + Role Context */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isAsha && ashaControls && (
              <button
                type="button"
                onClick={ashaControls.onToggleMobileDrawer}
                aria-label="Open ASHA navigation menu"
                className="lg:hidden min-h-[40px] min-w-[40px] rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface-hover)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(isAsha ? '/asha' : '/patient')}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-[var(--radius-md)] bg-[var(--color-action-primary-bg)] group-hover:bg-[var(--color-action-primary-bg-hover)] text-[var(--color-text-inverse)] flex items-center justify-center shrink-0 transition-colors">
                {isAsha ? (
                  <Stethoscope className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <HeartHandshake className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <span className="text-base sm:text-lg font-bold tracking-tight text-[var(--color-text-primary)] block leading-tight whitespace-nowrap">
                  Maternal Health Connect
                </span>
                <span className="text-xs font-medium text-[var(--color-text-secondary)] flex items-center gap-1 leading-tight whitespace-nowrap">
                  {isAsha ? (
                    <span>ASHA Saathi · {session.name}</span>
                  ) : (
                    <>
                      <Baby className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
                      <span>Pregnancy portal · {session.name}</span>
                    </>
                  )}
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Single-line Role-Aware Primary Navigation */}
          <nav
            aria-label={isAsha ? 'ASHA Primary Navigation' : 'Pregnancy Portal Navigation'}
            className="hidden xl:flex items-center gap-5"
          >
            {(isAsha ? ashaTopNavItems : patientNavItems).map((item) => {
              const active = item.match(location.pathname);
              return (
                <button
                  key={item.to}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(item.to)}
                  className={`py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-[3px] transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--color-border-brand)] text-[var(--color-text-brand)] font-bold'
                      : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-neutral-300)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Compact Nav for md-lg Screens (Patient Portal) */}
          {!isAsha && (
            <nav
              aria-label="Pregnancy Portal Tablet Navigation"
              className="hidden md:flex xl:hidden items-center gap-3.5 overflow-x-auto"
            >
              {patientNavItems.map((item) => {
                const active = item.match(location.pathname);
                return (
                  <button
                    key={item.to}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => navigate(item.to)}
                    className={`py-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-[3px] transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--color-border-brand)] text-[var(--color-text-brand)] font-bold'
                        : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Account & Utility Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {isAsha && ashaControls ? (
              <>
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${
                    isOnline
                      ? 'bg-[var(--color-status-success-bg)] text-[var(--color-status-success-text)] border-[var(--color-status-success-border)]'
                      : 'bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-text)] border-[var(--color-status-warning-border)]'
                  }`}
                >
                  {isOnline ? (
                    <Wifi className="w-3.5 h-3.5 text-[var(--color-status-success-icon)]" aria-hidden="true" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-[var(--color-status-warning-icon)]" aria-hidden="true" />
                  )}
                  <span>{isOnline ? 'Online' : 'Offline'}</span>
                </span>

                <button
                  type="button"
                  onClick={ashaControls.onOpenSyncDrawer}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-surface-hover)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                  title="Offline sync queue"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
                  <span className="hidden sm:inline">Sync</span>
                  {ashaControls.pendingDraftCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--color-action-primary-bg)] text-[var(--color-text-inverse)] text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                      {ashaControls.pendingDraftCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={ashaControls.onTogglePrivacyLock}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    ashaControls.isAuthorizedUnlocked
                      ? 'bg-[var(--color-bg-brand-muted)] border-[var(--color-berry-200)] text-[var(--color-text-brand)] hover:bg-[var(--color-berry-200)]/60'
                      : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface-hover)] hover:text-[var(--color-text-primary)]'
                  }`}
                  title={ashaControls.isAuthorizedUnlocked ? 'Lock patient PII' : 'Unlock patient PII (PIN 1234)'}
                >
                  {ashaControls.isAuthorizedUnlocked ? (
                    <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden md:inline">
                    {ashaControls.isAuthorizedUnlocked ? 'Unlocked' : 'Privacy lock'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={ashaControls.onOpenNotifications}
                  className="relative min-h-[38px] min-w-[38px] px-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-surface-hover)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
                  aria-label={`Open notifications${ashaControls.unreadNotifCount > 0 ? `, ${ashaControls.unreadNotifCount} unread` : ''}`}
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {ashaControls.unreadNotifCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[var(--color-action-primary-bg)] text-[var(--color-text-inverse)] text-[11px] font-bold flex items-center justify-center tabular-nums">
                      {ashaControls.unreadNotifCount > 99 ? '99+' : ashaControls.unreadNotifCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={ashaControls.onToggleAshaLang}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-brand-subtle)] hover:border-[var(--color-berry-200)] text-xs font-semibold text-[var(--color-text-brand)] whitespace-nowrap transition-colors cursor-pointer"
                >
                  {ashaControls.ashaLang === 'en' ? 'EN / ಕನ್ನಡ' : 'ಕನ್ನಡ / EN'}
                </button>
              </>
            ) : (
              <>
                <select
                  aria-label="Language selector"
                  value={lang}
                  onChange={(e) => setPatientLang(e.target.value as AppLanguage)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer focus:border-[var(--color-focus-ring)]"
                >
                  <option value="en">EN</option>
                  <option value="hi">हिन्दी</option>
                  <option value="kn">ಕನ್ನಡ</option>
                </select>

                <button
                  type="button"
                  onClick={() => navigate('/patient/profile')}
                  className="min-h-[38px] px-3 py-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-brand-subtle)] hover:border-[var(--color-berry-200)] text-xs sm:text-sm font-semibold text-[var(--color-text-brand)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{UI_COPY.editProfile[lang]}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleSwitchPortal}
              className="mhc-btn-ghost min-h-[38px] px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title={isAsha ? 'Switch to Pregnancy portal' : 'Switch to ASHA portal'}
            >
              <ArrowLeftRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isAsha ? 'Pregnancy portal' : 'ASHA portal'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div id="main-content" className="flex-1 flex flex-col">
        {children}
      </div>
    </div>
  );
};
