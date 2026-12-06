import { BookOpen, FileCheck2, RefreshCw, Stethoscope } from 'lucide-react';
import type { UltrasoundReport } from '../types/pregnancy';
import { formatDateDisplay } from '../lib/clinical';

interface AIReportExplanationCardProps {
  report: UltrasoundReport;
  isRegenerating?: boolean;
  onRegenerate?: (reportId: string) => void;
}

export default function AIReportExplanationCard({
  report,
  isRegenerating = false,
  onRegenerate,
}: AIReportExplanationCardProps) {
  const m = report.measurements;
  const exp = report.aiExplanation;

  const extractedFactRows = [
    {
      label: 'Gestational Age (GA)',
      value:
        m.gestationalAgeWeeks !== null
          ? `${m.gestationalAgeWeeks} weeks, ${m.gestationalAgeDays ?? 0} days`
          : 'Not available in report',
    },
    {
      label: 'Estimated Fetal Weight (EFW)',
      value:
        m.efwGrams !== null
          ? `${m.efwGrams.toLocaleString()} g (${(m.efwGrams / 1000).toFixed(2)} kg)${
              m.efwSource === 'calculated_hadlock' ? ' · Calculated (Hadlock)' : ''
            }`
          : 'Not available in report',
    },
    {
      label: 'Biparietal Diameter (BPD)',
      value: m.bpdMm !== null ? `${m.bpdMm} mm` : 'Not available in report',
    },
    {
      label: 'Head Circumference (HC)',
      value: m.hcMm !== null ? `${m.hcMm} mm` : 'Not available in report',
    },
    {
      label: 'Abdominal Circumference (AC)',
      value: m.acMm !== null ? `${m.acMm} mm` : 'Not available in report',
    },
    {
      label: 'Femur Length (FL)',
      value: m.flMm !== null ? `${m.flMm} mm` : 'Not available in report',
    },
    {
      label: 'Fetal Heart Rate (FHR)',
      value: m.fhrBpm !== null ? `${m.fhrBpm} BPM` : 'Not available in report',
    },
    {
      label: 'Placental Position',
      value: m.placentalPosition ?? 'Not available in report',
    },
    {
      label: 'Amniotic Fluid',
      value: m.amnioticFluid ?? 'Not available in report',
    },
  ];

  return (
    <div className="mhc-card rounded-[28px] p-6 sm:p-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-brand)]">
            Ultrasound Report Guide · {report.reportName}
          </p>
          <h3 className="text-2xl font-display font-bold text-[var(--color-text-brand)] mt-1">
            Extracted Measurements &amp; Plain-Language Explanation
          </h3>
          <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
            Scan date: {formatDateDisplay(m.scanDate)} · Uploaded {formatDateDisplay(report.uploadDate)}
          </p>
        </div>

        {onRegenerate && (
          <button
            type="button"
            disabled={isRegenerating}
            onClick={() => onRegenerate(report.id)}
            className="mhc-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
            {isRegenerating ? 'Refreshing Explanation…' : 'Refresh AI Summary'}
          </button>
        )}
      </div>

      {/* Section A: Verified Extracted Facts */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-[var(--color-text-brand)]" />
          <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Verified Facts Recorded From Your Report
          </h4>
        </div>
        <p className="text-xs text-[var(--color-text-tertiary)]">
          These values reflect only what you confirmed from your uploaded document. Missing items are explicitly marked as not available.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 pt-2">
          {extractedFactRows.map((row) => {
            const isMissing = row.value === 'Not available in report';
            return (
              <div
                key={row.label}
                className="flex flex-col py-2.5 border-b border-[var(--color-border-subtle)]"
              >
                <span className="text-xs text-[var(--color-text-tertiary)]">{row.label}</span>
                <span
                  className={`text-sm mt-0.5 tabular-nums ${
                    isMissing ? 'text-[var(--color-text-tertiary)] italic' : 'font-semibold text-[var(--color-text-primary)]'
                  }`}
                >
                  {row.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section B: Plain-Language AI Explanation */}
      <div className="space-y-6 pt-2 border-t border-[var(--color-border-subtle)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--color-text-brand)]" />
            <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
              AI-Generated Educational Explanation
            </h4>
          </div>
          <span className="text-xs text-[var(--color-text-tertiary)]">
            Informational only · Non-diagnostic
          </span>
        </div>

        {!exp ? (
          <div className="rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] p-5 text-sm text-[var(--color-text-secondary)]">
            An AI explanation has not been generated for this report yet. Click &ldquo;Refresh AI Summary&rdquo; above to generate a friendly breakdown of your confirmed measurements.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Summary */}
            <div className="rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] p-5 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-brand)]">Report Summary</p>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">{exp.summary}</p>
            </div>

            {/* Key Context Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-[var(--color-text-brand)]">Gestational Age</h5>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {exp.gestationalAgeContext}
                </p>
              </div>
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-[var(--color-text-brand)]">Estimated Fetal Weight</h5>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">{exp.weightContext}</p>
              </div>
              <div className="space-y-1.5">
                <h5 className="text-xs font-semibold text-[var(--color-text-brand)]">Baby Growth Context</h5>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {exp.growthInformation}
                </p>
              </div>
            </div>

            {/* What Each Measurement Means */}
            {exp.measurementsExplained.length > 0 && (
              <div className="space-y-3">
                <h5 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  What Each Measurement Means
                </h5>
                <div className="divide-y divide-[var(--color-border-subtle)] border-t border-b border-[var(--color-border-subtle)]">
                  {exp.measurementsExplained.map((item, idx) => (
                    <div
                      key={`${item.term}-${idx}`}
                      className="py-3 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4"
                    >
                      <div className="md:col-span-4">
                        <p className="text-sm font-semibold text-[var(--color-text-primary)]">{item.term}</p>
                        <p className="text-xs text-[var(--color-text-brand)] font-mono tabular-nums mt-0.5">
                          {item.valueDisplay}
                        </p>
                      </div>
                      <p className="md:col-span-8 text-sm text-[var(--color-text-secondary)] leading-relaxed">
                        {item.meaning}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Simple Terminology Glossary */}
            {exp.terminology.length > 0 && (
              <div className="space-y-3">
                <h5 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  Key Ultrasound Terms in Simple Language
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {exp.terminology.map((t, idx) => (
                    <div
                      key={`${t.term}-${idx}`}
                      className="rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] p-4"
                    >
                      <p className="text-sm font-semibold text-[var(--color-text-brand)]">{t.term}</p>
                      <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed mt-1">
                        {t.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Doctor Consultation & Non-Diagnostic Safeguard */}
            <div className="rounded-2xl bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] p-5 flex items-start gap-3.5">
              <Stethoscope className="w-5 h-5 text-[var(--color-text-brand)] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[var(--color-text-brand)]">
                  Discuss With Your Obstetrician or Midwife
                </p>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {exp.doctorDiscussionNote}
                </p>
                <p className="text-xs text-[var(--color-text-tertiary)] pt-1">
                  Important medical notice: AI-generated explanations are educational tools only and do not constitute a medical diagnosis or confirm fetal health. Only a qualified clinician evaluating your full clinical history and imaging can interpret your scan results.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
