import { useMemo, useState } from 'react';
import { ArrowRight, Lightbulb, Plus, X } from 'lucide-react';
import type {
  CapabilityBoundary,
  CapabilityDescriptor,
  CapabilityDomain,
  CircuitBreakerSnapshot,
  ModelPerformanceMetric,
  ModuleLatencyMetric,
  OracleCalibrationStats,
  SubmoduleKind,
  SubmoduleMetadata,
  TelemetrySnapshot,
} from '../lib/brainClient.ts';
import {
  derivePipelinePerformanceTips,
  deriveSubmodulePerformanceTip,
  type PerformanceTip,
  type PerformanceTipSeverity,
} from '../lib/performanceTips.ts';
import { SubmoduleHeatmap } from './SubmoduleHeatmap.tsx';

type ModuleStabilityTier = 'healthy' | 'warning' | 'critical' | 'disabled';

interface ModuleStabilityStatus {
  tier: ModuleStabilityTier;
  label: string;
  detail: string;
  pulseClass: string;
  dotClass: string;
  textClass: string;
}

function deriveModuleStability(
  mod: SubmoduleMetadata,
  metric?: ModuleLatencyMetric,
  cb?: CircuitBreakerSnapshot
): ModuleStabilityStatus {
  if (!mod.enabled) {
    return {
      tier: 'disabled',
      label: 'Disabled',
      detail: 'Submodule is currently disabled.',
      pulseClass: '',
      dotClass: 'bg-slate-300',
      textClass: 'text-slate-400',
    };
  }

  const errorRate = metric && metric.calls > 0 ? metric.errors / metric.calls : 0;
  const p95 = metric?.p95Ms ?? metric?.avgMs ?? 0;

  if (cb?.state === 'open' || metric?.lastStatus === 'error' || errorRate >= 0.25) {
    const reason =
      cb?.state === 'open'
        ? `Circuit breaker open (${cb.consecutiveFailures} consecutive failures)`
        : metric?.lastStatus === 'error'
          ? 'Last execution ended in error'
          : `Elevated error rate (${Math.round(errorRate * 100)}%)`;
    return {
      tier: 'critical',
      label: cb?.state === 'open' ? 'Circuit Open' : 'Degraded (Error)',
      detail: reason,
      pulseClass: 'bg-red-400',
      dotClass: 'bg-red-600',
      textClass: 'text-red-700',
    };
  }

  if (
    cb?.state === 'half_open' ||
    (cb?.consecutiveFailures ?? 0) > 0 ||
    (metric?.errors ?? 0) > 0 ||
    p95 >= 2500
  ) {
    const reason =
      cb?.state === 'half_open'
        ? 'Circuit breaker half-open recovery probe'
        : (metric?.errors ?? 0) > 0
          ? `${metric?.errors} transient error(s) observed`
          : `Elevated P95 latency (${p95}ms)`;
    return {
      tier: 'warning',
      label: cb?.state === 'half_open' ? 'Half-Open' : 'Warning',
      detail: reason,
      pulseClass: 'bg-amber-400',
      dotClass: 'bg-amber-500',
      textClass: 'text-amber-700',
    };
  }

  return {
    tier: 'healthy',
    label: 'Operational',
    detail: metric && metric.calls > 0 ? `Healthy across ${metric.calls} call(s)` : 'Ready and enabled',
    pulseClass: 'bg-emerald-400',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700',
  };
}

interface ArchitectureViewProps {
  modules: SubmoduleMetadata[];
  capabilities: CapabilityDescriptor[];
  telemetry: TelemetrySnapshot | null;
  modelPerformance: ModelPerformanceMetric[];
  calibration: OracleCalibrationStats | null;
  onSelectInWorkbench: (kind: SubmoduleKind) => void;
  onRegisterCapability: (input: {
    name: string;
    domain: CapabilityDomain;
    description: string;
    boundary: CapabilityBoundary;
    requiredPermissions?: string[];
  }) => Promise<void>;
}

