import { useEffect, useState } from 'react';
import { CalendarDays, Check, Minus, Pencil, Plus, X } from 'lucide-react';
import type { PregnancyProfile } from '../types/pregnancy';
import {
  computeDueDateFromGestation,
  computeGestationFromDueDate,
  getTrimesterLabel,
} from '../lib/clinical';

interface TopHeaderProps {
  profile: PregnancyProfile;
  onSaveProfile: (updated: {
    motherName: string;
    gestationalWeeks: number;
    gestationalDays: number;
    dueDate: string;
  }) => Promise<void>;
}

const AVATAR_PATH = '/src/assets/images/profile_mother_avatar_1796473249084.jpg';

export default function TopHeader({
  profile,
  onSaveProfile,
}: TopHeaderProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [motherName, setMotherName] = useState(profile.motherName);
  const [weeks, setWeeks] = useState(profile.gestationalWeeks);
  const [days, setDays] = useState(profile.gestationalDays);
  const [dueDate, setDueDate] = useState(profile.dueDate);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [inlineWeekInput, setInlineWeekInput] = useState(String(profile.gestationalWeeks));
  const [inlineDay, setInlineDay] = useState(profile.gestationalDays);
  const [inlineDueDate, setInlineDueDate] = useState(profile.dueDate);
  const [inlineSaving, setInlineSaving] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    setMotherName(profile.motherName);
    setWeeks(profile.gestationalWeeks);
    setDays(profile.gestationalDays);
    setDueDate(profile.dueDate);
    setInlineWeekInput(String(profile.gestationalWeeks));
    setInlineDay(profile.gestationalDays);
    setInlineDueDate(profile.dueDate);
  }, [profile]);

  const displayWeeks = profile.gestationalWeeks;
  const displayDays = profile.gestationalDays;
  const totalElapsedDays = Math.max(0, Math.min(280, displayWeeks * 7 + displayDays));
  const progressPercent = Math.round((totalElapsedDays / 280) * 100);
  const daysRemaining = Math.max(0, 280 - totalElapsedDays);
  const trimester = getTrimesterLabel(displayWeeks);

  const handleWeeksDaysChange = (nextWeeks: number, nextDays: number) => {
    const clampedW = Math.max(4, Math.min(42, nextWeeks));
    const clampedD = Math.max(0, Math.min(6, nextDays));
    setWeeks(clampedW);
    setDays(clampedD);
    setDueDate(computeDueDateFromGestation(clampedW, clampedD));
  };

  const handleDueDateChange = (nextDueDate: string) => {
    setDueDate(nextDueDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) {
      const derived = computeGestationFromDueDate(nextDueDate);
      setWeeks(Math.max(4, Math.min(42, derived.weeks)));
      setDays(derived.days);
    }
  };

  const handleSubmitProfile = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveProfile({
        motherName: motherName.trim() || 'Mother',
        gestationalWeeks: weeks,
        gestationalDays: days,
        dueDate,
      });
      setShowProfileModal(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not update schedule.');
    } finally {
      setSaving(false);
    }
  };

  const parsedInlineWeek = (() => {
    const n = Number(inlineWeekInput);
    if (!Number.isFinite(n)) return profile.gestationalWeeks;
    return Math.max(4, Math.min(42, Math.round(n)));
  })();

  const hasInlineChanges =
    parsedInlineWeek !== profile.gestationalWeeks ||
    inlineDay !== profile.gestationalDays ||
    inlineDueDate !== profile.dueDate;

  const persistInlineSchedule = async (nextW: number, nextD: number, nextDue: string) => {
    setInlineSaving(true);
    setInlineError(null);
    try {
      await onSaveProfile({
        motherName: profile.motherName || 'Mother',
        gestationalWeeks: nextW,
        gestationalDays: nextD,
        dueDate: nextDue,
      });
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'Could not update pregnancy schedule.');
    } finally {
      setInlineSaving(false);
    }
  };

  const handleInlineWeekInputChange = (raw: string) => {
    setInlineWeekInput(raw);
    setInlineError(null);
    const n = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(n) && n >= 4 && n <= 42) {
      const clampedW = Math.round(n);
      setInlineDueDate(computeDueDateFromGestation(clampedW, inlineDay));
    }
  };

  const handleStepWeek = async (delta: number) => {
    const nextW = Math.max(4, Math.min(42, parsedInlineWeek + delta));
    const nextDue = computeDueDateFromGestation(nextW, inlineDay);
    setInlineWeekInput(String(nextW));
    setInlineDueDate(nextDue);
    await persistInlineSchedule(nextW, inlineDay, nextDue);
  };

  const handleSelectInlineDay = async (nextD: number) => {
    const clampedD = Math.max(0, Math.min(6, nextD));
    const nextDue = computeDueDateFromGestation(parsedInlineWeek, clampedD);
    setInlineDay(clampedD);
    setInlineWeekInput(String(parsedInlineWeek));
    setInlineDueDate(nextDue);
    await persistInlineSchedule(parsedInlineWeek, clampedD, nextDue);
  };

  const handleInlineSave = async () => {
    const nextW = parsedInlineWeek;
    const nextD = Math.max(0, Math.min(6, inlineDay));
    const nextDue = /^\d{4}-\d{2}-\d{2}$/.test(inlineDueDate)
      ? inlineDueDate
      : computeDueDateFromGestation(nextW, nextD);
    setInlineWeekInput(String(nextW));
    setInlineDueDate(nextDue);
    await persistInlineSchedule(nextW, nextD, nextDue);
  };

  const initials = (profile.motherName || 'M')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <section className="mhc-hero rounded-[28px] p-6 sm:p-8 space-y-6">
        {/* Greeting & Countdown Highlight */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              aria-label="Edit gestational schedule"
              title="Edit pregnancy week & due date"
              className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-[var(--color-berry-200)] bg-[var(--color-bg-surface-sunken)] flex items-center justify-center shrink-0 shadow-sm hover:ring-2 hover:ring-[var(--color-berry-600)]/25 transition-all cursor-pointer mt-0.5"
            >
              {!avatarFailed ? (
                <img
                  src={AVATAR_PATH}
                  alt={profile.motherName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-sm font-semibold text-[var(--color-text-brand)]">{initials}</span>
              )}
            </button>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-brand)]">
                {trimester} · {profile.motherName}
              </p>
              <h1 className="text-2xl sm:text-[30px] font-display font-bold text-[var(--color-text-brand)] tracking-tight leading-tight">
                3D Baby Growth &amp; Ultrasound Tracker
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-end shrink-0">
            <div className="flex items-center gap-3 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] px-4 py-2.5">
              <span className="text-2xl sm:text-3xl font-display font-bold text-[var(--color-text-brand)] tabular-nums leading-none">
                {daysRemaining}
              </span>
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-primary)] leading-tight">days remaining</p>
                <p className="text-[11px] text-[var(--color-text-tertiary)] tabular-nums mt-0.5">
                  Week {displayWeeks}, Day {displayDays} · {progressPercent}%
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="mhc-btn-secondary min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Due Date
            </button>
          </div>
        </div>

        {/* Spacious Full-Width Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--color-text-tertiary)] tabular-nums">
            <span>Week 4</span>
            <span className="hidden sm:inline">Week 14 · 2nd Trimester</span>
            <span className="hidden sm:inline">Week 28 · 3rd Trimester</span>
            <span className="font-semibold text-[var(--color-text-brand)]">Week 40 ({progressPercent}%)</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Pregnancy progress"
            className="w-full h-3.5 rounded-full progress-track-hatched border border-[var(--color-border-subtle)] overflow-hidden p-0.5"
          >
            <div
              className="h-full rounded-full bg-[var(--color-berry-600)] transition-all duration-500 flex items-center justify-end pr-1"
              style={{ width: `${Math.max(6, Math.min(100, progressPercent))}%` }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-bg-surface-sunken)]" />
            </div>
          </div>
        </div>

        {/* Direct, Easy-to-Use Pregnancy Week & Day Controls */}
        <div className="pt-5 border-t border-[var(--color-border-subtle)] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* Pregnancy Week Stepper + Direct Input */}
            <div className="rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="inline-pregnancy-week"
                  className="text-xs font-semibold text-[var(--color-text-brand)]"
                >
                  Pregnancy Week
                </label>
                <span className="text-[11px] text-[var(--color-text-tertiary)]">4 to 42 wks</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={inlineSaving || parsedInlineWeek <= 4}
                  onClick={() => void handleStepWeek(-1)}
                  aria-label="Decrease pregnancy week"
                  className="w-10 h-10 rounded-xl bg-[var(--color-bg-surface)] hover:bg-[var(--color-berry-700)] disabled:opacity-40 text-[var(--color-text-brand)] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  id="inline-pregnancy-week"
                  type="number"
                  min={4}
                  max={42}
                  value={inlineWeekInput}
                  onChange={(e) => handleInlineWeekInputChange(e.target.value)}
                  onBlur={() => setInlineWeekInput(String(parsedInlineWeek))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleInlineSave();
                  }}
                  className="mhc-input w-full h-10 rounded-xl px-3 text-center text-base font-semibold tabular-nums"
                />
                <button
                  type="button"
                  disabled={inlineSaving || parsedInlineWeek >= 42}
                  onClick={() => void handleStepWeek(1)}
                  aria-label="Increase pregnancy week"
                  className="w-10 h-10 rounded-xl bg-[var(--color-bg-surface)] hover:bg-[var(--color-berry-700)] disabled:opacity-40 text-[var(--color-text-brand)] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
                {hasInlineChanges && (
                  <button
                    type="button"
                    disabled={inlineSaving}
                    onClick={() => void handleInlineSave()}
                    className="mhc-btn-primary h-10 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {inlineSaving ? 'Saving…' : 'Save'}
                  </button>
                )}
              </div>
            </div>

            {/* Extra Days One-Tap Selector */}
            <div className="rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-text-brand)]">Extra Days</span>
                <span className="text-[11px] text-[var(--color-text-tertiary)] tabular-nums">+{inlineDay}d</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Gestational extra days">
                {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={inlineSaving}
                    onClick={() => void handleSelectInlineDay(d)}
                    aria-pressed={inlineDay === d}
                    className={`h-10 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      inlineDay === d
                        ? 'bg-[var(--color-berry-600)] text-white border border-[var(--color-berry-200)]'
                        : 'bg-[var(--color-bg-surface-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-surface-sunken)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {inlineError && (
            <p className="text-xs font-semibold text-[var(--color-text-on-accent)] bg-[var(--color-bg-accent)] border border-[var(--color-border-brand)] rounded-xl px-3.5 py-2">
              {inlineError}
            </p>
          )}
        </div>
      </section>

      {/* Edit Pregnancy Week & Due Date Modal */}
      {showProfileModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Update Pregnancy Week and Due Date"
          className="fixed inset-0 z-50 bg-[var(--color-bg-surface-sunken)] backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-[var(--color-bg-surface)] rounded-[28px] border border-[var(--color-berry-200)] shadow-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-[var(--color-text-brand)]" />
                <h2 className="text-lg font-display font-bold text-[var(--color-text-brand)]">
                  Pregnancy Schedule
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-full text-[var(--color-text-brand)] hover:bg-[var(--color-bg-surface-sunken)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveError && (
              <p className="text-xs font-semibold text-[var(--color-text-on-accent)] bg-[var(--color-bg-accent)] border border-[var(--color-border-brand)] rounded-2xl p-3">
                {saveError}
              </p>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  className="mhc-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
                    Current Week (4–42)
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={42}
                    value={weeks}
                    onChange={(e) => handleWeeksDaysChange(Number(e.target.value), days)}
                    className="mhc-input w-full rounded-2xl px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
                    Day (0–6)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={days}
                    onChange={(e) => handleWeeksDaysChange(weeks, Number(e.target.value))}
                    className="mhc-input w-full rounded-2xl px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
                  Estimated Delivery Date (EDD)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => handleDueDateChange(e.target.value)}
                  className="mhc-input w-full rounded-2xl px-3.5 py-2.5 text-sm tabular-nums"
                />
                <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1.5">
                  Changing either your week or due date updates your unified maternal profile and 3D model automatically.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-border-subtle)]">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="mhc-btn-secondary px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSubmitProfile()}
                className="mhc-btn-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-full disabled:opacity-60 text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
