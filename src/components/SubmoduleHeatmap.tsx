import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type {
  SubmoduleKind,
  SubmoduleMetadata,
  TelemetrySnapshot,
} from '../lib/brainClient.ts';

type HeatmapMetricMode = 'activity' | 'latency' | 'errors';
type TimelineSourceMode = 'runs' | 'samples';

interface SubmoduleHeatmapProps {
  modules: SubmoduleMetadata[];
  telemetry: TelemetrySnapshot | null;
  focusedKind: SubmoduleKind;
  onSelectModule: (kind: SubmoduleKind) => void;
  onInspectInWorkbench: (kind: SubmoduleKind) => void;
}

interface TimelineColumn {
  id: string;
  shortLabel: string;
  fullLabel: string;
  timestamp: string;
  model?: string;
  taskStatus?: 'completed' | 'partial' | 'error';
  totalDurationMs?: number;
  verificationScore?: number;
}

interface HeatmapCell {
  moduleKind: SubmoduleKind;
  moduleName: string;
  colId: string;
  colLabel: string;
  timestamp: string;
  calls: number;
  durationMs: number;
  errors: number;
  status: 'completed' | 'error' | 'skipped' | 'circuit_open' | 'idle';
  enabled: boolean;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function SubmoduleHeatmap({
  modules,
  telemetry,
  focusedKind,
  onSelectModule,
  onInspectInWorkbench,
}: SubmoduleHeatmapProps) {
  const [metricMode, setMetricMode] = useState<HeatmapMetricMode>('latency');
  const [sourceMode, setSourceMode] = useState<TimelineSourceMode>('runs');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
  const [hoveredColIndex, setHoveredColIndex] = useState<number | null>(null);

  const xAxisGroupRef = useRef<SVGGElement | null>(null);
  const trendAxisBottomRef = useRef<SVGGElement | null>(null);
  const trendAxisLeftRef = useRef<SVGGElement | null>(null);

  // Filter submodules cleanly
  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return modules.filter((mod) => {
      if (q) {
        const matches =
          mod.name.toLowerCase().includes(q) ||
          mod.kind.toLowerCase().includes(q) ||
          mod.description.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (activeOnly) {
        const metric = telemetry?.moduleLatenciesMs?.[mod.kind];
        return (metric?.calls ?? 0) > 0;
      }
      return true;
    });
  }, [modules, searchQuery, activeOnly, telemetry]);

