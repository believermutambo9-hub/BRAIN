import { useState } from 'react';
import {
  Check,
  Download,
  History,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ActionToolSummary,
  AdaptiveLearningOutput,
  ApprovalRequest,
  AuditLogEntry,
  BenchmarkReport,
  CyberAssessmentReport,
  CyberGovernanceState,
  CyberOverviewResponse,
  CyberSector,
  CyberSeverity,
  EvolutionRecord,
  EvolutionSnapshot,
  FeedbackRecord,
  ForecastRecord,
  HumanPrivacySettings,
  HumanSocialQualityMetrics,
  HumanUserProfile,
  InteractionStyle,
  IocKind,
  LearningProposal,
  LearningScope,
  MemoryCategory,
  MemoryRecord,
  OracleCalibrationStats,
  PurpleTeamExerciseResult,
  QuantitativeOracleResponse,
  SbomDependencyInput,
  YaraRuleSpec,
} from '../lib/brainClient.ts';
import { OracleAccuracyTrendChart } from './OracleAccuracyTrendChart.tsx';
import { OracleCalibrationChart } from './OracleCalibrationChart.tsx';
import { OracleModelComparisonView } from './OracleModelComparisonView.tsx';

const MEMORY_CATEGORIES: Array<{ value: MemoryCategory; label: string }> = [
  { value: 'semantic', label: 'Semantic' },
  { value: 'episodic', label: 'Episodic' },
  { value: 'procedural', label: 'Procedural' },
  { value: 'working', label: 'Working' },
  { value: 'short_term', label: 'Short-Term' },
  { value: 'long_term', label: 'Long-Term' },
  { value: 'project', label: 'Project' },
  { value: 'task_history', label: 'Task History' },
  { value: 'preference', label: 'Preference' },
  { value: 'knowledge', label: 'Knowledge' },
];

interface MemoryEvolutionViewProps {
  memories: MemoryRecord[];
  evolutionRules: EvolutionRecord[];
  snapshots: EvolutionSnapshot[];
  lastBenchmark: BenchmarkReport | null;
  pendingApprovals: ApprovalRequest[];
  auditLogs: AuditLogEntry[];
  tools: ActionToolSummary[];
  forecasts: ForecastRecord[];
  calibration: OracleCalibrationStats | null;
  learningProposals: LearningProposal[];
  learningFeedback: FeedbackRecord[];
  learningSummary: AdaptiveLearningOutput | null;
  cyberOverview: CyberOverviewResponse | null;
  humanProfile: HumanUserProfile | null;
  humanQuality: HumanSocialQualityMetrics | null;
  onAddMemory: (input: {
    content: string;
    category: MemoryCategory;
    tags: string[];
    importance: number;
    ttlHours?: number;
  }) => Promise<void>;
  onPruneMemories: () => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
  onCreateSnapshot: (note?: string) => Promise<void>;
  onRollbackSnapshot: (snapshotId: string) => Promise<void>;
  onRunBenchmarks: () => Promise<BenchmarkReport>;
  onResolveApproval: (id: string, decision: 'approve' | 'reject') => Promise<void>;
  onResolveForecast: (id: string, actualOccurred: boolean) => Promise<void>;
  onRunQuantitativeOracle: (input: {
    scenarios: Array<{
      outcome: string;
      probability: number;
      impact: 'low' | 'medium' | 'high';
      mitigation: string;
    }>;
    numericSeries?: number[];
    priorProbability?: number;
    evidenceSignals?: Array<{
      label: string;
      likelihoodGivenTrue: number;
      likelihoodGivenFalse: number;
    }>;
    trials?: number;
    recordStatement?: string;
  }) => Promise<QuantitativeOracleResponse>;
  onRegisterTool: (input: { name: string; description: string }) => Promise<void>;
  onSubmitLearningFeedback: (input: {
    scope: LearningScope;
    rating: number;
    helpful: boolean;
    comment: string;
  }) => Promise<void>;
  onReviewLearningProposal: (id: string, decision: 'approve' | 'reject') => Promise<void>;
  onRunCyberAssessment: (input: {
    text?: string;
    code?: string;
    target?: string;
    sector?: CyberSector;
    requestIntrusive?: boolean;
    dependencies?: SbomDependencyInput[];
  }) => Promise<CyberAssessmentReport>;
  onRegisterCyberScope: (input: {
    target: string;
    sector: CyberSector;
    environment: 'lab' | 'staging' | 'production';
    authorizedBy: string;
    ticketRef: string;
    allowIntrusive: boolean;
  }) => Promise<void>;
  onRegisterCyberIoc: (input: {
    kind: IocKind;
    value: string;
    threatActor?: string;
    severity?: CyberSeverity;
    tlp?: 'CLEAR' | 'GREEN' | 'AMBER' | 'RED';
  }) => Promise<void>;
  onRunCyberPurpleTeam: (input: {
    target: string;
    sector?: CyberSector;
  }) => Promise<PurpleTeamExerciseResult>;
  onRegisterCyberYaraRule: (input: {
    name: string;
    description: string;
    severity?: CyberSeverity;
    patterns: string[];
    minMatches?: number;
  }) => Promise<YaraRuleSpec>;
  onSetCyberEmergencyStop: (input: {
    enabled: boolean;
    reason?: string;
  }) => Promise<CyberGovernanceState>;
  onUpdateHumanProfile: (input: {
    preferredStyle?: InteractionStyle;
    preferredDirectness?: 'concise' | 'balanced' | 'detailed';
    preferredHumor?: 'none' | 'light' | 'witty';
    privacy?: Partial<HumanPrivacySettings>;
  }) => Promise<void>;
  onDeleteHumanProfile: () => Promise<void>;
  onRecordHumanFeedback: (input: {
    empathyAppropriateness: number;
    clarityScore: number;
    trustAlignment: number;
    toneMatch: number;
    boundaryPrevented?: boolean;
  }) => Promise<void>;
  onResetAll: () => Promise<void>;
}

const CYBER_SECTORS: Array<{ value: CyberSector; label: string }> = [
  { value: 'enterprise', label: 'Enterprise' },
  { value: 'cloud', label: 'Cloud Infrastructure' },
  { value: 'government', label: 'Government' },
  { value: 'banking_finance', label: 'Banking & Finance' },
  { value: 'telecom', label: 'Telecom' },
  { value: 'energy_utilities', label: 'Energy & Utilities' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'transportation', label: 'Transportation' },
  { value: 'ics_ot', label: 'ICS / OT Critical Infra' },
];

