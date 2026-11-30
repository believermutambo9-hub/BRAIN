import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { BrainResult } from '../lib/brainClient.ts';

interface IntegrationDocsViewProps {
  latestResult: BrainResult | null;
}

const EMBEDDED_SDK_SNIPPET = `import { createGenesisHostIntegration, DEFAULT_PERMISSIONS } from './src/brain/index.ts';

// 1. Instantiate the unified GENESIS Brain host adapter
const genesis = createGenesisHostIntegration({
  defaultModel: 'gemini-4-hydrogen',
  defaultThinkingMode: 'xhigh',
  dataDir: '.brain-data',
});

// 2. Bind a host application tool directly into Action + CapabilityRegistry
genesis.bindHostTool({
  name: 'dispatch_ops_alert',
  description: 'Sends an escalation alert to the host application ops queue.',
  domain: 'automation',
  requiredPermissions: ['automation:execute'],
  requiresApproval: true, // Enforces human-in-the-loop gate before execution
  tags: ['ops', 'alert', 'queue'],
  parameters: {
    severity: { type: 'string', description: 'low | medium | high', required: true },
    summary: { type: 'string', description: 'Short alert summary', required: true },
  },
  execute: async (args, task) => {
    return { queued: true, taskId: task.id, severity: args.severity };
  },
});

// 3. Dispatch tasks through the unified host adapter
const result = await genesis.processTask({
  intent: 'Analyze checkout latency trends, run a risk forecast, and prepare a fix.',
  payload: { historicLatencyMs: [180, 210, 245, 290, 340], poolConnections: 120 },
  role: 'operator',
  permissionsGranted: [...DEFAULT_PERMISSIONS],
  mode: 'xhigh',
  maxRefinementCycles: 3,
  verifyIndependently: true,
});

console.log(result.output);
console.log(result.verification);     // Math/consistency checks + epistemic separation
console.log(result.oracleDetails);    // Monte Carlo percentiles & time-series OLS trend
console.log(result.routing);          // Selected model, fallbacks, cost & cache telemetry
console.log(result.capabilityAudit);  // directExecuted vs externalToolsRequired vs permissionsRequired`;

const ORACLE_PLUGIN_SNIPPET = `// Direct quantitative Oracle forecasting & calibration
const quantitative = genesis.runQuantitativeForecast({
  scenarios: [
    { outcome: 'Pool saturation under peak', probability: 0.42, impact: 'high', mitigation: 'Enable PgBouncer' },
    { outcome: 'Stable with read-replica routing', probability: 0.58, impact: 'low', mitigation: 'Monitor p95' },
  ],
  numericSeries: [180, 210, 245, 290, 340],
  priorProbability: 0.3,
  likelihoodGivenTrue: 0.85,
  likelihoodGivenFalse: 0.2,
});

// Resolve real outcome later to calibrate Brier scores
if (result.oracleDetails?.forecastIds?.[0]) {
  genesis.resolveForecast(result.oracleDetails.forecastIds[0], true);
}

// Create backup bundle or run deterministic benchmarks
const benchmarks = genesis.runBenchmarks();
const backup = await genesis.createBackupBundle();`;