const DAG_PHASES: Array<{
  phase: string;
  mode: 'parallel' | 'sequential' | 'loop';
  engines: string;
}> = [
  { phase: 'Phase 0', mode: 'parallel', engines: 'security || multimodal' },
  { phase: 'Phase 1A', mode: 'sequential', engines: 'intelligence' },
  { phase: 'Phase 1B', mode: 'parallel', engines: 'memory || human_social' },
  { phase: 'Phase 1C', mode: 'parallel', engines: 'research || cyber' },
  { phase: 'Phase 1D', mode: 'sequential', engines: 'phoenix_recovery' },
  { phase: 'Phase 2', mode: 'loop', engines: 'reasoning -> prediction -> decision -> action' },
  { phase: 'Phase 4', mode: 'sequential', engines: 'verification' },
  { phase: 'Phase 5', mode: 'parallel', engines: 'evolution || learning' },
];

interface ModuleContractSpec {
  reads: string[];
  writes: string[];
  pluggableInterface: string;
  exampleCustomization: string;
}

const MODULE_CONTRACTS: Record<SubmoduleKind, ModuleContractSpec> = {
  security: {
    reads: ['task.intent', 'task.payload', 'task.attachments', 'task.role', 'task.permissionsGranted'],
    writes: ['context.securityInspection (riskLevel, secretRedactions, ssrfFlags, pathTraversalFlags, injectionWarnings)'],
    pluggableInterface: 'SecurityModule (kind: "security")',
    exampleCustomization: 'Extend scanThreatVectors() with org-specific DLP regex rules or host secret vaults.',
  },
  multimodal: {
    reads: ['task.attachments', 'context.permissionsGranted (multimodal:read)'],
    writes: ['context.multimodalAnalysis (modalitiesDetected, binary signature checks, CSV/JSON schema profiles)'],
    pluggableInterface: 'MultimodalModule (kind: "multimodal")',
    exampleCustomization: 'Attach custom OCR, AST code parsers, or media transcoders prior to planning.',
  },
  intelligence: {
    reads: ['task.intent', 'task.attachments', 'context.multimodalAnalysis', 'capabilities', 'permissionsGranted'],
    writes: ['context.intelligence (primaryDomain, selectedStrategy, ambiguityScore, knowledgeGaps, synthesizedWorkflow, groundingSummary)'],
    pluggableInterface: 'IntelligenceModule v5.0.0 (kind: "intelligence")',
    exampleCustomization: 'Extend with performance-aware multi-model collaboration or custom domain strategies.',
  },
  memory: {
    reads: ['task.intent', 'context.intelligence', 'task.context.sessionId'],
    writes: ['context.recalledMemories', 'context.storedMemories (post-consolidation)'],
    pluggableInterface: 'MemoryModule({ store: MemoryStore })',
    exampleCustomization: 'Implement MemoryStore backed by PostgreSQL pgvector, Redis, or Qdrant.',
  },
  human_social: {
    reads: ['task.intent', 'task.payload', 'task.context.userId', 'context.cyberAssessment'],
    writes: ['context.humanSocial (supportNeed, emotionCues, behavioralAnalysis, privacyRetentionRespected, cyberIncidentCommsGuidance)'],
    pluggableInterface: 'HumanSocialModule({ store: HumanProfileStore })',
    exampleCustomization: 'Configure interaction styles, opt-out privacy retention rules, or host tone-quality evaluators.',
  },
  research: {
    reads: ['task.intent', 'context.groundingSources', 'context.recalledMemories', 'task.payload'],
    writes: ['context.research (citations, credibilityScore, freshness, contradictions, facts vs unknowns)'],
    pluggableInterface: 'ResearchModule (kind: "research")',
    exampleCustomization: 'Integrate domain citation indices, freshness SLAs, or internal knowledge bases.',
  },
  cyber: {
    reads: ['task.intent', 'task.payload (code, target, sector, socEvents, dependencies, forensicLogs)', 'task.attachments', 'context.permissionsGranted'],
    writes: ['context.cyberAssessment (findings, sbomSummary, zeroTrustPosture, attackPathGraph, soarPlaybooks, humanIncidentBrief, custodyRecord)'],
    pluggableInterface: 'CyberModule v2.0.0 — Cyber Fortress X ({ store: CyberStore })',
    exampleCustomization: 'Register authorized scopes, YARA signatures, IOC threat feeds, Purple-Team exercises, or SOAR/SIEM adapters.',
  },
  reasoning: {
    reads: ['context.intelligence', 'context.research', 'context.cyberAssessment', 'context.multimodalAnalysis', 'context.recalledMemories', 'context.critiques'],
    writes: ['context.reasoning (conclusion, mathChecks, causalGraph, constraintChecks, codeAnalysis, competingHypotheses)'],
    pluggableInterface: 'ReasoningModule v5.0.0 (kind: "reasoning")',
    exampleCustomization: 'Configure ThinkingLevel.XHIGH, custom constraint checks, or causal DAG interventions.',
  },
  prediction: {
    reads: ['task.intent', 'context.reasoning', 'task.payload (numericSeries, groupA/groupB, priorProbability, evidenceSignals)'],
    writes: ['context.prediction (scenarios, monteCarlo VaR/CVaR, seasonality ACF, stressTests, agentSimulation, driftReport)'],
    pluggableInterface: 'PredictionModule (kind: "prediction")',
    exampleCustomization: 'Configure Beta Monte Carlo trials, Welch t-tests, counterfactual shocks, or drift thresholds.',
  },
  decision: {
    reads: ['task.intent', 'task.payload (decisionOptions, criteria, decisionConstraints, gameMatrix)', 'context.reasoning', 'context.prediction'],
    writes: ['context.decision (rankedOptions, expectedUtility, EVPI, gameTheory, executionGate, 12-step workflow, decisionId)'],
    pluggableInterface: 'DecisionModule v3.0.0 (kind: "decision")',
    exampleCustomization: 'Supply custom MCDA weights, hard feasibility constraints, or CARA risk-aversion coefficients.',
  },
  action: {
    reads: ['context.reasoning.recommendedActions', 'context.permissionsGranted'],
    writes: ['context.actions (executed | blocked_permission | awaiting_approval | unregistered_external_tool)'],
    pluggableInterface: 'ActionModule.registerTool(ActionToolDefinition)',
    exampleCustomization: 'Register host app webhooks, database mutations, or ticket creation handlers.',
  },
  verification: {
    reads: ['context.reasoning', 'context.prediction', 'context.research', 'context.securityInspection', 'context.actions'],
    writes: ['context.verification (passed, overallScore, logicalConsistency, epistemicClassification)'],
    pluggableInterface: 'VerificationModule({ engine: VerificationEngine })',
    exampleCustomization: 'Add domain-specific invariant validators or independent cross-model auditors.',
  },
  evolution: {
    reads: ['context.reasoning', 'context.prediction', 'context.actions', 'context.critiques'],
    writes: ['context.newEvolutionInsights', 'persistent heuristics & snapshot store'],
    pluggableInterface: 'EvolutionModule({ store: EvolutionStore })',
    exampleCustomization: 'Persist learned rules across deployments or gate rule promotion with review.',
  },
  learning: {
    reads: ['task.intent', 'context.reasoning', 'context.verification', 'context.actions', 'context.evolution'],
    writes: ['context.learning (staged UserPreference vs GeneralKnowledge proposals, blockedPoisonAttempts)'],
    pluggableInterface: 'AdaptiveLearningModule({ store: LearningStore })',
    exampleCustomization: 'Configure approval thresholds or connect human feedback channels.',
  },
  phoenix_recovery: {
    reads: ['task.intent', 'task.payload (accountId, category, providerId, scenario)', 'context.cyberAssessment', 'context.humanSocial'],
    writes: ['context.phoenixRecovery (providerProfile, remainingRecoveryMethods, outstandingSteps, supportRequestPacket, exposureCheck)'],
    pluggableInterface: 'PhoenixRecoveryModule v1.0.0 ({ store: RecoveryStore })',
    exampleCustomization: 'Register custom official provider recovery profiles, AES-256-GCM vault keys, or authorized IdP/breach adapters.',
  },
};