export function MemoryEvolutionView({
  memories,
  evolutionRules,
  snapshots,
  lastBenchmark,
  pendingApprovals,
  auditLogs,
  tools,
  forecasts,
  calibration,
  learningProposals,
  learningFeedback,
  learningSummary,
  cyberOverview,
  humanProfile,
  humanQuality,
  onAddMemory,
  onPruneMemories,
  onDeleteMemory,
  onDeleteRule,
  onCreateSnapshot,
  onRollbackSnapshot,
  onRunBenchmarks,
  onResolveApproval,
  onResolveForecast,
  onRunQuantitativeOracle,
  onRegisterTool,
  onSubmitLearningFeedback,
  onReviewLearningProposal,
  onRunCyberAssessment,
  onRegisterCyberScope,
  onRegisterCyberIoc,
  onRunCyberPurpleTeam,
  onRegisterCyberYaraRule,
  onSetCyberEmergencyStop,
  onUpdateHumanProfile,
  onDeleteHumanProfile,
  onRecordHumanFeedback,
  onResetAll,
}: MemoryEvolutionViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MemoryCategory>('all');
  const [memContent, setMemContent] = useState('');
  const [memCategory, setMemCategory] = useState<MemoryCategory>('semantic');
  const [memTags, setMemTags] = useState('architecture, postgres');
  const [memImportance, setMemImportance] = useState(0.85);
  const [toolName, setToolName] = useState('');
  const [toolDescription, setToolDescription] = useState('');
  const [snapshotNote, setSnapshotNote] = useState('');
  const [learnScope, setLearnScope] = useState<LearningScope>('user_preference');
  const [learnRating, setLearnRating] = useState(5);
  const [learnHelpful, setLearnHelpful] = useState(true);
  const [learnComment, setLearnComment] = useState('');
  const [learnFeedbackError, setLearnFeedbackError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // GENESIS Oracle Quantitative Simulator state
  const [simOutcome, setSimOutcome] = useState('Database connection pool saturates during peak traffic');
  const [simProbability, setSimProbability] = useState(0.42);
  const [simImpact, setSimImpact] = useState<'low' | 'medium' | 'high'>('high');
  const [simSeriesText, setSimSeriesText] = useState('120, 138, 155, 290, 198, 224');
  const [simPrior, setSimPrior] = useState(0.35);
  const [simLikelihoodTrue, setSimLikelihoodTrue] = useState(0.85);
  const [simLikelihoodFalse, setSimLikelihoodFalse] = useState(0.18);
  const [simRecordStatement, setSimRecordStatement] = useState('');
  const [simResult, setSimResult] = useState<QuantitativeOracleResponse | null>(null);
  const [oracleSubView, setOracleSubView] = useState<'calibration' | 'comparison'>('calibration');

  // Engine 13 Cyber Fortress X state
  const [cyberSector, setCyberSector] = useState<CyberSector>('banking_finance');
  const [cyberTarget, setCyberTarget] = useState('staging-core-api.internal');
  const [cyberCode, setCyberCode] = useState(
    'const hash = crypto.createHash("md5").update(token).digest("hex");\nconst query = `SELECT * FROM users WHERE id = ${req.params.id}`;'
  );
  const [cyberReport, setCyberReport] = useState<CyberAssessmentReport | null>(null);
  const [purpleTeamResult, setPurpleTeamResult] = useState<PurpleTeamExerciseResult | null>(null);
  const [yaraName, setYaraName] = useState('');
  const [yaraDesc, setYaraDesc] = useState('');
  const [yaraStrings, setYaraStrings] = useState('');
  const [yaraSeverity, setYaraSeverity] = useState<CyberSeverity>('high');
  const [scopeTarget, setScopeTarget] = useState('');
  const [scopeSector, setScopeSector] = useState<CyberSector>('enterprise');
  const [scopeAuthBy, setScopeAuthBy] = useState('');
  const [scopeTicket, setScopeTicket] = useState('');
  const [scopeIntrusive, setScopeIntrusive] = useState(false);
  const [iocKind, setIocKind] = useState<IocKind>('ipv4');
  const [iocValue, setIocValue] = useState('');
  const [iocActor, setIocActor] = useState('');
  const [iocSeverity, setIocSeverity] = useState<CyberSeverity>('high');

  // Engine 14 Human Social quality rating state
  const [humanFeedbackScore, setHumanFeedbackScore] = useState(0.9);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredMemories = memories.filter((m) => {
    const matchesCategory = categoryFilter === 'all' || m.category === categoryFilter;
    const matchesQuery =
      !normalizedQuery ||
      m.content.toLowerCase().includes(normalizedQuery) ||
      m.category.toLowerCase().includes(normalizedQuery) ||
      (m.source ?? '').toLowerCase().includes(normalizedQuery) ||
      m.tags.some((t) => t.toLowerCase().includes(normalizedQuery));
    return matchesCategory && matchesQuery;
  });

  const filteredRules = evolutionRules.filter(
    (r) =>
      !normalizedQuery ||
      r.rule.toLowerCase().includes(normalizedQuery) ||
      r.domain.toLowerCase().includes(normalizedQuery)
  );

  const handleAddMemorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!memContent.trim()) return;
    try {
      await onAddMemory({
        content: memContent.trim(),
        category: memCategory,
        tags: memTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        importance: memImportance,
      });
      setMemContent('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to store memory.');
    }
  };

  const handleAddToolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!toolName.trim() || !toolDescription.trim()) return;
    try {
      await onRegisterTool({
        name: toolName.trim(),
        description: toolDescription.trim(),
      });
      setToolName('');
      setToolDescription('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to register tool.');
    }
  };

  const handleDownloadState = () => {
    const exportedAt = new Date().toISOString();
    const payload = {
      exportedAt,
      memories,
      tools,
      evolutionRules,
      snapshots,
      lastBenchmark,
      forecasts,
      calibration,
      learningProposals,
      learningFeedback,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cortexis-brain-state-${exportedAt.slice(0, 19).replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmitLearningFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setLearnFeedbackError(null);
    if (!learnComment.trim()) return;
    setBusyAction('learning-feedback');
    try {
      await onSubmitLearningFeedback({
        scope: learnScope,
        rating: learnRating,
        helpful: learnHelpful,
        comment: learnComment.trim(),
      });
      setLearnComment('');
    } catch (err) {
      setLearnFeedbackError(err instanceof Error ? err.message : 'Feedback rejected.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunOracleSimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simOutcome.trim()) return;
    const parsedSeries = simSeriesText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));

    await runGuarded('oracle-sim', async () => {
      const result = await onRunQuantitativeOracle({
        scenarios: [
          {
            outcome: simOutcome.trim(),
            probability: Math.min(1, Math.max(0, simProbability)),
            impact: simImpact,
            mitigation: 'Activate backpressure queue & auto-scale connection pooler.',
          },
          {
            outcome: 'Secondary cache miss cascade slows read queries',
            probability: Number(Math.min(0.95, Math.max(0.05, simProbability * 0.65)).toFixed(2)),
            impact: 'medium',
            mitigation: 'Warm read-through cache and tighten circuit breaker.',
          },
        ],
        numericSeries: parsedSeries.length >= 3 ? parsedSeries : undefined,
        priorProbability: simPrior,
        evidenceSignals: [
          {
            label: 'Primary Telemetry Signal',
            likelihoodGivenTrue: simLikelihoodTrue,
            likelihoodGivenFalse: simLikelihoodFalse,
          },
        ],
        trials: 3000,
        recordStatement: simRecordStatement.trim() || undefined,
      });
      setSimResult(result);
      if (simRecordStatement.trim()) {
        setSimRecordStatement('');
      }
    });
  };

  const handleSeedSampleForecast = async () => {
    await runGuarded('oracle-seed', async () => {
      const result = await onRunQuantitativeOracle({
        scenarios: [
          {
            outcome: 'Peak traffic P99 latency exceeds 250ms SLA threshold',
            probability: 0.42,
            impact: 'high',
            mitigation: 'Activate backpressure queue & auto-scale connection pooler.',
          },
          {
            outcome: 'Read replica cache hit ratio dips below 85%',
            probability: 0.28,
            impact: 'medium',
            mitigation: 'Warm read-through cache prior to traffic spike.',
          },
        ],
        numericSeries: [120, 138, 155, 290, 198, 224],
        priorProbability: 0.35,
        evidenceSignals: [
          {
            label: 'Primary Telemetry Signal',
            likelihoodGivenTrue: 0.85,
            likelihoodGivenFalse: 0.18,
          },
        ],
        trials: 3000,
        recordStatement: 'Peak traffic P99 latency exceeds 250ms SLA threshold',
      });
      setSimResult(result);
    });
  };

  const runGuarded = async (key: string, fn: () => Promise<unknown>) => {
    setFormError(null);
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Memory, Evolution &amp; Governance
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Manage 10-category versioned memory, distilled evolution heuristics with snapshot rollback,
            benchmark verification, pending human approvals, and audit trails.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadState}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 bg-white hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download State
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset Brain State
          </button>
        </div>
      </div>

      {/* Search & 10-Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search memories by content, tags, or category"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search memories by content, tags, or category..."
            className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search query"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <label htmlFor="memory-category-filter" className="text-xs font-medium text-slate-600">
            Category:
          </label>
          <select
            id="memory-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | MemoryCategory)}
            className="px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Categories ({memories.length})</option>
            {MEMORY_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {formError && (
        <div role="alert" className="border border-red-200 bg-red-50 rounded-md px-4 py-2.5 text-xs text-red-700">
          {formError}
        </div>
      )}

      {/* Pending Action Approvals */}
      {pendingApprovals.length > 0 && (
        <section className="bg-white border border-amber-300 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-amber-200 bg-amber-50/50 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 tabular-nums">
                Pending Consequential Approvals ({pendingApprovals.length})
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Consequential actions staged by the Action Engine require explicit operator confirmation.
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingApprovals.map((req) => (
              <div key={req.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="font-mono text-xs font-semibold text-slate-900">
                    {req.toolName} · Task {req.taskId}
                  </div>
                  <p className="text-xs text-slate-600">{req.reason}</p>
                  <div className="font-mono text-[11px] text-slate-500 truncate">
                    {JSON.stringify(req.args)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyAction === `approve-${req.id}`}
                    onClick={() => runGuarded(`approve-${req.id}`, () => onResolveApproval(req.id, 'approve'))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === `reject-${req.id}`}
                    onClick={() => runGuarded(`reject-${req.id}`, () => onResolveApproval(req.id, 'reject'))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Memory Records Section */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 tabular-nums">
              Memory Store ({filteredMemories.length}
              {filteredMemories.length !== memories.length ? ` of ${memories.length}` : ''})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deduplicated, versioned storage across 10 cognitive memory categories with contradiction checks.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction === 'prune'}
            onClick={() => runGuarded('prune', onPruneMemories)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Prune Expired
          </button>
        </div>

        <form
          onSubmit={handleAddMemorySubmit}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-5">
            <label htmlFor="mem-content" className="block text-xs font-medium text-slate-700 mb-1">
              Seed New Memory Fact
            </label>
            <input
              id="mem-content"
              type="text"
              required
              value={memContent}
              onChange={(e) => setMemContent(e.target.value)}
              placeholder="e.g., Production Postgres primary caps at 120 connections."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="mem-cat" className="block text-xs font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              id="mem-cat"
              value={memCategory}
              onChange={(e) => setMemCategory(e.target.value as MemoryCategory)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              {MEMORY_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="mem-tags" className="block text-xs font-medium text-slate-700 mb-1">
              Tags
            </label>
            <input
              id="mem-tags"
              type="text"
              value={memTags}
              onChange={(e) => setMemTags(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-1">
            <label htmlFor="mem-imp" className="block text-xs font-medium text-slate-700 mb-1">
              Weight
            </label>
            <input
              id="mem-imp"
              type="number"
              min="0.1"
              max="1"
              step="0.05"
              value={memImportance}
              onChange={(e) => setMemImportance(Number(e.target.value))}
              className="w-full px-2 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Store Fact
            </button>
          </div>
        </form>

        {filteredMemories.length === 0 ? (
          <div className="p-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
            <span>
              {memories.length === 0
                ? 'No memory records stored yet. Dispatch a task in the Workbench or seed a fact above.'
                : 'No memory records match your current search or category filter.'}
            </span>
            {(searchQuery || categoryFilter !== 'all') && memories.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                }}
                className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredMemories.map((record) => (
              <div
                key={record.id}
                className="px-6 py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50/70"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm text-slate-900">{record.content}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="capitalize">{record.category.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>v{record.version ?? 1}</span>
                    <span aria-hidden="true">·</span>
                    <span>Weight {record.importance.toFixed(2)}</span>
                    {record.source && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Source: {record.source}</span>
                      </>
                    )}
                    {record.tags.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{record.tags.join(', ')}</span>
                      </>
                    )}
                    {record.contradictsIds && record.contradictsIds.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-medium">
                          Contradicts {record.contradictsIds.length} record(s)
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{record.id}</span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete memory ${record.id}`}
                  onClick={() => onDeleteMemory(record.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Evolution Rules, Snapshots & Benchmarks */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Evolution Heuristics &amp; Benchmarks ({filteredRules.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Security-guarded adaptive rules with versioned snapshots, rollback, and deterministic self-tests.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={snapshotNote}
              onChange={(e) => setSnapshotNote(e.target.value)}
              placeholder="Snapshot note..."
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md w-36 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              disabled={busyAction === 'snapshot'}
              onClick={() =>
                runGuarded('snapshot', async () => {
                  await onCreateSnapshot(snapshotNote.trim() || 'Manual checkpoint');
                  setSnapshotNote('');
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <History className="w-3.5 h-3.5" />
              Create Snapshot
            </button>
            <button
              type="button"
              disabled={busyAction === 'benchmark'}
              onClick={() => runGuarded('benchmark', onRunBenchmarks)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              Run Benchmarks
            </button>
          </div>
        </div>

        {lastBenchmark && (
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 tabular-nums">
                Latest Benchmark Suite: {lastBenchmark.passedCount}/{lastBenchmark.totalCount} passed (
                {Math.round(lastBenchmark.score * 100)}%)
              </span>
              <span className="text-slate-500 font-mono">
                {new Date(lastBenchmark.executedAt).toLocaleString()}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {lastBenchmark.results.map((b) => (
                <div
                  key={b.name}
                  className="bg-white border border-slate-200 rounded px-3 py-2 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2 font-medium text-slate-800">
                    <span className="truncate">{b.name}</span>
                    <span className={b.passed ? 'text-emerald-700' : 'text-red-700'}>
                      {b.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{b.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {filteredRules.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No adaptive heuristics distilled yet. Complete tasks in the Workbench to populate Evolution.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredRules.map((rule) => (
              <div
                key={rule.id}
                className="px-6 py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50/70"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-slate-900">{rule.rule}</p>
                  <p className="text-xs text-slate-600">{rule.rationale}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span>Domain: {rule.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span>Confidence {Math.round(rule.confidence * 100)}%</span>
                    <span aria-hidden="true">·</span>
                    <span>Applied {rule.appliedCount}x</span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete rule ${rule.id}`}
                  onClick={() => onDeleteRule(rule.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {snapshots.length > 0 && (
          <div className="border-t border-slate-200 px-6 py-4 bg-slate-50/70 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 tabular-nums">
              Evolution Snapshots ({snapshots.length})
            </h3>
            <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-md">
              {snapshots.slice(0, 6).map((snap) => (
                <div key={snap.id} className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono font-medium text-slate-800">{snap.version}</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-700">{snap.note}</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-500 tabular-nums">{snap.rules.length} rules</span>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction === `rollback-${snap.id}`}
                    onClick={() => runGuarded(`rollback-${snap.id}`, () => onRollbackSnapshot(snap.id))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Rollback
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Adaptive Learning & Feedback Governance */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Adaptive Learning &amp; Feedback Governance ({learningProposals.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Separates user preferences from general knowledge, blocks poisoned or unsafe feedback,
              and stages adaptations for approval before promoting to persistent memory.
            </p>
          </div>
          {learningSummary && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-600 shrink-0">
              <span>Pending: {learningSummary.pendingCount}</span>
              <span aria-hidden="true">·</span>
              <span>Approved: {learningSummary.approvedCount}</span>
              <span aria-hidden="true">·</span>
              <span className={learningSummary.blockedPoisonAttempts > 0 ? 'text-amber-700 font-semibold' : ''}>
                Blocked: {learningSummary.blockedPoisonAttempts}
              </span>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmitLearningFeedback}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-5">
            <label htmlFor="learn-comment" className="block text-xs font-medium text-slate-700 mb-1">
              Scoped Feedback / Preference Guidance
            </label>
            <input
              id="learn-comment"
              type="text"
              required
              value={learnComment}
              onChange={(e) => setLearnComment(e.target.value)}
              placeholder="e.g., Prefer concise code diffs with explicit error boundaries."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="learn-scope" className="block text-xs font-medium text-slate-700 mb-1">
              Scope
            </label>
            <select
              id="learn-scope"
              value={learnScope}
              onChange={(e) => setLearnScope(e.target.value as LearningScope)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              <option value="user_preference">User Preference</option>
              <option value="general_knowledge">General Knowledge</option>
            </select>
          </div>
          <div className="md:col-span-1">
            <label htmlFor="learn-rating" className="block text-xs font-medium text-slate-700 mb-1">
              Rating
            </label>
            <select
              id="learn-rating"
              value={learnRating}
              onChange={(e) => setLearnRating(Number(e.target.value))}
              className="w-full px-2 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              <option value={5}>5</option>
              <option value={4}>4</option>
              <option value={3}>3</option>
              <option value={2}>2</option>
              <option value={1}>1</option>
            </select>
          </div>
          <div className="md:col-span-1 flex items-center h-9">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={learnHelpful}
                onChange={(e) => setLearnHelpful(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Helpful</span>
            </label>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busyAction === 'learning-feedback'}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Stage Feedback
            </button>
          </div>
          {learnFeedbackError && (
            <p className="md:col-span-12 text-xs text-red-700 font-medium">{learnFeedbackError}</p>
          )}
        </form>

        {learningProposals.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No learning proposals staged yet. Submit scoped feedback above or complete complex tasks
            to generate adaptation candidates.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {learningProposals.map((prop) => (
              <div
                key={prop.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{prop.title}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-mono text-slate-500">{prop.scope}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span
                      className={`font-mono font-medium ${
                        prop.status === 'approved'
                          ? 'text-emerald-700'
                          : prop.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {prop.status}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      conf {Math.round(prop.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{prop.proposedAdaptation}</p>
                  <p className="text-[11px] text-slate-500">{prop.rationale}</p>
                </div>

                {prop.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyAction === `learn-approve-${prop.id}`}
                      onClick={() =>
                        runGuarded(`learn-approve-${prop.id}`, () =>
                          onReviewLearningProposal(prop.id, 'approve')
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyAction === `learn-reject-${prop.id}`}
                      onClick={() =>
                        runGuarded(`learn-reject-${prop.id}`, () =>
                          onReviewLearningProposal(prop.id, 'reject')
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {learningFeedback.length > 0 && (
          <div className="border-t border-slate-200 px-6 py-3 bg-slate-50/70 text-xs space-y-1">
            <div className="font-semibold text-slate-700">
              Recent Feedback Log ({learningFeedback.length})
            </div>
            <div className="space-y-1 text-slate-600">
              {learningFeedback.slice(0, 4).map((fb) => (
                <div key={fb.id} className="flex flex-wrap items-center gap-2">
                  <span className={fb.accepted ? 'text-emerald-700 font-mono' : 'text-red-700 font-mono'}>
                    {fb.accepted ? 'ACCEPTED' : 'BLOCKED'}
                  </span>
                  <span className="font-mono text-slate-500">[{fb.scope} · {fb.rating}/5]</span>
                  <span className="truncate">{fb.comment}</span>
                  {fb.rejectionReason && (
                    <span className="text-red-700">({fb.rejectionReason})</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Prediction Engine (GENESIS Oracle) — Calibration Chart, Accuracy Trend, Model Comparison & Simulator */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Prediction Engine (GENESIS Oracle) ({forecasts.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Beta-perturbed Monte Carlo VaR/CVaR, OLS + Holt multi-horizon time-series, walk-forward
              model comparison, and visual Brier / Log-Loss / ECE outcome calibration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setOracleSubView('calibration')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  oracleSubView === 'calibration'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Calibration &amp; Simulator
              </button>
              <button
                type="button"
                onClick={() => setOracleSubView('comparison')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  oracleSubView === 'comparison'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Model Comparison
              </button>
            </div>
            {calibration && (
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
                <span>Resolved: {calibration.resolvedCount}/{calibration.totalForecasts}</span>
                <span aria-hidden="true">·</span>
                <span>Brier: {calibration.meanBrierScore !== null ? calibration.meanBrierScore : 'N/A'}</span>
                <span aria-hidden="true">·</span>
                <span>
                  ECE: {calibration.expectedCalibrationError !== null ? calibration.expectedCalibrationError : 'N/A'}
                </span>
              </div>
            )}
          </div>
        </div>

        {oracleSubView === 'comparison' ? (
          <OracleModelComparisonView />
        ) : (
          <>
            <OracleCalibrationChart
              forecasts={forecasts}
              calibration={calibration}
              onSeedSampleForecast={handleSeedSampleForecast}
              busySeeding={busyAction === 'oracle-seed'}
            />

            <OracleAccuracyTrendChart forecasts={forecasts} calibration={calibration} />

            <form
              onSubmit={handleRunOracleSimSubmit}
              className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-3"
            >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label htmlFor="sim-outcome" className="block text-xs font-medium text-slate-700 mb-1">
                Primary Risk Scenario
              </label>
              <input
                id="sim-outcome"
                type="text"
                required
                value={simOutcome}
                onChange={(e) => setSimOutcome(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="sim-prob" className="block text-xs font-medium text-slate-700 mb-1">
                Probability (0–1)
              </label>
              <input
                id="sim-prob"
                type="number"
                min="0.01"
                max="0.99"
                step="0.01"
                value={simProbability}
                onChange={(e) => setSimProbability(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="sim-impact" className="block text-xs font-medium text-slate-700 mb-1">
                Impact
              </label>
              <select
                id="sim-impact"
                value={simImpact}
                onChange={(e) => setSimImpact(e.target.value as 'low' | 'medium' | 'high')}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label htmlFor="sim-series" className="block text-xs font-medium text-slate-700 mb-1">
                Numeric Series (comma-separated)
              </label>
              <input
                id="sim-series"
                type="text"
                value={simSeriesText}
                onChange={(e) => setSimSeriesText(e.target.value)}
                placeholder="120, 138, 155, 290, 198, 224"
                className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-2">
              <label htmlFor="sim-prior" className="block text-xs font-medium text-slate-700 mb-1">
                Bayesian Prior P(H)
              </label>
              <input
                id="sim-prior"
                type="number"
                min="0.01"
                max="0.99"
                step="0.01"
                value={simPrior}
                onChange={(e) => setSimPrior(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="sim-lh-true" className="block text-xs font-medium text-slate-700 mb-1">
                Likelihood P(E|H)
              </label>
              <input
                id="sim-lh-true"
                type="number"
                min="0.01"
                max="0.99"
                step="0.01"
                value={simLikelihoodTrue}
                onChange={(e) => setSimLikelihoodTrue(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="sim-lh-false" className="block text-xs font-medium text-slate-700 mb-1">
                Likelihood P(E|~H)
              </label>
              <input
                id="sim-lh-false"
                type="number"
                min="0.01"
                max="0.99"
                step="0.01"
                value={simLikelihoodFalse}
                onChange={(e) => setSimLikelihoodFalse(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-4">
              <label htmlFor="sim-statement" className="block text-xs font-medium text-slate-700 mb-1">
                Record to Ledger (Optional Statement)
              </label>
              <input
                id="sim-statement"
                type="text"
                value={simRecordStatement}
                onChange={(e) => setSimRecordStatement(e.target.value)}
                placeholder="e.g., Peak P99 latency breaches 250ms SLA next sprint"
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={busyAction === 'oracle-sim'}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                {busyAction === 'oracle-sim' ? 'Simulating...' : 'Run Simulation'}
              </button>
            </div>
          </div>
        </form>

        {simResult && (
          <div className="px-6 py-4 border-b border-slate-200 bg-white space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs font-mono tabular-nums">
              <div className="border border-slate-200 rounded px-2.5 py-2">
                <div className="text-[11px] font-sans text-slate-500">Mean Exposure</div>
                <div className="font-semibold text-slate-900">{simResult.monteCarlo.meanRiskExposure}</div>
              </div>
              <div className="border border-slate-200 rounded px-2.5 py-2">
                <div className="text-[11px] font-sans text-slate-500">Median (P50)</div>
                <div className="font-semibold text-slate-900">{simResult.monteCarlo.p50}</div>
              </div>
              <div className="border border-slate-200 rounded px-2.5 py-2">
                <div className="text-[11px] font-sans text-slate-500">P90 Exposure</div>
                <div className="font-semibold text-slate-900">{simResult.monteCarlo.p90}</div>
              </div>
              <div className="border border-slate-200 rounded px-2.5 py-2">
                <div className="text-[11px] font-sans text-slate-500">VaR (95%)</div>
                <div className="font-semibold text-slate-900">{simResult.monteCarlo.valueAtRisk95}</div>
              </div>
              <div className="border border-slate-200 rounded px-2.5 py-2">
                <div className="text-[11px] font-sans text-slate-500">CVaR (95%)</div>
                <div className="font-semibold text-amber-700">{simResult.monteCarlo.conditionalVaR95}</div>
              </div>
              <div className="border border-slate-200 rounded px-2.5 py-2">
                <div className="text-[11px] font-sans text-slate-500">Bayesian Posterior</div>
                <div className="font-semibold text-blue-700">
                  {simResult.posteriorProbability !== undefined
                    ? `${Math.round(simResult.posteriorProbability * 100)}%`
                    : 'N/A'}
                </div>
              </div>
            </div>

            {simResult.monteCarlo.sensitivityDrivers[0] && (
              <div className="text-xs text-slate-700">
                Top Variance Driver:{' '}
                <span className="font-medium text-slate-900">
                  {simResult.monteCarlo.sensitivityDrivers[0].outcome}
                </span>{' '}
                <span className="font-mono tabular-nums text-slate-500">
                  ({Math.round(simResult.monteCarlo.sensitivityDrivers[0].varianceContribution * 100)}% variance share, r=
                  {simResult.monteCarlo.sensitivityDrivers[0].correlation})
                </span>
              </div>
            )}

            {simResult.timeSeriesTrend && (
              <div className="text-xs text-slate-700 space-y-1">
                <div className="font-mono tabular-nums">
                  Time-Series: {simResult.timeSeriesTrend.direction} · {simResult.timeSeriesTrend.momentum} · R²{' '}
                  {simResult.timeSeriesTrend.rSquared} · Anomalies {simResult.timeSeriesTrend.anomalies.length}
                </div>
                <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-600 tabular-nums">
                  {simResult.timeSeriesTrend.horizonForecasts.map((h) => (
                    <span key={h.step}>
                      t+{h.step}: {h.estimate} [{h.interval95[0]}..{h.interval95[1]}]
                    </span>
                  ))}
                </div>
              </div>
            )}

            {simResult.bayesianTrace && (
              <div className="text-xs font-mono tabular-nums text-slate-600">
                Bayesian Update: {Math.round(simResult.bayesianTrace.prior * 100)}% →{' '}
                {Math.round(simResult.bayesianTrace.posterior * 100)}% (LR{' '}
                {simResult.bayesianTrace.likelihoodRatioProduct}x, Δlog-odds{' '}
                {simResult.bayesianTrace.logOddsDelta >= 0 ? '+' : ''}
                {simResult.bayesianTrace.logOddsDelta})
              </div>
            )}
          </div>
        )}

        {forecasts.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No forecast records in the Oracle ledger yet. Run a task in the Workbench or record a statement in the
            simulator above to track empirical calibration.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Forecast Statement</th>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Prob / 95% CI</th>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Calibration Metrics</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Outcome Resolution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {forecasts.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 text-slate-900">
                      <div>{f.statement}</div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5">{f.id}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap tabular-nums">
                      <div>{Math.round(f.predictedProbability * 100)}%</div>
                      <div className="text-[11px] text-slate-500">
                        [{Math.round(f.confidenceInterval[0] * 100)}–{Math.round(f.confidenceInterval[1] * 100)}%]
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap tabular-nums text-[11px]">
                      {f.resolved ? (
                        <div>
                          <span className={f.actualOccurred ? 'text-emerald-700 font-semibold' : 'text-slate-600 font-semibold'}>
                            {f.actualOccurred ? 'Occurred' : 'Did Not Occur'}
                          </span>
                          <div className="text-slate-500">
                            Brier {f.brierScore} · LogLoss {f.logLoss ?? 'N/A'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Pending observation</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {!f.resolved ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyAction === `frc-true-${f.id}` || busyAction === `frc-false-${f.id}`}
                            onClick={() => runGuarded(`frc-true-${f.id}`, () => onResolveForecast(f.id, true))}
                            className="px-2.5 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded cursor-pointer disabled:opacity-50"
                          >
                            Occurred
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === `frc-true-${f.id}` || busyAction === `frc-false-${f.id}`}
                            onClick={() => runGuarded(`frc-false-${f.id}`, () => onResolveForecast(f.id, false))}
                            className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer disabled:opacity-50"
                          >
                            Did Not Occur
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {f.resolvedAt ? new Date(f.resolvedAt).toLocaleDateString() : 'Resolved'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
          </>
        )}
      </section>

      {/* Pluggable Action Tool Registry */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Registered Action Tools ({tools.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Host-bound tools and sandboxed compute executors exposed to Action Engine.
          </p>
        </div>

        <form
          onSubmit={handleAddToolSubmit}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4">
            <label htmlFor="tool-name" className="block text-xs font-medium text-slate-700 mb-1">
              Tool Identifier (snake_case)
            </label>
            <input
              id="tool-name"
              type="text"
              required
              pattern="^[a-z0-9_]{2,48}$"
              value={toolName}
              onChange={(e) => setToolName(e.target.value)}
              placeholder="e.g., notify_pagerduty"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-6">
            <label htmlFor="tool-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Tool Description
            </label>
            <input
              id="tool-desc"
              type="text"
              required
              value={toolDescription}
              onChange={(e) => setToolDescription(e.target.value)}
              placeholder="Describes what the host application executes when this tool is called."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Register Tool
            </button>
          </div>
        </form>

        <div className="divide-y divide-slate-100">
          {tools.map((tool) => (
            <div key={tool.name} className="px-6 py-3.5 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-medium text-slate-900">{tool.name}</span>
                {tool.sandboxed && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs text-slate-500">Sandboxed VM</span>
                  </>
                )}
                {tool.requiresApproval && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs text-amber-700 font-medium">Approval Required</span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-600">{tool.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Engine 14 — Human Behavior Preferences, Privacy Opt-Out & Quality Metrics */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Human Behavior Preferences, Privacy &amp; Interaction Quality (Engine 14)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure preferred communication style, enforce memory/adaptation opt-outs, erase stored profile data, and inspect empathy/clarity metrics.
            </p>
          </div>
          {humanProfile && (
            <button
              type="button"
              disabled={busyAction === 'human-delete'}
              onClick={() => runGuarded('human-delete', onDeleteHumanProfile)}
              className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              Forget Human Profile
            </button>
          )}
        </div>

        {humanProfile ? (
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label htmlFor="human-style" className="block font-medium text-slate-700 mb-1">
                  Preferred Style
                </label>
                <select
                  id="human-style"
                  value={humanProfile.preferredStyle}
                  onChange={(e) =>
                    void runGuarded('human-style', () =>
                      onUpdateHumanProfile({ preferredStyle: e.target.value as InteractionStyle })
                    )
                  }
                  className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
                >
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="casual">Casual</option>
                  <option value="serious">Serious</option>
                  <option value="humorous">Humorous</option>
                  <option value="supportive">Supportive</option>
                  <option value="executive">Executive</option>
                  <option value="coaching">Coaching</option>
                </select>
              </div>

              <div>
                <label htmlFor="human-directness" className="block font-medium text-slate-700 mb-1">
                  Directness
                </label>
                <select
                  id="human-directness"
                  value={humanProfile.preferredDirectness}
                  onChange={(e) =>
                    void runGuarded('human-directness', () =>
                      onUpdateHumanProfile({
                        preferredDirectness: e.target.value as 'concise' | 'balanced' | 'detailed',
                      })
                    )
                  }
                  className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
                >
                  <option value="concise">Concise</option>
                  <option value="balanced">Balanced</option>
                  <option value="detailed">Detailed</option>
                </select>
              </div>

              <div>
                <label htmlFor="human-humor" className="block font-medium text-slate-700 mb-1">
                  Humor Level
                </label>
                <select
                  id="human-humor"
                  value={humanProfile.preferredHumor}
                  onChange={(e) =>
                    void runGuarded('human-humor', () =>
                      onUpdateHumanProfile({
                        preferredHumor: e.target.value as 'none' | 'light' | 'witty',
                      })
                    )
                  }
                  className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
                >
                  <option value="none">None</option>
                  <option value="light">Light</option>
                  <option value="witty">Witty</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-700 border-t border-slate-100 pt-4">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={humanProfile.privacy.allowMemoryRetention}
                  onChange={(e) =>
                    void runGuarded('human-privacy-mem', () =>
                      onUpdateHumanProfile({
                        privacy: { allowMemoryRetention: e.target.checked },
                      })
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>Allow session memory retention (uncheck to opt out)</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={humanProfile.privacy.allowBehavioralAdaptation}
                  onChange={(e) =>
                    void runGuarded('human-privacy-adapt', () =>
                      onUpdateHumanProfile({
                        privacy: { allowBehavioralAdaptation: e.target.checked },
                      })
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>Allow behavioral style adaptation</span>
              </label>
            </div>

            {humanQuality && (
              <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono tabular-nums flex-1">
                  <div className="border border-slate-200 rounded px-2.5 py-2">
                    <div className="text-[11px] font-sans text-slate-500">Evaluated</div>
                    <div className="font-semibold text-slate-900">{humanQuality.totalInteractionsEvaluated}</div>
                  </div>
                  <div className="border border-slate-200 rounded px-2.5 py-2">
                    <div className="text-[11px] font-sans text-slate-500">Empathy Fit</div>
                    <div className="font-semibold text-slate-900">
                      {Math.round(humanQuality.averageEmpathyAppropriateness * 100)}%
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded px-2.5 py-2">
                    <div className="text-[11px] font-sans text-slate-500">Clarity</div>
                    <div className="font-semibold text-slate-900">
                      {Math.round(humanQuality.averageClarityScore * 100)}%
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded px-2.5 py-2">
                    <div className="text-[11px] font-sans text-slate-500">Trust Fit</div>
                    <div className="font-semibold text-slate-900">
                      {Math.round(humanQuality.averageTrustAlignment * 100)}%
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded px-2.5 py-2">
                    <div className="text-[11px] font-sans text-slate-500">Boundaries Kept</div>
                    <div className="font-semibold text-emerald-700">{humanQuality.boundaryViolationsPrevented}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    aria-label="Interaction quality rating"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={humanFeedbackScore}
                    onChange={(e) => setHumanFeedbackScore(Number(e.target.value))}
                    className="w-16 px-2 py-1.5 font-mono bg-white border border-slate-300 rounded-md"
                  />
                  <button
                    type="button"
                    disabled={busyAction === 'human-fb'}
                    onClick={() =>
                      runGuarded('human-fb', () =>
                        onRecordHumanFeedback({
                          empathyAppropriateness: humanFeedbackScore,
                          clarityScore: humanFeedbackScore,
                          trustAlignment: humanFeedbackScore,
                          toneMatch: humanFeedbackScore,
                        })
                      )
                    }
                    className="px-3 py-1.5 font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    Log Quality Score
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 text-xs text-slate-500">Loading human interaction profile...</div>
        )}
      </section>

      {/* Engine 13 — Cyber Fortress X Intelligence, SOC & Defense Console */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Cyber Fortress X — Intelligence, SOC &amp; Defense Console
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Defensive SAST, SBOM supply-chain, Zero-Trust posture, Attack-Path graphs, Post-Quantum Cryptography (NIST FIPS 203/204/205), YARA signatures, Purple-Team telemetry validation, SOAR approvals, and Emergency Stop.
            </p>
          </div>
          {cyberOverview && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-600 shrink-0">
              <span>IOCs: {cyberOverview.iocs.length}</span>
              <span aria-hidden="true">·</span>
              <span>YARA: {cyberOverview.yaraRules?.length ?? 0}</span>
              <span aria-hidden="true">·</span>
              <span>Scopes: {cyberOverview.scopes.length}</span>
              <span aria-hidden="true">·</span>
              <span>Custody: {cyberOverview.custody.length}</span>
              <span aria-hidden="true">·</span>
              <span className={cyberOverview.custodyVerification.valid ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                Chain: {cyberOverview.custodyVerification.valid ? 'Verified' : 'Tamper Alert'}
              </span>
            </div>
          )}
        </div>

        {/* Governance Emergency Stop & Purple-Team Controls */}
        {cyberOverview?.governance && (
          <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              <span
                className={
                  cyberOverview.governance.emergencyStop
                    ? 'text-red-700 font-semibold'
                    : 'text-emerald-700 font-semibold'
                }
              >
                Emergency Stop: {cyberOverview.governance.emergencyStop ? 'ENGAGED' : 'CLEAR'}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600">
                Assessments (1m): {cyberOverview.governance.recentAssessmentsInWindow}/
                {cyberOverview.governance.maxAssessmentsPerMinute}
              </span>
              {cyberOverview.governance.emergencyStopReason && cyberOverview.governance.emergencyStop && (
                <span className="text-red-700">({cyberOverview.governance.emergencyStopReason})</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyAction === 'cyber-purple'}
                onClick={() =>
                  runGuarded('cyber-purple', async () => {
                    const res = await onRunCyberPurpleTeam({
                      target: cyberTarget.trim() || 'staging-core-api.internal',
                      sector: cyberSector,
                    });
                    setPurpleTeamResult(res);
                  })
                }
                className="px-3 py-1.5 font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'cyber-purple' ? 'Simulating...' : 'Run Purple-Team Exercise'}
              </button>
              <button
                type="button"
                disabled={busyAction === 'cyber-estop'}
                onClick={() =>
                  runGuarded('cyber-estop', () =>
                    onSetCyberEmergencyStop({
                      enabled: !cyberOverview.governance?.emergencyStop,
                      reason: cyberOverview.governance?.emergencyStop
                        ? 'Admin cleared emergency stop from console'
                        : 'Admin triggered defensive emergency stop',
                    })
                  )
                }
                className={`px-3 py-1.5 font-medium rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                  cyberOverview.governance.emergencyStop
                    ? 'text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100'
                    : 'text-red-700 bg-red-50 border border-red-200 hover:bg-red-100'
                }`}
              >
                {cyberOverview.governance.emergencyStop ? 'Clear Emergency Stop' : 'Engage Emergency Stop'}
              </button>
            </div>
          </div>
        )}

        {purpleTeamResult && (
          <div className="px-6 py-3 bg-blue-50/40 border-b border-slate-200 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                Purple-Team Telemetry Validation ({purpleTeamResult.target})
              </span>
              <span className="font-mono font-semibold text-blue-700 tabular-nums">
                Detection Coverage: {purpleTeamResult.detectionCoveragePct}%
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {purpleTeamResult.simulatedTechniques.map((t) => (
                <div key={t.mitreTechnique} className="bg-white border border-slate-200 rounded px-2.5 py-2 space-y-0.5">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-slate-800">{t.mitreTechnique}</span>
                    <span className={t.detectedBySoc ? 'text-emerald-700' : 'text-amber-700'}>
                      {t.detectedBySoc ? 'DETECTED' : 'GAP'}
                    </span>
                  </div>
                  <div className="text-slate-700">{t.name}</div>
                  {t.coverageGapNote && <div className="text-[11px] text-slate-500">{t.coverageGapNote}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SAST, PQC & IOC Auditor Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!cyberCode.trim()) return;
            void runGuarded('cyber-assess', async () => {
              const report = await onRunCyberAssessment({
                code: cyberCode,
                text: cyberCode,
                target: cyberTarget.trim() || undefined,
                sector: cyberSector,
              });
              setCyberReport(report);
            });
          }}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label htmlFor="cyber-sector" className="block text-xs font-medium text-slate-700 mb-1">
                Infrastructure Sector
              </label>
              <select
                id="cyber-sector"
                value={cyberSector}
                onChange={(e) => setCyberSector(e.target.value as CyberSector)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                {CYBER_SECTORS.map((sec) => (
                  <option key={sec.value} value={sec.value}>
                    {sec.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-5">
              <label htmlFor="cyber-target" className="block text-xs font-medium text-slate-700 mb-1">
                Target Host / System Identifier (Optional)
              </label>
              <input
                id="cyber-target"
                type="text"
                value={cyberTarget}
                onChange={(e) => setCyberTarget(e.target.value)}
                placeholder="e.g., staging-core-api.internal"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={busyAction === 'cyber-assess' || !cyberCode.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                {busyAction === 'cyber-assess' ? 'Auditing...' : 'Run Cyber Assessment'}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="cyber-code" className="block text-xs font-medium text-slate-700 mb-1">
              Code, Cloud/K8s/CI Config, TLS/Crypto Config, or IOC Payload for Static Defensive Review
            </label>
            <textarea
              id="cyber-code"
              rows={3}
              value={cyberCode}
              onChange={(e) => setCyberCode(e.target.value)}
              spellCheck={false}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
        </form>

        {cyberReport && (
          <div className="px-6 py-4 border-b border-slate-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono tabular-nums text-slate-800">
                Report {cyberReport.id} · Sector: {cyberReport.sector} · Scope: {cyberReport.scopeStatus}
                {cyberReport.nonDisruptiveOnly ? ' · Non-Disruptive Enforced' : ''}
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                <span
                  className={
                    cyberReport.riskLevel === 'critical' || cyberReport.riskLevel === 'high'
                      ? 'text-red-700 font-semibold'
                      : cyberReport.riskLevel === 'medium'
                        ? 'text-amber-700 font-semibold'
                        : 'text-emerald-700 font-semibold'
                  }
                >
                  Risk: {cyberReport.riskLevel} ({cyberReport.overallRiskScore}/100)
                </span>
                <span className="text-slate-600">
                  PQC Readiness: {cyberReport.cryptoAudit.pqcReadinessScore}/100
                </span>
                {cyberReport.zeroTrustPosture && (
                  <span className="text-slate-600">
                    Zero-Trust: {cyberReport.zeroTrustPosture.score}/100
                  </span>
                )}
              </div>
            </div>

            {cyberReport.findings.length > 0 ? (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {cyberReport.findings.map((f) => (
                  <div key={f.id} className="px-3.5 py-2.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{f.title}</span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {f.severity} · CVSS {f.cvssEstimate.toFixed(1)}
                        {f.cweId ? ` · ${f.cweId}` : ''}
                        {f.cveId ? ` · ${f.cveId}` : ''}
                      </span>
                    </div>
                    <p className="text-slate-600">{f.remediation}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-600">No defensive findings triggered for this snippet.</p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cyberReport.sbomSummary && cyberReport.sbomSummary.totalDependencies > 0 && (
                <div className="border border-slate-200 rounded-md p-3 space-y-1">
                  <div className="font-semibold text-slate-800">
                    SBOM Supply-Chain ({cyberReport.sbomSummary.totalDependencies} deps)
                  </div>
                  <div className="font-mono text-slate-600 tabular-nums">
                    Vulnerable: {cyberReport.sbomSummary.vulnerableDependencies.length} · Unpinned:{' '}
                    {cyberReport.sbomSummary.unpinnedCount}
                  </div>
                </div>
              )}

              {cyberReport.attackPathGraph && cyberReport.attackPathGraph.highestRiskPath.length > 0 && (
                <div className="border border-slate-200 rounded-md p-3 space-y-1">
                  <div className="font-semibold text-slate-800">Attack-Path Choke Chain</div>
                  <div className="font-mono text-[11px] text-slate-700">
                    {cyberReport.attackPathGraph.highestRiskPath.join(' → ')}
                  </div>
                </div>
              )}
            </div>

            {cyberReport.soarPlaybooks && cyberReport.soarPlaybooks.length > 0 && (
              <div className="border border-slate-200 rounded-md p-3 space-y-1">
                <div className="font-semibold text-slate-800">
                  SOAR Containment Playbooks ({cyberReport.soarPlaybooks.length})
                </div>
                <ul className="font-mono text-[11px] text-slate-600 space-y-0.5">
                  {cyberReport.soarPlaybooks.map((pb) => (
                    <li key={pb.id}>
                      • {pb.playbookName} [{pb.status}] — {pb.verificationCheck}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {cyberReport.humanIncidentBrief && (
              <div className="border border-blue-200 bg-blue-50/50 rounded-md p-3 space-y-1">
                <div className="font-semibold text-slate-800">Human-Centered Incident Brief</div>
                <p className="text-slate-700">{cyberReport.humanIncidentBrief}</p>
              </div>
            )}

            {cyberReport.socAlerts.some((a) => a.isBehavioralIndicatorOnly) && (
              <div className="text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                Behavioral Telemetry Note: Insider/behavioral anomalies are non-proof indicators requiring human &amp; technical verification; benign misconfiguration or urgency remain valid alternatives.
              </div>
            )}

            <p className="text-[11px] text-slate-500">{cyberReport.certificationDisclaimer}</p>
          </div>
        )}

        {/* Custom YARA Signature Registry */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const strs = yaraStrings
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            if (!yaraName.trim() || !yaraDesc.trim() || strs.length === 0) return;
            void runGuarded('cyber-yara', async () => {
              await onRegisterCyberYaraRule({
                name: yaraName.trim(),
                description: yaraDesc.trim(),
                severity: yaraSeverity,
                patterns: strs,
              });
              setYaraName('');
              setYaraDesc('');
              setYaraStrings('');
            });
          }}
          className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 space-y-2.5 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">
              Custom YARA Malware / Pattern Signatures ({cyberOverview?.yaraRules?.length ?? 0})
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
            <input
              type="text"
              value={yaraName}
              onChange={(e) => setYaraName(e.target.value)}
              placeholder="Rule name (e.g., CUSTOM_ReverseShell)"
              className="md:col-span-3 px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
            <input
              type="text"
              value={yaraDesc}
              onChange={(e) => setYaraDesc(e.target.value)}
              placeholder="Signature description"
              className="md:col-span-3 px-2.5 py-1.5 bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
            <input
              type="text"
              value={yaraStrings}
              onChange={(e) => setYaraStrings(e.target.value)}
              placeholder="Strings (comma-separated, e.g., /dev/tcp, nc -e)"
              className="md:col-span-3 px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
            <select
              value={yaraSeverity}
              onChange={(e) => setYaraSeverity(e.target.value as CyberSeverity)}
              className="md:col-span-1 px-2 py-1.5 bg-white border border-slate-300 rounded-md"
            >
              <option value="critical">crit</option>
              <option value="high">high</option>
              <option value="medium">med</option>
              <option value="low">low</option>
            </select>
            <button
              type="submit"
              disabled={busyAction === 'cyber-yara'}
              className="md:col-span-2 px-3 py-1.5 font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              Add YARA Rule
            </button>
          </div>
          {cyberOverview?.yaraRules && cyberOverview.yaraRules.length > 0 && (
            <div className="flex flex-wrap gap-2 font-mono text-[11px] text-slate-600">
              {cyberOverview.yaraRules.slice(0, 6).map((r) => (
                <span key={r.id} className="px-2 py-0.5 bg-white border border-slate-200 rounded">
                  {r.name} ({r.severity})
                </span>
              ))}
            </div>
          )}
        </form>

        {/* Authorized Scope & IOC Threat Feed Registration */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!scopeTarget.trim() || !scopeAuthBy.trim() || !scopeTicket.trim()) return;
              void runGuarded('cyber-scope', async () => {
                await onRegisterCyberScope({
                  target: scopeTarget.trim(),
                  sector: scopeSector,
                  environment: 'staging',
                  authorizedBy: scopeAuthBy.trim(),
                  ticketRef: scopeTicket.trim(),
                  allowIntrusive: scopeIntrusive,
                });
                setScopeTarget('');
                setScopeAuthBy('');
                setScopeTicket('');
                setScopeIntrusive(false);
              });
            }}
            className="p-5 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-800">
              Register Authorized Testing Scope ({cyberOverview?.scopes.length ?? 0})
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={scopeTarget}
                onChange={(e) => setScopeTarget(e.target.value)}
                placeholder="Target domain or CIDR"
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
              <select
                value={scopeSector}
                onChange={(e) => setScopeSector(e.target.value as CyberSector)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                {CYBER_SECTORS.map((sec) => (
                  <option key={sec.value} value={sec.value}>
                    {sec.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={scopeAuthBy}
                onChange={(e) => setScopeAuthBy(e.target.value)}
                placeholder="Authorized by (CISO/Lead)"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
              <input
                type="text"
                required
                value={scopeTicket}
                onChange={(e) => setScopeTicket(e.target.value)}
                placeholder="Ticket Ref (e.g., SEC-2041)"
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scopeIntrusive}
                  onChange={(e) => setScopeIntrusive(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Allow non-production intrusive test</span>
              </label>
              <button
                type="submit"
                disabled={busyAction === 'cyber-scope'}
                className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                Register Scope
              </button>
            </div>
            {cyberOverview && cyberOverview.scopes.length > 0 && (
              <div className="pt-2 divide-y divide-slate-100 text-[11px] font-mono text-slate-600 max-h-32 overflow-y-auto">
                {cyberOverview.scopes.slice(0, 5).map((s) => (
                  <div key={s.id} className="py-1 flex items-center justify-between gap-2">
                    <span className="truncate text-slate-800">{s.target}</span>
                    <span className="shrink-0">
                      {s.sector} · {s.ticketRef} · {s.allowIntrusive ? 'intrusive-ok' : 'passive-only'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!iocValue.trim()) return;
              void runGuarded('cyber-ioc', async () => {
                await onRegisterCyberIoc({
                  kind: iocKind,
                  value: iocValue.trim(),
                  threatActor: iocActor.trim() || undefined,
                  severity: iocSeverity,
                  tlp: 'AMBER',
                });
                setIocValue('');
                setIocActor('');
              });
            }}
            className="p-5 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-800">
              Threat Intelligence IOC Feed ({cyberOverview?.iocs.length ?? 0})
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={iocKind}
                onChange={(e) => setIocKind(e.target.value as IocKind)}
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                <option value="ipv4">IPv4</option>
                <option value="domain">Domain</option>
                <option value="url">URL</option>
                <option value="sha256">SHA-256</option>
                <option value="cve">CVE</option>
              </select>
              <input
                type="text"
                required
                value={iocValue}
                onChange={(e) => setIocValue(e.target.value)}
                placeholder="198.51.100.42 or CVE-..."
                className="col-span-2 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
              <input
                type="text"
                value={iocActor}
                onChange={(e) => setIocActor(e.target.value)}
                placeholder="Threat Actor (optional)"
                className="col-span-2 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
              <select
                value={iocSeverity}
                onChange={(e) => setIocSeverity(e.target.value as CyberSeverity)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busyAction === 'cyber-ioc'}
                className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                Add IOC
              </button>
            </div>
            {cyberOverview && cyberOverview.iocs.length > 0 && (
              <div className="pt-2 divide-y divide-slate-100 text-[11px] font-mono text-slate-600 max-h-32 overflow-y-auto">
                {cyberOverview.iocs.slice(0, 5).map((ioc) => (
                  <div key={ioc.id} className="py-1 flex items-center justify-between gap-2">
                    <span className="truncate text-slate-800">{ioc.value}</span>
                    <span className="shrink-0">
                      {ioc.kind} · {ioc.severity} · {ioc.tlp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>

        {/* DFIR Chain-of-Custody Ledger */}
        {cyberOverview && cyberOverview.custody.length > 0 && (
          <div className="px-6 py-4 bg-slate-50/70 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">
                DFIR Chain-of-Custody Ledger ({cyberOverview.custody.length})
              </span>
              <span className="font-mono text-slate-500">
                Integrity: {cyberOverview.custodyVerification.valid ? 'SHA-256 Chain Intact' : 'Broken'}
              </span>
            </div>
            <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-md max-h-40 overflow-y-auto">
              {cyberOverview.custody.slice(0, 8).map((rec) => (
                <div key={rec.id} className="px-3.5 py-2 flex items-center justify-between gap-4 font-mono text-[11px] tabular-nums">
                  <span className="truncate text-slate-800">{rec.evidenceLabel}</span>
                  <span className="text-slate-500 shrink-0">
                    {rec.recordHash.slice(0, 12)}… · {rec.collectedBy}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Governance Audit Trail */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900 tabular-nums">
            Governance Audit Trail ({auditLogs.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Immutable security, RBAC, prompt-injection firewall, and approval resolution log.
          </p>
        </div>
        {auditLogs.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No audit events recorded yet.</div>
        ) : (
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                  <th className="py-2.5 px-4 font-semibold">Event</th>
                  <th className="py-2.5 px-4 font-semibold">Actor / Role</th>
                  <th className="py-2.5 px-4 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {auditLogs.slice(0, 30).map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-4 font-mono text-[11px] font-medium text-slate-800 whitespace-nowrap">
                      {entry.event}
                    </td>
                    <td className="py-2 px-4 whitespace-nowrap text-slate-600">
                      {entry.actor} ({entry.role})
                    </td>
                    <td className="py-2 px-4 text-slate-700">{entry.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
