import type {
  CircuitBreakerSnapshot,
  ModelPerformanceMetric,
  ModuleLatencyMetric,
  SubmoduleKind,
  SubmoduleMetadata,
  TelemetrySnapshot,
} from './brainClient.ts';

export type PerformanceTipSeverity = 'critical' | 'warning' | 'healthy' | 'idle';

export interface PerformanceTip {
  kind: SubmoduleKind;
  moduleName: string;
  severity: PerformanceTipSeverity;
  headline: string;
  actionableAdvice: string;
  trendLabel: string;
  metrics: {
    calls: number;
    avgMs: number;
    p95Ms: number;
    errorRatePct: number;
    latencyTrendPct: number | null;
    tailRatio: number | null;
    recentSkipPct: number | null;
  };
}

const MODULE_TUNING_HINTS: Record<SubmoduleKind, string> = {
  security:
    'Keep DLP regex sets pre-compiled and scope deep attachment scanning to untrusted or external payloads.',
  multimodal:
    'Validate binary headers before invoking multimodal extraction and enforce size caps on large attachments.',
  intelligence:
    'Allow domain-adaptive model re-routing without pinning explicit models, and keep router LRU caching active.',
  memory:
    'Prune expired TTL records periodically and rely on semantic causal_pattern consolidation to keep recall compact.',
  human_social:
    'Respect opt-out retention flags early so profile lookups short-circuit cleanly on anonymous sessions.',
  research:
    'Scope Google Search and Maps grounding to real-time intents and cache repeatable domain citations.',
  cyber:
    'Pre-register authorized scopes and IOC feeds so Cyber Fortress X skips redundant static scans on benign tasks.',
  reasoning:
    'Use balanced/high thinkingMode for routine tasks and reserve xhigh with maxRefinementCycles <= 2 for complex diagnostics.',
  prediction:
    'Keep Monte Carlo trial counts proportional to decision criticality and pre-validate numericSeries inputs.',
  decision:
    'Supply concise criteria and feasibility constraints upfront to avoid multi-cycle refinement re-evaluation.',
  action:
    'Register local host tools in CapabilityRegistry and batch non-consequential actions to minimize approval stalls.',
  verification:
    'Pass explicit evidence and verified math expressions from Reasoning to reduce independent audit retries.',
  evolution:
    'Gate rule promotion cleanly and snapshot before mutating heuristics so rollbacks stay instant.',
  learning:
    'Review staged UserPreference vs GeneralKnowledge proposals regularly to prevent backlog buildup.',
  phoenix_recovery:
    'Maintain MFA, passkey, and trusted device metadata per account so recovery readiness checks resolve immediately.',
};

function extractChronologicalDurations(
  kind: SubmoduleKind,
  metric: ModuleLatencyMetric | undefined,
  telemetry: TelemetrySnapshot | null
): Array<{ durationMs: number; hadError: boolean; skipped: boolean }> {
  const samples = metric?.recentSamples ?? [];
  if (samples.length >= 2) {
    return samples.map((s) => ({
      durationMs: s.durationMs,
      hadError: s.hadError || s.status === 'error' || s.status === 'circuit_open',
      skipped: s.status === 'skipped',
    }));
  }

  const runs = [...(telemetry?.recentRuns ?? [])].reverse();
  const points: Array<{ durationMs: number; hadError: boolean; skipped: boolean }> = [];
  for (const run of runs) {
    const entry = run.moduleTrace?.[kind];
    if (!entry) continue;
    points.push({
      durationMs: entry.durationMs,
      hadError: entry.errors > 0 || entry.status === 'error',
      skipped: entry.status === 'skipped',
    });
  }
  return points;
}

