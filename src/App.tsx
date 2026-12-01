import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addMemory,
  applyRecoveryRetentionApi,
  bulkUpdateRecoveryAccountsApi,
  checkAccountExposureApi,
  confirmRecoveryOutcomeApi,
  createEvolutionSnapshot,
  deleteEvolutionRule,
  deleteHumanProfileApi,
  deleteMemory,
  deleteRecoveryAccountApi,
  exportEncryptedRecoveryBackupApi,
  exportRecoveryAccountsApi,
  fetchAuditLogs,
  fetchBrainStatus,
  fetchCyberOverview,
  fetchEvolutionRules,
  fetchHumanProfileApi,
  fetchLearningState,
  fetchMemories,
  fetchOracleForecasts,
  fetchRecoveryOverviewApi,
  importEncryptedRecoveryBackupApi,
  pruneExpiredMemories,
  recordHumanFeedbackApi,
  registerActionTool,
  registerCapability,
  registerCyberIocApi,
  registerCyberScopeApi,
  registerCyberYaraRuleApi,
  registerRecoveryAccountApi,
  requestRecoveryActionApprovalApi,
  resetBrainState,
  resolveApprovalRequest,
  resolveOracleForecast,
  reviewLearningProposal,
  rollbackEvolutionSnapshot,
  runBrainBenchmarks,
  runCyberAssessmentApi,
  runCyberPurpleTeamApi,
  runQuantitativeForecast,
  setCyberEmergencyStopApi,
  startRecoveryCaseApi,
  streamBrainTask,
  submitLearningFeedback,
  toggleBrainModule,
  updateHumanProfileApi,
  updateRecoveryCaseStepApi,
  type AccountCategory,
  type AccountRecoveryStatus,
  type ActionToolSummary,
  type AdaptiveLearningOutput,
  type ApprovalRequest,
  type AuditLogEntry,
  type AuthUserPublic,
  type BenchmarkReport,
  type BrainModel,
  type BrainResult,
  type BrainTaskInput,
  type BulkAccountOperation,
  type BulkAccountUpdateResult,
  type CapabilityBoundary,
  type CapabilityDescriptor,
  type CapabilityDomain,
  type CritiqueRecord,
  type CyberAssessmentReport,
  type CyberGovernanceState,
  type CyberOverviewResponse,
  type CyberSector,
  type CyberSeverity,
  type EvolutionRecord,
  type EvolutionSnapshot,
  type FeedbackRecord,
  type ForecastRecord,
  type HumanPrivacySettings,
  type HumanSocialQualityMetrics,
  type HumanUserProfile,
  type IdentityDocReadiness,
  type InteractionStyle,
  type IocKind,
  type LearningProposal,
  type LearningScope,
  type MemoryCategory,
  type MemoryRecord,
  type ModelPerformanceMetric,
  type OracleCalibrationStats,
  type PhoenixAccountExportBundle,
  type PhoenixEncryptedBackupFile,
  type PhoenixEncryptedBackupImportResult,
  type PhoenixExposureCheckResult,
  type PhoenixRecoveryOverview,
  type PurpleTeamExerciseResult,
  type QuantitativeOracleResponse,
  type RecoveryMethodKind,
  type RecoveryScenario,
  type SubmoduleKind,
  type SubmoduleMetadata,
  type SubmoduleResult,
  type TelemetrySnapshot,
  type ThinkingMode,
  type UserUsageQuotaSnapshot,
  type YaraRuleSpec,
} from './lib/brainClient.ts';
import { ArchitectureView } from './components/ArchitectureView.tsx';
import { AssistantView } from './components/AssistantView.tsx';
import { BrainLinkView } from './components/BrainLinkView.tsx';
import { IntegrationDocsView } from './components/IntegrationDocsView.tsx';
import { MemoryEvolutionView } from './components/MemoryEvolutionView.tsx';
import { RecoveryDashboardView } from './components/RecoveryDashboardView.tsx';
import { StudioMapsView } from './components/StudioMapsView.tsx';
import { SubmoduleSidebar, type LiveModuleStatus } from './components/SubmoduleSidebar.tsx';
import { WorkbenchView } from './components/WorkbenchView.tsx';

