import { useMemo, useState } from 'react';
import type { ForecastRecord, OracleCalibrationStats } from '../lib/brainClient.ts';

interface OracleCalibrationChartProps {
  forecasts: ForecastRecord[];
  calibration: OracleCalibrationStats | null;
  onSeedSampleForecast?: () => Promise<void>;
  busySeeding?: boolean;
}

type ForecastFilter = 'all' | 'resolved' | 'pending';

function clamp01(val: number): number {
  return Math.min(1, Math.max(0, val));
}

function formatPct(val: number): string {
  return `${Math.round(clamp01(val) * 100)}%`;
}

function getBrierTone(brierScore?: number): {
  stroke: string;
  textClass: string;
  label: string;
} {
  if (typeof brierScore !== 'number') {
    return { stroke: '#64748B', textClass: 'text-slate-600', label: 'Pending' };
  }
  if (brierScore <= 0.15) {
    return { stroke: '#16A34A', textClass: 'text-emerald-700', label: 'Accurate' };
  }
  if (brierScore <= 0.3) {
    return { stroke: '#D97706', textClass: 'text-amber-700', label: 'Moderate error' };
  }
  return { stroke: '#DC2626', textClass: 'text-red-700', label: 'High surprise' };
}

export function OracleCalibrationChart({
  forecasts,
  calibration,
  onSeedSampleForecast,
  busySeeding = false,
}: OracleCalibrationChartProps) {
  const [filter, setFilter] = useState<ForecastFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedBinRange, setSelectedBinRange] = useState<string | null>(null);

  const resolvedAll = useMemo(() => forecasts.filter((f) => f.resolved), [forecasts]);
  const pendingAll = useMemo(() => forecasts.filter((f) => !f.resolved), [forecasts]);

  // Display chronologically (oldest -> newest, max 16 points) for clean left-to-right trajectory
  const visibleForecasts = useMemo(() => {
    const base =
      filter === 'resolved' ? resolvedAll : filter === 'pending' ? pendingAll : forecasts;
    return [...base].slice(0, 16).reverse();
  }, [forecasts, resolvedAll, pendingAll, filter]);

  const activeForecast = useMemo(() => {
    if (visibleForecasts.length === 0) return null;
    const found = selectedId ? visibleForecasts.find((f) => f.id === selectedId) : null;
    return found ?? visibleForecasts[visibleForecasts.length - 1];
  }, [visibleForecasts, selectedId]);

  const aggregateStats = useMemo(() => {
    if (resolvedAll.length === 0) {
      return {
        meanPredictedPct: null as number | null,
        empiricalRatePct: null as number | null,
        directionalHits: 0,
      };
    }
    const sumPred = resolvedAll.reduce((acc, f) => acc + f.predictedProbability, 0);
    const sumActual = resolvedAll.reduce((acc, f) => acc + (f.actualOccurred ? 1 : 0), 0);
    const directionalHits = resolvedAll.filter((f) =>
      f.actualOccurred ? f.predictedProbability >= 0.5 : f.predictedProbability < 0.5
    ).length;

    return {
      meanPredictedPct: Math.round((sumPred / resolvedAll.length) * 100),
      empiricalRatePct: Math.round((sumActual / resolvedAll.length) * 100),
      directionalHits,
    };
  }, [resolvedAll]);

  if (forecasts.length === 0) {
    return (
      <div className="px-6 py-8 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <h3 className="text-sm font-semibold text-slate-900">
            Forecast Confidence-Interval &amp; Calibration Performance
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            No historical forecasts recorded yet. Once forecasts are generated below or via the
            Workbench, their confidence intervals, actual outcomes, and reliability curve will plot
            here in real time.
          </p>
        </div>
        {onSeedSampleForecast && (
          <button
            type="button"
            disabled={busySeeding}
            onClick={() => void onSeedSampleForecast()}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {busySeeding ? 'Generating...' : 'Generate Sample Forecast'}
          </button>
        )}
      </div>
    );
  }

  // Left chart geometry (640 x 260)
  const leftW = 640;
  const leftH = 260;
  const leftPad = { top: 20, right: 20, bottom: 34, left: 44 };
  const leftPlotW = leftW - leftPad.left - leftPad.right;
  const leftPlotH = leftH - leftPad.top - leftPad.bottom;
  const yForProb = (p: number) => leftPad.top + (1 - clamp01(p)) * leftPlotH;

  // Right reliability curve geometry (400 x 260)
  const rightW = 400;
  const rightH = 260;
  const rightPad = { top: 20, right: 24, bottom: 38, left: 46 };
  const rightPlotW = rightW - rightPad.left - rightPad.right;
  const rightPlotH = rightH - rightPad.top - rightPad.bottom;
  const xForPred = (p: number) => rightPad.left + clamp01(p) * rightPlotW;
  const yForEmp = (p: number) => rightPad.top + (1 - clamp01(p)) * rightPlotH;

  const bins = calibration?.bins ?? [];
  const activeBin =
    (selectedBinRange ? bins.find((b) => b.range === selectedBinRange) : null) ??
    bins[bins.length - 1] ??
    null;

  const statusText =
    calibration?.calibrationStatus === 'well_calibrated'
      ? 'Well Calibrated'
      : calibration?.calibrationStatus === 'needs_recalibration'
        ? 'Needs Recalibration'
        : 'Awaiting Outcomes';

  const statusToneClass =
    calibration?.calibrationStatus === 'well_calibrated'
      ? 'text-emerald-700'
      : calibration?.calibrationStatus === 'needs_recalibration'
        ? 'text-amber-700'
        : 'text-slate-600';

  return (
    <div className="border-b border-slate-200 bg-white">
      {/* Real-Time Calibration Summary Bar */}
      <div className="px-6 py-3.5 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div>
          <div className="text-slate-500">Calibration Health</div>
          <div className={`mt-0.5 font-mono font-semibold tabular-nums ${statusToneClass}`}>
            {statusText}
            {calibration?.meanBrierScore !== null && calibration?.meanBrierScore !== undefined
              ? ` · Brier ${calibration.meanBrierScore.toFixed(3)}`
              : ''}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Expected Calibration Error</div>
          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
            {calibration?.expectedCalibrationError !== null &&
            calibration?.expectedCalibrationError !== undefined
              ? `${(calibration.expectedCalibrationError * 100).toFixed(1)}%`
              : 'N/A'}{' '}
            <span className="font-sans font-normal text-slate-500 capitalize">
              ({(calibration?.calibrationBias ?? 'insufficient_data').replace(/_/g, ' ')})
            </span>
          </div>
        </div>
        <div>
          <div className="text-slate-500">Mean Forecast vs. Actual</div>
          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
            {aggregateStats.meanPredictedPct !== null
              ? `${aggregateStats.meanPredictedPct}% pred · ${aggregateStats.empiricalRatePct}% actual`
              : 'No resolved outcomes'}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Directional Accuracy &amp; Log Loss</div>
          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
            {resolvedAll.length > 0
              ? `${aggregateStats.directionalHits}/${resolvedAll.length} hits · LL ${
                  calibration?.meanLogLoss !== null && calibration?.meanLogLoss !== undefined
                    ? calibration.meanLogLoss.toFixed(3)
                    : 'N/A'
                }`
              : `${pendingAll.length} pending review`}
          </div>
        </div>
      </div>

      {/* Filter Header */}
      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">
            Historical Forecast Intervals vs. Actual Outcomes
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Chronological comparison across {visibleForecasts.length} displayed forecast
            {visibleForecasts.length === 1 ? '' : 's'} (click or hover a column to inspect).
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(
            [
              { id: 'all', label: `All (${forecasts.length})` },
              { id: 'resolved', label: `Resolved (${resolvedAll.length})` },
              { id: 'pending', label: `Pending (${pendingAll.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                filter === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dual Chart Grid */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Confidence-Interval Whisker Plot vs Outcomes */}
        <div className="lg:col-span-7 space-y-3">
          {visibleForecasts.length === 0 ? (
            <div className="h-56 border border-slate-200 rounded-md flex items-center justify-center p-6 text-xs text-slate-500 text-center">
              No forecasts match the selected "{filter}" filter.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-md p-3 bg-slate-50/40">
              <svg
                viewBox={`0 0 ${leftW} ${leftH}`}
                className="w-full h-auto select-none"
                role="img"
                aria-label="Confidence interval chart comparing historical predicted probabilities against actual binary outcomes"
              >
                {/* Y-axis horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                  const y = yForProb(tick);
                  const isMid = tick === 0.5;
                  return (
                    <g key={tick}>
                      <line
                        x1={leftPad.left}
                        y1={y}
                        x2={leftW - leftPad.right}
                        y2={y}
                        stroke={isMid ? '#CBD5E1' : '#E2E8F0'}
                        strokeWidth={1}
                        strokeDasharray={isMid ? '4 3' : '2 3'}
                      />
                      <text
                        x={leftPad.left - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize={10}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {Math.round(tick * 100)}%
                      </text>
                    </g>
                  );
                })}

                {/* Forecast Interval Columns */}
                {visibleForecasts.map((f, idx) => {
                  const colStep = leftPlotW / visibleForecasts.length;
                  const cx = leftPad.left + colStep * (idx + 0.5);
                  const isSelected = activeForecast?.id === f.id;
                  const ciLow = clamp01(Math.min(f.confidenceInterval[0], f.confidenceInterval[1]));
                  const ciHigh = clamp01(Math.max(f.confidenceInterval[0], f.confidenceInterval[1]));
                  const yHigh = yForProb(ciHigh);
                  const yLow = yForProb(ciLow);
                  const yPred = yForProb(f.predictedProbability);
                  const barWidth = Math.min(22, Math.max(10, colStep * 0.42));
                  const brierTone = getBrierTone(f.brierScore);

                  return (
                    <g
                      key={f.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`Inspect forecast ${idx + 1}: ${f.statement}`}
                      onClick={() => setSelectedId(f.id)}
                      onMouseEnter={() => setSelectedId(f.id)}
                      onFocus={() => setSelectedId(f.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(f.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {/* Hover/active column highlight */}
                      <rect
                        x={cx - colStep * 0.46}
                        y={leftPad.top - 4}
                        width={colStep * 0.92}
                        height={leftPlotH + 8}
                        rx={4}
                        fill={isSelected ? '#EFF6FF' : 'transparent'}
                        stroke={isSelected ? '#BFDBFE' : 'transparent'}
                        strokeWidth={1}
                      />

                      {/* Residual connector to actual outcome if resolved */}
                      {f.resolved && (
                        <line
                          x1={cx}
                          y1={yPred}
                          x2={cx}
                          y2={yForProb(f.actualOccurred ? 1 : 0)}
                          stroke={brierTone.stroke}
                          strokeWidth={1.5}
                          strokeDasharray="3 2"
                          opacity={0.75}
                        />
                      )}

                      {/* Shaded Confidence Interval Band */}
                      <rect
                        x={cx - barWidth / 2}
                        y={yHigh}
                        width={barWidth}
                        height={Math.max(2, yLow - yHigh)}
                        rx={2}
                        fill="rgba(37, 99, 235, 0.14)"
                        stroke="rgba(37, 99, 235, 0.32)"
                        strokeWidth={1}
                      />

                      {/* Confidence Interval Whisker Spine + Caps */}
                      <line
                        x1={cx}
                        y1={yHigh}
                        x2={cx}
                        y2={yLow}
                        stroke="#2563EB"
                        strokeWidth={2}
                      />
                      <line
                        x1={cx - 5}
                        y1={yHigh}
                        x2={cx + 5}
                        y2={yHigh}
                        stroke="#2563EB"
                        strokeWidth={2}
                      />
                      <line
                        x1={cx - 5}
                        y1={yLow}
                        x2={cx + 5}
                        y2={yLow}
                        stroke="#2563EB"
                        strokeWidth={2}
                      />

                      {/* Raw uncalibrated probability tick when self-calibration adjusted it */}
                      {typeof f.rawProbability === 'number' &&
                        Math.abs(f.rawProbability - f.predictedProbability) >= 0.01 && (
                          <line
                            x1={cx - 6}
                            y1={yForProb(f.rawProbability)}
                            x2={cx + 6}
                            y2={yForProb(f.rawProbability)}
                            stroke="#64748B"
                            strokeWidth={1.5}
                            strokeDasharray="2 1"
                          />
                        )}

                      {/* Predicted probability dot */}
                      <circle
                        cx={cx}
                        cy={yPred}
                        r={isSelected ? 5 : 4}
                        fill={f.resolved ? '#2563EB' : '#FFFFFF'}
                        stroke="#2563EB"
                        strokeWidth={2}
                      />

                      {/* Actual Outcome Marker */}
                      {f.resolved &&
                        (f.actualOccurred ? (
                          <polygon
                            points={`${cx},${yForProb(1) - 5.5} ${cx + 5.5},${yForProb(1)} ${cx},${yForProb(1) + 5.5} ${cx - 5.5},${yForProb(1)}`}
                            fill="#16A34A"
                            stroke="#FFFFFF"
                            strokeWidth={1.25}
                          />
                        ) : (
                          <g>
                            <rect
                              x={cx - 4.5}
                              y={yForProb(0) - 4.5}
                              width={9}
                              height={9}
                              rx={1.5}
                              fill="#FFFFFF"
                              stroke="#DC2626"
                              strokeWidth={1.75}
                            />
                            <line
                              x1={cx - 2.5}
                              y1={yForProb(0) - 2.5}
                              x2={cx + 2.5}
                              y2={yForProb(0) + 2.5}
                              stroke="#DC2626"
                              strokeWidth={1.25}
                            />
                            <line
                              x1={cx + 2.5}
                              y1={yForProb(0) - 2.5}
                              x2={cx - 2.5}
                              y2={yForProb(0) + 2.5}
                              stroke="#DC2626"
                              strokeWidth={1.25}
                            />
                          </g>
                        ))}

                      {/* X-axis forecast index */}
                      <text
                        x={cx}
                        y={leftH - 12}
                        textAnchor="middle"
                        fill={isSelected ? '#1E3A8A' : '#64748B'}
                        fontWeight={isSelected ? 700 : 400}
                        fontSize={10}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        F{idx + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Legend with explicit SVG symbols + text */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <rect x="3" y="2" width="8" height="10" fill="rgba(37,99,235,0.16)" stroke="#2563EB" strokeWidth="1" />
                <line x1="7" y1="2" x2="7" y2="12" stroke="#2563EB" strokeWidth="1.5" />
              </svg>
              Confidence Interval
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <circle cx="6" cy="6" r="4" fill="#2563EB" />
              </svg>
              Predicted Probability
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <polygon points="6,1 11,6 6,11 1,6" fill="#16A34A" />
              </svg>
              Occurred (100%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <rect x="2" y="2" width="8" height="8" rx="1" fill="#FFF" stroke="#DC2626" strokeWidth="1.5" />
                <line x1="4" y1="4" x2="8" y2="8" stroke="#DC2626" strokeWidth="1.2" />
                <line x1="8" y1="4" x2="4" y2="8" stroke="#DC2626" strokeWidth="1.2" />
              </svg>
              Did Not Occur (0%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <circle cx="6" cy="6" r="4" fill="#FFF" stroke="#2563EB" strokeWidth="1.75" />
              </svg>
              Pending
            </span>
          </div>
        </div>

        {/* Right: Real-Time Calibration Reliability Curve */}
        <div className="lg:col-span-5 space-y-3">
          <div className="border border-slate-200 rounded-md p-3 bg-slate-50/40">
            <svg
              viewBox={`0 0 ${rightW} ${rightH}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Calibration reliability curve plotting mean predicted probability against empirical outcome rate"
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                const y = yForEmp(tick);
                const x = xForPred(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={rightPad.left}
                      y1={y}
                      x2={rightW - rightPad.right}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth={1}
                      strokeDasharray="2 3"
                    />
                    <line
                      x1={x}
                      y1={rightPad.top}
                      x2={x}
                      y2={rightH - rightPad.bottom}
                      stroke="#E2E8F0"
                      strokeWidth={1}
                      strokeDasharray="2 3"
                    />
                    <text
                      x={rightPad.left - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize={9.5}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {Math.round(tick * 100)}%
                    </text>
                    <text
                      x={x}
                      y={rightH - 18}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize={9.5}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {Math.round(tick * 100)}%
                    </text>
                  </g>
                );
              })}

              {/* Perfect Calibration Diagonal y = x */}
              <line
                x1={xForPred(0)}
                y1={yForEmp(0)}
                x2={xForPred(1)}
                y2={yForEmp(1)}
                stroke="#94A3B8"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text
                x={xForPred(0.84)}
                y={yForEmp(0.88)}
                fill="#64748B"
                fontSize={9.5}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                Ideal y=x
              </text>

              {/* Empirical Reliability Polyline & Bin Confidence Whiskers */}
              {bins.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth={2}
                  points={bins
                    .map((b) => `${xForPred(b.avgPredicted)},${yForEmp(b.empiricalRate)}`)
                    .join(' ')}
                />
              )}

              {bins.map((b) => {
                const bx = xForPred(b.avgPredicted);
                const by = yForEmp(b.empiricalRate);
                const idealY = yForEmp(b.avgPredicted);
                // Binomial standard error whisker for empirical bin rate
                const pSafe = Math.min(0.95, Math.max(0.05, b.empiricalRate));
                const se = Math.sqrt((pSafe * (1 - pSafe)) / Math.max(1, b.count));
                const ciLow = clamp01(b.empiricalRate - 1.96 * se);
                const ciHigh = clamp01(b.empiricalRate + 1.96 * se);
                const isBinActive = activeBin?.range === b.range;
                const radius = Math.min(7.5, 4 + b.count * 0.65);

                return (
                  <g
                    key={b.range}
                    tabIndex={0}
                    role="button"
                    aria-label={`Calibration bin ${b.range}: ${b.count} forecasts, predicted ${formatPct(b.avgPredicted)}, empirical ${formatPct(b.empiricalRate)}`}
                    onClick={() => setSelectedBinRange(b.range)}
                    onMouseEnter={() => setSelectedBinRange(b.range)}
                    onFocus={() => setSelectedBinRange(b.range)}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Calibration gap to ideal line */}
                    <line
                      x1={bx}
                      y1={idealY}
                      x2={bx}
                      y2={by}
                      stroke="#D97706"
                      strokeWidth={1.5}
                      strokeDasharray="2 2"
                    />
                    {/* Empirical 95% Wilson-approx SE interval */}
                    <line
                      x1={bx}
                      y1={yForEmp(ciHigh)}
                      x2={bx}
                      y2={yForEmp(ciLow)}
                      stroke="#2563EB"
                      strokeWidth={1.5}
                      opacity={0.5}
                    />
                    <line
                      x1={bx - 4}
                      y1={yForEmp(ciHigh)}
                      x2={bx + 4}
                      y2={yForEmp(ciHigh)}
                      stroke="#2563EB"
                      strokeWidth={1.2}
                      opacity={0.65}
                    />
                    <line
                      x1={bx - 4}
                      y1={yForEmp(ciLow)}
                      x2={bx + 4}
                      y2={yForEmp(ciLow)}
                      stroke="#2563EB"
                      strokeWidth={1.2}
                      opacity={0.65}
                    />
                    <circle
                      cx={bx}
                      cy={by}
                      r={isBinActive ? radius + 1.5 : radius}
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth={1.75}
                    />
                  </g>
                );
              })}

              {/* Axis captions */}
              <text
                x={rightPad.left + rightPlotW / 2}
                y={rightH - 4}
                textAnchor="middle"
                fill="#475569"
                fontSize={10}
              >
                Mean Predicted Probability
              </text>
              <text
                x={12}
                y={rightPad.top + rightPlotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 12 ${rightPad.top + rightPlotH / 2})`}
                fill="#475569"
                fontSize={10}
              >
                Empirical Outcome Rate
              </text>

              {bins.length === 0 && (
                <text
                  x={rightPad.left + rightPlotW / 2}
                  y={rightPad.top + rightPlotH / 2}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize={11}
                >
                  Resolve a forecast below to plot calibration bins
                </text>
              )}
            </svg>
          </div>

          <div className="text-[11px] text-slate-600 tabular-nums">
            {activeBin ? (
              <div className="font-mono">
                Bin {activeBin.range} (n={activeBin.count}): pred {formatPct(activeBin.avgPredicted)}{' '}
                vs. empirical {formatPct(activeBin.empiricalRate)} · gap{' '}
                {Math.round(Math.abs(activeBin.avgPredicted - activeBin.empiricalRate) * 100)}%
              </div>
            ) : (
              <span>
                Reliability curve compares predicted probability bins against actual outcome
                frequencies with 95% sampling intervals.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Selected Forecast Detail Bar */}
      {activeForecast && (
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-medium text-slate-900">{activeForecast.statement}</span>
            <span className="font-mono text-[11px] text-slate-400 ml-2">{activeForecast.id}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums shrink-0 text-slate-700">
            <span>
              Pred {formatPct(activeForecast.predictedProbability)} [
              {formatPct(activeForecast.confidenceInterval[0])}–
              {formatPct(activeForecast.confidenceInterval[1])}]
            </span>
            {typeof activeForecast.rawProbability === 'number' &&
              Math.abs(activeForecast.rawProbability - activeForecast.predictedProbability) >= 0.01 && (
                <span className="text-slate-500">Raw {formatPct(activeForecast.rawProbability)}</span>
              )}
            <span aria-hidden="true">·</span>
            {activeForecast.resolved ? (
              <>
                <span
                  className={
                    activeForecast.actualOccurred
                      ? 'text-emerald-700 font-semibold'
                      : 'text-red-700 font-semibold'
                  }
                >
                  {activeForecast.actualOccurred ? 'Occurred (100%)' : 'Did Not Occur (0%)'}
                </span>
                <span aria-hidden="true">·</span>
                <span className={getBrierTone(activeForecast.brierScore).textClass}>
                  Brier {activeForecast.brierScore ?? 'N/A'} · LogLoss{' '}
                  {activeForecast.logLoss ?? 'N/A'}
                </span>
              </>
            ) : (
              <span className="text-slate-500">Pending outcome</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
