import { useMemo, useState } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type {
  AccuracyTrendPoint,
  ForecastRecord,
  HistoricalAccuracyTrend,
  OracleCalibrationStats,
} from '../lib/brainClient.ts';

interface OracleAccuracyTrendChartProps {
  forecasts: ForecastRecord[];
  calibration: OracleCalibrationStats | null;
}

type TrendCurveMode = 'overlay' | 'rolling' | 'cumulative';

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function pct(v: number): string {
  return `${Math.round(clamp01(v) * 100)}%`;
}

function buildFallbackTrend(forecasts: ForecastRecord[]): HistoricalAccuracyTrend {
  const resolved = forecasts
    .map((f, idx) => ({ f, idx }))
    .filter(({ f }) => f.resolved && typeof f.brierScore === 'number')
    .sort((a, b) => {
      const ta = new Date(a.f.resolvedAt ?? a.f.createdAt).getTime();
      const tb = new Date(b.f.resolvedAt ?? b.f.createdAt).getTime();
      return ta !== tb ? ta - tb : b.idx - a.idx;
    });

  if (resolved.length === 0) {
    return {
      observations: 0,
      trajectory: 'insufficient_data',
      momentum: 'steady',
      slopePerForecast: 0,
      rSquared: 0,
      rollingWindowSize: 3,
      latestAccuracy: null,
      latestRollingAccuracy: null,
      cumulativeAccuracy: null,
      projectedNextAccuracy: null,
      projectedInterval95: null,
      anomalyCount: 0,
      points: [],
    };
  }

  let running = 0;
  const scores = resolved.map(({ f }) => clamp01(1 - (f.brierScore ?? 0)));
  const points: AccuracyTrendPoint[] = resolved.map(({ f }, i) => {
    const acc = scores[i];
    running += acc;
    const win = scores.slice(Math.max(0, i - 2), i + 1);
    const rolling = win.reduce((s, v) => s + v, 0) / win.length;
    return {
      index: i + 1,
      forecastId: f.id,
      statement: f.statement,
      timestamp: f.resolvedAt ?? f.createdAt,
      brierScore: f.brierScore ?? 0,
      accuracyScore: Number(acc.toFixed(4)),
      rollingAccuracy: Number(rolling.toFixed(4)),
      cumulativeAccuracy: Number((running / (i + 1)).toFixed(4)),
    };
  });

  const last = points[points.length - 1];
  return {
    observations: points.length,
    trajectory: 'insufficient_data',
    momentum: 'steady',
    slopePerForecast: 0,
    rSquared: 0,
    rollingWindowSize: 3,
    latestAccuracy: last.accuracyScore,
    latestRollingAccuracy: last.rollingAccuracy,
    cumulativeAccuracy: last.cumulativeAccuracy,
    projectedNextAccuracy: null,
    projectedInterval95: null,
    anomalyCount: 0,
    points,
  };
}

