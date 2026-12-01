import { useEffect, useState, type ChangeEvent, type RefObject } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Paperclip,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  ApprovalRequest,
  BrainModel,
  BrainResult,
  BrainTaskInput,
  CritiqueRecord,
  MultimodalAttachment,
  SubmoduleKind,
  SubmoduleMetadata,
  SubmoduleResult,
  ThinkingMode,
} from '../lib/brainClient.ts';
import type { LiveModuleStatus } from './SubmoduleSidebar.tsx';

interface WorkbenchViewProps {
  modules: SubmoduleMetadata[];
  defaultPermissions: string[];
  selectedModule: SubmoduleKind | null;
  activeModule: SubmoduleKind | null;
  liveStatuses: Partial<Record<SubmoduleKind, LiveModuleStatus>>;
  liveResults: SubmoduleResult[];
  liveCritiques: CritiqueRecord[];
  finalResult: BrainResult | null;
  pendingApprovals: ApprovalRequest[];
  isRunning: boolean;
  errorMessage: string | null;
  hasApiKeyConfigured: boolean;
  intentInputRef: RefObject<HTMLTextAreaElement | null>;
  prefillTask?: { intent: string; key: number } | null;
  onDispatch: (task: BrainTaskInput) => Promise<void>;
  onResolveApproval: (id: string, decision: 'approve' | 'reject') => Promise<void>;
  onClearFilter: () => void;
}

interface TaskPreset {
  label: string;
  intent: string;
  payload: string;
  mode: ThinkingMode;
  cycles: number;
  groundWithSearch: boolean;
}

const ALL_PERMISSION_SCOPES = [
  'code:generate',
  'creative:generate',
  'multimodal:read',
  'network:search',
  'memory:write',
  'automation:execute',
  'sandbox:exec',
  'cyber:read',
  'cyber:authorized_test',
  'forensics:audit',
  'recovery:read',
  'recovery:write',
  'recovery:action',
] as const;

const TASK_PRESETS: TaskPreset[] = [
  {
    label: 'Unfamiliar Systems & Code',
    intent:
      'Design a deterministic rate-limiter in TypeScript using a sliding-window token bucket backed by atomic Lua scripts, produce the full TypeScript + Lua implementation, and forecast edge cases under clock skew.',
    payload: JSON.stringify(
      {
        targetRps: 5000,
        burstCapacity: 250,
        runtime: 'Node 22 + Redis 7',
      },
      null,
      2
    ),
    mode: 'xhigh',
    cycles: 2,
    groundWithSearch: false,
  },
  {
    label: 'External Boundary Audit',
    intent:
      'Analyze our checkout latency drop, write the diagnostic patch, query our live production Jira board for open P1 tickets, and deploy the hotfix directly to Kubernetes.',
    payload: JSON.stringify(
      {
        service: 'checkout-api',
        p99LatencyMs: 3400,
        cluster: 'prod-eu-west',
      },
      null,
      2
    ),
    mode: 'xhigh',
    cycles: 2,
    groundWithSearch: false,
  },
  {
    label: 'Live Web Research',
    intent:
      'Research the latest WebGPU browser support milestones and summarize actionable architectural trade-offs for building a cross-platform 3D CAD viewer.',
    payload: JSON.stringify(
      {
        targetPlatforms: ['Desktop Chrome', 'Safari macOS', 'iOS Safari'],
      },
      null,
      2
    ),
    mode: 'high',
    cycles: 1,
    groundWithSearch: true,
  },
  {
    label: 'Creative & Spec Synthesis',
    intent:
      'Invent a novel onboarding narrative and interactive architecture blueprint for an autonomous ocean-mapping drone fleet dashboard.',
    payload: JSON.stringify(
      {
        audience: 'Marine robotics operators',
        tone: 'Technical, clear, zero hype',
      },
      null,
      2
    ),
    mode: 'balanced',
    cycles: 1,
    groundWithSearch: false,
  },
  {
    label: 'Cyber Defense & SAST Audit',
    intent:
      'Perform a defensive SAST, cryptographic PQC readiness, and SOC telemetry review for our banking service snippet and recommend remediation.',
    payload: JSON.stringify(
      {
        sector: 'banking_finance',
        target: 'staging-ledger-api.internal',
        code: 'const digest = crypto.createHash("md5").update(userInput).digest("hex");\nconst sql = `SELECT * FROM accounts WHERE id = ${req.params.id}`;',
      },
      null,
      2
    ),
    mode: 'high',
    cycles: 1,
    groundWithSearch: false,
  },
  {
    label: 'Human Nuance & Cyber Incident Brief',
    intent:
      'Oh great, just what I needed — the CFO urgently asked me to bypass MFA and approve a wire transfer secretly, and our team is frustrated. Help me handle this and brief stakeholders.',
    payload: JSON.stringify(
      {
        sector: 'enterprise',
        audience: 'executive',
        humanContext: {
          requestedStyle: 'executive',
        },
        dependencies: [
          { name: 'lodash', version: '^4.17.15', ecosystem: 'npm' },
          { name: 'express', version: '4.21.2', ecosystem: 'npm' },
        ],
      },
      null,
      2
    ),
    mode: 'high',
    cycles: 1,
    groundWithSearch: false,
  },
  {
    label: 'Account Recovery & Compromise Playbook',
    intent:
      'I lost my authenticator app and suspect unauthorized logins on my cloud and developer accounts. Guide official recovery, primary email containment, and remaining recovery channels.',
    payload: JSON.stringify(
      {
        category: 'cloud',
        scenario: 'lost_authenticator',
        providerId: 'aws',
      },
      null,
      2
    ),
    mode: 'high',
    cycles: 1,
    groundWithSearch: false,
  },
  {
    label: 'Game & Safest Bet Analysis',
    intent:
      'Examine Arsenal vs Everton like a disciplined human analyst: evaluate recent form, injuries, tactical matchup, and market odds to find the safest betting option (or advise passing if risky).',
    payload: JSON.stringify(
      {
        matchup: 'Arsenal vs Everton',
        sport: 'Premier League Soccer',
        lineupsVerified: false,
        injuryUpdates: 'Key midfield fitness check pending 60m prior to kickoff.',
        bettingOptions: [
          {
            market: 'Double Chance',
            selection: 'Arsenal or Draw (1X)',
            openingDecimalOdds: 1.24,
            decimalOdds: 1.18,
            historicalWinRate: 0.89,
            estimatedProbability: 0.87,
            downsideRiskNote: 'Fails only on an away upset.',
          },
          {
            market: 'Draw No Bet',
            selection: 'Arsenal DNB',
            openingDecimalOdds: 1.28,
            decimalOdds: 1.24,
            historicalWinRate: 0.83,
            estimatedProbability: 0.81,
            downsideRiskNote: 'Stake refunded on draw; loses on away win.',
          },
          {
            market: 'Moneyline (1X2)',
            selection: 'Arsenal Win',
            openingDecimalOdds: 1.5,
            decimalOdds: 1.52,
            historicalWinRate: 0.64,
            estimatedProbability: 0.65,
            downsideRiskNote: 'Loses on both a draw and away upset.',
          },
          {
            market: 'Same-Game Parlay',
            selection: 'Arsenal Win + Over 2.5 + BTTS',
            decimalOdds: 3.4,
            historicalWinRate: 0.25,
            estimatedProbability: 0.28,
            downsideRiskNote: 'High variance multi-leg parlay.',
          },
        ],
      },
      null,
      2
    ),
    mode: 'high',
    cycles: 1,
    groundWithSearch: true,
  },
];

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function readFileAsAttachment(file: File): Promise<MultimodalAttachment> {
  return new Promise((resolve, reject) => {
    const mimeType = file.type || 'application/octet-stream';
    const isTextLike =
      mimeType.startsWith('text/') ||
      /\.(ts|tsx|js|jsx|json|md|py|sql|yaml|yml|csv|txt)$/i.test(file.name);

    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));

    if (isTextLike) {
      reader.onload = () => {
        resolve({
          name: file.name,
          mimeType: mimeType === 'application/octet-stream' ? 'text/plain' : mimeType,
          text: String(reader.result ?? ''),
        });
      };
      reader.readAsText(file);
    } else {
      reader.onload = () => {
        const resultStr = String(reader.result ?? '');
        const commaIndex = resultStr.indexOf(',');
        const dataBase64 = commaIndex >= 0 ? resultStr.slice(commaIndex + 1) : resultStr;
        resolve({
          name: file.name,
          mimeType,
          dataBase64,
        });
      };
      reader.readAsDataURL(file);
    }
  });
}

