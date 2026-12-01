import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Cpu,
  RefreshCw,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react';
import type {
  BrainModel,
  BrainResult,
  SubmoduleKind,
  SubmoduleMetadata,
  SubmoduleResult,
  TelemetrySnapshot,
  ThinkingMode,
} from '../lib/brainClient.ts';
import type { LiveModuleStatus } from './SubmoduleSidebar.tsx';

interface BrainLinkViewProps {
  modules: SubmoduleMetadata[];
  telemetry: TelemetrySnapshot | null;
  defaultModel: BrainModel;
  defaultThinkingMode: ThinkingMode;
  hasApiKeyConfigured: boolean;
  isConnected: boolean;
  isRunning: boolean;
  activeModule: SubmoduleKind | null;
  selectedModule: SubmoduleKind | null;
  liveStatuses: Partial<Record<SubmoduleKind, LiveModuleStatus>>;
  latestTrace: Partial<Record<SubmoduleKind, SubmoduleResult>>;
  finalResult: BrainResult | null;
  errorMessage: string | null;
  togglingKind: SubmoduleKind | null;
  onSelectModule: (kind: SubmoduleKind) => void;
  onToggleModule: (kind: SubmoduleKind, enabled: boolean) => Promise<void>;
  onRefreshLink: () => Promise<void>;
  onOpenArchitecture: () => void;
}

interface NodeLayout {
  kind: SubmoduleKind;
  shortLabel: string;
  stageLabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
  upstream: Array<SubmoduleKind | 'core'>;
  downstream: Array<SubmoduleKind | 'core'>;
}

interface SynapticEdge {
  id: string;
  from: SubmoduleKind | 'core';
  to: SubmoduleKind | 'core';
  isFeedback?: boolean;
}

const NODE_LAYOUTS: NodeLayout[] = [
  // Stage 1: Intake & Defense
  {
    kind: 'security',
    shortLabel: 'Security',
    stageLabel: 'Phase 0 · Intake',
    x: 148,
    y: 78,
    width: 132,
    height: 34,
    upstream: ['core'],
    downstream: ['intelligence'],
  },
  {
    kind: 'multimodal',
    shortLabel: 'Multimodal',
    stageLabel: 'Phase 0 · Intake',
    x: 148,
    y: 198,
    width: 132,
    height: 34,
    upstream: ['core'],
    downstream: ['intelligence'],
  },

  // Stage 2: Context & Domain Intelligence
  {
    kind: 'intelligence',
    shortLabel: 'Intelligence',
    stageLabel: 'Phase 1A · Routing',
    x: 332,
    y: 30,
    width: 146,
    height: 32,
    upstream: ['security', 'multimodal'],
    downstream: ['memory', 'human_social', 'research', 'cyber', 'phoenix_recovery', 'reasoning'],
  },
  {
    kind: 'memory',
    shortLabel: 'Memory',
    stageLabel: 'Phase 1B · Recall',
    x: 332,
    y: 74,
    width: 146,
    height: 32,
    upstream: ['intelligence'],
    downstream: ['reasoning'],
  },
  {
    kind: 'human_social',
    shortLabel: 'Human & Social',
    stageLabel: 'Phase 1B · Empathy',
    x: 332,
    y: 118,
    width: 146,
    height: 32,
    upstream: ['intelligence'],
    downstream: ['reasoning'],
  },
  {
    kind: 'research',
    shortLabel: 'Research',
    stageLabel: 'Phase 1C · Grounding',
    x: 332,
    y: 162,
    width: 146,
    height: 32,
    upstream: ['intelligence'],
    downstream: ['reasoning'],
  },
  {
    kind: 'cyber',
    shortLabel: 'Cyber Defense',
    stageLabel: 'Phase 1C · Defense',
    x: 332,
    y: 206,
    width: 146,
    height: 32,
    upstream: ['intelligence'],
    downstream: ['reasoning'],
  },
  {
    kind: 'phoenix_recovery',
    shortLabel: 'Phoenix Rec.',
    stageLabel: 'Phase 1D · Recovery',
    x: 332,
    y: 250,
    width: 146,
    height: 32,
    upstream: ['intelligence'],
    downstream: ['reasoning'],
  },

  // Stage 3: Cognitive Core
  {
    kind: 'reasoning',
    shortLabel: 'Reasoning',
    stageLabel: 'Phase 2 · Logic',
    x: 530,
    y: 56,
    width: 136,
    height: 34,
    upstream: ['intelligence', 'memory', 'human_social', 'research', 'cyber', 'phoenix_recovery'],
    downstream: ['prediction'],
  },
  {
    kind: 'prediction',
    shortLabel: 'Prediction',
    stageLabel: 'Phase 2 · Forecast',
    x: 530,
    y: 112,
    width: 136,
    height: 34,
    upstream: ['reasoning'],
    downstream: ['decision', 'action'],
  },
  {
    kind: 'decision',
    shortLabel: 'Decision',
    stageLabel: 'Phase 2 · Choice',
    x: 530,
    y: 168,
    width: 136,
    height: 34,
    upstream: ['prediction'],
    downstream: ['verification'],
  },
  {
    kind: 'action',
    shortLabel: 'Action',
    stageLabel: 'Phase 2 · Execute',
    x: 530,
    y: 224,
    width: 136,
    height: 34,
    upstream: ['prediction'],
    downstream: ['verification'],
  },

  // Stage 4: Audit
  {
    kind: 'verification',
    shortLabel: 'Verification',
    stageLabel: 'Phase 4 · Audit',
    x: 716,
    y: 140,
    width: 124,
    height: 36,
    upstream: ['decision', 'action'],
    downstream: ['evolution', 'learning'],
  },

  // Stage 5: Adaptation
  {
    kind: 'evolution',
    shortLabel: 'Evolution',
    stageLabel: 'Phase 5 · Rules',
    x: 878,
    y: 94,
    width: 108,
    height: 34,
    upstream: ['verification'],
    downstream: ['core'],
  },
  {
    kind: 'learning',
    shortLabel: 'Learning',
    stageLabel: 'Phase 5 · Adapt',
    x: 878,
    y: 188,
    width: 108,
    height: 34,
    upstream: ['verification'],
    downstream: ['core'],
  },
];