const TIP_THEME: Record<
  PerformanceTipSeverity,
  {
    overlayBox: string;
    badge: string;
    headline: string;
    body: string;
  }
> = {
  critical: {
    overlayBox: 'bg-red-50/90 border-red-200',
    badge: 'text-red-800 bg-red-100/80 border-red-200',
    headline: 'text-red-900',
    body: 'text-red-800',
  },
  warning: {
    overlayBox: 'bg-amber-50/90 border-amber-200',
    badge: 'text-amber-800 bg-amber-100/80 border-amber-200',
    headline: 'text-amber-900',
    body: 'text-amber-800',
  },
  healthy: {
    overlayBox: 'bg-emerald-50/70 border-emerald-200',
    badge: 'text-emerald-800 bg-emerald-100/70 border-emerald-200',
    headline: 'text-emerald-900',
    body: 'text-emerald-800',
  },
  idle: {
    overlayBox: 'bg-slate-50 border-slate-200',
    badge: 'text-slate-700 bg-slate-100 border-slate-200',
    headline: 'text-slate-800',
    body: 'text-slate-600',
  },
};

export function ArchitectureView({
  modules,
  capabilities,
  telemetry,
  modelPerformance,
  calibration,
  onSelectInWorkbench,
  onRegisterCapability,
}: ArchitectureViewProps) {
  const [focusedKind, setFocusedKind] = useState<SubmoduleKind>('intelligence');
  const [showPerformanceTips, setShowPerformanceTips] = useState(false);
  const [capName, setCapName] = useState('');
  const [capDomain, setCapDomain] = useState<CapabilityDomain>('external');
  const [capBoundary, setCapBoundary] = useState<CapabilityBoundary>('external_tool_required');
  const [capDesc, setCapDesc] = useState('');
  const [capPerms, setCapPerms] = useState('');
  const [capError, setCapError] = useState<string | null>(null);

  const focusedMeta = modules.find((m) => m.kind === focusedKind) ?? modules[0];
  const spec = MODULE_CONTRACTS[focusedKind];

  const prioritizedTips = useMemo(
    () => derivePipelinePerformanceTips(modules, telemetry, modelPerformance),
    [modules, telemetry, modelPerformance]
  );

  const tipsByKind = useMemo(() => {
    const map = new Map<SubmoduleKind, PerformanceTip>();
    for (const tip of prioritizedTips) {
      map.set(tip.kind, tip);
    }
    return map;
  }, [prioritizedTips]);

  const attentionTips = useMemo(
    () => prioritizedTips.filter((t) => t.severity === 'critical' || t.severity === 'warning'),
    [prioritizedTips]
  );

  const focusedTip = focusedMeta
    ? tipsByKind.get(focusedMeta.kind) ??
      deriveSubmodulePerformanceTip(focusedMeta, telemetry, modelPerformance)
    : null;

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCapError(null);
    if (!capName.trim() || !capDesc.trim()) return;
    try {
      await onRegisterCapability({
        name: capName.trim(),
        domain: capDomain,
        boundary: capBoundary,
        description: capDesc.trim(),
        requiredPermissions: capPerms
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean),
      });
      setCapName('');
      setCapDesc('');
      setCapPerms('');
    } catch (err) {
      setCapError(err instanceof Error ? err.message : 'Failed to register capability.');
    }
  };

  return (
    <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-8 max-w-5xl">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Extensible Architecture &amp; Capability Registry
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
          The brain separates its central orchestrator, fifteen specialized cognitive engines
          including Human Behavior &amp; Social Intelligence, security pre-screening, Cyber
          Fortress X defense intelligence, Phoenix Recovery &amp; Digital Identity Protection,
          independent verification, and runtime capability packs so new tools and models plug in
          without rebuilding core logic.
        </p>

        {telemetry && (
          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-6 gap-4 text-xs tabular-nums">
            <div>
              <div className="text-slate-500">System Health</div>
              <div
                className={`mt-0.5 font-mono font-semibold ${
                  telemetry.health === 'healthy' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {telemetry.health}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Tasks &amp; SLO</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                {telemetry.totalTasks} ({telemetry.successRatePct}% ok)
              </div>
            </div>
            <div>
              <div className="text-slate-500">Latency Avg / P95</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                {telemetry.avgLatencyMs}ms / {telemetry.p95LatencyMs}ms
              </div>
            </div>
            <div>
              <div className="text-slate-500">Router Cache Hits</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                {telemetry.cacheHits} hits ({telemetry.cacheHitRatePct ?? 0}%) · {telemetry.cacheMisses} miss
              </div>
            </div>
            <div>
              <div className="text-slate-500">Fallbacks &amp; Spend</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                {telemetry.fallbacksTriggered} fb · ${telemetry.totalEstimatedCostUsd.toFixed(4)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Oracle Calibration</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                {calibration?.meanBrierScore !== null && calibration?.meanBrierScore !== undefined
                  ? `Brier ${calibration.meanBrierScore} · ECE ${calibration.expectedCalibrationError ?? 0}`
                  : `${calibration?.totalForecasts ?? 0} tracked`}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Integration Flow Schematic */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="border border-slate-200 rounded-md p-4 bg-slate-50">
            <div className="text-xs font-medium text-slate-500">Host Application</div>
            <div className="mt-1 font-display text-sm font-semibold text-slate-900">
              Existing App / Service
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Sends <span className="font-mono">BrainTask</span> with multimodal attachments &amp;
              granted permissions.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center gap-1.5 text-center px-2">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
              <span>BrainTask</span>
              <ArrowRight className="w-4 h-4 text-blue-600" />
            </div>
            <div className="w-full border border-blue-200 bg-blue-50/70 rounded-md px-4 py-3">
              <div className="font-display text-sm font-semibold text-slate-900">
                BrainController + CapabilityRegistry
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Workflow Synthesis · Boundary Audit · Refinement
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
              <ArrowRight className="w-4 h-4 text-slate-400 rotate-180" />
              <span>BrainResult + CapabilityAudit</span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md p-4 bg-slate-50">
            <div className="text-xs font-medium text-slate-500">Models &amp; Connectors</div>
            <div className="mt-1 font-display text-sm font-semibold text-slate-900">
              Specialized Models + Host Tools
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Routes between direct Gemini models, Google Maps grounding, embeddings, and external tools.
            </p>
          </div>
        </div>

        {/* DAG Execution Topology Strip */}
        <div className="border-t border-slate-100 pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h2 className="text-xs font-semibold text-slate-500">
              DAG Execution Topology (Dependency-Preserving Parallel Phases + Circuit Breakers)
            </h2>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {Object.values(telemetry?.circuitBreakers ?? {}).filter((c) => c?.state === 'open').length}{' '}
              open circuit(s)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {DAG_PHASES.map((item) => (
              <div
                key={item.phase}
                className="border border-slate-200 rounded-md px-3 py-2.5 bg-slate-50/70"
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="font-semibold text-slate-800">{item.phase}</span>
                  <span className="text-slate-500">{item.mode}</span>
                </div>
                <div className="mt-1 font-mono text-xs text-slate-700 truncate" title={item.engines}>
                  {item.engines}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 15 Pluggable Submodules Grid */}
        <div className="border-t border-slate-100 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-xs font-semibold text-slate-500">
              Pluggable 15-Engine Pipeline (select a module to inspect its contract &amp; live telemetry)
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-500 tabular-nums">
              {(() => {
                const statuses = modules.map((mod) =>
                  deriveModuleStability(
                    mod,
                    telemetry?.moduleLatenciesMs?.[mod.kind],
                    telemetry?.circuitBreakers?.[mod.kind]
                  )
                );
                const healthyCount = statuses.filter((s) => s.tier === 'healthy').length;
                const warnCount = statuses.filter((s) => s.tier === 'warning').length;
                const critCount = statuses.filter((s) => s.tier === 'critical').length;
                return (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      {healthyCount} operational
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className={warnCount > 0 ? 'inline-flex items-center gap-1.5 text-amber-700 font-semibold' : 'inline-flex items-center gap-1.5'}>
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      {warnCount} warning
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className={critCount > 0 ? 'inline-flex items-center gap-1.5 text-red-700 font-semibold' : 'inline-flex items-center gap-1.5'}>
                      <span className="h-1.5 w-1.5 rounded-full bg-red-600" aria-hidden="true" />
                      {critCount} critical
                    </span>
                  </>
                );
              })()}
              <button
                type="button"
                aria-pressed={showPerformanceTips}
                onClick={() => setShowPerformanceTips((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showPerformanceTips
                    ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Performance Tips</span>
                {attentionTips.length > 0 && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      showPerformanceTips
                        ? 'bg-blue-500 text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {attentionTips.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {showPerformanceTips && (
            <div
              role="region"
              aria-label="Performance Tips Stability Overlay"
              className="mb-4 rounded-md border border-blue-200 bg-blue-50/60 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Performance &amp; Stability Advisor Overlay Active
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {attentionTips.length > 0
                        ? `${attentionTips.length} submodule(s) show latency drift, tail variance, or error pressure in recent telemetry trends.`
                        : telemetry && telemetry.totalTasks > 0
                          ? `All active submodules are operating within nominal latency and error bounds across ${telemetry.totalTasks} recorded task(s).`
                          : 'No live execution runs recorded yet — baseline recommendations are overlaid on each engine.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPerformanceTips(false)}
                  aria-label="Close Performance Tips overlay"
                  className="p-1 text-slate-500 hover:text-slate-800 rounded transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {attentionTips.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {attentionTips.map((tip) => (
                    <button
                      key={tip.kind}
                      type="button"
                      onClick={() => setFocusedKind(tip.kind)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                        tip.severity === 'critical'
                          ? 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
                          : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <span>{tip.moduleName}</span>
                      <span className="font-mono opacity-80">· {tip.trendLabel}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {modules.map((mod, idx) => {
              const active = focusedKind === mod.kind;
              const metric = telemetry?.moduleLatenciesMs?.[mod.kind];
              const cb = telemetry?.circuitBreakers?.[mod.kind];
              const stability = deriveModuleStability(mod, metric, cb);
              const tip = tipsByKind.get(mod.kind);
              const tipStyle = tip ? TIP_THEME[tip.severity] : null;
              return (
                <button
                  key={mod.kind}
                  type="button"
                  onClick={() => setFocusedKind(mod.kind)}
                  className={`relative text-left p-4 rounded-md border transition-colors cursor-pointer flex flex-col justify-between ${
                    active
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        Stage {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        title={stability.detail}
                        aria-label={`${mod.name} status: ${stability.label} — ${stability.detail}`}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${stability.textClass}`}
                      >
                        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                          {stability.pulseClass && (
                            <span
                              className={`animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full opacity-60 ${stability.pulseClass}`}
                            />
                          )}
                          <span
                            className={`relative inline-flex rounded-full h-2 w-2 ${stability.dotClass}`}
                          />
                        </span>
                        <span>{stability.label}</span>
                      </span>
                    </div>
                    <div className="mt-1 font-display text-base font-semibold text-slate-900">
                      {mod.name}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{mod.description}</p>
                  </div>

                  {showPerformanceTips && tip && tipStyle && (
                    <div
                      className={`mt-3 rounded border px-2.5 py-2 space-y-1 ${tipStyle.overlayBox}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-semibold leading-tight ${tipStyle.headline}`}>
                          {tip.headline}
                        </span>
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded border shrink-0 tabular-nums ${tipStyle.badge}`}
                        >
                          {tip.trendLabel}
                        </span>
                      </div>
                      <p className={`text-[11px] leading-snug ${tipStyle.body}`}>
                        {tip.actionableAdvice}
                      </p>
                    </div>
                  )}

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                    <span>
                      {metric
                        ? `${metric.calls} call${metric.calls === 1 ? '' : 's'} · ${metric.avgMs}ms avg / ${metric.p95Ms ?? metric.avgMs}ms p95`
                        : '0 calls · idle'}
                    </span>
                    <span className={metric && metric.errors > 0 ? 'text-red-700 font-semibold' : ''}>
                      {metric ? `${metric.errors} err` : '0 err'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* D3 Submodule Activity & Performance Heatmap */}
      <SubmoduleHeatmap
        modules={modules}
        telemetry={telemetry}
        focusedKind={focusedKind}
        onSelectModule={setFocusedKind}
        onInspectInWorkbench={onSelectInWorkbench}
      />

      {/* Selected Submodule Contract Detail */}
      {focusedMeta && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                {focusedMeta.name} Submodule Contract
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {spec.pluggableInterface} · Version {focusedMeta.version}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectInWorkbench(focusedMeta.kind)}
              className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Inspect in Workbench
            </button>
          </div>

          {showPerformanceTips && focusedTip && (
            <div className={`rounded-md border p-4 space-y-2.5 ${TIP_THEME[focusedTip.severity].overlayBox}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-slate-700 shrink-0" />
                  <span className={`text-xs font-semibold ${TIP_THEME[focusedTip.severity].headline}`}>
                    Stability Trend Advice — {focusedTip.headline}
                  </span>
                </div>
                <span
                  className={`font-mono text-[11px] px-2 py-0.5 rounded border tabular-nums ${TIP_THEME[focusedTip.severity].badge}`}
                >
                  {focusedTip.trendLabel}
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${TIP_THEME[focusedTip.severity].body}`}>
                {focusedTip.actionableAdvice}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-black/10 font-mono text-[11px] tabular-nums">
                <div>
                  <span className="text-slate-500 block font-sans">Avg / P95</span>
                  <span className="font-semibold text-slate-900">
                    {focusedTip.metrics.avgMs}ms / {focusedTip.metrics.p95Ms}ms
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block font-sans">Latency Trend</span>
                  <span className="font-semibold text-slate-900">
                    {focusedTip.metrics.latencyTrendPct !== null
                      ? `${focusedTip.metrics.latencyTrendPct > 0 ? '+' : ''}${focusedTip.metrics.latencyTrendPct}%`
                      : 'n/a'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block font-sans">Tail Ratio (P95/Avg)</span>
                  <span className="font-semibold text-slate-900">
                    {focusedTip.metrics.tailRatio !== null ? `${focusedTip.metrics.tailRatio}x` : 'n/a'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block font-sans">Error / Skip Rate</span>
                  <span className="font-semibold text-slate-900">
                    {focusedTip.metrics.errorRatePct}% err ·{' '}
                    {focusedTip.metrics.recentSkipPct !== null
                      ? `${focusedTip.metrics.recentSkipPct}% skip`
                      : '0% skip'}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">Reads From Context</h3>
              <ul className="space-y-1.5 font-mono text-xs text-slate-700">
                {spec.reads.map((item) => (
                  <li key={item} className="py-1 border-b border-slate-100 last:border-0">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">Writes To Context</h3>
              <ul className="space-y-1.5 font-mono text-xs text-slate-700">
                {spec.writes.map((item) => (
                  <li key={item} className="py-1 border-b border-slate-100 last:border-0">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              <span className="font-semibold text-slate-800">Extension Point: </span>
              {spec.exampleCustomization}
            </div>
            <div className="font-mono text-slate-500 shrink-0">
              Runtime State: {JSON.stringify(focusedMeta.state)}
            </div>
          </div>
        </div>
      )}

      {/* Model Router Live Telemetry & Recent Run Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Model Router Live Telemetry
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Observed calls, latency, cost, and degradation steering per model.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              LRU Cache {telemetry?.cacheHitRatePct ?? 0}% hit
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-4 font-semibold">Model</th>
                  <th className="py-2 px-3 font-semibold text-right">Calls</th>
                  <th className="py-2 px-3 font-semibold text-right">Avg ms</th>
                  <th className="py-2 px-3 font-semibold text-right">Quality</th>
                  <th className="py-2 px-4 font-semibold text-right">Cost / Call</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
                {modelPerformance.map((m) => (
                  <tr key={m.model} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 text-slate-900 font-medium">{m.model}</td>
                    <td className="py-2.5 px-3 text-right">
                      {m.calls} ({m.errors} err)
                    </td>
                    <td className="py-2.5 px-3 text-right">{m.avgLatencyMs}ms</td>
                    <td className="py-2.5 px-3 text-right">{Math.round(m.qualityScore * 100)}%</td>
                    <td className="py-2.5 px-4 text-right">${m.avgCostUsd.toFixed(5)}</td>
                  </tr>
                ))}
                {modelPerformance.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-4 px-4 text-center text-slate-500 font-sans">
                      Model telemetry will populate as tasks dispatch through ModelRouter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Recent Task Execution Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Last {telemetry?.recentRuns?.length ?? 0} dispatched runs with verification scores.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {telemetry?.totalTasks ?? 0} total
            </span>
          </div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {(telemetry?.recentRuns ?? []).map((run) => (
              <div
                key={run.taskId}
                className="px-5 py-3 flex items-start justify-between gap-3 text-xs tabular-nums"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">{run.intentPreview}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                    {run.taskId} · {run.model} ({run.thinkingMode}) · {run.refinementCycles} cycle(s)
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div
                    className={
                      run.status === 'completed'
                        ? 'text-emerald-700 font-semibold'
                        : run.status === 'partial'
                          ? 'text-amber-700 font-semibold'
                          : 'text-red-700 font-semibold'
                    }
                  >
                    {run.status} · {run.durationMs}ms
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Verify {Math.round(run.verificationScore * 100)}%
                  </div>
                </div>
              </div>
            ))}
            {(!telemetry?.recentRuns || telemetry.recentRuns.length === 0) && (
              <div className="px-5 py-6 text-center text-xs text-slate-500">
                No tasks executed in this session yet. Dispatch a task in the Workbench to inspect
                run latency and verification telemetry.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Dynamic Capability Registry */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Dynamic Capability &amp; Model Registry ({capabilities.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Queried dynamically by Intelligence during workflow synthesis. Register new external or
            privileged capabilities below.
          </p>
        </div>

        <form
          onSubmit={handleRegisterSubmit}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label htmlFor="cap-name" className="block text-xs font-medium text-slate-700 mb-1">
              Capability Name
            </label>
            <input
              id="cap-name"
              type="text"
              required
              value={capName}
              onChange={(e) => setCapName(e.target.value)}
              placeholder="e.g., Jira Sync Connector"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cap-domain" className="block text-xs font-medium text-slate-700 mb-1">
              Domain
            </label>
            <select
              id="cap-domain"
              value={capDomain}
              onChange={(e) => setCapDomain(e.target.value as CapabilityDomain)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              <option value="external">external</option>
              <option value="automation">automation</option>
              <option value="programming">programming</option>
              <option value="mathematics">mathematics</option>
              <option value="science">science</option>
              <option value="finance">finance</option>
              <option value="security">security</option>
              <option value="cyber">cyber</option>
              <option value="forensics">forensics</option>
              <option value="research">research</option>
              <option value="multimodal">multimodal</option>
              <option value="creative">creative</option>
              <option value="reasoning">reasoning</option>
              <option value="prediction">prediction</option>
              <option value="decision">decision</option>
              <option value="education">education</option>
              <option value="business">business</option>
              <option value="communication">communication</option>
              <option value="identity_recovery">identity_recovery</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cap-boundary" className="block text-xs font-medium text-slate-700 mb-1">
              Boundary
            </label>
            <select
              id="cap-boundary"
              value={capBoundary}
              onChange={(e) => setCapBoundary(e.target.value as CapabilityBoundary)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              <option value="external_tool_required">External Tool Required</option>
              <option value="permission_required">Permission Required</option>
              <option value="direct">Direct</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="cap-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <input
              id="cap-desc"
              type="text"
              required
              value={capDesc}
              onChange={(e) => setCapDesc(e.target.value)}
              placeholder="Reads/writes live sprint tickets"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Register
            </button>
          </div>
          {capError && <p className="md:col-span-12 text-xs text-red-600">{capError}</p>}
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-6 font-semibold">Capability</th>
                <th className="py-2.5 px-4 font-semibold">Domain</th>
                <th className="py-2.5 px-4 font-semibold">Boundary</th>
                <th className="py-2.5 px-4 font-semibold">Model</th>
                <th className="py-2.5 px-6 font-semibold">Permissions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {capabilities.map((cap) => (
                <tr key={cap.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-6">
                    <div className="font-medium text-slate-900">{cap.name}</div>
                    <div className="text-slate-500 mt-0.5">{cap.description}</div>
                  </td>
                  <td className="py-3 px-4 font-mono whitespace-nowrap">{cap.domain}</td>
                  <td className="py-3 px-4 font-mono whitespace-nowrap">
                    <span
                      className={
                        cap.boundary === 'direct'
                          ? 'text-emerald-700'
                          : cap.boundary === 'permission_required'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }
                    >
                      {cap.boundary}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono whitespace-nowrap">{cap.recommendedModel}</td>
                  <td className="py-3 px-6 font-mono whitespace-nowrap">
                    {cap.requiredPermissions.length > 0
                      ? cap.requiredPermissions.join(', ')
                      : 'none'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