const REST_CURL_SNIPPET = `curl -X POST http://localhost:3000/api/brain/dispatch \\
  -H "Content-Type: application/json" \\
  -d '{
    "intent": "Design a token-bucket rate limiter and compute a latency risk forecast.",
    "payload": { "regions": ["us-east", "eu-west"], "historicP99": [120, 145, 190, 240] },
    "role": "developer",
    "permissionsGranted": ["code:generate", "automation:execute", "memory:write"],
    "mode": "xhigh",
    "verifyIndependently": false
  }'`;

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded transition-colors whitespace-nowrap cursor-pointer"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function IntegrationDocsView({ latestResult }: IntegrationDocsViewProps) {
  return (
    <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-8 max-w-5xl">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Integration API &amp; SDK Reference
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
          Embed the unified <span className="font-mono">GenesisHostAdapter</span> directly inside your host
          TypeScript/Node.js AI or connect via REST &amp; SSE endpoints.
        </p>
      </div>

      {/* Embedded SDK */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              01. Unified Host Adapter SDK
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Zero web framework dependency — supports all 15 cognitive engines (including Human Behavior &amp; Social Intelligence, Cyber Fortress X, and Phoenix Recovery), RBAC, Verification, dynamic routing, sandboxed compute, and approvals.
            </p>
          </div>
          <CopyButton text={EMBEDDED_SDK_SNIPPET} />
        </div>
        <pre className="p-5 bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
          {EMBEDDED_SDK_SNIPPET}
        </pre>
      </section>

      {/* Quantitative Oracle & Backup */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              02. GENESIS Oracle, Benchmarks &amp; Backup
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Run Monte Carlo &amp; OLS time-series predictions, calibrate Brier scores, and snapshot/restore state.
            </p>
          </div>
          <CopyButton text={ORACLE_PLUGIN_SNIPPET} />
        </div>
        <pre className="p-5 bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
          {ORACLE_PLUGIN_SNIPPET}
        </pre>
      </section>

      {/* HTTP REST Contract */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              03. HTTP REST &amp; SSE Endpoints
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Full host governance, memory versioning, Oracle forecasting, and streaming endpoints.
            </p>
          </div>
          <CopyButton text={REST_CURL_SNIPPET} />
        </div>
        <div className="p-5 space-y-5">
          <pre className="p-4 rounded-md bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
            {REST_CURL_SNIPPET}
          </pre>

          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Method &amp; Path</th>
                  <th className="py-2.5 px-4 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET /api/brain/status</td>
                  <td className="py-2.5 px-4">Returns controller defaults, 15 submodules, capabilities, telemetry SLO, calibration, human summary, cyber governance summary, Phoenix Recovery summary, learning proposals, and approvals.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">POST /api/brain/dispatch</td>
                  <td className="py-2.5 px-4">Runs full 15-engine pipeline (security, multimodal, intelligence, memory, human_social, research, cyber, phoenix_recovery, reasoning, oracle, decision, action, verification, evolution, learning).</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">POST /api/brain/dispatch/stream</td>
                  <td className="py-2.5 px-4">Streams Server-Sent Events for each module start, completion, and critique cycle.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / PUT / DELETE / POST /api/brain/human/*</td>
                  <td className="py-2.5 px-4">Manage Human Social communication preferences &amp; privacy opt-outs (`profile`), run nuance/tone analysis (`analyze`), and log interaction quality feedback (`feedback`).</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST /api/brain/cyber/*</td>
                  <td className="py-2.5 px-4">Run SAST/SBOM/PQC/Zero-Trust/Attack-Path assessments (`assess`), run Purple-Team telemetry exercises (`purple-team`), register custom YARA signatures (`yara`), toggle Emergency Stop (`governance/emergency-stop`), correlate SOC telemetry, and manage scopes/IOCs/DFIR custody.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST / PATCH / DELETE /api/brain/recovery/*</td>
                  <td className="py-2.5 px-4">Register AES-256-GCM encrypted account readiness profiles (`accounts`), launch guided recovery workflows (`cases`), track step progress, stage approval-gated actions (`cases/:id/action`), enforce TTL retention (`retention`), and run authorized exposure checks (`exposure-check`).</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST / PUT / DELETE /api/brain/memory</td>
                  <td className="py-2.5 px-4">Versioned 10-category memory CRUD + POST /api/brain/memory/prune for TTL eviction.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST /api/brain/decisions*</td>
                  <td className="py-2.5 px-4">Evaluate MCDA/expected-utility/game-theory decisions (`analyze`), list tracked decisions, and score post-decision outcomes (`/:id/evaluate`).</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST /api/brain/learning/*</td>
                  <td className="py-2.5 px-4">Submit poison-guarded user/knowledge feedback and approve or reject staged learning proposals.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST /api/brain/evolution/*</td>
                  <td className="py-2.5 px-4">Manage heuristics, create snapshots, roll back versions, and run 15-engine benchmarks.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST /api/brain/oracle/*</td>
                  <td className="py-2.5 px-4">Inspect forecast ledger, run Monte Carlo / time-series, compare 5 models, run Welch t-tests (`hypothesis`), and resolve outcomes.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST /api/brain/approvals/*</td>
                  <td className="py-2.5 px-4">Inspect pending consequential tool approvals and approve or reject execution.</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono">GET / POST /api/brain/backup &amp; /restore</td>
                  <td className="py-2.5 px-4">Export or restore full brain memory, evolution, forecast, learning, and capability bundles.</td>
                </tr>
              </tbody>
            </table>
          </div>

          {latestResult && (
            <div className="pt-2">
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Latest Live BrainResult Payload ({latestResult.taskId})
              </h3>
              <pre className="p-4 rounded-md bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 overflow-x-auto max-h-80">
                {JSON.stringify(latestResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
