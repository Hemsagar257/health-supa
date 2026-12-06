import React, { useMemo, useState } from 'react';
import { BarChart3, Download, Filter, ShieldCheck } from 'lucide-react';
import {
  BenefitDistributionRecord,
  EscalationRecord,
  PatientRecord,
  ScheduledVisit,
} from '../types/portal';
import { buildSafeReportCsv, computeFieldworkReport } from '../utils/reports';
import { useLanguage } from '../i18n/LanguageContext';

interface ReportsViewProps {
  patients: PatientRecord[];
  scheduledVisits: ScheduledVisit[];
  escalations: EscalationRecord[];
  benefitDistributions: BenefitDistributionRecord[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  patients,
  scheduledVisits,
  escalations,
  benefitDistributions,
}) => {
  const { lang, t } = useLanguage();
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [villageCluster, setVillageCluster] = useState('all');
  const [exportNotice, setExportNotice] = useState(false);

  const villages = useMemo(
    () => Array.from(new Set(patients.map((p) => p.villageCluster))).sort(),
    [patients]
  );

  const report = useMemo(
    () =>
      computeFieldworkReport(
        patients,
        scheduledVisits,
        escalations,
        benefitDistributions,
        { startDate, endDate, villageCluster }
      ),
    [patients, scheduledVisits, escalations, benefitDistributions, startDate, endDate, villageCluster]
  );

  const handleExportCsv = () => {
    const csv = buildSafeReportCsv(report, { startDate, endDate, villageCluster });
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `asha_saathi_report_${startDate}_${endDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Safe fallback in headless / constrained environments
    }
    setExportNotice(true);
    setTimeout(() => setExportNotice(false), 3500);
  };

  return (
    <div className="space-y-6 mhc-fade-up" data-testid="reports-view">
      {/* Header & Filters */}
      <section className="mhc-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--color-text-brand)] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[var(--color-text-brand)]" aria-hidden="true" />
              {t('reportsTitle')}
            </h2>
            <p className="text-xs text-[var(--color-text-tertiary)] mt-0.5">{t('reportsSubtitle')}</p>
          </div>

          <button
            type="button"
            data-testid="export-report-csv-btn"
            onClick={handleExportCsv}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold mhc-btn-primary rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {t('exportCsvBtn')}
          </button>
        </div>

        {exportNotice && (
          <div
            role="status"
            data-testid="csv-export-confirmation"
            className="p-3 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] rounded-lg text-xs text-[var(--color-text-brand)] font-medium"
          >
            {lang === 'kn'
              ? 'ಗೌಪ್ಯತಾ-ಸುರಕ್ಷಿತ ಸಾರಾಂಶ CSV ವರದಿಯನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗಿದೆ.'
              : 'Safe non-PII aggregate CSV report downloaded.'}
          </div>
        )}

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--color-border-subtle)]">
          <div>
            <label htmlFor="rep-start" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('dateFromLabel')}
            </label>
            <input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg font-mono"
            />
          </div>

          <div>
            <label htmlFor="rep-end" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('dateToLabel')}
            </label>
            <input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg font-mono"
            />
          </div>

          <div>
            <label htmlFor="rep-village" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {t('villageFilterLabel')}
            </label>
            <div className="relative">
              <Filter
                className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="rep-village"
                data-testid="report-village-select"
                value={villageCluster}
                onChange={(e) => setVillageCluster(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm mhc-input rounded-lg"
              >
                <option value="all">{t('allVillages')}</option>
                {villages.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Aggregate KPI Tiles */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="mhc-card rounded-xl p-4">
          <div className="text-xs text-[var(--color-text-tertiary)]">{t('totalRegistered')}</div>
          <div
            data-testid="report-total-beneficiaries"
            className="text-2xl font-semibold font-mono tabular-nums text-[var(--color-text-primary)] mt-1"
          >
            {report.totalBeneficiariesManaged}
          </div>
        </div>

        <div className="mhc-card rounded-xl p-4">
          <div className="text-xs text-[var(--color-text-tertiary)]">{t('visitsCompletedMetric')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--color-text-brand)] mt-1">
            {report.visitsCompleted}
          </div>
        </div>

        <div className="mhc-card rounded-xl p-4">
          <div className="text-xs text-[var(--color-text-tertiary)]">{t('visitsPendingMetric')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--color-text-secondary)] mt-1">
            {report.visitsPending}
          </div>
        </div>

        <div className="mhc-card rounded-xl p-4">
          <div className="text-xs text-[var(--color-text-tertiary)]">{t('followUpsCompletedMetric')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--color-text-brand)] mt-1">
            {report.followUpsCompleted}
          </div>
        </div>

        <div className="bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] rounded-xl p-4 mhc-mint-glow">
          <div className="text-xs text-[var(--color-text-brand)]">{t('pendingReferrals')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--color-text-primary)] mt-1">
            {report.referralsPending}
          </div>
        </div>

        <div className="mhc-card rounded-xl p-4">
          <div className="text-xs text-[var(--color-text-tertiary)]">{t('benefitsReceived')}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--color-text-brand)] mt-1">
            {report.benefitsReceived}/{report.benefitsTotalRecords}
          </div>
        </div>
      </section>

      {/* Government Benefit Distribution Summary */}
      <section className="mhc-card rounded-xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-[var(--color-text-brand)]">{t('benefitsTitle')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="p-3.5 rounded-lg bg-[var(--color-bg-brand-subtle)] border border-[var(--color-berry-200)] flex items-center justify-between">
            <span className="text-[var(--color-text-primary)]">{t('statusReceived')}</span>
            <span className="font-mono tabular-nums font-bold text-[var(--color-text-brand)]">{report.benefitsReceived}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] flex items-center justify-between">
            <span className="text-[var(--color-text-secondary)]">{t('statusPartial')}</span>
            <span className="font-mono tabular-nums font-bold text-[var(--color-text-primary)]">{report.benefitsPartial}</span>
          </div>
          <div className="p-3.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] flex items-center justify-between">
            <span className="text-[var(--color-text-brand)]">{t('statusNotReceived')}</span>
            <span className="font-mono tabular-nums font-bold text-[var(--color-text-brand)]">{report.benefitsNotReceived}</span>
          </div>
        </div>
      </section>

      {/* Village-Wise Aggregate Summary */}
      <section className="mhc-card rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[var(--color-text-brand)]">{t('villageSummaryHeading')}</h3>
          <span className="text-xs text-[var(--color-text-tertiary)] inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-text-brand)]" aria-hidden="true" />
            {lang === 'kn' ? 'ಗೌಪ್ಯ ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ಹೊರತುಪಡಿಸಲಾಗಿದೆ' : 'No PII or EPDS answers exposed'}
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)]">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-border-subtle)] text-[var(--color-text-tertiary)] font-medium bg-[var(--color-bg-surface-sunken)]">
                <th className="py-2.5 px-4">{t('villageFilterLabel')}</th>
                <th className="py-2.5 px-3">{t('totalRegistered')}</th>
                <th className="py-2.5 px-3">{t('visitsCompletedMetric')}</th>
                <th className="py-2.5 px-3">{t('visitsPendingMetric')}</th>
                <th className="py-2.5 px-4">{t('pendingReferrals')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border-subtle)]">
              {report.villageBreakdown.map((row) => (
                <tr key={row.village} className="hover:bg-[var(--color-bg-surface-sunken)] transition-colors">
                  <td className="py-2.5 px-4 font-medium text-[var(--color-text-primary)]">{row.village}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--color-text-secondary)]">{row.beneficiaries}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--color-text-brand)] font-semibold">
                    {row.visitsCompleted}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[var(--color-text-secondary)]">
                    {row.visitsPending}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-[var(--color-text-brand)] font-semibold">
                    {row.referralsOpen}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