export function OracleAccuracyTrendChart({
  forecasts,
  calibration,
}: OracleAccuracyTrendChartProps) {
  const [curveMode, setCurveMode] = useState<TrendCurveMode>('overlay');
  const [inspectedId, setInspectedId] = useState<string | null>(null);

  const trend = useMemo<HistoricalAccuracyTrend>(() => {
    if (calibration?.accuracyTrend) return calibration.accuracyTrend;
    return buildFallbackTrend(forecasts);
  }, [calibration?.accuracyTrend, forecasts]);

  const points = trend.points;
  const activePoint = useMemo(() => {
    if (points.length === 0) return null;
    const found = inspectedId ? points.find((p) => p.forecastId === inspectedId) : null;
    return found ?? points[points.length - 1];
  }, [points, inspectedId]);

  if (points.length === 0) {
    return (
      <div className="px-6 py-6 border-b border-slate-200 bg-white space-y-1">
        <h3 className="text-xs font-semibold text-slate-900">
          Long-Term Forecast Accuracy Trend Detection
        </h3>
        <p className="text-xs text-slate-500">
          Resolve at least 1 forecast in the ledger below to plot chronological Brier accuracy (1 −
          Brier Score) and cumulative accuracy patterns. Once 3+ outcomes are resolved, OLS trend
          slope, R² fit, anomaly outliers, and t+1 accuracy projections appear automatically.
        </p>
      </div>
    );
  }

  const width = 880;
  const height = 248;
  const pad = { top: 20, right: 28, bottom: 34, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const hasProjection = trend.projectedNextAccuracy !== null && trend.projectedInterval95 !== null;
  const slotCount = points.length + (hasProjection ? 1 : 0);
  const xForSlot = (slotIdx: number) =>
    slotCount === 1
      ? pad.left + plotW / 2
      : pad.left + (slotIdx / (slotCount - 1)) * plotW;
  const yForScore = (val: number) => pad.top + (1 - clamp01(val)) * plotH;

  const trajectoryMeta =
    trend.trajectory === 'improving'
      ? {
          label: 'Improving Trajectory',
          toneClass: 'text-emerald-700',
          stroke: '#16A34A',
          Icon: TrendingUp,
        }
      : trend.trajectory === 'degrading'
        ? {
            label: 'Degrading Trajectory',
            toneClass: 'text-red-700',
            stroke: '#DC2626',
            Icon: TrendingDown,
          }
        : trend.trajectory === 'stable'
          ? {
              label: 'Stable Trajectory',
              toneClass: 'text-blue-700',
              stroke: '#2563EB',
              Icon: Minus,
            }
          : {
              label: 'Awaiting 3+ Resolved Outcomes',
              toneClass: 'text-slate-500',
              stroke: '#64748B',
              Icon: Minus,
            };

  const TrajectoryIcon = trajectoryMeta.Icon;
  const slopePct = (trend.slopePerForecast * 100).toFixed(1);
  const signedSlope = `${trend.slopePerForecast >= 0 ? '+' : ''}${slopePct}% / forecast`;

  const showRawSeries = curveMode === 'overlay';
  const showRollingSeries = curveMode === 'overlay' || curveMode === 'rolling';
  const showCumulativeSeries = curveMode === 'overlay' || curveMode === 'cumulative';

  const rawLinePts = points.map((p, i) => `${xForSlot(i)},${yForScore(p.accuracyScore)}`).join(' ');
  const rollingLinePts = points
    .map((p, i) => `${xForSlot(i)},${yForScore(p.rollingAccuracy)}`)
    .join(' ');
  const cumulativeLinePts = points
    .map((p, i) => `${xForSlot(i)},${yForScore(p.cumulativeAccuracy)}`)
    .join(' ');

  const firstOls = points[0]?.olsFittedAccuracy;
  const lastOls = points[points.length - 1]?.olsFittedAccuracy;
  const hasOlsLine = typeof firstOls === 'number' && typeof lastOls === 'number' && points.length >= 3;

  return (
    <div className="border-b border-slate-200 bg-white">
      {/* Header & Curve Mode Selector */}
      <div className="px-6 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-xs font-semibold text-slate-900">
              Long-Term Forecast Accuracy Trend Detection
            </h3>
            <span className={`inline-flex items-center gap-1 text-xs font-medium ${trajectoryMeta.toneClass}`}>
              <TrajectoryIcon className="w-3.5 h-3.5" />
              {trajectoryMeta.label}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Tracks chronological Brier accuracy (1 − Brier), {trend.rollingWindowSize}-forecast
            rolling mean, cumulative accuracy, OLS regression slope, and Z-score anomaly shifts.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(
            [
              { id: 'overlay', label: 'All Curves' },
              { id: 'rolling', label: 'Rolling Mean' },
              { id: 'cumulative', label: 'Cumulative' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setCurveMode(mode.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                curveMode === mode.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column Trend Metrics Strip */}
      <div className="px-6 py-3 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div>
          <div className="text-slate-500">OLS Slope &amp; Fit</div>
          <div className={`mt-0.5 font-mono font-semibold tabular-nums ${trajectoryMeta.toneClass}`}>
            {points.length >= 3 ? `${signedSlope} · R² ${trend.rSquared.toFixed(2)}` : 'Need 3+ outcomes'}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Rolling Accuracy ({trend.rollingWindowSize}-pt)</div>
          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
            {trend.latestRollingAccuracy !== null ? pct(trend.latestRollingAccuracy) : 'N/A'}
            <span className="font-sans font-normal text-slate-500 ml-1.5">
              (Latest {trend.latestAccuracy !== null ? pct(trend.latestAccuracy) : 'N/A'})
            </span>
          </div>
        </div>
        <div>
          <div className="text-slate-500">Cumulative Accuracy</div>
          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
            {trend.cumulativeAccuracy !== null ? pct(trend.cumulativeAccuracy) : 'N/A'}
            <span className="font-sans font-normal text-slate-500 ml-1.5">
              across {trend.observations} resolved
            </span>
          </div>
        </div>
        <div>
          <div className="text-slate-500">Next Projection &amp; Outliers</div>
          <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
            {trend.projectedNextAccuracy !== null && trend.projectedInterval95
              ? `${pct(trend.projectedNextAccuracy)} [${pct(trend.projectedInterval95[0])}–${pct(trend.projectedInterval95[1])}]`
              : 'Need 3+ outcomes'}
            {trend.anomalyCount > 0 && (
              <span className="text-amber-700 ml-1.5">· {trend.anomalyCount} outlier(s)</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Accuracy Trend SVG Canvas */}
      <div className="p-6 space-y-3">
        <div className="border border-slate-200 rounded-md p-3 bg-slate-50/40">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label="Long-term forecast accuracy trend chart showing Brier accuracy, rolling moving average, cumulative baseline, and OLS trend line"
          >
            {/* Target accuracy zone (>= 75%) */}
            <rect
              x={pad.left}
              y={yForScore(1)}
              width={plotW}
              height={yForScore(0.75) - yForScore(1)}
              fill="rgba(22, 163, 74, 0.04)"
            />

            {/* Y-axis ticks & horizontal gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
              const y = yForScore(tick);
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke={tick === 0.75 ? '#BBF7D0' : '#E2E8F0'}
                    strokeWidth={1}
                    strokeDasharray={tick === 0.75 ? '4 2' : '2 3'}
                  />
                  <text
                    x={pad.left - 8}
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

            {/* OLS Linear Regression Trend Line */}
            {hasOlsLine && (
              <line
                x1={xForSlot(0)}
                y1={yForScore(firstOls)}
                x2={xForSlot(points.length - 1)}
                y2={yForScore(lastOls)}
                stroke={trajectoryMeta.stroke}
                strokeWidth={2}
                strokeDasharray="6 3"
                opacity={0.85}
              />
            )}

            {/* Cumulative Baseline Curve */}
            {showCumulativeSeries && points.length > 1 && (
              <polyline
                fill="none"
                stroke="#0F172A"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                points={cumulativeLinePts}
              />
            )}

            {/* Per-forecast Raw Brier Accuracy Line */}
            {showRawSeries && points.length > 1 && (
              <polyline
                fill="none"
                stroke="#94A3B8"
                strokeWidth={1.5}
                points={rawLinePts}
              />
            )}

            {/* 3-Point Rolling Mean Curve */}
            {showRollingSeries && points.length > 1 && (
              <polyline
                fill="none"
                stroke="#2563EB"
                strokeWidth={2.5}
                points={rollingLinePts}
              />
            )}

            {/* Projected Next Forecast Accuracy (t+1) */}
            {hasProjection &&
              trend.projectedNextAccuracy !== null &&
              trend.projectedInterval95 !== null && (
                <g>
                  <line
                    x1={xForSlot(points.length - 1)}
                    y1={yForScore(points[points.length - 1].rollingAccuracy)}
                    x2={xForSlot(points.length)}
                    y2={yForScore(trend.projectedNextAccuracy)}
                    stroke="#2563EB"
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                  />
                  {/* 95% Forecast Interval Whisker */}
                  <line
                    x1={xForSlot(points.length)}
                    y1={yForScore(trend.projectedInterval95[1])}
                    x2={xForSlot(points.length)}
                    y2={yForScore(trend.projectedInterval95[0])}
                    stroke="#2563EB"
                    strokeWidth={1.75}
                    opacity={0.6}
                  />
                  <line
                    x1={xForSlot(points.length) - 5}
                    y1={yForScore(trend.projectedInterval95[1])}
                    x2={xForSlot(points.length) + 5}
                    y2={yForScore(trend.projectedInterval95[1])}
                    stroke="#2563EB"
                    strokeWidth={1.5}
                    opacity={0.75}
                  />
                  <line
                    x1={xForSlot(points.length) - 5}
                    y1={yForScore(trend.projectedInterval95[0])}
                    x2={xForSlot(points.length) + 5}
                    y2={yForScore(trend.projectedInterval95[0])}
                    stroke="#2563EB"
                    strokeWidth={1.5}
                    opacity={0.75}
                  />
                  <circle
                    cx={xForSlot(points.length)}
                    cy={yForScore(trend.projectedNextAccuracy)}
                    r={4.5}
                    fill="#FFFFFF"
                    stroke="#2563EB"
                    strokeWidth={2}
                  />
                  <text
                    x={xForSlot(points.length)}
                    y={height - 12}
                    textAnchor="middle"
                    fill="#1D4ED8"
                    fontSize={10}
                    fontWeight={600}
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    t+1
                  </text>
                </g>
              )}

            {/* Data Points & Interactive Hit Targets */}
            {points.map((pt, i) => {
              const cx = xForSlot(i);
              const cyRaw = yForScore(pt.accuracyScore);
              const cyRolling = yForScore(pt.rollingAccuracy);
              const cyCum = yForScore(pt.cumulativeAccuracy);
              const isActive = activePoint?.forecastId === pt.forecastId;
              const colHalf = slotCount > 1 ? Math.min(28, plotW / (slotCount * 2)) : 32;
              const pointColor =
                pt.accuracyScore >= 0.85
                  ? '#16A34A'
                  : pt.accuracyScore >= 0.65
                    ? '#2563EB'
                    : '#DC2626';

              return (
                <g
                  key={pt.forecastId}
                  tabIndex={0}
                  role="button"
                  aria-label={`Inspect resolved forecast ${pt.index}: accuracy ${pct(pt.accuracyScore)}, rolling ${pct(pt.rollingAccuracy)}`}
                  onClick={() => setInspectedId(pt.forecastId)}
                  onMouseEnter={() => setInspectedId(pt.forecastId)}
                  onFocus={() => setInspectedId(pt.forecastId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedId(pt.forecastId);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <rect
                    x={cx - colHalf}
                    y={pad.top - 4}
                    width={colHalf * 2}
                    height={plotH + 8}
                    rx={4}
                    fill={isActive ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
                  />

                  {isActive && (
                    <line
                      x1={cx}
                      y1={pad.top}
                      x2={cx}
                      y2={pad.top + plotH}
                      stroke="#BFDBFE"
                      strokeWidth={1}
                    />
                  )}

                  {showRawSeries && (
                    <circle
                      cx={cx}
                      cy={cyRaw}
                      r={isActive ? 5 : 3.5}
                      fill={pointColor}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                  )}

                  {showRollingSeries && (
                    <circle
                      cx={cx}
                      cy={cyRolling}
                      r={isActive ? 4.5 : 3}
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth={1.25}
                    />
                  )}

                  {!showRawSeries && !showRollingSeries && showCumulativeSeries && (
                    <circle
                      cx={cx}
                      cy={cyCum}
                      r={isActive ? 4.5 : 3.5}
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth={1.25}
                    />
                  )}

                  {/* Anomaly Z-score ring halo */}
                  {pt.isAnomaly && (
                    <polygon
                      points={`${cx},${cyRaw - 8} ${cx + 8},${cyRaw} ${cx},${cyRaw + 8} ${cx - 8},${cyRaw}`}
                      fill="none"
                      stroke="#D97706"
                      strokeWidth={1.75}
                    />
                  )}

                  <text
                    x={cx}
                    y={height - 12}
                    textAnchor="middle"
                    fill={isActive ? '#1E3A8A' : '#64748B'}
                    fontWeight={isActive ? 700 : 400}
                    fontSize={10}
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    R{pt.index}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <svg width="16" height="8" viewBox="0 0 16 8" aria-hidden="true">
              <line x1="0" y1="4" x2="16" y2="4" stroke="#2563EB" strokeWidth="2.5" />
            </svg>
            Rolling Accuracy ({trend.rollingWindowSize}-pt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="16" height="8" viewBox="0 0 16 8" aria-hidden="true">
              <line x1="0" y1="4" x2="16" y2="4" stroke="#0F172A" strokeWidth="1.5" strokeDasharray="3 2" />
            </svg>
            Cumulative Mean
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="16" height="8" viewBox="0 0 16 8" aria-hidden="true">
              <line x1="0" y1="4" x2="16" y2="4" stroke={trajectoryMeta.stroke} strokeWidth="2" strokeDasharray="5 2" />
            </svg>
            OLS Trend Line
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <circle cx="6" cy="6" r="3.5" fill="#16A34A" />
            </svg>
            Individual Forecast (1 − Brier)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <polygon points="6,1 11,6 6,11 1,6" fill="none" stroke="#D97706" strokeWidth="1.5" />
            </svg>
            Z-Score Anomaly
          </span>
        </div>
      </div>

      {/* Selected Resolved Point Inspector */}
      {activePoint && (
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-mono text-slate-500 mr-2">R{activePoint.index}</span>
            <span className="font-medium text-slate-900">{activePoint.statement}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums shrink-0 text-slate-700">
            <span>Accuracy {pct(activePoint.accuracyScore)} (Brier {activePoint.brierScore})</span>
            <span aria-hidden="true">·</span>
            <span>Rolling {pct(activePoint.rollingAccuracy)}</span>
            <span aria-hidden="true">·</span>
            <span>Cumulative {pct(activePoint.cumulativeAccuracy)}</span>
            {typeof activePoint.olsFittedAccuracy === 'number' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Trend Fit {pct(activePoint.olsFittedAccuracy)}</span>
              </>
            )}
            {activePoint.isAnomaly && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">
                  Outlier (z={activePoint.zScore})
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
