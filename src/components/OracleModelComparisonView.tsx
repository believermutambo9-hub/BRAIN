import { useCallback, useEffect, useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import {
  compareOracleModels,
  type ForecastingModelId,
  type ModelBenchmarkMetrics,
  type ModelComparisonReport,
} from '../lib/brainClient.ts';

interface OracleModelComparisonViewProps {
  initialSeriesText?: string;
}

const MODEL_COLORS: Record<ForecastingModelId, { stroke: string; dash?: string }> = {
  genesis_ensemble: { stroke: '#2563EB' },
  holt_smoothing: { stroke: '#16A34A' },
  ols_linear: { stroke: '#D97706' },
  moving_average_3: { stroke: '#7C3AED' },
  naive_persistence: { stroke: '#64748B', dash: '4 3' },
};

const DATASET_PRESETS: Array<{ label: string; series: string }> = [
  {
    label: 'Growth + Latency Spike',
    series: '120, 134, 148, 162, 179, 245, 204, 221, 239',
  },
  {
    label: 'Regime Acceleration',
    series: '42, 45, 49, 56, 67, 82, 103, 130, 164',
  },
  {
    label: 'Cyclical Load Wave',
    series: '100, 132, 148, 126, 98, 135, 154, 128, 102, 140',
  },
];

function parseSeries(raw: string): number[] {
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

export function OracleModelComparisonView({
  initialSeriesText = DATASET_PRESETS[0].series,
}: OracleModelComparisonViewProps) {
  const [seriesText, setSeriesText] = useState(initialSeriesText);
  const [report, setReport] = useState<ModelComparisonReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleModels, setVisibleModels] = useState<Record<ForecastingModelId, boolean>>({
    genesis_ensemble: true,
    holt_smoothing: true,
    ols_linear: true,
    moving_average_3: true,
    naive_persistence: false,
  });
  const [inspectedIdx, setInspectedIdx] = useState<number | null>(null);

  const runComparison = useCallback(async (textToRun: string) => {
    const parsed = parseSeries(textToRun);
    if (parsed.length < 4) {
      setError('Enter at least 4 comma-separated numeric values to compare models.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await compareOracleModels(parsed);
      setReport(data);
      const lastEvalIdx = data.models[0]?.predictions[data.models[0].predictions.length - 1]?.index;
      setInspectedIdx(lastEvalIdx ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Model comparison failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runComparison(initialSeriesText);
  }, [initialSeriesText, runComparison]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runComparison(seriesText);
  };

  const toggleModelVisibility = (id: ForecastingModelId) => {
    setVisibleModels((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const chartGeometry = useMemo(() => {
    if (!report) return null;
    const actuals = report.dataset;
    const n = actuals.length;
    const futureSteps = [1, 2, 3];
    const totalSlots = n + futureSteps.length;

    const allVals: number[] = [...actuals];
    for (const m of report.models) {
      if (!visibleModels[m.modelId]) continue;
      for (const p of m.predictions) allVals.push(p.predicted);
      for (const h of m.horizonForecasts) {
        if (futureSteps.includes(h.step)) allVals.push(h.estimate);
      }
    }

    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const span = Math.max(1e-6, rawMax - rawMin);
    const yMin = rawMin - span * 0.12;
    const yMax = rawMax + span * 0.12;

    const width = 860;
    const height = 256;
    const pad = { top: 20, right: 24, bottom: 34, left: 54 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const xForSlot = (idx: number) =>
      totalSlots <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (totalSlots - 1)) * plotW;
    const yForVal = (val: number) =>
      pad.top + (1 - (val - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;

    return {
      width,
      height,
      pad,
      plotW,
      plotH,
      n,
      futureSteps,
      totalSlots,
      yMin,
      yMax,
      xForSlot,
      yForVal,
    };
  }, [report, visibleModels]);

  const winnerModel: ModelBenchmarkMetrics | undefined = report?.models[0];

  return (
    <div className="bg-white">
      {/* Shared Dataset Control Bar */}
      <form
        onSubmit={handleSubmit}
        className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700">
            Shared Benchmark Dataset (Walk-Forward Out-of-Sample Evaluation)
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {DATASET_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setSeriesText(preset.series);
                  void runComparison(preset.series);
                }}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-10">
            <label htmlFor="mc-series-input" className="sr-only">
              Numeric dataset for model comparison
            </label>
            <input
              id="mc-series-input"
              type="text"
              value={seriesText}
              onChange={(e) => setSeriesText(e.target.value)}
              placeholder="Enter 4+ comma-separated numeric values..."
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {loading ? 'Evaluating...' : 'Compare Models'}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
      </form>

      {loading && !report && (
        <div className="p-6 space-y-3">
          <div className="h-8 bg-slate-100 rounded animate-pulse" />
          <div className="h-52 bg-slate-100 rounded animate-pulse" />
        </div>
      )}

      {report && (
        <>
          {/* 4-Column Summary Metrics */}
          <div className="px-6 py-3.5 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-slate-500">Top-Ranked Model</div>
              <div className="mt-0.5 font-semibold text-emerald-700 truncate">
                {report.winnerModelName}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Dataset &amp; Evaluation Split</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {report.datasetLength} obs · {report.evaluationPoints} test steps
              </div>
            </div>
            <div>
              <div className="text-slate-500">Lowest RMSE / MAE</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {winnerModel ? `${winnerModel.rmse} / ${winnerModel.mae}` : 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Winner Next Step (t+1)</div>
              <div className="mt-0.5 font-mono font-semibold text-blue-700 tabular-nums">
                {winnerModel
                  ? `${winnerModel.nextStepEstimate} (${winnerModel.directionalAccuracyPct}% dir)`
                  : 'N/A'}
              </div>
            </div>
          </div>

          {/* Live Overlay Chart: Actual Dataset vs. Model Forecasts */}
          {chartGeometry && (
            <div className="p-6 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    Side-by-Side Walk-Forward Predictions vs. Actual Series
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Solid dark curve shows actual values; colored overlays show each model&apos;s
                    out-of-sample one-step predictions and future t+1..t+3 projections.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {report.models.map((m) => {
                    const active = visibleModels[m.modelId];
                    const style = MODEL_COLORS[m.modelId];
                    return (
                      <button
                        key={m.modelId}
                        type="button"
                        onClick={() => toggleModelVisibility(m.modelId)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'border-slate-300 bg-white text-slate-900'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        <svg width="14" height="6" viewBox="0 0 14 6" aria-hidden="true">
                          <line
                            x1="0"
                            y1="3"
                            x2="14"
                            y2="3"
                            stroke={active ? style.stroke : '#CBD5E1'}
                            strokeWidth="2"
                            strokeDasharray={style.dash}
                          />
                        </svg>
                        {m.modelName.replace(' Double Exponential', '').replace(' Regression', '')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-3 bg-slate-50/40">
                <svg
                  viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label="Side-by-side comparison chart of actual dataset values against multiple forecasting models"
                >
                  {/* Y-axis gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const val =
                      chartGeometry.yMin + frac * (chartGeometry.yMax - chartGeometry.yMin);
                    const y = chartGeometry.yForVal(val);
                    return (
                      <g key={frac}>
                        <line
                          x1={chartGeometry.pad.left}
                          y1={y}
                          x2={chartGeometry.width - chartGeometry.pad.right}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeWidth={1}
                          strokeDasharray="2 3"
                        />
                        <text
                          x={chartGeometry.pad.left - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          fill="#64748B"
                          fontSize={10}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {val.toFixed(Math.abs(val) < 10 ? 1 : 0)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Horizon boundary divider between historical & t+1..t+3 */}
                  <line
                    x1={chartGeometry.xForSlot(chartGeometry.n - 0.5)}
                    y1={chartGeometry.pad.top}
                    x2={chartGeometry.xForSlot(chartGeometry.n - 0.5)}
                    y2={chartGeometry.pad.top + chartGeometry.plotH}
                    stroke="#CBD5E1"
                    strokeWidth={1}
                    strokeDasharray="4 3"
                  />

                  {/* Model Prediction Curves */}
                  {report.models.map((m) => {
                    if (!visibleModels[m.modelId] || m.predictions.length === 0) return null;
                    const style = MODEL_COLORS[m.modelId];
                    const backtestPts = m.predictions
                      .map((p) => `${chartGeometry.xForSlot(p.index)},${chartGeometry.yForVal(p.predicted)}`)
                      .join(' ');
                    const lastBacktest = m.predictions[m.predictions.length - 1];
                    const futureHorizons = m.horizonForecasts.filter((h) =>
                      chartGeometry.futureSteps.includes(h.step)
                    );
                    const futurePts = [
                      `${chartGeometry.xForSlot(lastBacktest.index)},${chartGeometry.yForVal(lastBacktest.predicted)}`,
                      ...futureHorizons.map(
                        (h, idx) =>
                          `${chartGeometry.xForSlot(chartGeometry.n + idx)},${chartGeometry.yForVal(h.estimate)}`
                      ),
                    ].join(' ');

                    return (
                      <g key={m.modelId}>
                        <polyline
                          fill="none"
                          stroke={style.stroke}
                          strokeWidth={m.isWinner ? 2.25 : 1.75}
                          strokeDasharray={style.dash}
                          points={backtestPts}
                          opacity={0.9}
                        />
                        <polyline
                          fill="none"
                          stroke={style.stroke}
                          strokeWidth={1.75}
                          strokeDasharray="5 3"
                          points={futurePts}
                          opacity={0.85}
                        />
                        {m.predictions.map((p) => (
                          <circle
                            key={`${m.modelId}-${p.index}`}
                            cx={chartGeometry.xForSlot(p.index)}
                            cy={chartGeometry.yForVal(p.predicted)}
                            r={inspectedIdx === p.index ? 3.8 : 2.5}
                            fill={style.stroke}
                          />
                        ))}
                        {futureHorizons.map((h, idx) => (
                          <circle
                            key={`${m.modelId}-h-${h.step}`}
                            cx={chartGeometry.xForSlot(chartGeometry.n + idx)}
                            cy={chartGeometry.yForVal(h.estimate)}
                            r={3}
                            fill="#FFFFFF"
                            stroke={style.stroke}
                            strokeWidth={1.75}
                          />
                        ))}
                      </g>
                    );
                  })}

                  {/* Actual Dataset Ground Truth Line */}
                  <polyline
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth={2.5}
                    points={report.dataset
                      .map((val, idx) => `${chartGeometry.xForSlot(idx)},${chartGeometry.yForVal(val)}`)
                      .join(' ')}
                  />

                  {report.dataset.map((val, idx) => {
                    const cx = chartGeometry.xForSlot(idx);
                    const cy = chartGeometry.yForVal(val);
                    const isSelected = inspectedIdx === idx;
                    const hitHalf = Math.min(20, chartGeometry.plotW / (chartGeometry.totalSlots * 2));
                    return (
                      <g
                        key={`actual-${idx}`}
                        tabIndex={0}
                        role="button"
                        aria-label={`Inspect dataset index ${idx}: actual ${val}`}
                        onClick={() => setInspectedIdx(idx)}
                        onMouseEnter={() => setInspectedIdx(idx)}
                        onFocus={() => setInspectedIdx(idx)}
                        className="cursor-pointer focus:outline-none"
                      >
                        <rect
                          x={cx - hitHalf}
                          y={chartGeometry.pad.top - 4}
                          width={hitHalf * 2}
                          height={chartGeometry.plotH + 8}
                          fill={isSelected ? 'rgba(15, 23, 42, 0.05)' : 'transparent'}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 5 : 3.75}
                          fill="#0F172A"
                          stroke="#FFFFFF"
                          strokeWidth={1.5}
                        />
                        <text
                          x={cx}
                          y={chartGeometry.height - 12}
                          textAnchor="middle"
                          fill={isSelected ? '#0F172A' : '#64748B'}
                          fontWeight={isSelected ? 700 : 400}
                          fontSize={10}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          t{idx}
                        </text>
                      </g>
                    );
                  })}

                  {chartGeometry.futureSteps.map((step, idx) => (
                    <text
                      key={`future-lbl-${step}`}
                      x={chartGeometry.xForSlot(chartGeometry.n + idx)}
                      y={chartGeometry.height - 12}
                      textAnchor="middle"
                      fill="#1D4ED8"
                      fontSize={10}
                      fontWeight={600}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      +{step}
                    </text>
                  ))}
                </svg>
              </div>

              {/* Point-in-Time Step Comparison Inspector */}
              {inspectedIdx !== null && inspectedIdx < report.dataset.length && (
                <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
                  <span className="font-semibold text-slate-900">
                    Step t{inspectedIdx} · Actual: {report.dataset[inspectedIdx]}
                  </span>
                  <div className="flex flex-wrap items-center gap-4 text-[11px]">
                    {report.models
                      .filter((m) => visibleModels[m.modelId])
                      .map((m) => {
                        const match = m.predictions.find((p) => p.index === inspectedIdx);
                        if (!match) return null;
                        return (
                          <span key={m.modelId} className="text-slate-700">
                            <span style={{ color: MODEL_COLORS[m.modelId].stroke }} className="font-semibold">
                              {m.modelName.split(' ')[0]}
                            </span>{' '}
                            {match.predicted} (err {match.absError})
                          </span>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Side-by-Side Quantitative Model Leaderboard Table */}
          <div className="overflow-x-auto border-b border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Rank</th>
                  <th className="py-2.5 px-4 font-semibold">Forecasting Model</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">RMSE</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">MAE</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">MAPE</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">Dir. Acc.</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">95% Cov.</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">Next (t+1)</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">Runtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {report.models.map((m) => (
                  <tr
                    key={m.modelId}
                    className={m.isWinner ? 'bg-emerald-50/30 hover:bg-emerald-50/50' : 'hover:bg-slate-50/70'}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      <span className={m.isWinner ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                        #{m.rank}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{m.modelName}</span>
                        {m.isWinner && (
                          <span className="text-[11px] font-medium text-emerald-700">
                            · Best RMSE
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">{m.family}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {m.rmse}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{m.mae}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{m.mapePct}%</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {m.directionalAccuracyPct}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {m.interval95CoveragePct}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-blue-700 tabular-nums">
                      {m.nextStepEstimate}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-500 tabular-nums">
                      {m.computeTimeMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Probability Calibration Baselines (across Resolved Ledger Forecasts) */}
          {report.calibrationBaselineComparison && (
            <div className="px-6 py-4 bg-slate-50/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900">
                  Probabilistic Calibration Baseline Comparison (
                  {report.calibrationBaselineComparison.evaluatedForecasts} resolved forecasts)
                </h3>
                <span className="text-[11px] text-slate-500">
                  Lower Brier Score and Log Loss indicate sharper, better-calibrated probability estimates.
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 text-xs font-mono tabular-nums">
                <div>
                  <div className="font-sans text-[11px] text-slate-500">GENESIS Calibrated Oracle</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    Brier {report.calibrationBaselineComparison.calibratedBrier} · LogLoss{' '}
                    {report.calibrationBaselineComparison.calibratedLogLoss}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-slate-500">Raw Uncalibrated Forecast</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    Brier {report.calibrationBaselineComparison.rawBrier} · LogLoss{' '}
                    {report.calibrationBaselineComparison.rawLogLoss}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-slate-500">Uniform 50% Coin-Flip Baseline</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    Brier {report.calibrationBaselineComparison.uniformBaselineBrier} · LogLoss 0.6931
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
