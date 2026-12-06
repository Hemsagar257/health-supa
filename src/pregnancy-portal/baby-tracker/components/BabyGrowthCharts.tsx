import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileUp, TrendingUp } from 'lucide-react';
import type { UltrasoundReport } from '../types/pregnancy';
import {
  formatDateDisplay,
  getHadlockWeightReference,
  getIntergrowthBiometryReference,
} from '../lib/clinical';

interface BabyGrowthChartsProps {
  reports: UltrasoundReport[];
  onNavigateToUpload?: () => void;
}

type ChartMetric = 'efwGrams' | 'hcMm' | 'acMm' | 'flMm';

const METRIC_META: Record<
  ChartMetric,
  {
    label: string;
    shortLabel: string;
    unit: string;
    referenceCitation: string;
    color: string;
  }
> = {
  efwGrams: {
    label: 'Estimated Fetal Weight',
    shortLabel: 'Fetal weight (EFW)',
    unit: 'g',
    referenceCitation: 'Hadlock et al. (1991) Fetal Weight Reference (10th–90th percentile)',
    color: '#902C4E',
  },
  hcMm: {
    label: 'Head Circumference',
    shortLabel: 'Head circumference (HC)',
    unit: 'mm',
    referenceCitation: 'INTERGROWTH-21st International Standards (10th–90th percentile)',
    color: '#902C4E',
  },
  acMm: {
    label: 'Abdominal Circumference',
    shortLabel: 'Abdominal circumference (AC)',
    unit: 'mm',
    referenceCitation: 'INTERGROWTH-21st International Standards (10th–90th percentile)',
    color: '#1F5FA8',
  },
  flMm: {
    label: 'Femur Length',
    shortLabel: 'Femur length (FL)',
    unit: 'mm',
    referenceCitation: 'INTERGROWTH-21st International Standards (10th–90th percentile)',
    color: '#7D9A2F',
  },
};

interface ChartPoint {
  week: number;
  weekLabel: string;
  measuredValue: number | null;
  reportName?: string;
  scanDate?: string;
  p10: number | null;
  p50: number | null;
  p90: number | null;
  bandBase: number | null;
  bandRange: number | null;
}