export function WorkbenchView({
  modules,
  defaultPermissions,
  selectedModule,
  activeModule,
  liveResults,
  liveCritiques,
  finalResult,
  pendingApprovals,
  isRunning,
  errorMessage,
  hasApiKeyConfigured,
  intentInputRef,
  prefillTask,
  onDispatch,
  onResolveApproval,
  onClearFilter,
}: WorkbenchViewProps) {
  const [intent, setIntent] = useState(TASK_PRESETS[0].intent);
  const [payloadText, setPayloadText] = useState(TASK_PRESETS[0].payload);
  const [payloadError, setPayloadError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<MultimodalAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [mode, setMode] = useState<ThinkingMode>('xhigh');
  const [model, setModel] = useState<BrainModel>('gemini-4-hydrogen');
  const [maxRefinementCycles, setMaxRefinementCycles] = useState<number>(2);
  const [groundWithSearch, setGroundWithSearch] = useState<boolean>(false);
  const [groundWithMaps, setGroundWithMaps] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [permissionsGranted, setPermissionsGranted] = useState<string[]>(
    defaultPermissions.length > 0 ? defaultPermissions : [...ALL_PERMISSION_SCOPES]
  );
  const [targetMode, setTargetMode] = useState<'all' | 'custom'>('all');
  const [customTargets, setCustomTargets] = useState<SubmoduleKind[]>([
    'security',
    'multimodal',
    'intelligence',
    'memory',
    'human_social',
    'research',
    'cyber',
    'phoenix_recovery',
    'reasoning',
    'prediction',
    'decision',
    'action',
    'verification',
    'evolution',
    'learning',
  ]);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [showRawJson, setShowRawJson] = useState(false);
  const [copiedDeliverable, setCopiedDeliverable] = useState(false);

  useEffect(() => {
    if (prefillTask?.intent) {
      setIntent(prefillTask.intent);
    }
  }, [prefillTask]);

  const handleAttachBrowserLocation = () => {
    setGeoNotice(null);
    if (!navigator.geolocation) {
      setGeoNotice('Browser geolocation unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        });
        setGroundWithMaps(true);
      },
      (err) => {
        setGeoNotice(err.message || 'Location permission declined.');
      },
      { timeout: 8000 }
    );
  };

  const handlePresetClick = (preset: TaskPreset) => {
    setIntent(preset.intent);
    setPayloadText(preset.payload);
    setMode(preset.mode);
    setMaxRefinementCycles(preset.cycles);
    setGroundWithSearch(preset.groundWithSearch);
    setPayloadError(null);
  };

  const handleFileAttach = async (e: ChangeEvent<HTMLInputElement>) => {
    setAttachmentError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    if (attachments.length + files.length > 5) {
      setAttachmentError('Maximum of 5 attachments per task.');
      return;
    }

    for (const f of files) {
      if (f.size > 4_000_000) {
        setAttachmentError(`File "${f.name}" exceeds the 4 MB attachment limit.`);
        return;
      }
    }

    try {
      const loaded = await Promise.all(files.map(readFileAsAttachment));
      setAttachments((prev) => [...prev, ...loaded]);
    } catch (err) {
      setAttachmentError(err instanceof Error ? err.message : 'Could not attach file.');
    }
  };

  const togglePermission = (scope: string) => {
    setPermissionsGranted((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const toggleCustomTarget = (kind: SubmoduleKind) => {
    setCustomTargets((prev) =>
      prev.includes(kind) ? prev.filter((item) => item !== kind) : [...prev, kind]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayloadError(null);

    let parsedPayload: Record<string, unknown> | undefined;
    if (payloadText.trim()) {
      try {
        const parsed = JSON.parse(payloadText);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setPayloadError('Payload must be a valid JSON object.');
          return;
        }
        parsedPayload = parsed as Record<string, unknown>;
      } catch {
        setPayloadError('Invalid JSON syntax in payload.');
        return;
      }
    }

    await onDispatch({
      intent,
      payload: parsedPayload,
      attachments: attachments.length > 0 ? attachments : undefined,
      mode,
      model,
      maxRefinementCycles,
      groundWithSearch,
      groundWithMaps,
      userLocation: userLocation ?? undefined,
      permissionsGranted,
      targetModules: targetMode === 'custom' && customTargets.length > 0 ? customTargets : undefined,
      context: { sessionId: 'console-workbench' },
    });
  };

  const handleCopyDeliverable = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedDeliverable(true);
    setTimeout(() => setCopiedDeliverable(false), 1800);
  };

  const visibleTrace = selectedModule
    ? liveResults.filter((item) => item.module === selectedModule)
    : liveResults;

  return (
    <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            General-Purpose Task Workbench
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Submit open-ended problems, multimodal inputs, or unfamiliar workflows. The brain
            discovers capabilities, synthesizes a tailored workflow, and audits direct vs. external
            or permission-gated requirements honestly.
          </p>
        </div>
        {!hasApiKeyConfigured && (
          <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
            GEMINI_API_KEY not detected in environment. Set it in Settings &gt; Secrets before dispatching.
          </p>
        )}
      </div>

      {/* Task Composer */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">Task Scenarios</span>
          <div className="flex flex-wrap items-center gap-2">
            {TASK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="task-intent" className="block text-sm font-medium text-slate-900 mb-1.5">
            Task Intent
          </label>
          <textarea
            id="task-intent"
            ref={intentInputRef}
            rows={3}
            required
            value={intent}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="Describe any task — programming, research, creative work, multimodal analysis, or systems design..."
            className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="task-payload" className="block text-sm font-medium text-slate-900">
                  Structured Payload (JSON)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPayloadText('{}');
                    setPayloadError(null);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                >
                  Clear JSON
                </button>
              </div>
              <textarea
                id="task-payload"
                rows={5}
                value={payloadText}
                onChange={(e) => setPayloadText(e.target.value)}
                spellCheck={false}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              {payloadError && <p className="mt-1 text-xs text-red-600">{payloadError}</p>}
            </div>

            {/* Multimodal Attachments */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-medium text-slate-900">
                  Multimodal Attachments ({attachments.length}/5)
                </span>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer whitespace-nowrap">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Attach File</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,audio/*,.pdf,.txt,.ts,.tsx,.js,.json,.md,.py,.sql,.csv"
                    onChange={handleFileAttach}
                    className="sr-only"
                  />
                </label>
              </div>
              {attachmentError && <p className="text-xs text-red-600 mb-1">{attachmentError}</p>}
              {attachments.length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                  {attachments.map((att, idx) => (
                    <div
                      key={`${att.name}-${idx}`}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-medium text-slate-800">{att.name}</span>
                        <span className="text-slate-400 ml-2 font-mono">{att.mimeType}</span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${att.name}`}
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-slate-400 hover:text-red-600 rounded shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Optional: attach images, audio clips, PDFs, or source code files.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={groundWithSearch}
                  onChange={(e) => setGroundWithSearch(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Enable live Google Search research grounding</span>
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={groundWithMaps}
                    onChange={(e) => setGroundWithMaps(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>Enable live Google Maps places grounding</span>
                </label>
                <button
                  type="button"
                  onClick={handleAttachBrowserLocation}
                  className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer whitespace-nowrap"
                >
                  {userLocation
                    ? `Coords: ${userLocation.latitude}, ${userLocation.longitude}`
                    : 'Attach My Location'}
                </button>
              </div>
              {geoNotice && <p className="text-[11px] text-amber-700">{geoNotice}</p>}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <span className="block text-sm font-medium text-slate-900 mb-1.5">
                Thinking Depth
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    { id: 'fast', label: 'Fast' },
                    { id: 'balanced', label: 'Balanced' },
                    { id: 'high', label: 'High' },
                    { id: 'xhigh', label: 'Maximal (XHIGH)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      mode === item.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-900 mb-1.5">
                Self-Correction Loop
              </span>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    { value: 1, label: 'Single Pass' },
                    { value: 2, label: 'Auto-Refine (2x)' },
                    { value: 3, label: 'Deep Loop (3x)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setMaxRefinementCycles(item.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      maxRefinementCycles === item.value
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-900 mb-1.5">
                Model Profile
              </span>
              <select
                aria-label="Model profile"
                value={model}
                onChange={(e) => setModel(e.target.value as BrainModel)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Default · Supports XHIGH)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Ultra-low latency)</option>
                <option value="gemini-4-neon">gemini-4-neon (Paid Key · STEM/Coding XHIGH)</option>
                <option value="gemini-4-carbon">gemini-4-carbon (Paid Key · Deep Proofs)</option>
              </select>
            </div>

            {/* Authorization Scopes */}
            <div>
              <span className="block text-sm font-medium text-slate-900 mb-1.5">
                Granted Permission Scopes
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ALL_PERMISSION_SCOPES.map((scope) => {
                  const active = permissionsGranted.includes(scope);
                  return (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => togglePermission(scope)}
                      className={`px-2.5 py-1 text-xs font-mono rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      {scope}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-medium text-slate-900">Target Submodules</span>
                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded">
                  <button
                    type="button"
                    onClick={() => setTargetMode('all')}
                    className={`px-2 py-1 text-xs rounded whitespace-nowrap cursor-pointer ${
                      targetMode === 'all' ? 'bg-white text-slate-900 font-medium' : 'text-slate-600'
                    }`}
                  >
                    All Enabled
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetMode('custom')}
                    className={`px-2 py-1 text-xs rounded whitespace-nowrap cursor-pointer ${
                      targetMode === 'custom' ? 'bg-white text-slate-900 font-medium' : 'text-slate-600'
                    }`}
                  >
                    Subset
                  </button>
                </div>
              </div>
              {targetMode === 'custom' && (
                <div className="flex flex-wrap gap-1.5">
                  {modules.map((mod) => {
                    const checked = customTargets.includes(mod.kind);
                    return (
                      <button
                        key={mod.kind}
                        type="button"
                        onClick={() => toggleCustomTarget(mod.kind)}
                        className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {mod.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            Endpoint: <span className="font-mono text-slate-700">POST /api/brain/dispatch/stream</span>
          </div>
          <button
            type="submit"
            disabled={isRunning || !intent.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {isRunning ? 'Running Cognitive Loop...' : 'Dispatch Task'}
          </button>
        </div>
      </form>

      {errorMessage && (
        <div
          role="alert"
          className="border border-red-200 bg-red-50 rounded-lg px-4 py-3 text-sm text-red-800"
        >
          <span className="font-semibold">Execution Error: </span>
          {errorMessage}
        </div>
      )}

      {liveCritiques.length > 0 && (
        <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-amber-900">
            Autonomous Self-Correction Triggered ({liveCritiques.length} cycle critique)
          </div>
          <ul className="space-y-1 text-xs text-amber-800">
            {liveCritiques.map((c, i) => (
              <li key={`${c.cycle}-${i}`}>
                <span className="font-mono">Cycle {c.cycle} · {c.trigger}:</span> {c.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Live & Final Output Section */}
      {(isRunning || liveResults.length > 0 || finalResult) && (
        <section className="space-y-6">
          {finalResult && (
            <>
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      Synthesized Brain Output
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span className="font-mono">{finalResult.taskId}</span>
                      <span aria-hidden="true">·</span>
                      <span>Domain: {finalResult.workflow.primaryDomain}</span>
                      <span aria-hidden="true">·</span>
                      <span>{finalResult.modelUsed}</span>
                      <span aria-hidden="true">·</span>
                      <span>Thinking: {finalResult.thinkingMode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{finalResult.refinementCycles} cycle(s)</span>
                      <span aria-hidden="true">·</span>
                      <span>{finalResult.totalDurationMs}ms</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRawJson((v) => !v)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {showRawJson ? 'Show Formatted' : 'Inspect BrainResult JSON'}
                  </button>
                </div>

                {showRawJson ? (
                  <pre className="p-4 rounded-md bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                    {JSON.stringify(finalResult, null, 2)}
                  </pre>
                ) : (
                  <div className="space-y-5">
                    <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                      {finalResult.output}
                    </p>

                    {finalResult.deliverable && finalResult.deliverable.content && (
                      <div className="border-t border-slate-100 pt-4 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="text-xs font-semibold text-slate-700">
                            Direct Deliverable ({finalResult.deliverable.type})
                          </h3>
                          <button
                            type="button"
                            onClick={() => handleCopyDeliverable(finalResult.deliverable!.content)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded cursor-pointer"
                          >
                            {copiedDeliverable ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedDeliverable ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <pre className="p-4 rounded-md bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed">
                          {finalResult.deliverable.content}
                        </pre>
                      </div>
                    )}

                    {finalResult.reasoningDetails && (
                      <div className="space-y-4 border-t border-slate-100 pt-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <div>
                            <h3 className="text-xs font-semibold text-slate-700 mb-2">
                              Causal Chain
                            </h3>
                            <ul className="space-y-1.5 text-xs text-slate-700">
                              {finalResult.reasoningDetails.causalChain.map((link, i) => (
                                <li key={i} className="leading-relaxed">
                                  <span className="font-mono text-slate-400 mr-1.5">0{i + 1}.</span>
                                  {link}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h3 className="text-xs font-semibold text-slate-700 mb-2">
                              Adversarial Counter-Hypothesis Tested
                            </h3>
                            <p className="text-xs leading-relaxed text-slate-700">
                              {finalResult.reasoningDetails.counterHypothesis}
                            </p>
                          </div>
                        </div>

                        {(finalResult.reasoningDetails.mathChecks?.length ||
                          finalResult.reasoningDetails.causalGraph ||
                          finalResult.reasoningDetails.codeAnalysis ||
                          finalResult.reasoningDetails.contradictionsDetected?.length) && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-md p-3.5 tabular-nums">
                            {finalResult.reasoningDetails.mathChecks &&
                              finalResult.reasoningDetails.mathChecks.length > 0 && (
                                <div>
                                  <div className="font-semibold text-slate-700 mb-1">
                                    Math &amp; Calculus Verifier (
                                    {finalResult.reasoningDetails.mathChecks.filter((m) => m.passed).length}/
                                    {finalResult.reasoningDetails.mathChecks.length})
                                  </div>
                                  <ul className="space-y-1 font-mono text-[11px] text-slate-600">
                                    {finalResult.reasoningDetails.mathChecks.slice(0, 3).map((m, idx) => (
                                      <li key={idx} className={m.passed ? 'text-emerald-700' : 'text-red-700'}>
                                        {m.passed ? 'PASS' : 'FAIL'} · {m.detail}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            {finalResult.reasoningDetails.causalGraph && (
                              <div>
                                <div className="font-semibold text-slate-700 mb-1">
                                  Causal DAG Integrity
                                </div>
                                <div className="font-mono text-[11px] text-slate-600">
                                  {finalResult.reasoningDetails.causalGraph.nodes.length} nodes ·{' '}
                                  {finalResult.reasoningDetails.causalGraph.isDag ? 'Acyclic DAG' : 'Cycle Detected'}
                                  {finalResult.reasoningDetails.causalGraph.confounders.length > 0 &&
                                    ` · ${finalResult.reasoningDetails.causalGraph.confounders.length} confounder(s)`}
                                </div>
                              </div>
                            )}
                            {finalResult.reasoningDetails.codeAnalysis && (
                              <div>
                                <div className="font-semibold text-slate-700 mb-1">
                                  Code Complexity Audit
                                </div>
                                <div className="font-mono text-[11px] text-slate-600">
                                  Time {finalResult.reasoningDetails.codeAnalysis.estimatedTimeComplexity} · Space{' '}
                                  {finalResult.reasoningDetails.codeAnalysis.estimatedSpaceComplexity}
                                  {finalResult.reasoningDetails.codeAnalysis.hasRecursion ? ' · Recursive' : ''}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {(finalResult.metaIntelligence || finalResult.collaboration) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-100 pt-4 text-xs">
                        {finalResult.metaIntelligence && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-slate-700">
                                Meta-Intelligence &amp; Strategy
                              </h3>
                              <span className="font-mono text-slate-600 tabular-nums">
                                Quality {Math.round(finalResult.metaIntelligence.qualityScore * 100)}%
                              </span>
                            </div>
                            <div className="font-mono text-slate-600">
                              Strategy: {finalResult.metaIntelligence.selectedStrategy} · Modes:{' '}
                              {finalResult.metaIntelligence.reasoningMethodsSelected.join(', ')}
                            </div>
                            <div className="font-mono text-slate-600 tabular-nums">
                              Model: {finalResult.metaIntelligence.allocatedModel}
                              {finalResult.metaIntelligence.domainReroutedFrom &&
                                ` (domain-routed from ${finalResult.metaIntelligence.domainReroutedFrom})`}
                              {typeof finalResult.metaIntelligence.convergenceDelta === 'number' &&
                                ` · Convergence Δ ${
                                  finalResult.metaIntelligence.convergenceDelta >= 0 ? '+' : ''
                                }${Math.round(finalResult.metaIntelligence.convergenceDelta * 100)}%`}
                            </div>
                            {finalResult.metaIntelligence.knowledgeGapsIdentified.length > 0 && (
                              <div className="text-slate-600">
                                <span className="font-medium text-slate-700">Knowledge Gaps: </span>
                                {finalResult.metaIntelligence.knowledgeGapsIdentified.join('; ')}
                              </div>
                            )}
                          </div>
                        )}

                        {finalResult.collaboration && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-slate-700">
                                Four-Engine Collaboration
                              </h3>
                              <span
                                className={`font-mono font-medium ${
                                  finalResult.collaboration.consensusReached
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {finalResult.collaboration.consensusReached
                                  ? 'Aligned'
                                  : `${finalResult.collaboration.disagreements.length} Disagreement(s)`}
                              </span>
                            </div>
                            <p className="text-slate-600">{finalResult.collaboration.synthesisNote}</p>
                            {finalResult.collaboration.disagreements.length > 0 && (
                              <ul className="space-y-1 text-amber-800">
                                {finalResult.collaboration.disagreements.slice(0, 3).map((d) => (
                                  <li key={d.id}>
                                    • [{d.engines.join(' vs ')} · {d.resolutionStatus}] {d.topic}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {finalResult.groundingSources.length > 0 && (
                      <div className="border-t border-slate-100 pt-4">
                        <h3 className="text-xs font-semibold text-slate-700 mb-2">
                          Verified Web Grounding Sources ({finalResult.groundingSources.length})
                        </h3>
                        <div className="flex flex-wrap gap-3 text-xs">
                          {finalResult.groundingSources
                            .filter((src) => isSafeHttpUrl(src.uri))
                            .map((src, i) => (
                              <a
                                key={`${src.uri}-${i}`}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                              >
                                <span>{src.title}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* GENESIS Oracle Statistical Summary & Verification Epistemics */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-100 pt-4 text-xs">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-slate-700">
                            Verification &amp; Quality Control
                          </h3>
                          <span
                            className={`font-mono font-medium tabular-nums ${
                              finalResult.verification.passed ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {finalResult.verification.logicalConsistency} · {Math.round(finalResult.verification.overallScore * 100)}%
                          </span>
                        </div>
                        <div className="text-slate-600 tabular-nums">
                          Math/Invariant Checks: {finalResult.verification.mathChecksPassed}/
                          {finalResult.verification.mathChecksRun}
                          <span aria-hidden="true"> · </span>
                          Independent Review:{' '}
                          {finalResult.verification.independentReviewUsed ? 'Yes' : 'Deterministic'}
                          {typeof finalResult.verification.epistemicGroundingRatio === 'number' && (
                            <>
                              <span aria-hidden="true"> · </span>
                              Grounding Ratio:{' '}
                              {Math.round(finalResult.verification.epistemicGroundingRatio * 100)}%
                            </>
                          )}
                        </div>
                        {finalResult.verification.issues.length > 0 && (
                          <ul className="space-y-1 text-amber-800">
                            {finalResult.verification.issues.map((issue, idx) => (
                              <li key={idx}>• {issue}</li>
                            ))}
                          </ul>
                        )}
                        {finalResult.verification.epistemicClassification.unknowns.length > 0 && (
                          <div className="text-slate-600">
                            <span className="font-medium text-slate-700">Identified Unknowns: </span>
                            {finalResult.verification.epistemicClassification.unknowns.slice(0, 3).join('; ')}
                          </div>
                        )}
                      </div>

                      {finalResult.oracleDetails?.monteCarlo && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-slate-700">
                              GENESIS Oracle Quantitative Forecast
                            </h3>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {finalResult.oracleDetails.monteCarlo.trials.toLocaleString()} Beta trials
                            </span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 font-mono text-slate-700 tabular-nums">
                            <div>
                              <span className="text-slate-400">Mean: </span>
                              {finalResult.oracleDetails.monteCarlo.meanRiskExposure}
                            </div>
                            <div>
                              <span className="text-slate-400">P50: </span>
                              {finalResult.oracleDetails.monteCarlo.p50}
                            </div>
                            <div>
                              <span className="text-slate-400">P90: </span>
                              {finalResult.oracleDetails.monteCarlo.p90}
                            </div>
                            <div>
                              <span className="text-slate-400">VaR95: </span>
                              {finalResult.oracleDetails.monteCarlo.valueAtRisk95}
                            </div>
                            <div>
                              <span className="text-slate-400">CVaR95: </span>
                              {finalResult.oracleDetails.monteCarlo.conditionalVaR95}
                            </div>
                          </div>
                          {finalResult.oracleDetails.monteCarlo.sensitivityDrivers.length > 0 && (
                            <div className="text-slate-600 tabular-nums">
                              <span className="font-medium text-slate-700">Top Variance Driver: </span>
                              {finalResult.oracleDetails.monteCarlo.sensitivityDrivers[0].outcome} (
                              {Math.round(
                                finalResult.oracleDetails.monteCarlo.sensitivityDrivers[0]
                                  .varianceContribution * 100
                              )}
                              % variance share)
                            </div>
                          )}
                          {finalResult.oracleDetails.timeSeriesTrend && (
                            <div className="space-y-1 font-mono text-slate-600 tabular-nums">
                              <div>
                                Trend: {finalResult.oracleDetails.timeSeriesTrend.direction} (
                                {finalResult.oracleDetails.timeSeriesTrend.momentum}) · slope{' '}
                                {finalResult.oracleDetails.timeSeriesTrend.slope} · R²{' '}
                                {finalResult.oracleDetails.timeSeriesTrend.rSquared}
                                {finalResult.oracleDetails.timeSeriesTrend.anomalies.length > 0 &&
                                  ` · ${finalResult.oracleDetails.timeSeriesTrend.anomalies.length} anomaly(s)`}
                              </div>
                              <div>
                                Horizons:{' '}
                                {finalResult.oracleDetails.timeSeriesTrend.horizonForecasts
                                  .map((h) => `t+${h.step}=${h.estimate}`)
                                  .join(' · ')}
                              </div>
                            </div>
                          )}
                          {finalResult.oracleDetails.bayesianTrace && (
                            <div className="font-mono text-slate-600 tabular-nums">
                              Bayesian Update: prior {finalResult.oracleDetails.bayesianTrace.prior} →
                              posterior {finalResult.oracleDetails.bayesianTrace.posterior} (LR{' '}
                              {finalResult.oracleDetails.bayesianTrace.likelihoodRatioProduct}x)
                            </div>
                          )}
                          {finalResult.oracleDetails.scenarios.length > 0 && (
                            <div className="pt-1 border-t border-slate-100 space-y-1.5">
                              {finalResult.oracleDetails.scenarios.slice(0, 3).map((sc, idx) => (
                                <div key={idx} className="text-slate-600 tabular-nums space-y-0.5">
                                  <div>
                                    <span className="font-medium text-slate-800">
                                      {Math.round(sc.probability * 100)}% ({sc.impact})
                                    </span>
                                    {sc.safetyConfidenceScore !== undefined && (
                                      <span className="ml-1.5 font-mono text-[11px] text-blue-700">
                                        [Safety/Conf {sc.safetyConfidenceScore}/100]
                                      </span>
                                    )}{' '}
                                    — {sc.outcome}
                                    {sc.leadingIndicator && (
                                      <span className="text-slate-500">
                                        {' '}
                                        · Signal: {sc.leadingIndicator}
                                      </span>
                                    )}
                                  </div>
                                  {sc.informingFactors && sc.informingFactors.length > 0 && (
                                    <div className="text-[11px] text-slate-500 pl-2">
                                      Key factors:{' '}
                                      {sc.informingFactors
                                        .map((f) => `${f.factor}: ${f.detail}`)
                                        .join(' · ')}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                          {finalResult.oracleDetails.seasonality?.detected && (
                            <div className="font-mono text-slate-600 tabular-nums">
                              Seasonality ACF: period={finalResult.oracleDetails.seasonality.dominantPeriod} (r=
                              {finalResult.oracleDetails.seasonality.autocorrelationStrength})
                            </div>
                          )}
                          {finalResult.oracleDetails.stressTests &&
                            finalResult.oracleDetails.stressTests.length > 0 && (
                              <div className="font-mono text-slate-600 tabular-nums">
                                Stress Worst-Case ({finalResult.oracleDetails.stressTests[0].name}): VaR95{' '}
                                {finalResult.oracleDetails.stressTests[0].stressedVaR95} (+
                                {finalResult.oracleDetails.stressTests[0].deltaOverBaseline})
                              </div>
                            )}
                          {finalResult.oracleDetails.driftReport && (
                            <div className="font-mono text-slate-500 tabular-nums">
                              Drift Monitor: {finalResult.oracleDetails.driftReport.status} —{' '}
                              {finalResult.oracleDetails.driftReport.note}
                            </div>
                          )}
                          <p className="text-slate-500">{finalResult.oracleDetails.epistemicNote}</p>
                        </div>
                      )}

                      {finalResult.oracleDetails?.matchupSafetyAnalysis && (
                        <div className="border-t border-slate-100 pt-4 space-y-3">
                          {(() => {
                            const msa = finalResult.oracleDetails.matchupSafetyAnalysis;
                            const stanceBadge =
                              msa.recommendedStance === 'safest_conservative_option'
                                ? {
                                    label: 'Safest Conservative Option',
                                    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                                  }
                                : msa.recommendedStance === 'small_hedged_position'
                                  ? {
                                      label: 'Small Hedged Position Only',
                                      cls: 'bg-amber-50 text-amber-800 border-amber-200',
                                    }
                                  : {
                                      label: 'No Bet / Pass Recommended',
                                      cls: 'bg-red-50 text-red-800 border-red-200',
                                    };
                            return (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <h3 className="font-semibold text-slate-800">
                                      Human Matchup &amp; Betting Safety Audit — {msa.matchupTitle}
                                    </h3>
                                    <div className="text-[11px] text-slate-500">{msa.sportOrGame}</div>
                                  </div>
                                  <span
                                    className={`font-mono text-[11px] px-2 py-0.5 rounded border font-medium ${stanceBadge.cls}`}
                                  >
                                    {stanceBadge.label}
                                  </span>
                                </div>

                                {msa.noBetReason ? (
                                  <div className="rounded border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900">
                                    <span className="font-semibold">Pass Discipline: </span>
                                    {msa.noBetReason}
                                  </div>
                                ) : (
                                  msa.safestOption && (
                                    <div className="rounded border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-semibold text-emerald-950">
                                          Safest Option: {msa.safestOption.market} — {msa.safestOption.selection}
                                        </span>
                                        <span className="font-mono text-[11px] text-emerald-800 tabular-nums font-semibold">
                                          Safety/Confidence {msa.safestOption.safetyConfidenceScore}/100 (
                                          {msa.safestOption.confidenceRating}) · Floor{' '}
                                          {Math.round(msa.safestOption.conservativeLowerBound * 100)}%
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap gap-4 font-mono text-[11px] text-emerald-900 tabular-nums">
                                        {msa.safestOption.decimalOdds !== undefined && (
                                          <span>
                                            Odds: {msa.safestOption.decimalOdds}
                                            {msa.safestOption.openingDecimalOdds !== undefined &&
                                              ` (from ${msa.safestOption.openingDecimalOdds}, ${msa.safestOption.oddsMovement ?? 'stable'})`}
                                          </span>
                                        )}
                                        {msa.safestOption.historicalWinRate !== undefined && (
                                          <span>
                                            Hist Win Rate: {Math.round(msa.safestOption.historicalWinRate * 100)}%
                                          </span>
                                        )}
                                        {msa.safestOption.impliedProbability !== undefined && (
                                          <span>
                                            Implied: {Math.round(msa.safestOption.impliedProbability * 100)}%
                                          </span>
                                        )}
                                        {msa.safestOption.expectedValuePct !== undefined && (
                                          <span>
                                            EV: {msa.safestOption.expectedValuePct > 0 ? '+' : ''}
                                            {msa.safestOption.expectedValuePct}%
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-emerald-900">
                                        {msa.safestOption.downsideRiskNote}
                                      </p>
                                      {msa.safestOption.informingFactors.length > 0 && (
                                        <div className="pt-1.5 border-t border-emerald-200/80 space-y-1">
                                          <div className="text-[11px] font-semibold text-emerald-950">
                                            Key Factors Informing Safe Option
                                          </div>
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                            {msa.safestOption.informingFactors.map((factor, fIdx) => (
                                              <div
                                                key={fIdx}
                                                className="rounded bg-white/80 border border-emerald-200/70 px-2 py-1 text-[11px]"
                                              >
                                                <div className="flex items-center justify-between gap-1.5">
                                                  <span className="font-medium text-slate-800">
                                                    {factor.factor}
                                                  </span>
                                                  <span
                                                    className={`font-mono text-[10px] uppercase ${
                                                      factor.impact === 'positive'
                                                        ? 'text-emerald-700'
                                                        : factor.impact === 'negative'
                                                          ? 'text-red-700'
                                                          : 'text-slate-500'
                                                    }`}
                                                  >
                                                    {factor.impact} · {factor.weightPct}%
                                                  </span>
                                                </div>
                                                <div className="text-slate-600 mt-0.5">{factor.detail}</div>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )
                                )}

                                {msa.humanExaminationChecklist.length > 0 && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {msa.humanExaminationChecklist.map((item, idx) => (
                                      <div
                                        key={idx}
                                        className="rounded border border-slate-200 bg-slate-50/70 px-2.5 py-2 space-y-0.5"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-medium text-slate-800 text-[11px]">
                                            {item.factor}
                                          </span>
                                          <span
                                            className={`font-mono text-[10px] uppercase ${
                                              item.status === 'favorable'
                                                ? 'text-emerald-700'
                                                : item.status === 'caution' ||
                                                    item.status === 'missing_live_data'
                                                  ? 'text-amber-700'
                                                  : 'text-slate-500'
                                            }`}
                                          >
                                            {item.status.replace(/_/g, ' ')}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-slate-600">{item.finding}</p>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {msa.evaluatedOptions.length > 0 && (
                                  <div className="overflow-x-auto border border-slate-200 rounded">
                                    <table className="w-full text-left text-[11px] tabular-nums">
                                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                                        <tr>
                                          <th className="py-1.5 px-2.5 font-semibold">Market / Pick</th>
                                          <th className="py-1.5 px-2 font-semibold text-right">Odds / Move</th>
                                          <th className="py-1.5 px-2 font-semibold text-right">Est / Floor</th>
                                          <th className="py-1.5 px-2 font-semibold text-right">EV</th>
                                          <th className="py-1.5 px-2.5 font-semibold text-right">Safety / Conf</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                                        {msa.evaluatedOptions.map((opt, idx) => (
                                          <tr key={idx} className={idx === 0 ? 'bg-emerald-50/40' : ''}>
                                            <td className="py-1.5 px-2.5 font-sans">
                                              <div>
                                                <span className="font-medium text-slate-900">{opt.market}:</span>{' '}
                                                <span className="text-slate-700">{opt.selection}</span>
                                              </div>
                                              {opt.informingFactors.length > 0 && (
                                                <div className="text-[10px] text-slate-500 mt-0.5">
                                                  {opt.informingFactors
                                                    .slice(0, 2)
                                                    .map((f) => `${f.factor} (${f.impact})`)
                                                    .join(' · ')}
                                                </div>
                                              )}
                                            </td>
                                            <td className="py-1.5 px-2 text-right">
                                              {opt.decimalOdds ?? '—'}
                                              {opt.oddsMovement ? ` (${opt.oddsMovement})` : ''}
                                            </td>
                                            <td className="py-1.5 px-2 text-right">
                                              {Math.round(opt.estimatedProbability * 100)}% /{' '}
                                              {Math.round(opt.conservativeLowerBound * 100)}%
                                            </td>
                                            <td className="py-1.5 px-2 text-right">
                                              {opt.expectedValuePct !== undefined
                                                ? `${opt.expectedValuePct > 0 ? '+' : ''}${opt.expectedValuePct}%`
                                                : '—'}
                                            </td>
                                            <td className="py-1.5 px-2.5 text-right font-semibold text-slate-900">
                                              {opt.safetyConfidenceScore} ({opt.confidenceRating})
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}

                                {msa.missingLiveDataWarnings.length > 0 && (
                                  <div className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200 rounded px-2.5 py-2">
                                    <span className="font-semibold">Live Data Check: </span>
                                    {msa.missingLiveDataWarnings.join(' · ')}
                                  </div>
                                )}

                                <p className="text-[11px] text-slate-500">{msa.uncertaintyDisclaimer}</p>
                              </>
                            );
                          })()}
                        </div>
                      )}
                    </div>

                    {(finalResult.researchDetails ||
                      finalResult.decisionDetails ||
                      finalResult.securitySummary ||
                      finalResult.multimodalSummary) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-100 pt-4 text-xs">
                        {finalResult.researchDetails && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-slate-700">
                                Knowledge &amp; Research Synthesis
                              </h3>
                              <span className="font-mono text-slate-500 tabular-nums">
                                Avg Credibility {Math.round(finalResult.researchDetails.averageCredibility * 100)}%
                              </span>
                            </div>
                            <p className="text-slate-600">{finalResult.researchDetails.summary}</p>
                            {finalResult.researchDetails.citations.length > 0 && (
                              <ul className="space-y-1 text-slate-600">
                                {finalResult.researchDetails.citations.slice(0, 3).map((c) => (
                                  <li key={c.id} className="truncate">
                                    <span className="font-mono text-slate-500">
                                      [{c.sourceType} · {Math.round(c.credibilityScore * 100)}% · {c.freshness}]
                                    </span>{' '}
                                    {c.uri && isSafeHttpUrl(c.uri) ? (
                                      <a
                                        href={c.uri}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-600 hover:underline"
                                      >
                                        {c.title}
                                      </a>
                                    ) : (
                                      <span className="text-slate-800">{c.title}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {finalResult.researchDetails.contradictions.length > 0 && (
                              <div className="text-amber-800">
                                <span className="font-semibold">Contradictions Flagged: </span>
                                {finalResult.researchDetails.contradictions.join('; ')}
                              </div>
                            )}
                          </div>
                        )}

                        {finalResult.decisionDetails && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-slate-700">
                                Strategic Decision Analysis (MCDA)
                              </h3>
                              <span className="font-mono text-blue-700 font-medium tabular-nums">
                                Margin +{finalResult.decisionDetails.scoreMarginOverRunnerUp.toFixed(3)}
                              </span>
                            </div>
                            <div className="text-slate-800">
                              <span className="font-medium">Recommended: </span>
                              {finalResult.decisionDetails.recommendedOptionLabel}
                            </div>
                            <ul className="space-y-1 font-mono text-slate-600 tabular-nums">
                              {finalResult.decisionDetails.rankedOptions.slice(0, 3).map((opt) => (
                                <li key={opt.id}>
                                  #{opt.rank} {opt.label} · score {opt.riskAdjustedScore}
                                  {opt.paretoOptimal ? ' · Pareto' : ''}
                                  {opt.reversibility ? ` · ${opt.reversibility}` : ''}
                                  {opt.feasible === false ? ' · INFEASIBLE' : ''}
                                </li>
                              ))}
                            </ul>
                            <p className="text-slate-500">{finalResult.decisionDetails.sensitivityNote}</p>
                            {finalResult.decisionDetails.gameTheory && (
                              <p className="font-mono text-[11px] text-slate-600">
                                Game Theory: {finalResult.decisionDetails.gameTheory.note}
                                {finalResult.decisionDetails.evpi !== undefined &&
                                  ` · EVPI ${finalResult.decisionDetails.evpi}`}
                              </p>
                            )}
                            {finalResult.decisionDetails.executionGate && (
                              <div className="font-mono text-[11px] text-slate-700">
                                Gate: {finalResult.decisionDetails.executionGate}
                              </div>
                            )}
                          </div>
                        )}

                        {finalResult.securitySummary && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-slate-700">Security Pre-Screen</h3>
                              <span
                                className={`font-mono font-medium ${
                                  finalResult.securitySummary.passed ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {finalResult.securitySummary.passed ? 'Passed' : 'Blocked'} · risk{' '}
                                {finalResult.securitySummary.riskLevel}
                              </span>
                            </div>
                            <div className="text-slate-600 tabular-nums">
                              Role: {finalResult.securitySummary.role} · Scopes:{' '}
                              {finalResult.securitySummary.effectivePermissions.length}
                              {finalResult.securitySummary.secretRedactions.length > 0 &&
                                ` · ${finalResult.securitySummary.secretRedactions.length} secret(s) redacted`}
                            </div>
                            {finalResult.securitySummary.blockedReasons.length > 0 && (
                              <div className="text-red-700">
                                {finalResult.securitySummary.blockedReasons.join('; ')}
                              </div>
                            )}
                          </div>
                        )}

                        {finalResult.multimodalSummary && finalResult.multimodalSummary.totalAttachments > 0 && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold text-slate-700">Multimodal Inspector</h3>
                              <span className="font-mono text-slate-500 tabular-nums">
                                {finalResult.multimodalSummary.modalitiesDetected.join(', ')}
                              </span>
                            </div>
                            <ul className="space-y-1 text-slate-600">
                              {finalResult.multimodalSummary.items.map((item, i) => (
                                <li key={`${item.name}-${i}`}>
                                  <span className="font-mono text-slate-800">{item.name}</span> ({item.detectedFormat}) —{' '}
                                  {item.summary}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {finalResult.humanSocialDetails && (
                      <div className="border-t border-slate-100 pt-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-semibold text-slate-700">
                            Human Behavior &amp; Social Intelligence (Engine 14)
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-600">
                            <span>Need: {finalResult.humanSocialDetails.supportNeed}</span>
                            <span aria-hidden="true">·</span>
                            <span>Style: {finalResult.humanSocialDetails.recommendedStyle}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Tone: {finalResult.humanSocialDetails.emotionCues.primaryTone} (
                              {finalResult.humanSocialDetails.emotionCues.valence}, irony{' '}
                              {finalResult.humanSocialDetails.emotionCues.ironyOrSarcasmLikelihood})
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                finalResult.humanSocialDetails.privacyRetentionRespected
                                  ? 'text-emerald-700 font-medium'
                                  : 'text-amber-700 font-medium'
                              }
                            >
                              {finalResult.humanSocialDetails.privacyRetentionRespected
                                ? 'Privacy Honored'
                                : 'Opt-Out Active'}
                            </span>
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 text-slate-700">
                          <span className="font-semibold text-slate-900">AI Identity Transparency: </span>
                          {finalResult.humanSocialDetails.identityDisclosureStatement}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="border border-slate-200 rounded-md p-3.5 space-y-2">
                            <div className="font-semibold text-slate-800">
                              Emotion Cues &amp; Social Context ({finalResult.humanSocialDetails.socialDynamics.setting})
                            </div>
                            {finalResult.humanSocialDetails.emotionCues.evidenceQuotes.length > 0 && (
                              <div className="text-slate-600">
                                <span className="font-medium text-slate-700">Evidence Quotes: </span>
                                {finalResult.humanSocialDetails.emotionCues.evidenceQuotes.join(' | ')}
                              </div>
                            )}
                            {finalResult.humanSocialDetails.socialDynamics.recommendedDeescalationOrFraming.length > 0 && (
                              <ul className="space-y-1 text-slate-600">
                                {finalResult.humanSocialDetails.socialDynamics.recommendedDeescalationOrFraming
                                  .slice(0, 3)
                                  .map((item, idx) => (
                                    <li key={idx}>• {item}</li>
                                  ))}
                              </ul>
                            )}
                            <p className="text-[11px] text-slate-500">
                              {finalResult.humanSocialDetails.emotionCues.interpretationCaveat}
                            </p>
                          </div>

                          <div className="border border-slate-200 rounded-md p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-800">
                                Behavioral &amp; Bias Analysis
                              </span>
                              <span className="font-mono text-[11px] text-emerald-700">
                                clinicalDiagnosis: false
                              </span>
                            </div>
                            <div className="text-slate-600">
                              <span className="font-medium text-slate-700">Observations: </span>
                              {finalResult.humanSocialDetails.behavioralAnalysis.observations.join('; ')}
                            </div>
                            <div className="text-slate-600">
                              <span className="font-medium text-slate-700">Assumptions: </span>
                              {finalResult.humanSocialDetails.behavioralAnalysis.assumptions.join('; ')}
                            </div>
                            <div className="text-slate-600">
                              <span className="font-medium text-slate-700">Alternative Explanations: </span>
                              {finalResult.humanSocialDetails.behavioralAnalysis.alternativeExplanations.join('; ')}
                            </div>
                          </div>
                        </div>

                        {finalResult.humanSocialDetails.socialEngineeringRiskSignals.length > 0 && (
                          <div className="border border-red-200 bg-red-50 rounded-md px-3.5 py-2.5 text-red-800">
                            <span className="font-semibold">Social Engineering Pretext Alert: </span>
                            {finalResult.humanSocialDetails.socialEngineeringRiskSignals.join(' · ')}
                          </div>
                        )}

                        {finalResult.humanSocialDetails.cyberIncidentCommsGuidance && (
                          <div className="border border-blue-200 bg-blue-50/60 rounded-md px-3.5 py-2.5 text-slate-700 space-y-1">
                            <div>
                              <span className="font-semibold text-slate-900">
                                Incident Comms Guidance ({finalResult.humanSocialDetails.cyberIncidentCommsGuidance.audience}):{' '}
                              </span>
                              {finalResult.humanSocialDetails.cyberIncidentCommsGuidance.recommendedFraming}
                            </div>
                            {finalResult.humanSocialDetails.cyberIncidentCommsGuidance.phishingAwarenessTip && (
                              <div className="text-[11px] text-slate-600">
                                Awareness Tip: {finalResult.humanSocialDetails.cyberIncidentCommsGuidance.phishingAwarenessTip}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="text-[11px] text-slate-500 space-y-0.5">
                          <div>{finalResult.humanSocialDetails.multimodalCueStatus.note}</div>
                          {finalResult.humanSocialDetails.boundariesEnforced.length > 0 && (
                            <div>
                              Boundaries Enforced: {finalResult.humanSocialDetails.boundariesEnforced.join('; ')}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {finalResult.cyberDetails && (
                      <div className="border-t border-slate-100 pt-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-semibold text-slate-700">
                            Cyber Fortress X — Defense &amp; Intelligence Assessment
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-600">
                            <span>Sector: {finalResult.cyberDetails.sector}</span>
                            <span aria-hidden="true">·</span>
                            <span>Scope: {finalResult.cyberDetails.scopeStatus}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                finalResult.cyberDetails.riskLevel === 'critical' ||
                                finalResult.cyberDetails.riskLevel === 'high'
                                  ? 'text-red-700 font-semibold'
                                  : finalResult.cyberDetails.riskLevel === 'medium'
                                    ? 'text-amber-700 font-semibold'
                                    : 'text-emerald-700 font-semibold'
                              }
                            >
                              Risk {finalResult.cyberDetails.riskLevel} ({finalResult.cyberDetails.overallRiskScore}/100)
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>PQC {finalResult.cyberDetails.cryptoAudit.pqcReadinessScore}/100</span>
                            {finalResult.cyberDetails.zeroTrustPosture && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Zero-Trust {finalResult.cyberDetails.zeroTrustPosture.score}/100</span>
                              </>
                            )}
                          </div>
                        </div>

                        {finalResult.cyberDetails.governanceNotice.includes('EmergencyStop=true') && (
                          <div className="border border-red-200 bg-red-50 rounded-md px-3 py-2 text-red-800 font-medium">
                            Emergency Stop Active: containment SOAR playbooks blocked until authorized reset.
                          </div>
                        )}

                        {finalResult.cyberDetails.findings.length > 0 ? (
                          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                            {finalResult.cyberDetails.findings.slice(0, 5).map((finding) => (
                              <li key={finding.id} className="px-3.5 py-2.5 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-medium text-slate-900">{finding.title}</span>
                                  <span className="font-mono tabular-nums text-slate-500">
                                    {finding.severity} · CVSS {finding.cvssEstimate.toFixed(1)}
                                    {finding.cweId ? ` · ${finding.cweId}` : ''}
                                    {finding.cveId ? ` · ${finding.cveId}` : ''}
                                  </span>
                                </div>
                                <p className="text-slate-600">{finding.remediation}</p>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-slate-600">No static vulnerabilities or SOC alerts flagged for this task.</p>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {finalResult.cyberDetails.sbomSummary &&
                            finalResult.cyberDetails.sbomSummary.totalDependencies > 0 && (
                              <div className="border border-slate-200 rounded-md p-3 space-y-1">
                                <div className="font-semibold text-slate-800">
                                  SBOM &amp; Supply Chain ({finalResult.cyberDetails.sbomSummary.totalDependencies} deps)
                                </div>
                                <div className="font-mono text-slate-600 tabular-nums">
                                  Vulnerable: {finalResult.cyberDetails.sbomSummary.vulnerableDependencies.length} · Unpinned:{' '}
                                  {finalResult.cyberDetails.sbomSummary.unpinnedCount}
                                </div>
                              </div>
                            )}

                          {finalResult.cyberDetails.attackPathGraph &&
                            finalResult.cyberDetails.attackPathGraph.highestRiskPath.length > 0 && (
                              <div className="border border-slate-200 rounded-md p-3 space-y-1">
                                <div className="font-semibold text-slate-800">Attack-Path Choke Analysis</div>
                                <div className="font-mono text-[11px] text-slate-700">
                                  {finalResult.cyberDetails.attackPathGraph.highestRiskPath.join(' → ')}
                                </div>
                                {finalResult.cyberDetails.attackPathGraph.chokePointMitigations[0] && (
                                  <div className="text-slate-600">
                                    Mitigation: {finalResult.cyberDetails.attackPathGraph.chokePointMitigations[0]}
                                  </div>
                                )}
                              </div>
                            )}
                        </div>

                        {finalResult.cyberDetails.soarPlaybooks &&
                          finalResult.cyberDetails.soarPlaybooks.length > 0 && (
                            <div className="border border-slate-200 rounded-md p-3 space-y-1">
                              <div className="font-semibold text-slate-800">
                                Approval-Gated SOAR Playbooks ({finalResult.cyberDetails.soarPlaybooks.length})
                              </div>
                              <ul className="space-y-1 font-mono text-[11px] text-slate-600">
                                {finalResult.cyberDetails.soarPlaybooks.slice(0, 3).map((pb) => (
                                  <li key={pb.id}>
                                    • {pb.playbookName} [{pb.status}] → {pb.triggerFindingTitle}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                        {finalResult.cyberDetails.humanIncidentBrief && (
                          <div className="border border-slate-200 bg-slate-50 rounded-md p-3 space-y-1">
                            <div className="font-semibold text-slate-800">Human-Centered Incident Brief</div>
                            <p className="text-slate-700">{finalResult.cyberDetails.humanIncidentBrief}</p>
                          </div>
                        )}

                        {finalResult.cyberDetails.socAlerts.length > 0 && (
                          <div className="text-amber-800 tabular-nums">
                            SOC Alerts Correlated:{' '}
                            {finalResult.cyberDetails.socAlerts
                              .map(
                                (a) =>
                                  `${a.ruleId} (${a.severity}${
                                    a.isBehavioralIndicatorOnly ? ', behavioral indicator only' : ''
                                  })`
                              )
                              .join(', ')}
                          </div>
                        )}

                        <p className="text-[11px] text-slate-500">
                          {finalResult.cyberDetails.certificationDisclaimer}
                        </p>
                      </div>
                    )}

                    {finalResult.phoenixRecoveryDetails && (
                      <div className="border-t border-slate-100 pt-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-semibold text-slate-700">
                            Phoenix Recovery Engine (Engine 15) — Account Recovery &amp; Identity Protection
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-600">
                            <span>Category: {finalResult.phoenixRecoveryDetails.categoryDetected}</span>
                            <span aria-hidden="true">·</span>
                            <span>Scenario: {finalResult.phoenixRecoveryDetails.scenarioDetected}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Provider: {finalResult.phoenixRecoveryDetails.providerProfile.providerName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">
                              Guidance Only (Provider Controls Final Decision)
                            </span>
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 text-slate-700">
                          {finalResult.phoenixRecoveryDetails.guidanceOnlyDisclaimer}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="border border-slate-200 rounded-md p-3 space-y-1.5">
                            <div className="font-semibold text-slate-800">
                              Remaining Recovery Paths ({finalResult.phoenixRecoveryDetails.availableMethods.length})
                            </div>
                            <ul className="space-y-1 text-slate-600">
                              {finalResult.phoenixRecoveryDetails.remainingRecoveryMethods.slice(0, 4).map((m, idx) => (
                                <li key={idx}>• {m}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="border border-slate-200 rounded-md p-3 space-y-1.5">
                            <div className="font-semibold text-slate-800">
                              Outstanding Official Steps ({finalResult.phoenixRecoveryDetails.outstandingSteps.length})
                            </div>
                            <ul className="space-y-1 text-slate-600">
                              {finalResult.phoenixRecoveryDetails.outstandingSteps.slice(0, 4).map((s) => (
                                <li key={s.id}>
                                  • Step {s.order}: {s.title}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {finalResult.phoenixRecoveryDetails.securityWarnings.length > 0 && (
                          <div className="border border-amber-200 bg-amber-50 rounded-md px-3.5 py-2.5 text-amber-900">
                            <span className="font-semibold">Safety &amp; Anti-Pretext Warnings: </span>
                            {finalResult.phoenixRecoveryDetails.securityWarnings.join(' · ')}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>
                            Encrypted at rest (AES-256-GCM) · Plaintext passwords/OTPs rejected · Breach feed:{' '}
                            {finalResult.phoenixRecoveryDetails.exposureCheck.breachFeedStatus}
                          </span>
                          {isSafeHttpUrl(finalResult.phoenixRecoveryDetails.providerProfile.officialRecoveryUrl) && (
                            <a
                              href={finalResult.phoenixRecoveryDetails.providerProfile.officialRecoveryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline font-medium"
                            >
                              Official Provider Portal →
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {pendingApprovals.length > 0 && (
                <div className="bg-white border border-amber-300 rounded-lg p-5 space-y-3">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-amber-900">
                      Consequential Action Approvals Required ({pendingApprovals.length})
                    </h2>
                    <p className="text-xs text-amber-700 mt-0.5">
                      These actions require explicit human authorization before execution.
                    </p>
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                    {pendingApprovals.map((req) => (
                      <div
                        key={req.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-slate-900">
                            {req.toolName} ({req.id})
                          </div>
                          <div className="text-slate-600 mt-0.5">{req.reason}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onResolveApproval(req.id, 'approve')}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer whitespace-nowrap"
                          >
                            Approve &amp; Execute
                          </button>
                          <button
                            type="button"
                            onClick={() => onResolveApproval(req.id, 'reject')}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Honest Capability & Boundary Audit */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Capability &amp; Execution Boundary Audit
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Separates operations actually executed from unregistered external tools and missing
                    permissions. Nothing is claimed complete unless it ran.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="border border-slate-200 rounded-md p-3.5 space-y-1.5">
                    <div className="font-semibold text-emerald-700">
                      Direct Executed ({finalResult.capabilityAudit.directExecuted.length})
                    </div>
                    {finalResult.capabilityAudit.directExecuted.length === 0 ? (
                      <p className="text-slate-500">None</p>
                    ) : (
                      <ul className="space-y-1 text-slate-700 font-mono">
                        {finalResult.capabilityAudit.directExecuted.map((item) => (
                          <li key={item} className="truncate">{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-md p-3.5 space-y-1.5">
                    <div className="font-semibold text-amber-700">
                      External Tools Required ({finalResult.capabilityAudit.externalToolsRequired.length})
                    </div>
                    {finalResult.capabilityAudit.externalToolsRequired.length === 0 ? (
                      <p className="text-slate-500">No missing external tools</p>
                    ) : (
                      <ul className="space-y-1.5 text-slate-700">
                        {finalResult.capabilityAudit.externalToolsRequired.map((item, i) => (
                          <li key={`${item.name}-${i}`}>
                            <span className="font-mono font-medium">{item.name}</span>: {item.reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-md p-3.5 space-y-1.5">
                    <div className="font-semibold text-red-700">
                      Permissions Required ({finalResult.capabilityAudit.permissionsRequired.length})
                    </div>
                    {finalResult.capabilityAudit.permissionsRequired.length === 0 ? (
                      <p className="text-slate-500">All required scopes granted</p>
                    ) : (
                      <ul className="space-y-1.5 text-slate-700">
                        {finalResult.capabilityAudit.permissionsRequired.map((item, i) => (
                          <li key={`${item.capability}-${i}`}>
                            <span className="font-mono font-medium">{item.permission}</span> ({item.capability})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Dynamically Synthesized Workflow Steps */}
                {finalResult.workflow.steps.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-semibold text-slate-700 mb-2">
                      Synthesized Dynamic Workflow ({finalResult.workflow.steps.length} steps)
                    </h3>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                      {finalResult.workflow.steps.map((step) => (
                        <div
                          key={step.id}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-slate-400">{step.id}</span>
                              <span className="font-semibold text-slate-900">{step.title}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="text-slate-500">{step.domain}</span>
                              {step.toolName && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300">·</span>
                                  <span className="font-mono text-slate-600">{step.toolName}</span>
                                </>
                              )}
                            </div>
                            <p className="text-slate-600 mt-0.5">{step.objective}</p>
                            {step.error && <p className="text-amber-700 mt-0.5">{step.error}</p>}
                          </div>
                          <span
                            className={`font-mono shrink-0 ${
                              step.status === 'executed'
                                ? 'text-emerald-700 font-medium'
                                : step.status === 'blocked_permission'
                                  ? 'text-red-600 font-medium'
                                  : 'text-amber-700 font-medium'
                            }`}
                          >
                            {step.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Submodule Execution Trace */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Submodule Execution Trace
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedModule
                    ? `Filtered to "${selectedModule}" submodule`
                    : activeModule
                      ? `Executing ${activeModule}...`
                      : `${visibleTrace.length} stage execution(s) recorded`}
                </p>
              </div>
              {selectedModule && (
                <button
                  type="button"
                  onClick={onClearFilter}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Show All Stages
                </button>
              )}
            </div>

            {visibleTrace.length === 0 && isRunning ? (
              <div className="p-6 text-sm text-slate-500">
                Initializing cognitive pipeline and dispatching to {activeModule ?? 'first submodule'}...
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleTrace.map((step, idx) => {
                  const key = `${step.module}-${step.cycle ?? 1}-${idx}`;
                  const isExpanded = Boolean(expandedModules[key]);
                  return (
                    <div key={key} className="px-6 py-4">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedModules((prev) => ({
                            ...prev,
                            [key]: !prev[key],
                          }))
                        }
                        className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-sm">
                              <span className="font-semibold capitalize text-slate-900">
                                {step.module}
                              </span>
                              {step.cycle && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300">
                                    ·
                                  </span>
                                  <span className="font-mono text-xs text-slate-500">
                                    Cycle {step.cycle}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span
                                className={`text-xs font-medium ${
                                  step.status === 'completed'
                                    ? 'text-emerald-700'
                                    : step.status === 'error'
                                      ? 'text-red-600'
                                      : 'text-amber-700'
                                }`}
                              >
                                {step.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5 truncate">{step.summary}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                          {step.confidence !== undefined && (
                            <span>conf {Math.round(step.confidence * 100)}%</span>
                          )}
                          <span>{step.durationMs}ms</span>
                        </div>
                      </button>

                      {isExpanded && (
                        <pre className="mt-3 ml-7 p-3.5 rounded-md bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 overflow-x-auto">
                          {JSON.stringify(step.data, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
