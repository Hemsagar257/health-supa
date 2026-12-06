import React from 'react';
import {
  CheckSquare,
  Globe,
  Lock,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  Unlock,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PortalSettings } from '../types/portal';
import { ASHA_PROFILE } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';

interface SettingsViewProps {
  settings: PortalSettings;
  onUpdateSettings: (patch: Partial<PortalSettings>) => void;
  isAuthorizedUnlocked: boolean;
  onRequestUnlock: () => void;
  onLockPrivacy: () => void;
  isOnline: boolean;
  onToggleOnline: () => void;
  pendingDraftCount: number;
  lastSuccessfulSyncAt: string | null;
  onOpenSyncManager: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  isAuthorizedUnlocked,
  onRequestUnlock,
  onLockPrivacy,
  isOnline,
  onToggleOnline,
  pendingDraftCount,
  lastSuccessfulSyncAt,
  onOpenSyncManager,
}) => {
  const { lang, setLang, t } = useLanguage();

  return (
    <div className="space-y-6 mhc-fade-up" data-testid="settings-view">
      <section className="mhc-card rounded-xl p-5">
        <h2 className="text-lg font-semibold text-[var(--color-text-brand)] flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-[var(--color-text-brand)]" aria-hidden="true" />
          {t('settingsTitle')}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--color-text-tertiary)] mt-1">{t('settingsSubtitle')}</p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Worker Profile */}
        <section className="mhc-card rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[var(--color-text-brand)] flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
            {t('workerProfileHeading')}
          </h3>
          <div className="flex items-center gap-4">
            <img
              src={ASHA_PROFILE.avatarPath}
              alt={ASHA_PROFILE.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border-2 border-[var(--color-berry-200)] bg-[var(--color-bg-surface-sunken)] shrink-0"
            />
            <div className="space-y-0.5">
              <div className="text-base font-semibold text-[var(--color-text-primary)]">{ASHA_PROFILE.name}</div>
              <div className="text-xs font-mono text-[var(--color-text-brand)]">{ASHA_PROFILE.workerId}</div>
              <div className="text-xs text-[var(--color-text-tertiary)]">
                {lang === 'kn' ? ASHA_PROFILE.blockKn : ASHA_PROFILE.block}
              </div>
            </div>
          </div>
        </section>

        {/* Language & Privacy Lock */}
        <section className="mhc-card rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[var(--color-text-brand)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
            {t('privacySettingsHeading')}
          </h3>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--color-text-primary)]">
              <Globe className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
              <span>{lang === 'kn' ? 'ಆ್ಯಪ್ ಭಾಷೆ' : 'Interface Language'}</span>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  lang === 'en' ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] font-semibold' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-brand-hover)]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  lang === 'kn' ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] font-semibold' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-brand-hover)]'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
            <div className="space-y-0.5">
              <div className="text-xs sm:text-sm font-medium text-[var(--color-text-primary)] flex items-center gap-1.5">
                {isAuthorizedUnlocked ? (
                  <Unlock className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
                )}
                {isAuthorizedUnlocked ? t('unlocked') : t('privacyLock')}
              </div>
              <div className="text-xs text-[var(--color-text-tertiary)]">
                {isAuthorizedUnlocked
                  ? t('privacyBannerUnlocked')
                  : t('privacyBannerLocked')}
              </div>
            </div>

            {isAuthorizedUnlocked ? (
              <button
                type="button"
                onClick={onLockPrivacy}
                className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium mhc-btn-secondary rounded-lg"
              >
                {t('privacyLock')}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestUnlock}
                className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold mhc-btn-primary rounded-lg"
              >
                {t('unlockAuthorizedView')}
              </button>
            )}
          </div>
        </section>

        {/* Offline Storage & Sync */}
        <section className="mhc-card rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[var(--color-text-brand)] flex items-center gap-2">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
            ) : (
              <WifiOff className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
            )}
            {t('offlineSettingsHeading')}
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
              <span className="text-[var(--color-text-tertiary)] block">{t('lastSyncedLabel')}</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--color-text-primary)] mt-1 block">
                {lastSuccessfulSyncAt ? lastSuccessfulSyncAt.slice(0, 16).replace('T', ' ') : 'Local'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
              <span className="text-[var(--color-text-tertiary)] block">{t('pendingSyncLabel')}</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--color-text-brand)] mt-1 block">
                {pendingDraftCount}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleOnline}
              className="min-h-[42px] px-4 py-2 text-xs font-medium mhc-btn-secondary rounded-lg"
            >
              {isOnline ? t('simulateOffline') : t('reconnectOnline')}
            </button>
            <button
              type="button"
              onClick={onOpenSyncManager}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold mhc-btn-primary rounded-lg inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              {t('syncManagerTitle')}
            </button>
          </div>
        </section>

        {/* Fieldwork Checklist & Calendar Preferences */}
        <section className="mhc-card rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[var(--color-text-brand)] flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
            {t('checklistSettingsHeading')}
          </h3>

          <div>
            <label htmlFor="set-cal-view" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('defaultCalViewLabel')}
            </label>
            <select
              id="set-cal-view"
              value={settings.defaultCalendarView}
              onChange={(e) =>
                onUpdateSettings({
                  defaultCalendarView: e.target.value as PortalSettings['defaultCalendarView'],
                })
              }
              className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
            >
              <option value="monthly">{t('monthlyView')}</option>
              <option value="weekly">{t('weeklyView')}</option>
              <option value="daily">{t('dailyView')}</option>
            </select>
          </div>

          <div className="space-y-2.5 text-xs sm:text-sm text-[var(--color-text-primary)]">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeNutritionStepInChecklist}
                onChange={(e) =>
                  onUpdateSettings({ includeNutritionStepInChecklist: e.target.checked })
                }
                className="w-4 h-4 accent-[#902C4E] rounded"
              />
              <span>
                {lang === 'kn'
                  ? 'ಭೇಟಿ ಚೆಕ್‌ಲಿಸ್ಟ್‌ನಲ್ಲಿ ಪೌಷ್ಟಿಕ ಆಹಾರ ಪರಿಶೀಲನೆ ಹಂತವನ್ನು ಸೇರಿಸಿ'
                  : 'Include nutrition benefit verification step in Visit Checklist'}
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeReferralStepInChecklist}
                onChange={(e) =>
                  onUpdateSettings({ includeReferralStepInChecklist: e.target.checked })
                }
                className="w-4 h-4 accent-[#902C4E] rounded"
              />
              <span>
                {lang === 'kn'
                  ? 'ಭೇಟಿ ಚೆಕ್‌ಲಿಸ್ಟ್‌ನಲ್ಲಿ ವೈದ್ಯಕೀಯ ರೆಫರಲ್ ಹಂತವನ್ನು ಸೇರಿಸಿ'
                  : 'Include medical referral assessment step in Visit Checklist'}
              </span>
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