export function deriveSubmodulePerformanceTip(
  mod: SubmoduleMetadata,
  telemetry: TelemetrySnapshot | null,
  _modelPerformance: ModelPerformanceMetric[] = []
): PerformanceTip {
  const metric = telemetry?.moduleLatenciesMs?.[mod.kind];
  const cb: CircuitBreakerSnapshot | undefined = telemetry?.circuitBreakers?.[mod.kind];

  const calls = metric?.calls ?? 0;
  const avgMs = metric?.avgMs ?? 0;
  const p95Ms = metric?.p95Ms ?? avgMs;
  const errors = metric?.errors ?? 0;
  const errorRatePct = calls > 0 ? Math.round((errors / calls) * 100) : 0;
  const tailRatio = avgMs >= 10 ? Number((p95Ms / avgMs).toFixed(1)) : null;

  const series = extractChronologicalDurations(mod.kind, metric, telemetry);
  const executedSeries = series.filter((pt) => !pt.skipped);
  const recentSkipPct =
    series.length > 0
      ? Math.round((series.filter((pt) => pt.skipped).length / series.length) * 100)
      : null;

  let latencyTrendPct: number | null = null;
  if (executedSeries.length >= 4) {
    const mid = Math.floor(executedSeries.length / 2);
    const earlier = executedSeries.slice(0, mid);
    const recent = executedSeries.slice(mid);
    const earlierAvg = earlier.reduce((s, p) => s + p.durationMs, 0) / earlier.length;
    const recentAvg = recent.reduce((s, p) => s + p.durationMs, 0) / recent.length;
    if (earlierAvg >= 15) {
      latencyTrendPct = Math.round(((recentAvg - earlierAvg) / earlierAvg) * 100);
    }
  }

  const engineHint = MODULE_TUNING_HINTS[mod.kind];

  if (!mod.enabled) {
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'idle',
      headline: 'Submodule disabled in pipeline',
      actionableAdvice: `Re-enable ${mod.name} in the BrainController registry when its stage outputs are required. ${engineHint}`,
      trendLabel: 'Disabled',
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (cb?.state === 'open') {
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'critical',
      headline: 'Circuit breaker open — recover before full traffic',
      actionableAdvice: `${cb.consecutiveFailures} consecutive failure(s) tripped isolation. Inspect recent audit logs for provider/permission faults, validate inputs, and run a single targeted probe. ${engineHint}`,
      trendLabel: `Open · ${cb.consecutiveFailures} fail(s)`,
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (metric?.lastStatus === 'error' || errorRatePct >= 25) {
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'critical',
      headline: `High error rate (${errorRatePct}%) destabilizing pipeline`,
      actionableAdvice: `${errors} failure(s) across ${calls} call(s) risk tripping the circuit breaker or degrading downstream stages. Verify schema/tool inputs and fallback routing. ${engineHint}`,
      trendLabel: `${errorRatePct}% errors`,
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (cb?.state === 'half_open' || (cb?.consecutiveFailures ?? 0) > 0 || errors > 0) {
    const cacheHint =
      typeof telemetry?.cacheHitRatePct === 'number' && telemetry.cacheHitRatePct < 20 && calls >= 3
        ? ' Router cache hit rate is low (<20%); repeat-query normalization will also cut error exposure.'
        : '';
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'warning',
      headline:
        cb?.state === 'half_open'
          ? 'Half-open recovery probe in progress'
          : `Transient errors detected (${errors} total)`,
      actionableAdvice: `Monitor the next 2–3 runs to confirm clean completion without regressions.${cacheHint} ${engineHint}`,
      trendLabel: cb?.state === 'half_open' ? 'Half-open probe' : `${errors} transient err`,
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (p95Ms >= 2500 || (latencyTrendPct !== null && latencyTrendPct >= 35 && avgMs >= 50)) {
    const driftText =
      latencyTrendPct !== null && latencyTrendPct >= 35
        ? `Recent latency rose +${latencyTrendPct}% vs earlier samples.`
        : `P95 tail latency reached ${p95Ms}ms.`;
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'warning',
      headline:
        latencyTrendPct !== null && latencyTrendPct >= 35
          ? `Upward latency drift (+${latencyTrendPct}%)`
          : `Elevated P95 tail latency (${p95Ms}ms)`,
      actionableAdvice: `${driftText} ${engineHint}`,
      trendLabel:
        latencyTrendPct !== null && latencyTrendPct >= 35
          ? `Latency +${latencyTrendPct}%`
          : `P95 ${p95Ms}ms`,
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (tailRatio !== null && tailRatio >= 2.2 && p95Ms >= 250) {
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'warning',
      headline: `Latency variance spike (${tailRatio}x avg)`,
      actionableAdvice: `P95 (${p95Ms}ms) is ${tailRatio}x the ${avgMs}ms average, pointing to intermittent cold calls or heavy payloads. ${engineHint}`,
      trendLabel: `P95 ${tailRatio}x avg`,
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (calls === 0) {
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'idle',
      headline: 'Awaiting telemetry baseline',
      actionableAdvice: `No runs have exercised ${mod.name} yet. Dispatch a full-pipeline task in Workbench to capture latency and stability samples. ${engineHint}`,
      trendLabel: 'No samples yet',
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (recentSkipPct !== null && recentSkipPct >= 60) {
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'healthy',
      headline: `Frequently bypassed (${recentSkipPct}% skipped)`,
      actionableAdvice: `Target-module scoping skipped ${mod.name} in ${recentSkipPct}% of recent runs—healthy if intentional, or include it in targetModules for full coverage. ${engineHint}`,
      trendLabel: `${recentSkipPct}% skipped`,
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  if (latencyTrendPct !== null && latencyTrendPct <= -15) {
    return {
      kind: mod.kind,
      moduleName: mod.name,
      severity: 'healthy',
      headline: `Latency trending faster (${latencyTrendPct}%)`,
      actionableAdvice: `Recent samples improved by ${Math.abs(latencyTrendPct)}% with 0% errors across ${calls} call(s). ${engineHint}`,
      trendLabel: `Latency ${latencyTrendPct}%`,
      metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
    };
  }

  return {
    kind: mod.kind,
    moduleName: mod.name,
    severity: 'healthy',
    headline: `Stable across ${calls} call${calls === 1 ? '' : 's'}`,
    actionableAdvice: `Zero errors with ${avgMs}ms avg / ${p95Ms}ms P95 latency. ${engineHint}`,
    trendLabel: `${avgMs}ms avg · 0 err`,
    metrics: { calls, avgMs, p95Ms, errorRatePct, latencyTrendPct, tailRatio, recentSkipPct },
  };
}

export function derivePipelinePerformanceTips(
  modules: SubmoduleMetadata[],
  telemetry: TelemetrySnapshot | null,
  modelPerformance: ModelPerformanceMetric[] = []
): PerformanceTip[] {
  const rank: Record<PerformanceTipSeverity, number> = {
    critical: 0,
    warning: 1,
    idle: 2,
    healthy: 3,
  };
  return modules
    .map((mod) => deriveSubmodulePerformanceTip(mod, telemetry, modelPerformance))
    .sort((a, b) => rank[a.severity] - rank[b.severity]);
}