  // Build chronological columns & cell lookup
  const { columns, cells, maxLatencyMs, maxCalls } = useMemo(() => {
    const chronologicalRuns = [...(telemetry?.recentRuns ?? [])].reverse();
    const hasRunTraceData =
      chronologicalRuns.length > 0 &&
      chronologicalRuns.some((r) => r.moduleTrace && Object.keys(r.moduleTrace).length > 0);

    // Determine max sample length across modules for sample-stream view
    let maxSampleCount = 0;
    for (const mod of modules) {
      const len = telemetry?.moduleLatenciesMs?.[mod.kind]?.recentSamples?.length ?? 0;
      if (len > maxSampleCount) maxSampleCount = len;
    }

    const effectiveSource: TimelineSourceMode =
      sourceMode === 'runs' && hasRunTraceData
        ? 'runs'
        : maxSampleCount > 0
          ? 'samples'
          : 'runs';

    const cols: TimelineColumn[] = [];
    const cellList: HeatmapCell[] = [];
    let peakMs = 1;
    let peakCalls = 1;

    if (effectiveSource === 'runs' && chronologicalRuns.length > 0) {
      chronologicalRuns.forEach((run, idx) => {
        cols.push({
          id: run.taskId,
          shortLabel: `#${idx + 1}`,
          fullLabel: `${run.taskId} · ${formatShortTime(run.timestamp)}`,
          timestamp: run.timestamp,
          model: run.model,
          taskStatus: run.status,
          totalDurationMs: run.durationMs,
          verificationScore: run.verificationScore,
        });

        for (const mod of filteredModules) {
          const entry = run.moduleTrace?.[mod.kind];
          const calls = entry?.calls ?? 0;
          const durationMs = entry?.durationMs ?? 0;
          const errors = entry?.errors ?? 0;
          const status: HeatmapCell['status'] = entry
            ? entry.status
            : 'idle';

          if (durationMs > peakMs) peakMs = durationMs;
          if (calls > peakCalls) peakCalls = calls;

          cellList.push({
            moduleKind: mod.kind,
            moduleName: mod.name,
            colId: run.taskId,
            colLabel: `#${idx + 1} (${formatShortTime(run.timestamp)})`,
            timestamp: run.timestamp,
            calls,
            durationMs,
            errors,
            status,
            enabled: mod.enabled,
          });
        }
      });
    } else if (maxSampleCount > 0) {
      const windowCount = Math.min(24, maxSampleCount);
      for (let slot = 0; slot < windowCount; slot++) {
        const colId = `sample_${slot + 1}`;
        // Find representative timestamp at this slot offset from the tail
        let slotTimestamp = '';
        for (const mod of modules) {
          const samples = telemetry?.moduleLatenciesMs?.[mod.kind]?.recentSamples ?? [];
          const offset = samples.length - windowCount + slot;
          if (offset >= 0 && samples[offset]) {
            slotTimestamp = samples[offset].timestamp;
            break;
          }
        }
        cols.push({
          id: colId,
          shortLabel: `T${slot + 1}`,
          fullLabel: slotTimestamp ? `Sample ${slot + 1} · ${formatShortTime(slotTimestamp)}` : `Sample ${slot + 1}`,
          timestamp: slotTimestamp,
        });

        for (const mod of filteredModules) {
          const samples = telemetry?.moduleLatenciesMs?.[mod.kind]?.recentSamples ?? [];
          const offset = samples.length - windowCount + slot;
          const sample = offset >= 0 ? samples[offset] : undefined;
          const durationMs = sample?.durationMs ?? 0;
          const errors = sample?.hadError ? 1 : 0;
          const calls = sample ? 1 : 0;
          const status: HeatmapCell['status'] = sample ? sample.status : 'idle';

          if (durationMs > peakMs) peakMs = durationMs;
          if (calls > peakCalls) peakCalls = calls;

          cellList.push({
            moduleKind: mod.kind,
            moduleName: mod.name,
            colId,
            colLabel: slotTimestamp ? `T${slot + 1} (${formatShortTime(slotTimestamp)})` : `T${slot + 1}`,
            timestamp: slotTimestamp,
            calls,
            durationMs,
            errors,
            status,
            enabled: mod.enabled,
          });
        }
      }
    }

    return {
      columns: cols,
      cells: cellList,
      maxLatencyMs: Math.max(10, peakMs),
      maxCalls: Math.max(1, peakCalls),
    };
  }, [telemetry, modules, filteredModules, sourceMode]);

  // SVG Layout geometry
  const margin = { top: 8, right: 16, bottom: 28, left: 164 };
  const rowHeight = 26;
  const minChartWidth = 760;
  const chartWidth = Math.max(minChartWidth, margin.left + margin.right + columns.length * 36);
  const innerWidth = chartWidth - margin.left - margin.right;
  const innerHeight = Math.max(rowHeight, filteredModules.length * rowHeight);
  const chartHeight = margin.top + innerHeight + margin.bottom;

  // D3 Scales
  const xScale = useMemo(() => {
    const domain = columns.length > 0 ? columns.map((c) => c.id) : ['empty'];
    return d3.scaleBand<string>().domain(domain).range([0, innerWidth]).padding(0.14);
  }, [columns, innerWidth]);

  const yScale = useMemo(() => {
    return d3
      .scaleBand<string>()
      .domain(filteredModules.map((m) => m.kind))
      .range([0, innerHeight])
      .padding(0.18);
  }, [filteredModules, innerHeight]);