export default function BabyGrowthCharts({
  reports,
  onNavigateToUpload,
}: BabyGrowthChartsProps) {
  const [activeMetric, setActiveMetric] = useState<ChartMetric>('efwGrams');
  const [showReferenceRange, setShowReferenceRange] = useState<boolean>(true);

  const meta = METRIC_META[activeMetric];

  // Collect ONLY actual confirmed report points that contain both GA and the selected metric
  const actualPoints = useMemo(() => {
    return reports
      .filter((r) => {
        const val = r.measurements[activeMetric];
        return r.measurements.gestationalAgeWeeks !== null && val !== null;
      })
      .map((r) => {
        const w = r.measurements.gestationalAgeWeeks!;
        const d = r.measurements.gestationalAgeDays ?? 0;
        const decimalWeek = Number((w + d / 7).toFixed(2));
        return {
          week: decimalWeek,
          weekLabel: `${w}w${d > 0 ? ` ${d}d` : ''}`,
          measuredValue: r.measurements[activeMetric]!,
          reportName: r.reportName,
          scanDate: r.measurements.scanDate
            ? formatDateDisplay(r.measurements.scanDate)
            : formatDateDisplay(r.uploadDate),
        };
      })
      .sort((a, b) => a.week - b.week);
  }, [reports, activeMetric]);

  // Build chart dataset: if reference range is toggled on, span relevant weeks 14–40 for reference curves
  // WITHOUT fabricating any measuredValue on non-scan weeks (strictly null unless real scan exists!)
  const chartData = useMemo<ChartPoint[]>(() => {
    if (actualPoints.length === 0) return [];

    const getRef = (week: number) => {
      if (activeMetric === 'efwGrams') {
        const ref = getHadlockWeightReference(week);
        return ref ? { p10: ref.p10, p50: ref.p50, p90: ref.p90 } : null;
      }
      return getIntergrowthBiometryReference(activeMetric, week);
    };

    if (!showReferenceRange) {
      return actualPoints.map((pt) => ({
        week: pt.week,
        weekLabel: pt.weekLabel,
        measuredValue: pt.measuredValue,
        reportName: pt.reportName,
        scanDate: pt.scanDate,
        p10: null,
        p50: null,
        p90: null,
        bandBase: null,
        bandRange: null,
      }));
    }

    const minMeasured = Math.floor(actualPoints[0].week);
    const maxMeasured = Math.ceil(actualPoints[actualPoints.length - 1].week);
    const startW = Math.max(14, Math.min(minMeasured - 2, 18));
    const endW = Math.min(40, Math.max(maxMeasured + 4, 36));

    const pointsMap = new Map<number, ChartPoint>();

    for (let w = startW; w <= endW; w += 2) {
      const ref = getRef(w);
      pointsMap.set(w, {
        week: w,
        weekLabel: `Wk ${w}`,
        measuredValue: null,
        p10: ref?.p10 ?? null,
        p50: ref?.p50 ?? null,
        p90: ref?.p90 ?? null,
        bandBase: ref?.p10 ?? null,
        bandRange: ref ? Number((ref.p90 - ref.p10).toFixed(1)) : null,
      });
    }

    // Insert exact actual report points
    for (const pt of actualPoints) {
      const ref = getRef(pt.week);
      pointsMap.set(pt.week, {
        week: pt.week,
        weekLabel: pt.weekLabel,
        measuredValue: pt.measuredValue,
        reportName: pt.reportName,
        scanDate: pt.scanDate,
        p10: ref?.p10 ?? null,
        p50: ref?.p50 ?? null,
        p90: ref?.p90 ?? null,
        bandBase: ref?.p10 ?? null,
        bandRange: ref ? Number((ref.p90 - ref.p10).toFixed(1)) : null,
      });
    }

    return Array.from(pointsMap.values()).sort((a, b) => a.week - b.week);
  }, [actualPoints, activeMetric, showReferenceRange]);

  const sortedReports = useMemo(() => {
    return [...reports].sort((a, b) => {
      const gaA = (a.measurements.gestationalAgeWeeks ?? 0) * 7 + (a.measurements.gestationalAgeDays ?? 0);
      const gaB = (b.measurements.gestationalAgeWeeks ?? 0) * 7 + (b.measurements.gestationalAgeDays ?? 0);
      return gaB - gaA;
    });
  }, [reports]);

  return (
    <div className="space-y-6 mhc-fade-up">
      <div className="mhc-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--color-text-brand)]">
              Biometric tracking
            </p>
            <h2 className="text-2xl font-bold text-[var(--color-text-primary)] mt-1">
              Baby growth analysis
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">
              Plots only actual measurements confirmed from your uploaded ultrasound reports — missing weeks are never fabricated.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)] cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={showReferenceRange}
              onChange={(e) => setShowReferenceRange(e.target.checked)}
              className="rounded-[4px] border-[var(--color-border-default)] accent-[#902C4E] w-4 h-4"
            />
            <span>Overlay validated clinical reference range (10th–90th)</span>
          </label>
        </div>

        {/* Metric Switcher Segmented Control (§10.9) */}
        <div className="flex flex-wrap items-center gap-1 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] p-1 rounded-[var(--radius-md)] w-fit max-w-full">
          {(Object.keys(METRIC_META) as ChartMetric[]).map((metricKey) => {
            const m = METRIC_META[metricKey];
            const isActive = activeMetric === metricKey;
            return (
              <button
                key={metricKey}
                type="button"
                onClick={() => setActiveMetric(metricKey)}
                className={`px-3.5 py-2 rounded-[var(--radius-sm)] text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--color-bg-surface)] text-[var(--color-text-brand)] shadow-[var(--shadow-xs)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Chart Area or Empty State (§10.14) */}
        {actualPoints.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-surface-subtle)] py-12 px-6 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-[var(--color-bg-brand-subtle)] text-[var(--color-text-brand)] flex items-center justify-center mx-auto">
              <TrendingUp className="w-7 h-7" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
              No {meta.label.toLowerCase()} readings yet
            </h3>
            <p className="text-sm text-[var(--color-text-secondary)] max-w-md mx-auto">
              Upload and confirm an ultrasound report containing gestational age and {meta.label.toLowerCase()} to view your growth curve here.
            </p>
            {onNavigateToUpload && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onNavigateToUpload}
                  className="mhc-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <FileUp className="w-4 h-4" aria-hidden="true" />
                  Upload ultrasound report
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-[340px] w-full rounded-[var(--radius-lg)] bg-[var(--color-bg-surface-subtle)] border border-[var(--color-border-subtle)] p-3">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 14, right: 20, left: 6, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="4 4" stroke="#E7E0DC" vertical={false} />
                  <XAxis
                    dataKey="week"
                    type="number"
                    domain={['dataMin', 'dataMax']}
                    tickFormatter={(v) => `Wk ${Math.round(v)}`}
                    tick={{ fontSize: 12, fill: '#756A64' }}
                    stroke="#E7E0DC"
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#756A64' }}
                    stroke="#E7E0DC"
                    unit={` ${meta.unit}`}
                    width={72}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0].payload as ChartPoint;
                      return (
                        <div className="rounded-[var(--radius-md)] bg-[var(--color-bg-inverse)] text-[var(--color-text-inverse)] shadow-[var(--shadow-lg)] px-4 py-3 text-xs space-y-1">
                          <p className="font-semibold text-[var(--color-lime-200)]">
                            Gestational age: {pt.weekLabel}
                          </p>
                          {pt.measuredValue !== null ? (
                            <>
                              <p className="font-mono font-bold text-white tabular-nums">
                                Recorded {meta.label}: {pt.measuredValue.toLocaleString()} {meta.unit}
                              </p>
                              {pt.reportName && (
                                <p className="text-white/80">
                                  {pt.reportName} · {pt.scanDate}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="text-white/75">No scan recorded at this week</p>
                          )}
                          {showReferenceRange && pt.p50 !== null && (
                            <p className="text-white/85 pt-1 border-t border-white/15 tabular-nums">
                              Expected range: 10th {pt.p10} · 50th {pt.p50} · 90th {pt.p90}{' '}
                              {meta.unit}
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />

                  {showReferenceRange && (
                    <>
                      <Area
                        type="monotone"
                        dataKey="bandBase"
                        stackId="refBand"
                        stroke="none"
                        fill="transparent"
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="bandRange"
                        stackId="refBand"
                        stroke="none"
                        fill="#F1F8D6"
                        fillOpacity={0.9}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="p50"
                        stroke="#7D9A2F"
                        strokeOpacity={0.75}
                        strokeWidth={1.5}
                        strokeDasharray="5 5"
                        dot={false}
                        isAnimationActive={false}
                      />
                    </>
                  )}

                  <Line
                    type="monotone"
                    dataKey="measuredValue"
                    connectNulls
                    stroke={meta.color}
                    strokeWidth={2.5}
                    dot={{ r: 5.5, fill: meta.color, stroke: '#FFFFFF', strokeWidth: 2 }}
                    activeDot={{ r: 7, fill: meta.color, stroke: '#F6E1E8', strokeWidth: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-tertiary)] pt-2 border-t border-[var(--color-border-subtle)]">
              <span>
                Plotted from {actualPoints.length} confirmed ultrasound{' '}
                {actualPoints.length === 1 ? 'report' : 'reports'}.
              </span>
              {showReferenceRange && <span>Expected range band: {meta.referenceCitation}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Measurement History Table (§10.12) */}
      <div className="mhc-card overflow-hidden">
        <div className="p-6 pb-4">
          <h3 className="text-lg font-bold text-[var(--color-text-primary)]">
            Recorded measurement history
          </h3>
          <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
            Chronological biometric readings confirmed from your saved ultrasound reports.
          </p>
        </div>

        {sortedReports.length === 0 ? (
          <p className="text-sm text-[var(--color-text-secondary)] px-6 pb-6">
            No confirmed reports yet. Measurements will appear in this table once you upload and confirm a scan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--color-bg-surface-sunken)] border-y border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-xs">
                  <th className="py-3 pl-6 pr-4 font-semibold">Report &amp; scan date</th>
                  <th className="py-3 px-3 font-semibold">GA</th>
                  <th className="py-3 px-3 font-semibold text-right">EFW (g)</th>
                  <th className="py-3 px-3 font-semibold text-right">BPD (mm)</th>
                  <th className="py-3 px-3 font-semibold text-right">HC (mm)</th>
                  <th className="py-3 px-3 font-semibold text-right">AC (mm)</th>
                  <th className="py-3 px-3 font-semibold text-right">FL (mm)</th>
                  <th className="py-3 pl-3 pr-6 font-semibold text-right">FHR (BPM)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-subtle)] tabular-nums">
                {sortedReports.map((r) => {
                  const m = r.measurements;
                  return (
                    <tr key={r.id} className="hover:bg-[var(--color-bg-surface-hover)] transition-colors">
                      <td className="py-3.5 pl-6 pr-4">
                        <p className="font-semibold text-[var(--color-text-primary)]">{r.reportName}</p>
                        <p className="text-xs text-[var(--color-text-tertiary)]">
                          {m.scanDate ? formatDateDisplay(m.scanDate) : formatDateDisplay(r.uploadDate)}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-[var(--color-text-secondary)] whitespace-nowrap font-mono">
                        {m.gestationalAgeWeeks !== null
                          ? `${m.gestationalAgeWeeks}w ${m.gestationalAgeDays ?? 0}d`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[var(--color-text-primary)]">
                        {m.efwGrams !== null ? m.efwGrams.toLocaleString() : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[var(--color-text-primary)]">
                        {m.bpdMm !== null ? m.bpdMm : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[var(--color-text-primary)]">
                        {m.hcMm !== null ? m.hcMm : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[var(--color-text-primary)]">
                        {m.acMm !== null ? m.acMm : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[var(--color-text-primary)]">
                        {m.flMm !== null ? m.flMm : '—'}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right font-mono text-[var(--color-text-primary)]">
                        {m.fhrBpm !== null ? m.fhrBpm : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