const CORE_BOX = { x: 16, y: 122, width: 92, height: 68 };

const SYNAPTIC_EDGES: SynapticEdge[] = [
  { id: 'core->security', from: 'core', to: 'security' },
  { id: 'core->multimodal', from: 'core', to: 'multimodal' },
  { id: 'security->intelligence', from: 'security', to: 'intelligence' },
  { id: 'multimodal->intelligence', from: 'multimodal', to: 'intelligence' },
  { id: 'intelligence->memory', from: 'intelligence', to: 'memory' },
  { id: 'intelligence->human_social', from: 'intelligence', to: 'human_social' },
  { id: 'intelligence->research', from: 'intelligence', to: 'research' },
  { id: 'intelligence->cyber', from: 'intelligence', to: 'cyber' },
  { id: 'intelligence->phoenix_recovery', from: 'intelligence', to: 'phoenix_recovery' },
  { id: 'intelligence->reasoning', from: 'intelligence', to: 'reasoning' },
  { id: 'memory->reasoning', from: 'memory', to: 'reasoning' },
  { id: 'human_social->reasoning', from: 'human_social', to: 'reasoning' },
  { id: 'research->reasoning', from: 'research', to: 'reasoning' },
  { id: 'cyber->reasoning', from: 'cyber', to: 'reasoning' },
  { id: 'phoenix_recovery->reasoning', from: 'phoenix_recovery', to: 'reasoning' },
  { id: 'reasoning->prediction', from: 'reasoning', to: 'prediction' },
  { id: 'prediction->decision', from: 'prediction', to: 'decision' },
  { id: 'prediction->action', from: 'prediction', to: 'action' },
  { id: 'decision->verification', from: 'decision', to: 'verification' },
  { id: 'action->verification', from: 'action', to: 'verification' },
  { id: 'verification->evolution', from: 'verification', to: 'evolution' },
  { id: 'verification->learning', from: 'verification', to: 'learning' },
  { id: 'evolution->core', from: 'evolution', to: 'core', isFeedback: true },
  { id: 'learning->core', from: 'learning', to: 'core', isFeedback: true },
];