  // D3 Color Scales
  const latencyColorScale = useMemo(() => {
    return d3
      .scaleSequential(
        d3.piecewise(d3.interpolateRgb, ['#dbeafe', '#2563eb', '#d97706', '#dc2626'])
      )
      .domain([0, maxLatencyMs]);
  }, [maxLatencyMs]);

  const activityColorScale = useMemo(() => {
    return d3
      .scaleSequential(d3.interpolateRgb('#dcfce7', '#15803d'))
      .domain([0, Math.max(2, maxCalls)]);
  }, [maxCalls]);

  const getCellFill = (cell: HeatmapCell): string => {
    if (cell.status === 'idle') return '#f8fafc';
    if (cell.status === 'circuit_open') return '#991b1b';
    if (cell.status === 'error' || cell.errors > 0) return '#dc2626';
    if (cell.status === 'skipped') return '#e2e8f0';

    if (metricMode === 'errors') {
      return cell.errors > 0 ? '#dc2626' : '#bbf7d0';
    }
    if (metricMode === 'activity') {
      return activityColorScale(Math.max(1, cell.calls));
    }
    return latencyColorScale(Math.max(1, cell.durationMs));
  };

  // Render D3 bottom axis for heatmap
  useEffect(() => {
    if (!xAxisGroupRef.current) return;
    const g = d3.select(xAxisGroupRef.current);
    g.selectAll('*').remove();

    if (columns.length === 0) return;

    const labelById = new Map(columns.map((c) => [c.id, c.shortLabel]));
    const step = columns.length > 14 ? Math.ceil(columns.length / 10) : 1;
    const tickValues = columns.filter((_, idx) => idx % step === 0 || idx === columns.length - 1).map((c) => c.id);

    const axis = d3
      .axisBottom(xScale)
      .tickValues(tickValues)
      .tickFormat((id) => labelById.get(id) ?? id)
      .tickSizeOuter(0);

    g.call(axis);
    g.select('.domain').attr('stroke', '#cbd5e1');
    g.selectAll('.tick line').attr('stroke', '#cbd5e1');
    g.selectAll('.tick text')
      .attr('fill', '#64748b')
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '10px');
  }, [xScale, columns]);

  // Focused Submodule Trend Data for coordinated D3 Line/Area chart
  const trendMargin = { top: 14, right: 16, bottom: 26, left: 164 };
  const trendHeight = 136;
  const trendInnerHeight = trendHeight - trendMargin.top - trendMargin.bottom;

  const trendSeries = useMemo(() => {
    return columns.map((col, idx) => {
      const cell = cells.find((c) => c.colId === col.id && c.moduleKind === focusedKind);
      return {
        index: idx,
        colId: col.id,
        label: col.shortLabel,
        timestamp: col.timestamp,
        moduleMs: cell && cell.status !== 'idle' && cell.status !== 'skipped' ? cell.durationMs : 0,
        status: cell?.status ?? 'idle',
        errors: cell?.errors ?? 0,
        totalMs: col.totalDurationMs ?? null,
      };
    });
  }, [columns, cells, focusedKind]);

  const maxTrendMs = useMemo(() => {
    const modulePeak = d3.max(trendSeries, (d) => d.moduleMs) ?? 0;
    return Math.max(20, modulePeak * 1.15);
  }, [trendSeries]);

  const trendYScale = useMemo(() => {
    return d3.scaleLinear().domain([0, maxTrendMs]).nice().range([trendInnerHeight, 0]);
  }, [maxTrendMs, trendInnerHeight]);

  const trendLinePath = useMemo(() => {
    if (trendSeries.length === 0) return '';
    const lineGen = d3
      .line<(typeof trendSeries)[number]>()
      .x((d) => (xScale(d.colId) ?? 0) + xScale.bandwidth() / 2)
      .y((d) => trendYScale(d.moduleMs))
      .curve(d3.curveMonotoneX);
    return lineGen(trendSeries) ?? '';
  }, [trendSeries, xScale, trendYScale]);

  const trendAreaPath = useMemo(() => {
    if (trendSeries.length === 0) return '';
    const areaGen = d3
      .area<(typeof trendSeries)[number]>()
      .x((d) => (xScale(d.colId) ?? 0) + xScale.bandwidth() / 2)
      .y0(trendInnerHeight)
      .y1((d) => trendYScale(d.moduleMs))
      .curve(d3.curveMonotoneX);
    return areaGen(trendSeries) ?? '';
  }, [trendSeries, xScale, trendYScale, trendInnerHeight]);

  useEffect(() => {
    if (trendAxisLeftRef.current) {
      const leftG = d3.select(trendAxisLeftRef.current);
      leftG.selectAll('*').remove();
      const yAxis = d3
        .axisLeft(trendYScale)
        .ticks(3)
        .tickFormat((v) => `${v}ms`)
        .tickSize(-innerWidth);
      leftG.call(yAxis);
      leftG.select('.domain').remove();
      leftG.selectAll('.tick line').attr('stroke', '#f1f5f9');
      leftG
        .selectAll('.tick text')
        .attr('fill', '#64748b')
        .attr('dx', '-4')
        .style('font-family', 'var(--font-mono)')
        .style('font-size', '10px');
    }
    if (trendAxisBottomRef.current) {
      const bottomG = d3.select(trendAxisBottomRef.current);
      bottomG.selectAll('*').remove();
      if (columns.length === 0) return;
      const labelById = new Map(columns.map((c) => [c.id, c.shortLabel]));
      const step = columns.length > 14 ? Math.ceil(columns.length / 10) : 1;
      const tickValues = columns
        .filter((_, idx) => idx % step === 0 || idx === columns.length - 1)
        .map((c) => c.id);
      const axis = d3
        .axisBottom(xScale)
        .tickValues(tickValues)
        .tickFormat((id) => labelById.get(id) ?? id)
        .tickSizeOuter(0);
      bottomG.call(axis);
      bottomG.select('.domain').attr('stroke', '#cbd5e1');
      bottomG.selectAll('.tick line').attr('stroke', '#cbd5e1');
      bottomG
        .selectAll('.tick text')
        .attr('fill', '#64748b')
        .style('font-family', 'var(--font-mono)')
        .style('font-size', '10px');
    }
  }, [trendYScale, xScale, innerWidth, columns]);

  const focusedModuleMeta = modules.find((m) => m.kind === focusedKind);
  const focusedMetric = telemetry?.moduleLatenciesMs?.[focusedKind];
  const hasTelemetryData = columns.length > 0;

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Header & Controls */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Submodule Activity &amp; Performance Heatmap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chronological D3 execution matrix and latency trend across the 15 cognitive engines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search Submodule */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter engine..."
              aria-label="Filter submodule engines"
              className="pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none w-40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActiveOnly((prev) => !prev)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeOnly
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {activeOnly ? 'Active Only' : 'All 15 Engines'}
          </button>

          {/* Source Resolution Switch */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setSourceMode('runs')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceMode === 'runs'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              By Task Run
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('samples')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceMode === 'samples'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sample Stream
            </button>
          </div>

          {/* Metric Lens Switch */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
            {(
              [
                { id: 'latency', label: 'Latency (ms)' },
                { id: 'activity', label: 'Activity' },
                { id: 'errors', label: 'Reliability' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetricMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  metricMode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading State */}
      {!telemetry ? (
        <div className="p-6 space-y-2.5" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-6 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="p-6 space-y-5">
          {/* Legend + Active Hover Inspector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4 text-slate-600 tabular-nums">
              {metricMode === 'latency' && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Duration:</span>
                  <span className="font-mono text-[11px]">0ms</span>
                  <div
                    className="w-28 h-2.5 rounded-xs border border-slate-200"
                    style={{
                      background:
                        'linear-gradient(90deg, #dbeafe 0%, #2563eb 38%, #d97706 72%, #dc2626 100%)',
                    }}
                  />
                  <span className="font-mono text-[11px]">{maxLatencyMs}ms</span>
                </div>
              )}
              {metricMode === 'activity' && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Calls:</span>
                  <span className="font-mono text-[11px]">1</span>
                  <div
                    className="w-24 h-2.5 rounded-xs border border-slate-200"
                    style={{ background: 'linear-gradient(90deg, #dcfce7 0%, #15803d 100%)' }}
                  />
                  <span className="font-mono text-[11px]">{Math.max(2, maxCalls)}+</span>
                </div>
              )}
              {metricMode === 'errors' && (
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-emerald-200 border border-emerald-400 inline-block" />
                    <span>Healthy</span>
                  </span>
                </div>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-slate-200 border border-slate-300 inline-block" />
                <span>Skipped</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-red-600 inline-flex items-center justify-center text-[9px] text-white font-bold leading-none">
                  ×
                </span>
                <span>Error / Circuit Open</span>
              </span>
            </div>

            <div className="font-mono text-[11px] text-slate-600 tabular-nums min-h-4">
              {hoveredCell ? (
                <span>
                  <strong className="text-slate-900">{hoveredCell.moduleName}</strong>
                  {' · '}
                  {hoveredCell.colLabel}
                  {' · '}
                  {hoveredCell.status === 'idle'
                    ? 'no execution recorded'
                    : `${hoveredCell.status} · ${hoveredCell.calls} call(s) · ${hoveredCell.durationMs}ms · ${hoveredCell.errors} err`}
                </span>
              ) : (
                <span>
                  Focused: <strong className="text-slate-900">{focusedModuleMeta?.name ?? focusedKind}</strong>
                  {' · '}
                  {focusedMetric
                    ? `${focusedMetric.calls} total calls · ${focusedMetric.avgMs}ms avg / ${focusedMetric.p95Ms ?? focusedMetric.avgMs}ms p95 · ${focusedMetric.errors} err`
                    : '0 calls recorded'}
                </span>
              )}
            </div>
          </div>

          {/* Empty state notice when no tasks executed yet, while still preserving structural matrix */}
          {!hasTelemetryData ? (
            <div className="border border-dashed border-slate-300 rounded-md bg-slate-50/70 p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    No submodule telemetry recorded yet in this session
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 max-w-xl">
                    Dispatch any cognitive task in the Workbench to stream live execution activity,
                    per-engine duration heat cells, and latency trends over time into this D3 matrix.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectInWorkbench(focusedKind)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Workbench
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs tabular-nums">
                {filteredModules.map((mod, idx) => (
                  <button
                    key={mod.kind}
                    type="button"
                    onClick={() => onSelectModule(mod.kind)}
                    className={`text-left px-3 py-2 rounded border transition-colors cursor-pointer ${
                      focusedKind === mod.kind
                        ? 'border-blue-600 bg-blue-50/60'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span className={mod.enabled ? 'text-emerald-700' : 'text-slate-400'}>
                        {mod.enabled ? 'ready' : 'off'}
                      </span>
                    </div>
                    <div className="mt-0.5 font-medium text-slate-800 truncate">{mod.name}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* D3 2D Heatmap Matrix */}
              <div className="overflow-x-auto">
                <svg
                  width={chartWidth}
                  height={chartHeight}
                  role="img"
                  aria-label="D3 Submodule Activity and Performance Heatmap"
                  className="block select-none"
                >
                  <g transform={`translate(${margin.left},${margin.top})`}>
                    {/* Synchronized column hover highlight */}
                    {hoveredColIndex !== null && columns[hoveredColIndex] && (
                      <rect
                        x={(xScale(columns[hoveredColIndex].id) ?? 0) - 2}
                        y={-2}
                        width={xScale.bandwidth() + 4}
                        height={innerHeight + 4}
                        rx={4}
                        fill="#eff6ff"
                        stroke="#bfdbfe"
                        strokeWidth={1}
                      />
                    )}

                    {/* Y-Axis Submodule Labels + Row Highlight */}
                    {filteredModules.map((mod, rowIdx) => {
                      const y = yScale(mod.kind) ?? 0;
                      const h = yScale.bandwidth();
                      const isFocused = mod.kind === focusedKind;
                      const cbState = telemetry?.circuitBreakers?.[mod.kind]?.state;

                      return (
                        <g
                          key={mod.kind}
                          className="cursor-pointer"
                          onClick={() => onSelectModule(mod.kind)}
                        >
                          {isFocused && (
                            <rect
                              x={-margin.left + 2}
                              y={y - 2}
                              width={margin.left + innerWidth}
                              height={h + 4}
                              rx={4}
                              fill="rgba(37, 99, 235, 0.05)"
                              stroke="#93c5fd"
                              strokeWidth={1}
                            />
                          )}
                          <text
                            x={-10}
                            y={y + h / 2}
                            dy="0.35em"
                            textAnchor="end"
                            className="font-mono"
                            style={{
                              fontSize: '11px',
                              fontWeight: isFocused ? 600 : 400,
                              fill:
                                cbState === 'open'
                                  ? '#b91c1c'
                                  : isFocused
                                    ? '#1d4ed8'
                                    : mod.enabled
                                      ? '#334155'
                                      : '#94a3b8',
                            }}
                          >
                            {String(rowIdx + 1).padStart(2, '0')} · {mod.name}
                          </text>
                        </g>
                      );
                    })}

                    {/* Heatmap Matrix Cells */}
                    {cells.map((cell) => {
                      const x = xScale(cell.colId);
                      const y = yScale(cell.moduleKind);
                      if (x === undefined || y === undefined) return null;
                      const w = xScale.bandwidth();
                      const h = yScale.bandwidth();
                      const isHovered =
                        hoveredCell?.colId === cell.colId &&
                        hoveredCell?.moduleKind === cell.moduleKind;
                      const fill = getCellFill(cell);
                      const colIdx = columns.findIndex((c) => c.id === cell.colId);
                      const hasErr = cell.status === 'error' || cell.status === 'circuit_open' || cell.errors > 0;

                      return (
                        <g
                          key={`${cell.moduleKind}::${cell.colId}`}
                          className="cursor-pointer"
                          tabIndex={0}
                          role="button"
                          aria-label={`${cell.moduleName} ${cell.colLabel}: ${cell.status}, ${cell.durationMs}ms, ${cell.errors} errors`}
                          onMouseEnter={() => {
                            setHoveredCell(cell);
                            if (colIdx >= 0) setHoveredColIndex(colIdx);
                          }}
                          onMouseLeave={() => {
                            setHoveredCell(null);
                            setHoveredColIndex(null);
                          }}
                          onFocus={() => {
                            setHoveredCell(cell);
                            if (colIdx >= 0) setHoveredColIndex(colIdx);
                          }}
                          onClick={() => onSelectModule(cell.moduleKind)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectModule(cell.moduleKind);
                            }
                          }}
                        >
                          <rect
                            x={x}
                            y={y}
                            width={w}
                            height={h}
                            rx={3}
                            fill={fill}
                            stroke={
                              isHovered
                                ? '#0f172a'
                                : cell.status === 'idle'
                                  ? '#e2e8f0'
                                  : 'rgba(15, 23, 42, 0.08)'
                            }
                            strokeWidth={isHovered ? 1.5 : 1}
                          />
                          {hasErr && (
                            <text
                              x={x + w / 2}
                              y={y + h / 2}
                              dy="0.35em"
                              textAnchor="middle"
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                fill: '#ffffff',
                                pointerEvents: 'none',
                              }}
                            >
                              ×
                            </text>
                          )}
                          {!hasErr && cell.status === 'skipped' && w >= 18 && (
                            <line
                              x1={x + 5}
                              y1={y + h / 2}
                              x2={x + w - 5}
                              y2={y + h / 2}
                              stroke="#94a3b8"
                              strokeWidth={1.25}
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* D3 X-Axis */}
                    <g ref={xAxisGroupRef} transform={`translate(0,${innerHeight})`} />
                  </g>
                </svg>
              </div>

              {/* Coordinated D3 Performance Trend Chart for Focused Submodule */}
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">
                      Performance Trend: {focusedModuleMeta?.name ?? focusedKind}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      Avg {focusedMetric?.avgMs ?? 0}ms / P95 {focusedMetric?.p95Ms ?? focusedMetric?.avgMs ?? 0}ms
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectInWorkbench(focusedKind)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Run with {focusedModuleMeta?.name ?? focusedKind}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <svg
                    width={chartWidth}
                    height={trendHeight}
                    role="img"
                    aria-label={`D3 Performance Trend for ${focusedModuleMeta?.name ?? focusedKind}`}
                    className="block select-none"
                  >
                    <defs>
                      <linearGradient id="submodule-trend-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>

                    <g transform={`translate(${trendMargin.left},${trendMargin.top})`}>
                      {/* D3 Y-Axis + horizontal gridlines */}
                      <g ref={trendAxisLeftRef} />

                      {/* P95 reference line if available */}
                      {focusedMetric && (focusedMetric.p95Ms ?? 0) > 0 && (
                        <>
                          <line
                            x1={0}
                            x2={innerWidth}
                            y1={trendYScale(focusedMetric.p95Ms ?? 0)}
                            y2={trendYScale(focusedMetric.p95Ms ?? 0)}
                            stroke="#d97706"
                            strokeWidth={1}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={innerWidth - 4}
                            y={trendYScale(focusedMetric.p95Ms ?? 0) - 4}
                            textAnchor="end"
                            className="font-mono"
                            style={{ fontSize: '9px', fill: '#b45309' }}
                          >
                            P95 {focusedMetric.p95Ms}ms
                          </text>
                        </>
                      )}

                      {/* D3 Area + Line */}
                      {trendAreaPath && (
                        <path d={trendAreaPath} fill="url(#submodule-trend-fill)" />
                      )}
                      {trendLinePath && (
                        <path
                          d={trendLinePath}
                          fill="none"
                          stroke="#2563eb"
                          strokeWidth={2}
                        />
                      )}

                      {/* Synchronized hover guide */}
                      {hoveredColIndex !== null && trendSeries[hoveredColIndex] && (
                        <line
                          x1={
                            (xScale(trendSeries[hoveredColIndex].colId) ?? 0) +
                            xScale.bandwidth() / 2
                          }
                          x2={
                            (xScale(trendSeries[hoveredColIndex].colId) ?? 0) +
                            xScale.bandwidth() / 2
                          }
                          y1={0}
                          y2={trendInnerHeight}
                          stroke="#94a3b8"
                          strokeDasharray="2 2"
                        />
                      )}

                      {/* Individual Data Points */}
                      {trendSeries.map((pt, idx) => {
                        const cx = (xScale(pt.colId) ?? 0) + xScale.bandwidth() / 2;
                        const cy = trendYScale(pt.moduleMs);
                        const isPointError = pt.status === 'error' || pt.errors > 0;
                        const isPointSkipped = pt.status === 'skipped' || pt.status === 'idle';
                        const isColHovered = hoveredColIndex === idx;
                        return (
                          <g key={pt.colId}>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isColHovered ? 5 : 3.5}
                              fill={
                                isPointError
                                  ? '#dc2626'
                                  : isPointSkipped
                                    ? '#94a3b8'
                                    : '#2563eb'
                              }
                              stroke="#ffffff"
                              strokeWidth={1.5}
                              onMouseEnter={() => setHoveredColIndex(idx)}
                              onMouseLeave={() => setHoveredColIndex(null)}
                            />
                            {isColHovered && (
                              <text
                                x={cx}
                                y={Math.max(10, cy - 8)}
                                textAnchor="middle"
                                className="font-mono"
                                style={{ fontSize: '10px', fontWeight: 600, fill: '#0f172a' }}
                              >
                                {pt.moduleMs}ms
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* D3 Bottom X-Axis */}
                      <g
                        ref={trendAxisBottomRef}
                        transform={`translate(0,${trendInnerHeight})`}
                      />
                    </g>
                  </svg>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
