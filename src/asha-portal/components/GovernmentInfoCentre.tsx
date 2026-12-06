import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Pause,
  PhoneCall,
  Play,
  Share2,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { GOVERNMENT_INFO_CARDS, NUTRITION_BANNER_PATH } from '../data/seedData';
import { GovernmentInfoCard, InfoCategory } from '../types/portal';
import { useLanguage } from '../i18n/LanguageContext';
import { speakText } from '../utils/speech';

const CATEGORIES: InfoCategory[] = [
  'Nutrition',
  'Financial Benefits',
  'Immunization',
  'Emergency Contacts',
];

export const GovernmentInfoCentre: React.FC = () => {
  const { lang, t } = useLanguage();

  const [activeCategory, setActiveCategory] = useState<InfoCategory>('Nutrition');
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [shareCard, setShareCard] = useState<GovernmentInfoCard | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [demoSmsStatus, setDemoSmsStatus] = useState<string | null>(null);
  const [demoRecipientPhone, setDemoRecipientPhone] = useState('');

  const cards = useMemo(
    () => GOVERNMENT_INFO_CARDS.filter((c) => c.category === activeCategory),
    [activeCategory]
  );

  // Stop active playback when language changes or component unmounts
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingCardId(null);
    setIsPaused(false);
    setSpeechNotice(null);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [lang]);

  const getLocalizedCard = (card: GovernmentInfoCard) => ({
    title: lang === 'kn' && card.titleKn ? card.titleKn : card.title,
    explanation:
      lang === 'kn' && card.simpleExplanationKn
        ? card.simpleExplanationKn
        : card.simpleExplanation,
    eligibility: lang === 'kn' && card.eligibilityKn ? card.eligibilityKn : card.eligibility,
    benefits: lang === 'kn' && card.benefitsKn ? card.benefitsKn : card.benefits,
  });

  const translateCategory = (cat: InfoCategory) => {
    switch (cat) {
      case 'Nutrition':
        return t('catNutrition');
      case 'Financial Benefits':
        return t('catFinancial');
      case 'Immunization':
        return t('catImmunization');
      case 'Emergency Contacts':
        return t('catEmergency');
    }
  };

  const handlePlay = (card: GovernmentInfoCard) => {
    setSpeechNotice(null);
    const loc = getLocalizedCard(card);
    const script = `${loc.title}. ${loc.explanation} ${t('eligibilityPrefix')}: ${loc.eligibility}. ${t('benefitsPrefix')}: ${loc.benefits}.`;

    const res = speakText({
      text: script,
      lang,
      onEnd: () => {
        setSpeakingCardId(null);
        setIsPaused(false);
      },
      onError: (msg) => {
        setSpeakingCardId(null);
        setIsPaused(false);
        setSpeechNotice(msg);
      },
    });

    if (res.unavailableKannada) {
      setSpeakingCardId(null);
      setIsPaused(false);
      setSpeechNotice(t('kannadaVoiceUnavailable'));
      return;
    }

    if (res.started) {
      setSpeakingCardId(card.id);
      setIsPaused(false);
    }
  };

  const handlePauseResume = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const handleStop = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingCardId(null);
    setIsPaused(false);
  };

  const buildShareText = (card: GovernmentInfoCard) => {
    const loc = getLocalizedCard(card);
    return `${loc.title}\n\n${loc.explanation}\n${t('eligibilityPrefix')}: ${loc.eligibility}\n${t('benefitsPrefix')}: ${loc.benefits}\n${t('sourcePrefix')}: ${card.officialSource} (${card.lastVerifiedDate})`;
  };

  const handleCopySummary = async (card: GovernmentInfoCard) => {
    const text = buildShareText(card);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedId(card.id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      setCopiedId(card.id);
      setTimeout(() => setCopiedId(null), 2500);
    }
  };

  const handleDeviceShare = async (card: GovernmentInfoCard) => {
    const loc = getLocalizedCard(card);
    const text = buildShareText(card);
    if (navigator.share) {
      try {
        await navigator.share({
          title: loc.title,
          text,
        });
      } catch {
        // Cancelled
      }
    } else {
      await handleCopySummary(card);
    }
  };

  const handleDemoSmsPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoRecipientPhone.trim()) return;
    setDemoSmsStatus(
      lang === 'kn'
        ? `ಪೂರ್ವವೀಕ್ಷಣೆ ಮಾತ್ರ: ${demoRecipientPhone.trim()} ಸಂಖ್ಯೆಗೆ ಕನ್ನಡ/ಇಂಗ್ಲಿಷ್ ಸಾರಾಂಶ ಸಿದ್ಧವಾಗಿದೆ. ಯಾವುದೇ ಲೈವ್ SMS ಕಳುಹಿಸಲಾಗಿಲ್ಲ.`
        : `Preview Only: Bilingual summary prepared for ${demoRecipientPhone.trim()}. No live SMS gateway is connected.`
    );
  };

  return (
    <div className="space-y-6 mhc-fade-up">
      {/* Header + Category Tabs */}
      <section className="mhc-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[var(--color-text-brand)]">{t('infoTitle')}</h2>
            <p className="text-xs text-[var(--color-text-tertiary)]">{t('infoSubtitle')}</p>
          </div>
          {speechNotice && (
            <span
              role="status"
              data-testid="speech-notice"
              className="text-xs text-[var(--color-text-brand)] bg-[var(--color-bg-surface-sunken)] px-3 py-2 rounded-lg border border-[var(--color-berry-200)]"
            >
              {speechNotice}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="Information Categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat}
              onClick={() => setActiveCategory(cat)}
              className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                activeCategory === cat
                  ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] border-[var(--color-border-brand)] font-semibold'
                  : 'bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-brand)] hover:text-[var(--color-text-brand-hover)]'
              }`}
            >
              {translateCategory(cat)}
            </button>
          ))}
        </div>
      </section>

      {/* Editorial Nutrition Visual Banner when viewing Nutrition */}
      {activeCategory === 'Nutrition' && (
        <div className="mhc-card rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-3 items-stretch">
          <div className="md:col-span-1 bg-[var(--color-bg-surface-sunken)] min-h-[160px] relative">
            <img
              src={NUTRITION_BANNER_PATH}
              alt="Maternal nutrition foods including spinach, lentils, citrus, milk, and IFA tablets"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-2 p-5 flex flex-col justify-center space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-brand)]">
              {lang === 'kn' ? 'ಮನೆ ಭೇಟಿ ಮಾರ್ಗದರ್ಶನ' : 'Home Counseling Aid'}
            </span>
            <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
              {lang === 'kn'
                ? 'ದೈನಂದಿನ ಪೌಷ್ಟಿಕ ತಟ್ಟೆ ಮತ್ತು ಕಬ್ಬಿಣಾಂಶ ಹೀರಿಕೊಳ್ಳುವಿಕೆ'
                : 'Daily Maternal Plate & Iron Absorption Tip'}
            </h3>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              {lang === 'kn'
                ? 'ಕಬ್ಬಿಣಾಂಶ ಹೀರಿಕೊಳ್ಳುವಿಕೆಯನ್ನು ಹೆಚ್ಚಿಸಲು ಹಸಿರು ಸೊಪ್ಪು, ಬೇಳೆಕಾಳು ಮತ್ತು IFA ಮಾತ್ರೆಗಳನ್ನು ನಿಂಬೆ ಅಥವಾ ಕಿತ್ತಳೆ ರಸದೊಂದಿಗೆ ಸೇವಿಸಿ. ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆಗಳು ಮತ್ತು ಹಾಲನ್ನು ಕನಿಷ್ಠ 2 ಗಂಟೆಗಳ ಅಂತರದಲ್ಲಿ ತೆಗೆದುಕೊಳ್ಳಿ.'
                : 'Pair iron-rich greens, pulses, and IFA tablets with vitamin C (lemon or orange) to improve iron absorption. Keep calcium tablets and dairy at least 2 hours apart from IFA tablets.'}
            </p>
          </div>
        </div>
      )}

      {/* Information Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5" aria-label={translateCategory(activeCategory)}>
        {cards.map((card) => {
          const isSpeaking = speakingCardId === card.id;
          const loc = getLocalizedCard(card);

          return (
            <article
              key={card.id}
              data-testid={`info-card-${card.id}`}
              className="mhc-card mhc-card-hover rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-tertiary)]">
                  <span className="font-semibold text-[var(--color-text-brand)]">{translateCategory(card.category)}</span>
                  <span className="font-mono tabular-nums">{card.lastVerifiedDate}</span>
                </div>

                <h3 className="text-lg font-semibold text-[var(--color-text-primary)] leading-snug">{loc.title}</h3>

                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">{loc.explanation}</p>

                {card.helplineNumber && (
                  <div className="p-3 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] flex items-center justify-between mhc-mint-glow">
                    <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                      {lang === 'kn' ? 'ಉಚಿತ ಸಹಾಯವಾಣಿ' : 'Toll-Free Helpline'}
                    </span>
                    <span className="text-base font-semibold font-mono tabular-nums text-[var(--color-text-brand)] inline-flex items-center gap-1.5">
                      <PhoneCall className="w-4 h-4" aria-hidden="true" />
                      {card.helplineNumber}
                    </span>
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)] text-xs">
                  <div>
                    <span className="font-semibold text-[var(--color-text-brand)]">{t('eligibilityPrefix')}: </span>
                    <span className="text-[var(--color-text-secondary)]">{loc.eligibility}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--color-text-brand)]">{t('benefitsPrefix')}: </span>
                    <span className="text-[var(--color-text-secondary)]">{loc.benefits}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--color-text-brand)]">{t('sourcePrefix')}: </span>
                    <span className="text-[var(--color-text-tertiary)]">{card.officialSource}</span>
                  </div>
                </div>
              </div>

              {/* Play / Pause / Stop Audio & Share with Woman Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
                {!isSpeaking ? (
                  <button
                    type="button"
                    onClick={() => handlePlay(card)}
                    data-testid={`play-audio-${card.id}`}
                    className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 mhc-btn-secondary"
                  >
                    <Volume2 className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
                    {t('playAudio')} ({lang === 'kn' ? 'ಕನ್ನಡ' : 'EN'})
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handlePauseResume}
                      className="min-h-[44px] px-3.5 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)]"
                    >
                      {isPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('resumeAudio')}
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('pauseAudio')}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleStop}
                      className="min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 mhc-btn-secondary"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      {t('stopAudio')}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShareCard(card);
                    setDemoSmsStatus(null);
                  }}
                  className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold mhc-btn-primary rounded-lg inline-flex items-center gap-2"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  {t('shareWithWoman')}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Share with Woman Modal */}
      {shareCard && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
        >
          <div className="bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-3">
              <h3 id="share-modal-title" className="text-base font-semibold text-[var(--color-text-brand)]">
                {t('shareWithWoman')}
              </h3>
              <button
                type="button"
                onClick={() => setShareCard(null)}
                aria-label={t('close')}
                className="w-9 h-9 rounded-lg hover:bg-[var(--color-bg-surface-sunken)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg text-xs text-[var(--color-text-secondary)] whitespace-pre-line">
              {buildShareText(shareCard)}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--color-text-brand)]">
                Live Device Sharing (Functional)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopySummary(shareCard)}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold mhc-btn-primary rounded-lg inline-flex items-center gap-1.5"
                >
                  {copiedId === shareCard.id ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      Copied Summary
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      Copy Text Summary
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeviceShare(shareCard)}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium mhc-btn-secondary rounded-lg inline-flex items-center gap-1.5"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  Use Device Share Sheet
                </button>
              </div>
            </div>

            <form onSubmit={handleDemoSmsPreview} className="pt-3 border-t border-[var(--color-border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-text-brand)]">
                  SMS / WhatsApp Gateway Dispatch (Preview Only)
                </span>
                <span className="text-[11px] font-mono text-[var(--color-text-tertiary)]">No live telecom connected</span>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="demo-phone" className="sr-only">
                  Family mobile number for SMS preview
                </label>
                <input
                  id="demo-phone"
                  type="tel"
                  value={demoRecipientPhone}
                  onChange={(e) => setDemoRecipientPhone(e.target.value)}
                  placeholder="Enter family mobile (preview only)"
                  className="flex-1 min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg font-mono"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--color-bg-accent)] hover:bg-white text-[var(--color-text-on-accent)] rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  Preview SMS
                </button>
              </div>
              {demoSmsStatus && (
                <p className="text-xs text-[var(--color-text-brand)] bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] rounded-lg p-2.5">
                  {demoSmsStatus}
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