function getAnchorRight(id: SubmoduleKind | 'core'): { x: number; y: number } {
  if (id === 'core') {
    return { x: CORE_BOX.x + CORE_BOX.width, y: CORE_BOX.y + CORE_BOX.height / 2 };
  }
  const n = NODE_LAYOUTS.find((item) => item.kind === id);
  if (!n) return { x: 0, y: 0 };
  return { x: n.x + n.width, y: n.y + n.height / 2 };
}

function getAnchorLeft(id: SubmoduleKind | 'core'): { x: number; y: number } {
  if (id === 'core') {
    return { x: CORE_BOX.x, y: CORE_BOX.y + CORE_BOX.height / 2 };
  }
  const n = NODE_LAYOUTS.find((item) => item.kind === id);
  if (!n) return { x: 0, y: 0 };
  return { x: n.x, y: n.y + n.height / 2 };
}

function buildEdgePath(edge: SynapticEdge): string {
  if (edge.isFeedback) {
    const start = getAnchorRight(edge.from);
    const laneY = edge.from === 'evolution' ? 298 : 306;
    const coreBottomX = CORE_BOX.x + CORE_BOX.width / 2;
    const coreBottomY = CORE_BOX.y + CORE_BOX.height;
    return `M ${start.x} ${start.y} C ${start.x + 14} ${start.y}, 994 ${laneY}, 910 ${laneY} L ${coreBottomX + 40} ${laneY} C ${coreBottomX} ${laneY}, ${coreBottomX} ${coreBottomY + 26}, ${coreBottomX} ${coreBottomY}`;
  }
  const p1 = getAnchorRight(edge.from);
  const p2 = getAnchorLeft(edge.to);
  const dx = Math.max(18, (p2.x - p1.x) * 0.5);
  return `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`;
}

function resolveNodeStatus(
  kind: SubmoduleKind,
  enabled: boolean,
  activeModule: SubmoduleKind | null,
  liveStatuses: Partial<Record<SubmoduleKind, LiveModuleStatus>>,
  finalTraceMap: Partial<Record<SubmoduleKind, SubmoduleResult>>
): 'running' | 'completed' | 'skipped' | 'error' | 'disabled' | 'ready' {
  if (!enabled) return 'disabled';
  if (activeModule === kind || liveStatuses[kind] === 'running') return 'running';
  const live = liveStatuses[kind];
  if (live === 'completed' || live === 'skipped' || live === 'error') return live;
  const finalStep = finalTraceMap[kind];
  if (finalStep) return finalStep.status;
  return 'ready';
}

