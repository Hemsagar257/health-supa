import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Baby,
  FileText,
  FileUp,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { getAuthHeaders } from '@/lib/authToken';
import { useUnifiedStore } from '@/shared/store/UnifiedStoreContext';
import type { DashboardSection, PregnancyProfile, UltrasoundReport } from './types/pregnancy';
import AIReportExplanationCard from './components/AIReportExplanationCard';
import BabyGrowthCharts from './components/BabyGrowthCharts';
import FetalVisualizer3D from './components/FetalVisualizer3D';
import GrowthInfoCards from './components/GrowthInfoCards';
import PreviousReportsSection from './components/PreviousReportsSection';
import TopHeader from './components/TopHeader';
import UltrasoundUploadPanel from './components/UltrasoundUploadPanel';

export function BabyTrackerView() {
  const { session } = useAuth();
  const {
    getPatientById,
    ultrasoundReports,
    setUltrasoundReports,
    refreshUltrasoundReports,
    updateGestationalProgress,
    savePatientProfile,
  } = useUnifiedStore();

  const patient = getPatientById(session?.patientId);

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [regeneratingReportId, setRegeneratingReportId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const uploadAnchorRef = useRef<HTMLDivElement | null>(null);

  const patientReports = useMemo(() => {
    return ultrasoundReports.filter(
      (r) =>
        r.patientId === patient.id ||
        (!r.patientId && patient.id === 'pat-kavita'),
    );
  }, [ultrasoundReports, patient.id]);

  const profile: PregnancyProfile = useMemo(
    () => ({
      id: 1,
      motherName: patient.name,
      gestationalWeeks: Math.max(4, Math.min(42, patient.pregnancyWeek || 24)),
      gestationalDays: Math.max(0, Math.min(6, patient.gestationalDays ?? 0)),
      dueDate: patient.dueDate || '2027-03-27',
      updatedAt: new Date().toISOString(),
    }),
    [patient.id, patient.name, patient.pregnancyWeek, patient.gestationalDays, patient.dueDate],
  );

  const latestReport: UltrasoundReport | null = patientReports[0] ?? null;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 5500);
  };

  const handleSaveProfile = async (updated: {
    motherName: string;
    gestationalWeeks: number;
    gestationalDays: number;
    dueDate: string;
  }) => {
    if (updated.motherName.trim() && updated.motherName.trim() !== patient.name) {
      savePatientProfile({
        ...patient,
        name: updated.motherName.trim(),
        fullName: updated.motherName.trim(),
        pregnancyWeek: updated.gestationalWeeks,
        gestationalDays: updated.gestationalDays,
        dueDate: updated.dueDate,
      });
    }
    await updateGestationalProgress(
      patient.id,
      updated.gestationalWeeks,
      updated.gestationalDays,
      updated.dueDate,
    );
    showToast(
      `Updated pregnancy schedule to Week ${updated.gestationalWeeks}, Day ${updated.gestationalDays}.`,
    );
  };

  const handleReportSaved = async (savedReport: UltrasoundReport, syncedGa: boolean) => {
    setUltrasoundReports((prev) => [
      savedReport,
      ...prev.filter((r) => r.id !== savedReport.id),
    ]);
    await refreshUltrasoundReports(patient.id);

    if (syncedGa && savedReport.measurements.gestationalAgeWeeks !== null) {
      const nextW = savedReport.measurements.gestationalAgeWeeks;
      const nextD = savedReport.measurements.gestationalAgeDays ?? 0;
      await updateGestationalProgress(patient.id, nextW, nextD, patient.dueDate);
    }

    setActiveSection('overview');
    showToast(
      syncedGa
        ? `Saved "${savedReport.reportName}" and updated gestational age.`
        : `Saved "${savedReport.reportName}" with verified ultrasound measurements.`,
    );
  };

  const handleRegenerateExplanation = async (reportId: string) => {
    setRegeneratingReportId(reportId);
    try {
      const resp = await fetch(`/api/reports/${encodeURIComponent(reportId)}/regenerate-explanation`, {
        method: 'POST',
        headers: await getAuthHeaders(),
      });
      if (!resp.ok) {
        throw new Error('Could not regenerate AI explanation.');
      }
      const updatedReport = (await resp.json()) as UltrasoundReport;
      setUltrasoundReports((prev) =>
        prev.map((r) => (r.id === updatedReport.id ? updatedReport : r)),
      );
      showToast('Updated AI explanation from verified report readings.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh explanation right now.');
    } finally {
      setRegeneratingReportId(null);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    const resp = await fetch(`/api/reports/${encodeURIComponent(reportId)}`, {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (resp.ok) {
      setUltrasoundReports((prev) => prev.filter((r) => r.id !== reportId));
      showToast('Ultrasound report deleted.');
    }
  };

  const scrollToUpload = () => {
    setActiveSection('upload');
    window.setTimeout(() => {
      uploadAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const tabs: Array<{ id: DashboardSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'visualizer', label: '3D Baby View', icon: Baby },
    { id: 'analysis', label: 'Growth Charts', icon: Activity },
    { id: 'upload', label: 'Upload Scan', icon: FileUp },
    { id: 'reports', label: `Saved Scans (${patientReports.length})`, icon: FileText },
  ];

  return (
    <div className="space-y-6 pb-8 mhc-fade-up">
      {toast && (
        <div
          role="status"
          className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)] px-4 py-3 text-sm font-medium text-[var(--color-text-brand)] mhc-mint-glow"
        >
          {toast}
        </div>
      )}

      {/* Pregnancy Journey Header & Week/Day Stepper */}
      <TopHeader profile={profile} onSaveProfile={handleSaveProfile} />

      {/* Inner Baby Tracker Section Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[var(--color-bg-surface-subtle)] border border-[var(--color-border-subtle)] w-fit max-w-full">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[var(--color-berry-600)] text-white border border-[var(--color-berry-200)] shadow-sm'
                  : 'text-[var(--color-text-tertiary)] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Overview Section */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <GrowthInfoCards profile={profile} latestReport={latestReport} />

          <FetalVisualizer3D
            currentWeek={profile.gestationalWeeks}
            currentDay={profile.gestationalDays}
            extractedWeightGrams={latestReport?.measurements.efwGrams ?? null}
            extractedFhrBpm={latestReport?.measurements.fhrBpm ?? null}
            extractedCrlMm={latestReport?.measurements.crlMm ?? null}
            compact
          />

          <div ref={uploadAnchorRef}>
            <UltrasoundUploadPanel
              patientId={patient.id}
              onReportSaved={handleReportSaved}
            />
          </div>

          {latestReport && (
            <AIReportExplanationCard
              report={latestReport}
              isRegenerating={regeneratingReportId === latestReport.id}
              onRegenerate={handleRegenerateExplanation}
            />
          )}
        </div>
      )}

      {/* Dedicated 3D Visualizer Section */}
      {activeSection === 'visualizer' && (
        <FetalVisualizer3D
          currentWeek={profile.gestationalWeeks}
          currentDay={profile.gestationalDays}
          extractedWeightGrams={latestReport?.measurements.efwGrams ?? null}
          extractedFhrBpm={latestReport?.measurements.fhrBpm ?? null}
          extractedCrlMm={latestReport?.measurements.crlMm ?? null}
        />
      )}

      {/* Biometric Growth Charts */}
      {activeSection === 'analysis' && (
        <BabyGrowthCharts
          reports={patientReports}
          onNavigateToUpload={scrollToUpload}
        />
      )}

      {/* Upload / Paste Scan Section */}
      {activeSection === 'upload' && (
        <div ref={uploadAnchorRef}>
          <UltrasoundUploadPanel
            patientId={patient.id}
            onReportSaved={handleReportSaved}
          />
        </div>
      )}

      {/* Saved Reports Archive & Side-by-Side Comparison */}
      {activeSection === 'reports' && (
        <PreviousReportsSection
          reports={patientReports}
          regeneratingReportId={regeneratingReportId}
          onRegenerateExplanation={handleRegenerateExplanation}
          onDeleteReport={handleDeleteReport}
          onNavigateToUpload={scrollToUpload}
        />
      )}
    </div>
  );
}