type ActiveTab = 'assistant' | 'workbench' | 'studio' | 'recovery' | 'architecture' | 'memory' | 'docs';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('assistant');
  const [modules, setModules] = useState<SubmoduleMetadata[]>([]);
  const [capabilities, setCapabilities] = useState<CapabilityDescriptor[]>([]);
  const [defaultPermissions, setDefaultPermissions] = useState<string[]>([]);
  const [tools, setTools] = useState<ActionToolSummary[]>([]);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [evolutionRules, setEvolutionRules] = useState<EvolutionRecord[]>([]);
  const [snapshots, setSnapshots] = useState<EvolutionSnapshot[]>([]);
  const [lastBenchmark, setLastBenchmark] = useState<BenchmarkReport | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [modelPerformance, setModelPerformance] = useState<ModelPerformanceMetric[]>([]);
  const [calibration, setCalibration] = useState<OracleCalibrationStats | null>(null);
  const [forecasts, setForecasts] = useState<ForecastRecord[]>([]);
  const [learningProposals, setLearningProposals] = useState<LearningProposal[]>([]);
  const [learningFeedback, setLearningFeedback] = useState<FeedbackRecord[]>([]);
  const [learningSummary, setLearningSummary] = useState<AdaptiveLearningOutput | null>(null);
  const [cyberOverview, setCyberOverview] = useState<CyberOverviewResponse | null>(null);
  const [humanProfile, setHumanProfile] = useState<HumanUserProfile | null>(null);
  const [humanQuality, setHumanQuality] = useState<HumanSocialQualityMetrics | null>(null);
  const [recoveryOverview, setRecoveryOverview] = useState<PhoenixRecoveryOverview | null>(null);
  const [hasApiKeyConfigured, setHasApiKeyConfigured] = useState(true);
  const [defaultModel, setDefaultModel] = useState<BrainModel>('gemini-4-hydrogen');
  const [defaultThinkingMode, setDefaultThinkingMode] = useState<ThinkingMode>('high');
  const [brainConnected, setBrainConnected] = useState(false);

  // In-memory multi-user assistant auth session (never persisted to browser storage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserPublic | null>(null);
  const [authQuota, setAuthQuota] = useState<UserUsageQuotaSnapshot | null>(null);

  const [selectedModule, setSelectedModule] = useState<SubmoduleKind | null>(null);
  const [togglingKind, setTogglingKind] = useState<SubmoduleKind | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [activeModule, setActiveModule] = useState<SubmoduleKind | null>(null);
  const [liveStatuses, setLiveStatuses] = useState<Partial<Record<SubmoduleKind, LiveModuleStatus>>>({});
  const [liveResults, setLiveResults] = useState<SubmoduleResult[]>([]);
  const [liveCritiques, setLiveCritiques] = useState<CritiqueRecord[]>([]);
  const [finalResult, setFinalResult] = useState<BrainResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [prefillTask, setPrefillTask] = useState<{ intent: string; key: number } | null>(null);

  const intentInputRef = useRef<HTMLTextAreaElement | null>(null);

  const loadAllState = useCallback(async () => {
    try {
      const [status, memList, evoData, auditList, oracleData, learningData, cyberData, humanData, recoveryData] =
        await Promise.all([
          fetchBrainStatus(),
          fetchMemories(),
          fetchEvolutionRules(),
          fetchAuditLogs(),
          fetchOracleForecasts(),
          fetchLearningState(),
          fetchCyberOverview(),
          fetchHumanProfileApi(),
          fetchRecoveryOverviewApi(),
        ]);
      setModules(status.modules);
      setCapabilities(status.capabilities);
      setDefaultPermissions(status.defaultPermissions);
      setTools(status.tools);
      setTelemetry(status.telemetry);
      setModelPerformance(status.modelPerformance ?? []);
      setCalibration(oracleData.calibration ?? status.calibration);
      setForecasts(oracleData.forecasts);
      setPendingApprovals(status.pendingApprovals);
      setHasApiKeyConfigured(status.hasApiKeyConfigured);
      setDefaultModel(status.defaultModel);
      setDefaultThinkingMode(status.defaultThinkingMode);
      setBrainConnected(status.modules.length > 0);
      setMemories(memList);
      setEvolutionRules(evoData.rules);
      setSnapshots(evoData.snapshots);
      setLastBenchmark(evoData.lastBenchmark);
      setAuditLogs(auditList);
      setLearningProposals(learningData.proposals);
      setLearningFeedback(learningData.feedback);
      setLearningSummary(learningData.summary);
      setCyberOverview(cyberData);
      setHumanProfile(humanData.profile);
      setHumanQuality(humanData.quality);
      setRecoveryOverview(recoveryData);
    } catch (err) {
      setBrainConnected(false);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reach Brain API.');
    }
  }, []);

  useEffect(() => {
    void loadAllState();
  }, [loadAllState]);

  useEffect(() => {
    const onQuotaExceeded = () => {
      setMapsQuotaExceeded(true);
      setQuotaBannerDismissed(false);
    };
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const handleToggleModule = async (kind: SubmoduleKind, enabled: boolean) => {
    setTogglingKind(kind);
    setErrorMessage(null);
    try {
      const updated = await toggleBrainModule(kind, enabled);
      setModules(updated);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update submodule.');
    } finally {
      setTogglingKind(null);
    }
  };

  const handleDispatch = async (task: BrainTaskInput) => {
    setIsRunning(true);
    setErrorMessage(null);
    setFinalResult(null);
    setLiveResults([]);
    setLiveCritiques([]);
    setLiveStatuses({});
    setActiveModule(null);

    try {
      await streamBrainTask(task, (evt) => {
        if (evt.type === 'module:start') {
          setActiveModule(evt.module);
          setLiveStatuses((prev) => ({ ...prev, [evt.module]: 'running' }));
        } else if (evt.type === 'module:complete') {
          setActiveModule(null);
          setLiveStatuses((prev) => ({ ...prev, [evt.module]: evt.result.status }));
          setLiveResults((prev) => [...prev, evt.result]);
        } else if (evt.type === 'cycle:refine') {
          setLiveCritiques((prev) => [...prev, evt.critique]);
        } else if (evt.type === 'task:complete') {
          setActiveModule(null);
          setFinalResult(evt.result);
        } else if (evt.type === 'task:error') {
          setActiveModule(null);
          setErrorMessage(evt.error);
        }
      });

      await loadAllState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Task dispatch failed.');
    } finally {
      setIsRunning(false);
      setActiveModule(null);
    }
  };

  const handleAddMemory = async (input: {
    content: string;
    category: MemoryCategory;
    tags: string[];
    importance: number;
  }) => {
    await addMemory(input);
    await loadAllState();
  };

  const handlePruneMemories = async () => {
    await pruneExpiredMemories();
    await loadAllState();
  };

  const handleDeleteMemory = async (id: string) => {
    await deleteMemory(id);
    await loadAllState();
  };

  const handleDeleteRule = async (id: string) => {
    await deleteEvolutionRule(id);
    await loadAllState();
  };

  const handleCreateSnapshot = async (note?: string) => {
    await createEvolutionSnapshot(note);
    await loadAllState();
  };

  const handleRollbackSnapshot = async (snapshotId: string) => {
    await rollbackEvolutionSnapshot(snapshotId);
    await loadAllState();
  };

  const handleRunBenchmarks = async () => {
    const report = await runBrainBenchmarks();
    setLastBenchmark(report);
    await loadAllState();
    return report;
  };

  const handleResolveApproval = async (id: string, decision: 'approve' | 'reject') => {
    await resolveApprovalRequest(id, decision);
    await loadAllState();
  };

  const handleResolveForecast = async (id: string, actualOccurred: boolean) => {
    await resolveOracleForecast(id, actualOccurred);
    await loadAllState();
  };

  const handleRunQuantitativeOracle = async (
    input: Parameters<typeof runQuantitativeForecast>[0]
  ): Promise<QuantitativeOracleResponse> => {
    const res = await runQuantitativeForecast(input);
    await loadAllState();
    return res;
  };

  const handleRegisterTool = async (input: { name: string; description: string }) => {
    const updatedTools = await registerActionTool(input);
    setTools(updatedTools);
    await loadAllState();
  };

  const handleRegisterCapability = async (input: {
    name: string;
    domain: CapabilityDomain;
    description: string;
    boundary: CapabilityBoundary;
    requiredPermissions?: string[];
  }) => {
    const updated = await registerCapability(input);
    setCapabilities(updated);
  };

  const handleSubmitLearningFeedback = async (input: {
    scope: LearningScope;
    rating: number;
    helpful: boolean;
    comment: string;
  }) => {
    try {
      await submitLearningFeedback(input);
    } finally {
      await loadAllState();
    }
  };

  const handleReviewLearningProposal = async (id: string, decision: 'approve' | 'reject') => {
    await reviewLearningProposal(id, decision);
    await loadAllState();
  };

  const handleRunCyberAssessment = async (input: {
    text?: string;
    code?: string;
    target?: string;
    sector?: CyberSector;
    requestIntrusive?: boolean;
  }): Promise<CyberAssessmentReport> => {
    const res = await runCyberAssessmentApi(input);
    setCyberOverview(res.overview);
    await loadAllState();
    return res.report;
  };

  const handleRegisterCyberScope = async (input: {
    target: string;
    sector: CyberSector;
    environment: 'lab' | 'staging' | 'production';
    authorizedBy: string;
    ticketRef: string;
    allowIntrusive: boolean;
  }) => {
    const res = await registerCyberScopeApi(input);
    setCyberOverview(res.overview);
    await loadAllState();
  };

  const handleRegisterCyberIoc = async (input: {
    kind: IocKind;
    value: string;
    threatActor?: string;
    severity?: CyberSeverity;
    tlp?: 'CLEAR' | 'GREEN' | 'AMBER' | 'RED';
  }) => {
    const res = await registerCyberIocApi(input);
    setCyberOverview(res.overview);
    await loadAllState();
  };

  const handleRunCyberPurpleTeam = async (input: {
    target: string;
    sector?: CyberSector;
  }): Promise<PurpleTeamExerciseResult> => {
    const res = await runCyberPurpleTeamApi(input);
    setCyberOverview(res.overview);
    await loadAllState();
    return res.result;
  };

  const handleRegisterCyberYaraRule = async (input: {
    name: string;
    description: string;
    severity?: CyberSeverity;
    patterns: string[];
    minMatches?: number;
  }): Promise<YaraRuleSpec> => {
    const res = await registerCyberYaraRuleApi(input);
    setCyberOverview(res.overview);
    await loadAllState();
    return res.rule;
  };

  const handleSetCyberEmergencyStop = async (input: {
    enabled: boolean;
    reason?: string;
  }): Promise<CyberGovernanceState> => {
    const res = await setCyberEmergencyStopApi({ ...input, role: 'admin' });
    setCyberOverview(res.overview);
    await loadAllState();
    return res.governance;
  };

  const handleUpdateHumanProfile = async (input: {
    preferredStyle?: InteractionStyle;
    preferredDirectness?: 'concise' | 'balanced' | 'detailed';
    preferredHumor?: 'none' | 'light' | 'witty';
    privacy?: Partial<HumanPrivacySettings>;
  }) => {
    const res = await updateHumanProfileApi(input);
    setHumanProfile(res.profile);
    setHumanQuality(res.quality);
    await loadAllState();
  };

  const handleDeleteHumanProfile = async () => {
    const res = await deleteHumanProfileApi();
    setHumanProfile(res.profile);
    setHumanQuality(res.quality);
    await loadAllState();
  };

  const handleRecordHumanFeedback = async (input: {
    empathyAppropriateness: number;
    clarityScore: number;
    trustAlignment: number;
    toneMatch: number;
    boundaryPrevented?: boolean;
  }) => {
    const res = await recordHumanFeedbackApi(input);
    setHumanQuality(res.quality);
    await loadAllState();
  };

  const handleRegisterRecoveryAccount = async (input: {
    label: string;
    category: AccountCategory;
    providerId?: string;
    identifier: string;
    linkedPrimaryEmailLabel?: string;
    configuredMethods?: RecoveryMethodKind[];
    mfaEnabled?: boolean;
    passkeyConfigured?: boolean;
    backupCodesStoredOffline?: boolean;
    trustedDevicesCount?: number;
    identityDocReadiness?: Partial<Omit<IdentityDocReadiness, 'redactionNotice'>>;
    notes?: string;
  }) => {
    const res = await registerRecoveryAccountApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
  };

  const handleDeleteRecoveryAccount = async (id: string) => {
    const res = await deleteRecoveryAccountApi(id, 'developer');
    setRecoveryOverview(res.overview);
    await loadAllState();
  };

  const handleBulkUpdateRecoveryAccounts = async (input: {
    accountIds: string[];
    operation: BulkAccountOperation;
    status?: AccountRecoveryStatus;
  }): Promise<BulkAccountUpdateResult> => {
    const res = await bulkUpdateRecoveryAccountsApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
    return res;
  };

  const handleExportRecoveryAccounts = async (input: {
    accountIds: string[];
    format: 'json' | 'csv';
  }): Promise<PhoenixAccountExportBundle> => {
    const res = await exportRecoveryAccountsApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
    return res.bundle;
  };

  const handleExportEncryptedRecoveryBackup = async (input: {
    accountIds?: string[];
  } = {}): Promise<{
    backup: PhoenixEncryptedBackupFile;
    filename: string;
    mimeType: string;
    accountCount: number;
  }> => {
    const res = await exportEncryptedRecoveryBackupApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
    return {
      backup: res.backup,
      filename: res.filename,
      mimeType: res.mimeType,
      accountCount: res.accountCount,
    };
  };

  const handleImportEncryptedRecoveryBackup = async (input: {
    backup: unknown;
    mode?: 'merge' | 'replace';
  }): Promise<PhoenixEncryptedBackupImportResult> => {
    const res = await importEncryptedRecoveryBackupApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
    return res.result;
  };

  const handleStartRecoveryCase = async (input: {
    accountId?: string;
    accountLabel?: string;
    category?: AccountCategory;
    providerId?: string;
    scenario: RecoveryScenario;
    notes?: string;
  }) => {
    const res = await startRecoveryCaseApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
  };

  const handleUpdateRecoveryStep = async (input: {
    caseId: string;
    stepId: string;
    completed: boolean;
  }) => {
    const res = await updateRecoveryCaseStepApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
  };

  const handleConfirmRecoveryOutcome = async (input: {
    caseId: string;
    confirmedRecovered: boolean;
    providerReviewPending?: boolean;
  }) => {
    const res = await confirmRecoveryOutcomeApi({ ...input, role: 'developer' });
    setRecoveryOverview(res.overview);
    await loadAllState();
  };

  const handleRequestRecoveryCaseAction = async (input: {
    caseId: string;
    actionKind:
      | 'export_support_packet'
      | 'compromise_lockdown_alert'
      | 'purge_expired_cases'
      | 'idp_session_revoke_request';
  }) => {
    const res = await requestRecoveryActionApprovalApi({ ...input, role: 'admin' });
    setRecoveryOverview(res.overview);
    await loadAllState();
  };

  const handleApplyRecoveryRetention = async (input: {
    caseRetentionDays?: number;
    historyRetentionDays?: number;
  }) => {
    const res = await applyRecoveryRetentionApi({ ...input, role: 'admin' });
    setRecoveryOverview(res.overview);
    await loadAllState();
  };

  const handleCheckAccountExposure = async (input: {
    accountLabel: string;
    category?: AccountCategory;
    notes?: string;
  }): Promise<PhoenixExposureCheckResult> => {
    const res = await checkAccountExposureApi(input);
    return res.check;
  };

  const handleResetAll = async () => {
    await resetBrainState();
    setLiveResults([]);
    setLiveCritiques([]);
    setLiveStatuses({});
    setFinalResult(null);
    await loadAllState();
  };

  const handleNewTaskClick = () => {
    setActiveTab('workbench');
    setTimeout(() => {
      intentInputRef.current?.focus();
    }, 50);
  };

  const latestTraceMap: Partial<Record<SubmoduleKind, SubmoduleResult>> = {};
  for (const step of liveResults) {
    latestTraceMap[step.module] = step;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Case A: Google Maps Demo Key Quota-Exceeded Sticky Amber Banner */}
      {mapsQuotaExceeded && !quotaBannerDismissed && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-950"
        >
          <span>
            Google Maps Demo Key quota reached. Switch to your own Google Cloud API key to continue
            using Maps features without interruption.{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold hover:text-amber-800"
            >
              Learn how to upgrade
            </a>
          </span>
          <button
            type="button"
            onClick={() => setQuotaBannerDismissed(true)}
            className="px-2 py-0.5 text-[11px] font-medium text-amber-900 border border-amber-300 rounded hover:bg-amber-100 shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Three-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8 sticky top-0 z-20">
        <a
          href="#workbench"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('workbench');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Cortexis
        </a>

        <nav className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'assistant', label: 'Assistant' },
              { id: 'workbench', label: 'Workbench' },
              { id: 'studio', label: 'Multimodal & Maps' },
              { id: 'recovery', label: 'Phoenix Recovery' },
              { id: 'architecture', label: 'Architecture' },
              { id: 'memory', label: 'Memory & Evolution' },
              { id: 'docs', label: 'Integration API' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-blue-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleNewTaskClick}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Task
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row">
        <SubmoduleSidebar
          modules={modules}
          activeModule={activeModule}
          selectedModule={selectedModule}
          liveStatuses={liveStatuses}
          latestTrace={latestTraceMap}
          togglingKind={togglingKind}
          isConnected={brainConnected}
          defaultModel={defaultModel}
          telemetry={telemetry}
          onToggleModule={handleToggleModule}
          onSelectModule={(kind) => {
            setSelectedModule(kind);
            if (activeTab !== 'workbench') {
              setActiveTab('workbench');
            }
          }}
        />

        <main className="flex-1 min-w-0 flex justify-center">
          <div className="flex-1 min-w-0 max-w-5xl flex flex-col">
            <div className="px-6 lg:px-8 pt-6 lg:pt-8">
              <BrainLinkView
                modules={modules}
                telemetry={telemetry}
                defaultModel={defaultModel}
                defaultThinkingMode={defaultThinkingMode}
                hasApiKeyConfigured={hasApiKeyConfigured}
                isConnected={brainConnected}
                isRunning={isRunning}
                activeModule={activeModule}
                selectedModule={selectedModule}
                liveStatuses={liveStatuses}
                latestTrace={latestTraceMap}
                finalResult={finalResult}
                errorMessage={errorMessage}
                togglingKind={togglingKind}
                onSelectModule={(kind) => setSelectedModule(kind)}
                onToggleModule={handleToggleModule}
                onRefreshLink={loadAllState}
                onOpenArchitecture={() => setActiveTab('architecture')}
              />
            </div>

            {activeTab === 'assistant' && (
              <AssistantView
                authToken={authToken}
                authUser={authUser}
                quota={authQuota}
                onAuthChange={({ token, user, quota }) => {
                  setAuthToken(token);
                  setAuthUser(user);
                  setAuthQuota(quota);
                }}
                onQuotaUpdate={(q) => setAuthQuota(q)}
              />
            )}

            {activeTab === 'workbench' && (
              <WorkbenchView
                modules={modules}
                defaultPermissions={defaultPermissions}
                selectedModule={selectedModule}
                activeModule={activeModule}
                liveStatuses={liveStatuses}
                liveResults={liveResults}
                liveCritiques={liveCritiques}
                finalResult={finalResult}
                pendingApprovals={pendingApprovals}
                isRunning={isRunning}
                errorMessage={errorMessage}
                hasApiKeyConfigured={hasApiKeyConfigured}
                intentInputRef={intentInputRef}
                prefillTask={prefillTask}
                onDispatch={handleDispatch}
                onResolveApproval={handleResolveApproval}
                onClearFilter={() => setSelectedModule(null)}
              />
            )}

            {activeTab === 'studio' && (
              <StudioMapsView
                hasApiKeyConfigured={hasApiKeyConfigured}
                onSendToWorkbench={(text) => {
                  setPrefillTask({ intent: text, key: Date.now() });
                  setActiveTab('workbench');
                  setTimeout(() => intentInputRef.current?.focus(), 60);
                }}
              />
            )}

            {activeTab === 'recovery' && (
              <RecoveryDashboardView
                overview={recoveryOverview}
                pendingApprovals={pendingApprovals}
                onRegisterAccount={handleRegisterRecoveryAccount}
                onDeleteAccount={handleDeleteRecoveryAccount}
                onBulkUpdateAccounts={handleBulkUpdateRecoveryAccounts}
                onExportAccounts={handleExportRecoveryAccounts}
                onExportEncryptedBackup={handleExportEncryptedRecoveryBackup}
                onImportEncryptedBackup={handleImportEncryptedRecoveryBackup}
                onStartCase={handleStartRecoveryCase}
                onUpdateStep={handleUpdateRecoveryStep}
                onConfirmOutcome={handleConfirmRecoveryOutcome}
                onRequestCaseAction={handleRequestRecoveryCaseAction}
                onResolveApproval={handleResolveApproval}
                onApplyRetention={handleApplyRecoveryRetention}
                onCheckExposure={handleCheckAccountExposure}
              />
            )}

            {activeTab === 'architecture' && (
              <ArchitectureView
                modules={modules}
                capabilities={capabilities}
                telemetry={telemetry}
                modelPerformance={modelPerformance}
                calibration={calibration}
                onSelectInWorkbench={(kind) => {
                  setSelectedModule(kind);
                  setActiveTab('workbench');
                }}
                onRegisterCapability={handleRegisterCapability}
              />
            )}

            {activeTab === 'memory' && (
              <MemoryEvolutionView
                memories={memories}
                evolutionRules={evolutionRules}
                snapshots={snapshots}
                lastBenchmark={lastBenchmark}
                pendingApprovals={pendingApprovals}
                auditLogs={auditLogs}
                forecasts={forecasts}
                calibration={calibration}
                tools={tools}
                learningProposals={learningProposals}
                learningFeedback={learningFeedback}
                learningSummary={learningSummary}
                cyberOverview={cyberOverview}
                humanProfile={humanProfile}
                humanQuality={humanQuality}
                onAddMemory={handleAddMemory}
                onPruneMemories={handlePruneMemories}
                onDeleteMemory={handleDeleteMemory}
                onDeleteRule={handleDeleteRule}
                onCreateSnapshot={handleCreateSnapshot}
                onRollbackSnapshot={handleRollbackSnapshot}
                onRunBenchmarks={handleRunBenchmarks}
                onResolveApproval={handleResolveApproval}
                onResolveForecast={handleResolveForecast}
                onRunQuantitativeOracle={handleRunQuantitativeOracle}
                onRegisterTool={handleRegisterTool}
                onSubmitLearningFeedback={handleSubmitLearningFeedback}
                onReviewLearningProposal={handleReviewLearningProposal}
                onRunCyberAssessment={handleRunCyberAssessment}
                onRegisterCyberScope={handleRegisterCyberScope}
                onRegisterCyberIoc={handleRegisterCyberIoc}
                onRunCyberPurpleTeam={handleRunCyberPurpleTeam}
                onRegisterCyberYaraRule={handleRegisterCyberYaraRule}
                onSetCyberEmergencyStop={handleSetCyberEmergencyStop}
                onUpdateHumanProfile={handleUpdateHumanProfile}
                onDeleteHumanProfile={handleDeleteHumanProfile}
                onRecordHumanFeedback={handleRecordHumanFeedback}
                onResetAll={handleResetAll}
              />
            )}

            {activeTab === 'docs' && <IntegrationDocsView latestResult={finalResult} />}
          </div>
        </main>
      </div>
    </div>
  );
}