export function BrainLinkView({
  modules,
  telemetry,
  defaultModel,
  defaultThinkingMode,
  hasApiKeyConfigured,
  isConnected,
  isRunning,
  activeModule,
  selectedModule,
  liveStatuses,
  latestTrace,
  finalResult,
  errorMessage,
  togglingKind,
  onSelectModule,
  onToggleModule,
  onRefreshLink,
  onOpenArchitecture,
}: BrainLinkViewProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const moduleMap = useMemo(() => {
    const map = new Map<SubmoduleKind, SubmoduleMetadata>();
    for (const mod of modules) {
      map.set(mod.kind, mod);
    }
    return map;
  }, [modules]);

  const finalTraceMap = useMemo(() => {
    const map: Partial<Record<SubmoduleKind, SubmoduleResult>> = {};
    if (finalResult?.trace) {
      for (const step of finalResult.trace) {
        map[step.module] = step;
      }
    }
    for (const [k, v] of Object.entries(latestTrace)) {
      if (v) {
        map[k as SubmoduleKind] = v;
      }
    }
    return map;
  }, [finalResult, latestTrace]);

  const enabledCount = modules.filter((m) => m.enabled).length;
  const activeModel = finalResult?.modelUsed ?? defaultModel;
  const activeMode = finalResult?.thinkingMode ?? defaultThinkingMode;
  const inspectedKind: SubmoduleKind = selectedModule ?? activeModule ?? 'reasoning';
  const inspectedLayout = NODE_LAYOUTS.find((n) => n.kind === inspectedKind) ?? NODE_LAYOUTS[8];
  const inspectedMeta = moduleMap.get(inspectedKind);
  const inspectedMetric = telemetry?.moduleLatenciesMs?.[inspectedKind];
  const inspectedBreaker = telemetry?.circuitBreakers?.[inspectedKind];
  const inspectedTrace = finalTraceMap[inspectedKind];
  const inspectedState = resolveNodeStatus(
    inspectedKind,
    inspectedMeta?.enabled ?? true,
    activeModule,
    liveStatuses,
    finalTraceMap
  );

  const handleRefreshClick = async () => {
    setIsRefreshing(true);
    try {
      await onRefreshLink();
    } finally {
      setIsRefreshing(false);
    }
  };

  const statusHeading = !isConnected
    ? modules.length === 0 && !errorMessage
      ? 'Connecting to Brain Core...'
      : 'Brain Link Interrupted'
    : isRunning
      ? 'Brain Connected · Active Pipeline'
      : 'Brain Connected';

  return (
    <section
      aria-label="Brain Link and Neural Connectome"
      className="bg-white border border-slate-200 rounded-md"
    >
      {/* Persistent Connection Header Bar */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div
            className={`flex items-center justify-center w-8 h-8 rounded border ${
              !isConnected
                ? errorMessage
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
                : isRunning
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
            aria-hidden="true"
          >
            {!isConnected && errorMessage ? (
              <WifiOff className="w-4 h-4" />
            ) : (
              <Activity className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="font-display text-sm font-semibold text-slate-900">
                {statusHeading}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {enabledCount}/{modules.length || 15} engines
              </span>
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 tabular-nums">
              <span>
                Model <span className="font-mono text-slate-900">{activeModel}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Mode <span className="font-mono text-slate-900">{activeMode}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                {hasApiKeyConfigured ? 'Gemini Key Active' : 'Deterministic Engine Mode'}
              </span>
              {telemetry && telemetry.totalTasks > 0 && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono">
                    {telemetry.totalTasks} run{telemetry.totalTasks === 1 ? '' : 's'} ·{' '}
                    {telemetry.avgLatencyMs}ms avg · {telemetry.successRatePct}% ok
                  </span>
                </>
              )}
              {isRunning && activeModule && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="text-blue-700 font-medium">
                    Running {moduleMap.get(activeModule)?.name ?? activeModule}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleRefreshClick()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing' : 'Refresh Link'}</span>
          </button>

          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Hide Neural Map</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Show Neural Map</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Neural Connectome SVG & Synaptic Inspector */}
      {isExpanded && (
        <div className="border-t border-slate-200">
          <div className="bg-slate-50/70 px-4 pt-3 pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] text-slate-500">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono uppercase tracking-wide">
                <span>Core Link</span>
                <span>01 Intake</span>
                <span>02 Context & Defense</span>
                <span>03 Cognitive Core</span>
                <span>04 Audit</span>
                <span>05 Adaptation</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-blue-600 inline-block" /> Active signal
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-emerald-600 inline-block" /> Completed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-slate-300 inline-block" /> Linked
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 border-t border-dashed border-slate-400 inline-block" /> Disabled
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox="0 0 1000 316"
                role="img"
                aria-label="Live Neural Connectome mapping Central Brain Controller across all 15 cognitive submodules"
                className="w-full min-w-[760px] h-auto block select-none"
              >
                <defs>
                  <pattern
                    id="brain-grid"
                    width="20"
                    height="20"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="1" cy="1" r="0.8" fill="#cbd5e1" opacity="0.55" />
                  </pattern>
                </defs>

                <rect x="0" y="0" width="1000" height="316" rx="6" fill="#ffffff" stroke="#e2e8f0" />
                <rect x="0" y="0" width="1000" height="316" rx="6" fill="url(#brain-grid)" />

                {/* Stage guide labels at top */}
                <text x="62" y="18" textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                  BRAIN HUB
                </text>
                <text x="214" y="18" textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                  01 INTAKE
                </text>
                <text x="405" y="18" textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                  02 CONTEXT & DEFENSE
                </text>
                <text x="598" y="18" textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                  03 COGNITIVE CORE
                </text>
                <text x="778" y="18" textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                  04 AUDIT
                </text>
                <text x="932" y="18" textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748b" fontFamily="JetBrains Mono, monospace">
                  05 ADAPTATION
                </text>

                {/* Synaptic Pathways */}
                {SYNAPTIC_EDGES.map((edge) => {
                  const fromEnabled =
                    edge.from === 'core' ? isConnected : moduleMap.get(edge.from)?.enabled ?? true;
                  const toEnabled =
                    edge.to === 'core' ? isConnected : moduleMap.get(edge.to)?.enabled ?? true;

                  const fromStatus =
                    edge.from === 'core'
                      ? isConnected
                        ? 'completed'
                        : 'error'
                      : resolveNodeStatus(
                          edge.from,
                          fromEnabled,
                          activeModule,
                          liveStatuses,
                          finalTraceMap
                        );
                  const toStatus =
                    edge.to === 'core'
                      ? isConnected
                        ? 'completed'
                        : 'error'
                      : resolveNodeStatus(
                          edge.to,
                          toEnabled,
                          activeModule,
                          liveStatuses,
                          finalTraceMap
                        );

                  const isHighlightedBySelection =
                    edge.from === inspectedKind || edge.to === inspectedKind;

                  const isActiveSignal =
                    isRunning && (toStatus === 'running' || fromStatus === 'running');

                  let stroke = '#cbd5e1';
                  let strokeWidth = 1.25;
                  let dashArray: string | undefined = undefined;
                  let opacity = edge.isFeedback ? 0.55 : 0.75;

                  if (!fromEnabled || !toEnabled) {
                    stroke = '#e2e8f0';
                    dashArray = '3 4';
                    opacity = 0.65;
                  } else if (isActiveSignal) {
                    stroke = '#2563eb';
                    strokeWidth = 2.25;
                    opacity = 1;
                  } else if (toStatus === 'error') {
                    stroke = '#dc2626';
                    strokeWidth = 1.75;
                    opacity = 0.9;
                  } else if (toStatus === 'skipped') {
                    stroke = '#d97706';
                    dashArray = '4 3';
                    opacity = 0.75;
                  } else if (
                    fromStatus === 'completed' &&
                    toStatus === 'completed' &&
                    !edge.isFeedback
                  ) {
                    stroke = '#059669';
                    strokeWidth = 1.75;
                    opacity = 0.9;
                  } else if (isHighlightedBySelection) {
                    stroke = '#2563eb';
                    strokeWidth = 1.85;
                    opacity = 0.95;
                  }

                  return (
                    <path
                      key={edge.id}
                      d={buildEdgePath(edge)}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={isActiveSignal ? undefined : dashArray}
                      opacity={opacity}
                      className={isActiveSignal ? 'neural-signal-flow' : undefined}
                    />
                  );
                })}

                {/* Refinement Cycle Loop Indicator around Cognitive Core */}
                <path
                  d="M 666 241 C 684 241, 684 73, 666 73"
                  fill="none"
                  stroke={
                    (finalResult?.refinementCycles ?? 0) > 1 || isRunning ? '#2563eb' : '#cbd5e1'
                  }
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />
                <text
                  x="686"
                  y="160"
                  fontSize="8.5"
                  fill="#64748b"
                  fontFamily="JetBrains Mono, monospace"
                  transform="rotate(-90 686 160)"
                  textAnchor="middle"
                >
                  {finalResult?.refinementCycles
                    ? `CYCLE x${finalResult.refinementCycles}`
                    : 'CRITIQUE LOOP'}
                </text>

                {/* Central Brain Hub Node */}
                <g>
                  <rect
                    x={CORE_BOX.x}
                    y={CORE_BOX.y}
                    width={CORE_BOX.width}
                    height={CORE_BOX.height}
                    rx="6"
                    fill={isConnected ? '#0f172a' : '#fef2f2'}
                    stroke={isConnected ? '#1e293b' : '#fca5a5'}
                    strokeWidth="1.5"
                  />
                  <text
                    x={CORE_BOX.x + CORE_BOX.width / 2}
                    y={CORE_BOX.y + 24}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={isConnected ? '#ffffff' : '#991b1b'}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    CORTEXIS
                  </text>
                  <text
                    x={CORE_BOX.x + CORE_BOX.width / 2}
                    y={CORE_BOX.y + 39}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill={isConnected ? '#93c5fd' : '#b91c1c'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isConnected ? (isRunning ? 'ACTIVE SYNC' : 'CONNECTED') : 'OFFLINE'}
                  </text>
                  <text
                    x={CORE_BOX.x + CORE_BOX.width / 2}
                    y={CORE_BOX.y + 54}
                    textAnchor="middle"
                    fontSize="8"
                    fill={isConnected ? '#94a3b8' : '#dc2626'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {enabledCount}/15 NODES
                  </text>
                </g>

                {/* 15 Cognitive Submodule Nodes */}
                {NODE_LAYOUTS.map((node) => {
                  const mod = moduleMap.get(node.kind);
                  const enabled = mod?.enabled ?? true;
                  const state = resolveNodeStatus(
                    node.kind,
                    enabled,
                    activeModule,
                    liveStatuses,
                    finalTraceMap
                  );
                  const isSelected = inspectedKind === node.kind;
                  const trace = finalTraceMap[node.kind];
                  const latencyMetric = telemetry?.moduleLatenciesMs?.[node.kind];

                  const rightMetric = !enabled
                    ? 'OFF'
                    : trace?.status === 'completed'
                      ? `${trace.durationMs}ms`
                      : trace?.status === 'skipped'
                        ? 'SKIP'
                        : latencyMetric && latencyMetric.calls > 0
                          ? `${latencyMetric.avgMs}ms`
                          : 'RDY';

                  let fill = '#ffffff';
                  let stroke = '#cbd5e1';
                  let indicator = '#10b981';
                  let textColor = '#0f172a';
                  let metricColor = '#64748b';

                  if (state === 'disabled') {
                    fill = '#f8fafc';
                    stroke = '#e2e8f0';
                    indicator = '#cbd5e1';
                    textColor = '#94a3b8';
                    metricColor = '#94a3b8';
                  } else if (state === 'running') {
                    fill = '#eff6ff';
                    stroke = '#2563eb';
                    indicator = '#2563eb';
                    textColor = '#1e3a8a';
                    metricColor = '#2563eb';
                  } else if (state === 'completed') {
                    fill = '#ffffff';
                    stroke = '#059669';
                    indicator = '#059669';
                    metricColor = '#047857';
                  } else if (state === 'skipped') {
                    fill = '#fffbeb';
                    stroke = '#f59e0b';
                    indicator = '#d97706';
                    metricColor = '#b45309';
                  } else if (state === 'error') {
                    fill = '#fef2f2';
                    stroke = '#dc2626';
                    indicator = '#dc2626';
                    textColor = '#991b1b';
                    metricColor = '#dc2626';
                  }

                  if (isSelected) {
                    stroke = '#2563eb';
                  }

                  return (
                    <g
                      key={node.kind}
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${mod?.name ?? node.shortLabel} brain node (${state})`}
                      aria-pressed={isSelected}
                      onClick={() => onSelectModule(node.kind)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectModule(node.kind);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {isSelected && (
                        <rect
                          x={node.x - 2.5}
                          y={node.y - 2.5}
                          width={node.width + 5}
                          height={node.height + 5}
                          rx="7"
                          fill="none"
                          stroke="#93c5fd"
                          strokeWidth="1.5"
                        />
                      )}
                      <rect
                        x={node.x}
                        y={node.y}
                        width={node.width}
                        height={node.height}
                        rx="5"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={isSelected || state === 'running' ? 1.75 : 1}
                      />
                      {/* Status accent bar inside node */}
                      <rect
                        x={node.x + 6}
                        y={node.y + 8}
                        width="3"
                        height={node.height - 16}
                        rx="1.5"
                        fill={indicator}
                      />
                      <text
                        x={node.x + 15}
                        y={node.y + node.height / 2 + 3.5}
                        fontSize="10.5"
                        fontWeight="600"
                        fill={textColor}
                        fontFamily="DM Sans, sans-serif"
                      >
                        {node.shortLabel}
                      </text>
                      <text
                        x={node.x + node.width - 7}
                        y={node.y + node.height / 2 + 3}
                        textAnchor="end"
                        fontSize="8.5"
                        fontWeight="600"
                        fill={metricColor}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {rightMetric}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Synaptic Node Inspector Strip */}
          <div className="px-4 py-3 border-t border-slate-200 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <Cpu className="w-4 h-4 text-slate-600 shrink-0" />
                <span className="font-display text-sm font-semibold text-slate-900">
                  {inspectedMeta?.name ?? inspectedLayout.shortLabel}
                </span>
                <span className="text-xs font-mono text-slate-500">
                  {inspectedLayout.stageLabel} · v{inspectedMeta?.version ?? '1.0.0'}
                </span>
                <span className="text-slate-300">·</span>
                <span
                  className={`text-xs font-medium ${
                    inspectedState === 'running'
                      ? 'text-blue-700'
                      : inspectedState === 'completed'
                        ? 'text-emerald-700'
                        : inspectedState === 'error'
                          ? 'text-red-700'
                          : inspectedState === 'skipped'
                            ? 'text-amber-700'
                            : inspectedState === 'disabled'
                              ? 'text-slate-400'
                              : 'text-slate-700'
                  }`}
                >
                  {inspectedState === 'ready'
                    ? 'Connected & Ready'
                    : inspectedState.charAt(0).toUpperCase() + inspectedState.slice(1)}
                </span>
                {inspectedBreaker && (
                  <span className="text-xs font-mono text-slate-500">
                    · Breaker {inspectedBreaker.state}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {inspectedTrace?.summary ??
                  inspectedMeta?.description ??
                  'Select any node in the connectome to inspect its live pathway and latency.'}
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums">
                <span>
                  Calls:{' '}
                  <span className="font-mono text-slate-800">
                    {inspectedMetric?.calls ?? 0}
                  </span>
                </span>
                <span>
                  Avg:{' '}
                  <span className="font-mono text-slate-800">
                    {inspectedMetric?.avgMs ?? 0}ms
                  </span>
                </span>
                {inspectedMetric?.p95Ms !== undefined && (
                  <span>
                    P95:{' '}
                    <span className="font-mono text-slate-800">
                      {inspectedMetric.p95Ms}ms
                    </span>
                  </span>
                )}
                <span className="text-slate-300">|</span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  <span>Links:</span>
                  {inspectedLayout.upstream.map((up) =>
                    up === 'core' ? (
                      <span key={`up-${up}`} className="font-mono text-slate-700">
                        Brain Core
                      </span>
                    ) : (
                      <button
                        key={`up-${up}`}
                        type="button"
                        onClick={() => onSelectModule(up)}
                        className="font-mono text-blue-700 hover:underline cursor-pointer"
                      >
                        {NODE_LAYOUTS.find((n) => n.kind === up)?.shortLabel ?? up}
                      </button>
                    )
                  )}
                  <ArrowRight className="w-3 h-3 text-slate-400 inline" />
                  <span className="font-mono font-semibold text-slate-900">
                    {inspectedLayout.shortLabel}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400 inline" />
                  {inspectedLayout.downstream.map((down) =>
                    down === 'core' ? (
                      <span key={`down-${down}`} className="font-mono text-slate-700">
                        Brain Core
                      </span>
                    ) : (
                      <button
                        key={`down-${down}`}
                        type="button"
                        onClick={() => onSelectModule(down)}
                        className="font-mono text-blue-700 hover:underline cursor-pointer"
                      >
                        {NODE_LAYOUTS.find((n) => n.kind === down)?.shortLabel ?? down}
                      </button>
                    )
                  )}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {inspectedMeta && (
                <button
                  type="button"
                  disabled={togglingKind === inspectedKind}
                  onClick={() => void onToggleModule(inspectedKind, !inspectedMeta.enabled)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded border cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    inspectedMeta.enabled
                      ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      : 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {inspectedMeta.enabled ? 'Disable Node' : 'Enable Node'}
                </button>
              )}

              <button
                type="button"
                onClick={onOpenArchitecture}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Architecture</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
