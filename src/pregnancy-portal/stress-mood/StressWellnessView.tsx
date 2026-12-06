import { useEffect, useState } from 'react';
import { Activity, ShieldAlert, Wind } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useUnifiedStore } from '@/shared/store/UnifiedStoreContext';
import { toMaternalStageLabel, type MaternalStage } from '@/shared/types/unified';
import type { AppTab } from './types';
import { LiveCameraCoach } from './components/LiveCameraCoach';
import { PelvicBreathworkTab } from './components/PelvicBreathworkTab';

const STAGES: MaternalStage[] = [
  'Trimester 1',
  'Trimester 2',
  'Trimester 3',
  'Postpartum Recovery',
];

export function StressWellnessView() {
  const { session } = useAuth();
  const { getPatientById, addPhysioSession, state } = useUnifiedStore();
  const patient = getPatientById(session?.patientId);

  const [stage, setStage] = useState<MaternalStage>(() =>
    toMaternalStageLabel(patient.stage),
  );
  const [activeTab, setActiveTab] = useState<AppTab>('pose-coach');
  const [syncedNotice, setSyncedNotice] = useState<string | null>(null);

  useEffect(() => {
    setStage(toMaternalStageLabel(patient.stage));
  }, [patient.id, patient.stage]);

  const patientSessionsCount = state.physioSessions.filter(
    (s) => s.patientId === patient.id,
  ).length;

  return (
    <div className="space-y-6 pb-8 mhc-fade-up">
      {/* Studio Overview & Maternal Stage Selector */}
      <section className="mhc-hero p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-text-brand)]">
              ManoMaatru Wellness &amp; Physio Studio · {patient.name}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[var(--color-text-brand)] mt-1">
              Prenatal Yoga, Pelvic Care &amp; Stress Relief
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1.5 max-w-2xl leading-relaxed">
              Stage-adapted prenatal posture coaching with real-time camera tracking alongside guided pelvic floor release and calming breathwork.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {patientSessionsCount > 0 && (
              <span className="px-3.5 py-1.5 rounded-xl bg-[var(--color-bg-brand-subtle)] border border-[var(--color-berry-200)] text-xs font-semibold text-[var(--color-text-brand)] tabular-nums mhc-mint-glow">
                {patientSessionsCount} {patientSessionsCount === 1 ? 'session' : 'sessions'} synced with ASHA
              </span>
            )}
          </div>
        </div>

        {/* Trimester / Postpartum Stage Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[var(--color-border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--color-text-tertiary)] mr-1">
              Current Stage:
            </span>
            {STAGES.map((item) => {
              const selected = stage === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setStage(item)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                    selected
                      ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] border-[var(--color-border-brand)] mhc-mint-glow'
                      : 'bg-[var(--color-bg-surface-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-brand)] hover:text-[var(--color-text-brand-hover)]'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          {/* 2 Studio Tabs */}
          <div
            role="tablist"
            aria-label="Wellness studio modes"
            className="inline-flex items-center p-1 rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pose-coach'}
              onClick={() => setActiveTab('pose-coach')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'pose-coach'
                  ? 'bg-[var(--color-berry-600)] text-white shadow-sm'
                  : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-brand-hover)]'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Live Camera Yoga &amp; Physio
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pelvic-breathwork'}
              onClick={() => setActiveTab('pelvic-breathwork')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'pelvic-breathwork'
                  ? 'bg-[var(--color-berry-600)] text-white shadow-sm'
                  : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-brand-hover)]'
              }`}
            >
              <Wind className="w-3.5 h-3.5" />
              Guided Pelvic &amp; Breathwork
            </button>
          </div>
        </div>

        {/* Clinical Safety Banner */}
        <div className="rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] px-4 py-3 flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[var(--color-text-brand)]" />
          <p className="leading-relaxed">
            <strong className="text-[var(--color-text-brand)]">Maternal Safety Guidance:</strong> Practice slowly in a cool, comfortable space and stop immediately if you feel dizziness, uterine cramping, shortness of breath, or pelvic pain. Camera frames are analyzed privately in your browser unless you manually choose AI Snapshot Review.
          </p>
        </div>

        {syncedNotice && (
          <div
            role="status"
            className="rounded-2xl bg-[var(--color-bg-brand-subtle)] border border-[var(--color-berry-200)] px-4 py-2.5 text-xs font-semibold text-[var(--color-text-brand)]"
          >
            {syncedNotice}
          </div>
        )}
      </section>

      {activeTab === 'pose-coach' ? (
        <LiveCameraCoach
          stage={stage}
          patientId={patient.id}
          initialUserName={patient.name}
          onSessionSaved={(report) => {
            addPhysioSession({ ...report, patientId: patient.id });
            setSyncedNotice(
              `Session "${report.exerciseName}" synced to your maternal profile and visible to your ASHA worker.`,
            );
          }}
        />
      ) : (
        <PelvicBreathworkTab stage={stage} />
      )}
    </div>
  );
}
