export type SubmoduleKind =
  | 'security'
  | 'multimodal'
  | 'intelligence'
  | 'memory'
  | 'human_social'
  | 'research'
  | 'cyber'
  | 'reasoning'
  | 'prediction'
  | 'decision'
  | 'action'
  | 'verification'
  | 'evolution'
  | 'learning'
  | 'phoenix_recovery';

export type ThinkingMode = 'fast' | 'balanced' | 'high' | 'xhigh';
export type BrainModel =
  | 'gemini-4-hydrogen'
  | 'gemini-4-carbon'
  | 'gemini-4-neon'
  | 'gemini-3.1-flash-lite';

export type UserRole = 'viewer' | 'operator' | 'developer' | 'admin';

export type MemoryCategory =
  | 'working'
  | 'short_term'
  | 'long_term'
  | 'episodic'
  | 'semantic'
  | 'procedural'
  | 'project'
  | 'task_history'
  | 'preference'
  | 'knowledge';

export type CapabilityDomain =
  | 'reasoning'
  | 'programming'
  | 'research'
  | 'multimodal'
  | 'creative'
  | 'prediction'
  | 'decision'
  | 'automation'
  | 'memory'
  | 'mathematics'
  | 'finance'
  | 'security'
  | 'cyber'
  | 'forensics'
  | 'science'
  | 'education'
  | 'business'
  | 'communication'
  | 'identity_recovery'
  | 'external';

export type CapabilityBoundary =
  | 'direct'
  | 'external_tool_required'
  | 'permission_required';

export interface MultimodalAttachment {
  name: string;
  mimeType: string;
  dataBase64?: string;
  text?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
  retrievedAt?: string;
  reliabilityNote?: string;
}

export interface GroundedSearchResponse {
  summary: string;
  sources: GroundingSource[];
}

export interface MapsGroundingPlace {
  title: string;
  uri: string;
  reviewSnippets?: string[];
  latLng?: { latitude: number; longitude: number };
}

export interface GroundedMapsResponse {
  summary: string;
  sources: GroundingSource[];
  places: MapsGroundingPlace[];
}

export interface AudioTranscriptionResult {
  transcript: string;
  model: string;
  mimeType: string;
  transcribedAt: string;
}

export type ImageAspectRatio = '1:1' | '3:4' | '4:3' | '9:16' | '16:9' | '1:4' | '1:8' | '4:1' | '8:1';
export type ImageResolutionSize = '1K' | '2K' | '4K';

export interface ImageGenerationResult {
  imageBase64: string;
  mimeType: string;
  dataUrl: string;
  text?: string;
  sources: GroundingSource[];
  model: string;
  aspectRatio: ImageAspectRatio;
  imageSize: ImageResolutionSize;
  generatedAt: string;
}

export type VideoAspectRatio = '16:9' | '9:16';

export interface VideoGenerationResult {
  videoBase64?: string;
  videoUri?: string;
  dataUrl?: string;
  mimeType: string;
  model: string;
  aspectRatio: VideoAspectRatio;
  mode: 'text_to_video' | 'image_to_video';
  generatedAt: string;
}

export interface ChatTurnMessage {
  role: 'user' | 'model';
  text: string;
}

export interface ChatTurnRequest {
  model?: BrainModel;
  thinkingMode?: ThinkingMode;
  systemInstruction?: string;
  history: ChatTurnMessage[];
  message: string;
}

export interface ChatTurnResponse {
  reply: string;
  model: BrainModel;
  thinkingMode: ThinkingMode;
  repliedAt: string;
}

export interface CritiqueRecord {
  cycle: number;
  trigger:
    | 'low_confidence'
    | 'high_risk_forecast'
    | 'action_failure'
    | 'workflow_gap'
    | 'verification_issue'
    | 'engine_disagreement'
    | 'math_or_constraint_failure'
    | 'human_social_boundary';
  reason: string;
  timestamp: string;
}

export type IntelligenceStrategy =
  | 'first_principles_decomposition'
  | 'quantitative_ensemble'
  | 'causal_root_cause'
  | 'multi_criteria_mcda'
  | 'adversarial_verification'
  | 'multimodal_synthesis';

export type ReasoningMode =
  | 'deductive'
  | 'inductive'
  | 'abductive'
  | 'formal_logic'
  | 'mathematical'
  | 'causal'
  | 'scientific'
  | 'strategic'
  | 'programming';

export interface MathVerificationCheck {
  expression: string;
  expectedValue?: number;
  computedValue: number;
  passed: boolean;
  method: 'arithmetic_eval' | 'calculus_derivative' | 'calculus_integral' | 'statistics' | 'optimization';
  detail: string;
}

export interface CausalGraphAnalysis {
  nodes: string[];
  edges: Array<{ from: string; to: string; mechanism?: string }>;
  isDag: boolean;
  cycleNodes: string[];
  rootCauses: string[];
  confounders: Array<{
    confounder: string;
    treatment: string;
    outcome: string;
    note: string;
  }>;
  interventionsEvaluated: Array<{
    intervention: string;
    affectedDescendants: string[];
    estimatedDirection: 'reduces_risk' | 'increases_risk' | 'mixed';
  }>;
}

export interface ConstraintCheckResult {
  constraint: string;
  satisfied: boolean;
  detail: string;
}

export interface CodeComplexityAnalysis {
  estimatedTimeComplexity: string;
  estimatedSpaceComplexity: string;
  maxLoopNesting: number;
  hasRecursion: boolean;
  bracesBalanced: boolean;
  suggestedTests: string[];
}

export interface CompetingHypothesis {
  hypothesis: string;
  supportScore: number;
  falsifyingEvidence: string[];
}

export interface ModelPerformanceMetric {
  model: BrainModel;
  calls: number;
  successes: number;
  errors: number;
  avgLatencyMs: number;
  avgCostUsd: number;
  qualityScore: number;
}

export interface ModelCollaborationComparison {
  primaryModel: BrainModel;
  secondaryModel: BrainModel;
  agreementScore: number;
  disagreementDetected: boolean;
  disagreementTopics: string[];
  synthesizedSummary: string;
}

export interface CapabilityDescriptor {
  id: string;
  name: string;
  domain: CapabilityDomain;
  pack?: string;
  description: string;
  boundary: CapabilityBoundary;
  recommendedModel: string;
  requiredPermissions: string[];
  tags: string[];
  available: boolean;
}

export interface WorkflowStepResult {
  id: string;
  title: string;
  domain: CapabilityDomain;
  objective: string;
  dependsOn: string[];
  parallelGroup?: string;
  toolName?: string;
  requiredPermissions: string[];
  status:
    | 'executed'
    | 'blocked_permission'
    | 'unregistered_external_tool'
    | 'awaiting_approval'
    | 'failed'
    | 'skipped';
  boundary: CapabilityBoundary;
  output?: string;
  data?: Record<string, unknown>;
  error?: string;
  durationMs: number;
}

export interface CapabilityAudit {
  directExecuted: string[];
  externalToolsRequired: Array<{
    name: string;
    objective: string;
    reason: string;
  }>;
  permissionsRequired: Array<{
    capability: string;
    permission: string;
    reason: string;
  }>;
  approvalsRequired: Array<{
    approvalId: string;
    toolName: string;
    reason: string;
  }>;
}

export interface SubmoduleMetadata {
  kind: SubmoduleKind;
  name: string;
  description: string;
  version: string;
  enabled: boolean;
  state: Record<string, unknown>;
}

export interface ActionToolSummary {
  name: string;
  description: string;
  domain?: CapabilityDomain;
  requiredPermissions?: string[];
  requiresApproval?: boolean;
  sandboxed?: boolean;
  parameters: Record<
    string,
    {
      type: string;
      description: string;
      required?: boolean;
    }
  >;
}

export interface MemoryRecord {
  id: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  importance: number;
  sessionId?: string;
  projectId?: string;
  source?: string;
  version: number;
  contradictsIds?: string[];
  ttlHours?: number;
  expiresAt?: string;
  createdAt: string;
  updatedAt?: string;
  sourceTaskId?: string;
}

export interface EvolutionRecord {
  id: string;
  rule: string;
  rationale: string;
  domain: string;
  confidence: number;
  appliedCount: number;
  createdAt: string;
  sourceTaskId?: string;
}

export interface EvolutionSnapshot {
  id: string;
  version: string;
  note: string;
  rules: EvolutionRecord[];
  benchmarkScore?: number;
  createdAt: string;
}

export interface BenchmarkReport {
  id: string;
  executedAt: string;
  passedCount: number;
  totalCount: number;
  score: number;
  results: Array<{
    name: string;
    passed: boolean;
    durationMs: number;
    detail: string;
  }>;
}

export interface ApprovalRequest {
  id: string;
  taskId: string;
  toolName: string;
  args: Record<string, unknown>;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: string;
  resolvedBy?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  event: string;
  actor: string;
  role: UserRole;
  taskId?: string;
  detail: string;
  severity: 'info' | 'warning' | 'security';
}

export interface CalibrationBin {
  range: string;
  count: number;
  avgPredicted: number;
  empiricalRate: number;
}

export interface AccuracyTrendPoint {
  index: number;
  forecastId: string;
  statement: string;
  timestamp: string;
  brierScore: number;
  accuracyScore: number;
  rollingAccuracy: number;
  cumulativeAccuracy: number;
  olsFittedAccuracy?: number;
  isAnomaly?: boolean;
  zScore?: number;
}

export interface HistoricalAccuracyTrend {
  observations: number;
  trajectory: 'improving' | 'degrading' | 'stable' | 'insufficient_data';
  momentum: 'accelerating' | 'decelerating' | 'steady';
  slopePerForecast: number;
  rSquared: number;
  rollingWindowSize: number;
  latestAccuracy: number | null;
  latestRollingAccuracy: number | null;
  cumulativeAccuracy: number | null;
  projectedNextAccuracy: number | null;
  projectedInterval95: [number, number] | null;
  anomalyCount: number;
  points: AccuracyTrendPoint[];
}

export interface ForecastRecord {
  id: string;
  taskId?: string;
  statement: string;
  predictedProbability: number;
  rawProbability?: number;
  confidenceInterval: [number, number];
  createdAt: string;
  resolved: boolean;
  actualOccurred?: boolean;
  brierScore?: number;
  logLoss?: number;
  resolvedAt?: string;
}

export interface OracleCalibrationStats {
  totalForecasts: number;
  resolvedCount: number;
  meanBrierScore: number | null;
  meanLogLoss: number | null;
  expectedCalibrationError: number | null;
  calibrationBias: 'overconfident' | 'underconfident' | 'balanced' | 'insufficient_data';
  calibrationStatus: 'uncalibrated_no_outcomes' | 'well_calibrated' | 'needs_recalibration';
  bins: CalibrationBin[];
  accuracyTrend?: HistoricalAccuracyTrend;
}

export type ForecastingModelId =
  | 'genesis_ensemble'
  | 'holt_smoothing'
  | 'ols_linear'
  | 'moving_average_3'
  | 'naive_persistence';

export interface ModelBenchmarkMetrics {
  modelId: ForecastingModelId;
  modelName: string;
  family: string;
  mae: number;
  rmse: number;
  mapePct: number;
  directionalAccuracyPct: number;
  interval95CoveragePct: number;
  nextStepEstimate: number;
  horizonForecasts: Array<{ step: number; estimate: number }>;
  predictions: Array<{
    index: number;
    actual: number;
    predicted: number;
    absError: number;
  }>;
  rank: number;
  isWinner: boolean;
  computeTimeMs: number;
}

export interface ModelComparisonReport {
  datasetLength: number;
  evaluationPoints: number;
  dataset: number[];
  winnerModelId: ForecastingModelId;
  winnerModelName: string;
  models: ModelBenchmarkMetrics[];
  calibrationBaselineComparison?: {
    evaluatedForecasts: number;
    calibratedBrier: number;
    rawBrier: number;
    uniformBaselineBrier: number;
    calibratedLogLoss: number;
    rawLogLoss: number;
  };
}

export interface SensitivityDriver {
  outcome: string;
  varianceContribution: number;
  correlation: number;
}

export interface TimeSeriesHorizonPoint {
  step: number;
  estimate: number;
  holtEstimate: number;
  olsEstimate: number;
  interval95: [number, number];
}

export interface TimeSeriesAnomaly {
  index: number;
  value: number;
  zScore: number;
  direction: 'spike_high' | 'drop_low';
}

export interface BayesianSignal {
  label: string;
  likelihoodGivenTrue: number;
  likelihoodGivenFalse: number;
}

export interface BayesianUpdateTrace {
  prior: number;
  posterior: number;
  likelihoodRatioProduct: number;
  logOddsDelta: number;
  steps: Array<{
    label: string;
    priorBefore: number;
    posteriorAfter: number;
    likelihoodRatio: number;
  }>;
}

export interface MonteCarloSummary {
  trials: number;
  meanRiskExposure: number;
  stdDev: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
  valueAtRisk95: number;
  conditionalVaR95: number;
  confidenceInterval95: [number, number];
  sensitivityDrivers: SensitivityDriver[];
}

export interface TimeSeriesTrend {
  observations: number;
  slope: number;
  rSquared: number;
  direction: 'upward' | 'downward' | 'stable';
  momentum: 'accelerating' | 'decelerating' | 'steady';
  volatility: number;
  nextEstimate: number;
  interval95: [number, number];
  horizonForecasts: TimeSeriesHorizonPoint[];
  anomalies: TimeSeriesAnomaly[];
}

export interface SeasonalityReport {
  detected: boolean;
  dominantPeriod: number | null;
  autocorrelationStrength: number;
  lagCorrelations: Array<{ lag: number; acf: number }>;
}

export interface DataQualityReport {
  rawObservations: number;
  validObservations: number;
  imputedCount: number;
  outlierCount: number;
  completenessScore: number;
  sourceReliability: 'high' | 'moderate' | 'low';
  freshnessStatus: 'current' | 'aging' | 'unspecified';
}

export interface StatisticalHypothesisTest {
  testType: 'welch_t_test' | 'one_sample_t_test' | 'proportion_z_test';
  testStatistic: number;
  degreesOfFreedom: number;
  pValueEstimate: number;
  effectSize: number;
  rejectNullAt05: boolean;
  interpretation: string;
}

export interface StressTestScenario {
  name: string;
  shockDescription: string;
  stressedMeanExposure: number;
  stressedVaR95: number;
  deltaOverBaseline: number;
}

export interface AgentSimulationSummary {
  agentsCount: number;
  steps: number;
  finalAdoptionOrActiveRate: number;
  peakContagionOrLoadRate: number;
  tippingPointReachedStep: number | null;
  p10Rate: number;
  p90Rate: number;
}

export interface ForecastDriftReport {
  status: 'stable' | 'warning' | 'drift_detected' | 'insufficient_data';
  recentBrier: number | null;
  baselineBrier: number | null;
  brierShift: number | null;
  recalibrationRecommended: boolean;
  note: string;
}

export interface SafetyFactorContribution {
  factor: string;
  impact: 'positive' | 'neutral' | 'negative';
  weightPct: number;
  detail: string;
}

export interface MatchupExamFactor {
  factor: string;
  status: 'favorable' | 'neutral' | 'caution' | 'missing_live_data';
  finding: string;
}

export interface MatchupMarketOption {
  market: string;
  selection: string;
  decimalOdds?: number;
  openingDecimalOdds?: number;
  oddsMovement?: 'shortening' | 'drifting' | 'stable';
  historicalWinRate?: number;
  impliedProbability?: number;
  estimatedProbability: number;
  conservativeLowerBound: number;
  safetyScore: number;
  safetyConfidenceScore: number;
  confidenceRating: 'high' | 'moderate' | 'low';
  informingFactors: SafetyFactorContribution[];
  expectedValuePct?: number;
  downsideRiskNote: string;
  keyRiskFactors: string[];
}

export interface MatchupSafetyAnalysis {
  matchupTitle: string;
  sportOrGame: string;
  safetyConfidenceScore: number;
  keyInformingFactors: SafetyFactorContribution[];
  humanExaminationChecklist: MatchupExamFactor[];
  evaluatedOptions: MatchupMarketOption[];
  safestOption: MatchupMarketOption | null;
  recommendedStance: 'safest_conservative_option' | 'small_hedged_position' | 'no_bet_pass';
  noBetReason?: string;
  missingLiveDataWarnings: string[];
  uncertaintyDisclaimer: string;
}

export interface PredictionOutput {
  scenarios: Array<{
    outcome: string;
    probability: number;
    rawProbability?: number;
    impact: 'low' | 'medium' | 'high';
    expectedImpactScore?: number;
    safetyConfidenceScore?: number;
    informingFactors?: SafetyFactorContribution[];
    leadingIndicator?: string;
    mitigation: string;
  }>;
  risks: string[];
  recommendedNextStep: string;
  overallConfidence: number;
  epistemicNote: string;
  horizon?: string;
  assumptions?: string[];
  relevantEvidence?: string[];
  influentialVariables?: string[];
  uncertainties?: string[];
  monteCarlo?: MonteCarloSummary;
  timeSeriesTrend?: TimeSeriesTrend;
  seasonality?: SeasonalityReport;
  dataQuality?: DataQualityReport;
  bayesianTrace?: BayesianUpdateTrace;
  hypothesisTest?: StatisticalHypothesisTest;
  stressTests?: StressTestScenario[];
  agentSimulation?: AgentSimulationSummary;
  driftReport?: ForecastDriftReport;
  matchupSafetyAnalysis?: MatchupSafetyAnalysis;
  forecastIds?: string[];
}

export interface VerificationReport {
  passed: boolean;
  overallScore: number;
  independentReviewUsed: boolean;
  logicalConsistency: 'consistent' | 'warnings' | 'contradiction_detected';
  mathChecksRun: number;
  mathChecksPassed: number;
  epistemicGroundingRatio?: number;
  injectionWarnings: string[];
  hallucinationRisks: string[];
  issues: string[];
  epistemicClassification: {
    verifiedFacts: string[];
    estimatesAndPredictions: string[];
    assumptions: string[];
    unknowns: string[];
  };
}

export interface ResearchCitation {
  id: string;
  title: string;
  sourceType: 'primary_data' | 'host_payload' | 'memory_verified' | 'web_grounded' | 'unverified_claim';
  credibilityScore: number;
  freshness: 'fresh' | 'aging' | 'stale' | 'timeless';
  uri?: string;
  retrievedAt?: string;
  excerpt: string;
}

export interface ResearchOutput {
  citations: ResearchCitation[];
  facts: string[];
  estimates: string[];
  assumptions: string[];
  unknowns: string[];
  contradictions: string[];
  averageCredibility: number;
  summary: string;
}

export interface MultimodalAnalysisOutput {
  totalAttachments: number;
  modalitiesDetected: string[];
  requiresMultimodalModel: boolean;
  permissionAuthorized: boolean;
  items: Array<{
    name: string;
    mimeType: string;
    modality: string;
    sizeBytes: number;
    validSignature: boolean;
    detectedFormat: string;
    summary: string;
  }>;
  warnings: string[];
}

export interface DecisionRecord {
  id: string;
  taskId?: string;
  recommendedOptionId: string;
  recommendedOptionLabel: string;
  predictedScore: number;
  createdAt: string;
  evaluated: boolean;
  actualOutcomeScore?: number;
  qualityDelta?: number;
  notes?: string;
  evaluatedAt?: string;
}

export interface StrategicDecisionOutput {
  method: 'mcda_weighted_pareto' | 'mcda_bayesian_expected_utility';
  decisionId?: string;
  recommendedOptionId: string;
  recommendedOptionLabel: string;
  scoreMarginOverRunnerUp: number;
  sensitivityNote: string;
  rankedOptions: Array<{
    id: string;
    label: string;
    weightedScore: number;
    riskAdjustedScore: number;
    expectedUtility?: number;
    certaintyEquivalent?: number;
    benefitToCostRatio?: number;
    reversibility?: 'reversible' | 'partially_reversible' | 'irreversible';
    feasible?: boolean;
    violatedConstraints?: string[];
    paretoOptimal: boolean;
    rank: number;
  }>;
  tradeoffs: string[];
  uncertaintyNote: string;
  executionGate?: 'recommend_only' | 'approval_required_before_action';
  flipConditions?: string[];
  evpi?: number;
  gameTheory?: {
    minimaxRegretWinnerId: string;
    maximinRobustWinnerId: string;
    pureNashEquilibria: Array<{ rowOption: string; colState: string; payoff: number }>;
    note: string;
  };
  workflowSteps?: string[];
}

export interface SecurityInspectionOutput {
  passed: boolean;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  role: UserRole;
  effectivePermissions: string[];
  injectionWarnings: string[];
  secretRedactions: string[];
  pathTraversalFlags: string[];
  ssrfFlags: string[];
  blockedReasons: string[];
}

export type LearningScope = 'user_preference' | 'general_knowledge';

export interface LearningProposal {
  id: string;
  scope: LearningScope;
  title: string;
  proposedAdaptation: string;
  rationale: string;
  confidence: number;
  evidenceCount: number;
  status: 'pending' | 'approved' | 'rejected';
  sourceTaskId?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface FeedbackRecord {
  id: string;
  taskId?: string;
  scope: LearningScope;
  rating: number;
  helpful: boolean;
  comment: string;
  source: string;
  accepted: boolean;
  rejectionReason?: string;
  createdAt: string;
}

export interface AdaptiveLearningOutput {
  stagedProposalsCount: number;
  pendingCount: number;
  approvedCount: number;
  blockedPoisonAttempts: number;
  recentProposals: LearningProposal[];
}

export type CyberSector =
  | 'government'
  | 'telecom'
  | 'banking_finance'
  | 'energy_utilities'
  | 'healthcare'
  | 'transportation'
  | 'enterprise'
  | 'cloud'
  | 'ics_ot';

export type CyberSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type InteractionStyle =
  | 'professional'
  | 'friendly'
  | 'casual'
  | 'serious'
  | 'humorous'
  | 'supportive'
  | 'executive'
  | 'coaching';

export type SupportNeedKind =
  | 'information'
  | 'practical_advice'
  | 'emotional_support'
  | 'being_heard'
  | 'conflict_mediation'
  | 'boundary_clarity';

export interface EmotionCueAnalysis {
  primaryTone: 'neutral' | 'curious' | 'excited' | 'frustrated' | 'stressed' | 'sad_discouraged' | 'anxious' | 'urgent';
  valence: 'positive' | 'neutral' | 'negative' | 'mixed';
  arousal: 'low' | 'moderate' | 'high';
  humorOrPlayfulnessDetected: boolean;
  ironyOrSarcasmLikelihood: 'low' | 'moderate' | 'high';
  evidenceQuotes: string[];
  interpretationCaveat: string;
}

export interface SocialDynamicContext {
  setting:
    | 'individual'
    | 'workplace_team'
    | 'leadership'
    | 'customer_stakeholder'
    | 'conflict_negotiation'
    | 'security_incident_comms';
  relationshipSensitivity: 'low' | 'moderate' | 'high';
  audienceNeeds: string[];
  recommendedDeescalationOrFraming: string[];
  culturalAndContextCaveats: string[];
}

export interface BehaviorPatternHypothesis {
  observations: string[];
  evidence: string[];
  assumptions: string[];
  alternativeExplanations: string[];
  cognitiveBiasesSpotted: Array<{
    biasName: string;
    evidenceExcerpt: string;
    constructiveCounterFrame: string;
  }>;
  clinicalDiagnosisAttempted: false;
}

export interface HumanPrivacySettings {
  allowMemoryRetention: boolean;
  allowBehavioralAdaptation: boolean;
  allowMultimodalCueAnalysis: boolean;
  optOutUpdatedAt?: string;
}

export interface HumanUserProfile {
  userId: string;
  preferredStyle: InteractionStyle;
  preferredDirectness: 'concise' | 'balanced' | 'detailed';
  preferredHumor: 'none' | 'light' | 'witty';
  communicationNotes: string[];
  privacy: HumanPrivacySettings;
  updatedAt: string;
}

export interface HumanSocialQualityMetrics {
  totalInteractionsEvaluated: number;
  averageEmpathyAppropriateness: number;
  averageClarityScore: number;
  averageTrustAlignment: number;
  averageToneMatch: number;
  boundaryViolationsPrevented: number;
  lastEvaluatedAt?: string;
}

export interface HumanSocialOutput {
  aiIdentityDisclosed: true;
  identityDisclosureStatement: string;
  supportNeed: SupportNeedKind;
  recommendedStyle: InteractionStyle;
  communicationDirectives: string[];
  clarityAndAmbiguity: {
    detectedSubtext: string[];
    clarifyingQuestions: string[];
    indirectCuesNoted: string[];
  };
  emotionCues: EmotionCueAnalysis;
  socialDynamics: SocialDynamicContext;
  behavioralAnalysis: BehaviorPatternHypothesis;
  multimodalCueStatus: {
    textEvidenceUsed: boolean;
    mediaCueAdapterAvailable: false;
    note: string;
  };
  socialEngineeringRiskSignals: string[];
  cyberIncidentCommsGuidance?: {
    audience: 'end_user' | 'executive' | 'technical_team';
    recommendedFraming: string;
    phishingAwarenessTip?: string;
  };
  humanDecisionConsiderations: string[];
  privacyRetentionRespected: boolean;
  boundariesEnforced: string[];
  qualitySnapshot?: HumanSocialQualityMetrics;
}

export type CyberFindingCategory =
  | 'sast'
  | 'crypto'
  | 'pqc'
  | 'soc_siem'
  | 'cti'
  | 'malware_static'
  | 'forensics'
  | 'pentest_scope'
  | 'infra_posture'
  | 'compliance'
  | 'sbom_supply_chain'
  | 'cloud_ai_security'
  | 'zero_trust_iam'
  | 'social_engineering';

export type IocKind = 'ipv4' | 'domain' | 'url' | 'sha256' | 'cve';

export interface IocIndicator {
  id: string;
  kind: IocKind;
  value: string;
  threatActor?: string;
  mitreTechniques: string[];
  severity: CyberSeverity;
  confidence: number;
  tlp: 'CLEAR' | 'GREEN' | 'AMBER' | 'RED';
  source: string;
  verified: boolean;
  firstSeen: string;
  lastSeen: string;
}

export interface CyberFinding {
  id: string;
  category: CyberFindingCategory;
  severity: CyberSeverity;
  cvssEstimate: number;
  title: string;
  description: string;
  location?: string;
  mitreTechnique?: string;
  cweId?: string;
  cveId?: string;
  remediation: string;
  verificationHint: string;
  confidence: number;
}

export interface AuthorizedScope {
  id: string;
  target: string;
  environment: 'lab' | 'staging' | 'production';
  sector: CyberSector;
  authorizedBy: string;
  allowIntrusive: boolean;
  ticketRef: string;
  notes?: string;
  createdAt: string;
  expiresAt?: string;
}

export interface SocEvent {
  id?: string;
  timestamp: string;
  sourceIp?: string;
  destIp?: string;
  user?: string;
  host?: string;
  eventType:
    | 'auth_failure'
    | 'auth_success'
    | 'privilege_escalation'
    | 'process_exec'
    | 'network_outbound'
    | 'file_integrity'
    | 'config_change'
    | 'dns_query'
    | 'data_egress'
    | string;
  outcome?: 'success' | 'failure' | 'blocked' | 'allowed';
  detail?: string;
  severity?: CyberSeverity;
  bytesTransferred?: number;
}

export interface SocAlert {
  id: string;
  ruleId: string;
  title: string;
  severity: CyberSeverity;
  mitreTechnique: string;
  eventCount: number;
  affectedEntities: string[];
  summary: string;
  escalationRecommended: boolean;
  containmentSteps: string[];
  confidenceScore?: number;
  suppressedDuplicates?: number;
  isBehavioralIndicatorOnly?: boolean;
}

export interface ForensicTimelineEntry {
  timestamp: string;
  source: string;
  actor?: string;
  event: string;
  significance: CyberSeverity;
  sha256Digest: string;
}

export interface ChainOfCustodyRecord {
  id: string;
  evidenceLabel: string;
  sha256Hash: string;
  prevRecordHash: string;
  recordHash: string;
  collectedBy: string;
  collectedAt: string;
  action: 'acquired' | 'verified' | 'analyzed' | 'exported';
  notes: string;
}

export interface MalwareStaticReport {
  fileName: string;
  sizeBytes: number;
  sha256: string;
  detectedFormat: string;
  signatureValid: boolean;
  shannonEntropy: number;
  likelyPacked: boolean;
  suspiciousIndicators: string[];
  yaraHeuristicMatches: string[];
  sandboxExecutionNote: string;
}

export interface CryptoAuditSummary {
  findingsCount: number;
  weakAlgorithms: string[];
  weakProtocols: string[];
  pqcReadinessScore: number;
  pqcRecommendations: string[];
}

export interface YaraRuleSpec {
  id: string;
  name: string;
  description: string;
  severity: CyberSeverity;
  patterns: string[];
  minMatches: number;
  createdAt: string;
}

export interface SbomDependencyInput {
  name: string;
  version: string;
  ecosystem?: 'npm' | 'pypi' | 'maven' | 'go' | 'cargo' | 'container' | 'other';
  pinnedDigest?: boolean;
}

export interface SbomAnalysisSummary {
  totalDependencies: number;
  unpinnedCount: number;
  vulnerableDependencies: Array<{
    name: string;
    version: string;
    cveId: string;
    severity: CyberSeverity;
    remediation: string;
  }>;
  supplyChainRiskScore: number;
}

export interface AttackPathNode {
  id: string;
  label: string;
  tier: 'entry_point' | 'pivot' | 'privilege' | 'crown_jewel';
  mitreTechnique?: string;
  severity: CyberSeverity;
}

export interface AttackPathEdge {
  from: string;
  to: string;
  condition: string;
}

export interface AttackPathGraph {
  nodes: AttackPathNode[];
  edges: AttackPathEdge[];
  highestRiskPath: string[];
  chokePointMitigations: string[];
}

export interface CloudAiSecurityFindings {
  cloudIamIssues: string[];
  containerK8sIssues: string[];
  cicdIssues: string[];
  aiModelSecurityIssues: string[];
}

export interface ZeroTrustPosture {
  score: number;
  mfaCoverageSignal: 'verified' | 'partial' | 'gap_detected' | 'unknown';
  segmentationSignal: 'enforced' | 'weak_flat_network' | 'unknown';
  leastPrivilegeViolations: string[];
  secretsRotationNotes: string[];
}

export interface SoarPlaybookAction {
  id: string;
  playbookName: string;
  triggerFindingTitle: string;
  actionType:
    | 'enrich_ioc'
    | 'block_ip_waf'
    | 'isolate_host_edr'
    | 'revoke_sessions'
    | 'rotate_credentials'
    | 'apply_patch'
    | 'notify_stakeholders';
  requiresHumanApproval: boolean;
  approvalId?: string;
  status: 'staged_pending_approval' | 'ready_passive' | 'blocked_emergency_stop' | 'executed';
  steps: string[];
  verificationCheck: string;
}

export interface PurpleTeamExerciseResult {
  id: string;
  target: string;
  sector: CyberSector;
  executedAt: string;
  scopeStatus: CyberAssessmentReport['scopeStatus'];
  simulatedTechniques: Array<{
    mitreTechnique: string;
    name: string;
    expectedTelemetry: string;
    detectedBySoc: boolean;
    coverageGapNote?: string;
  }>;
  detectionCoveragePct: number;
  recommendations: string[];
}

export interface CyberGovernanceState {
  emergencyStop: boolean;
  emergencyStopReason?: string;
  emergencyStopUpdatedAt?: string;
  emergencyStopUpdatedBy?: string;
  maxAssessmentsPerMinute: number;
  recentAssessmentsInWindow: number;
  liveConnectorMode: 'local_verified_analyzers_only';
  externalConnectors: Array<{
    name: string;
    kind: 'siem' | 'edr' | 'ndr' | 'sandbox' | 'scanner' | 'vault';
    status: 'adapter_required';
  }>;
}

export interface CyberAssessmentReport {
  id: string;
  createdAt: string;
  sector: CyberSector;
  nonDisruptiveOnly: boolean;
  target?: string;
  scopeStatus:
    | 'defensive_local_only'
    | 'authorized_passive'
    | 'authorized_intrusive_approved'
    | 'scope_authorization_required'
    | 'non_disruptive_enforced';
  overallRiskScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  findings: CyberFinding[];
  iocsExtracted: Array<{ kind: IocKind; value: string; matchedKnownThreat: boolean }>;
  socAlerts: SocAlert[];
  falsePositiveSuppressedCount?: number;
  malwareStaticReports: MalwareStaticReport[];
  cryptoAudit: CryptoAuditSummary;
  sbomSummary?: SbomAnalysisSummary;
  cloudAiFindings?: CloudAiSecurityFindings;
  zeroTrustPosture?: ZeroTrustPosture;
  attackPathGraph?: AttackPathGraph;
  soarPlaybooks?: SoarPlaybookAction[];
  humanIncidentBrief?: string;
  forensicTimeline: ForensicTimelineEntry[];
  custodyRecord?: ChainOfCustodyRecord;
  remediationRoadmap: Array<{
    priority: number;
    title: string;
    effort: 'immediate' | 'short_term' | 'strategic';
    verificationStep: string;
  }>;
  governanceNotice: string;
  certificationDisclaimer: string;
}

export interface CyberOverviewResponse {
  iocs: IocIndicator[];
  scopes: AuthorizedScope[];
  custody: ChainOfCustodyRecord[];
  custodyVerification: {
    valid: boolean;
    checkedCount: number;
    brokenIndex?: number;
  };
  reports: CyberAssessmentReport[];
  yaraRules?: YaraRuleSpec[];
  governance?: CyberGovernanceState;
}

export interface ModuleExecutionSample {
  timestamp: string;
  durationMs: number;
  hadError: boolean;
  status: 'completed' | 'error' | 'skipped' | 'circuit_open';
}

export interface ModuleLatencyMetric {
  calls: number;
  avgMs: number;
  p95Ms?: number;
  errors: number;
  lastStatus?: 'completed' | 'error' | 'skipped' | 'circuit_open';
  recentSamples?: ModuleExecutionSample[];
}

export interface CircuitBreakerSnapshot {
  state: 'closed' | 'open' | 'half_open';
  consecutiveFailures: number;
  openedUntil?: string;
}

export interface ModuleRunTraceSummary {
  calls: number;
  durationMs: number;
  errors: number;
  status: 'completed' | 'error' | 'skipped';
}

export interface TelemetryRunSummary {
  taskId: string;
  intentPreview: string;
  model: BrainModel;
  thinkingMode: ThinkingMode;
  status: 'completed' | 'partial' | 'error';
  durationMs: number;
  verificationScore: number;
  metaQualityScore?: number;
  refinementCycles: number;
  timestamp: string;
  moduleTrace?: Partial<Record<SubmoduleKind, ModuleRunTraceSummary>>;
}

export interface TelemetrySnapshot {
  totalTasks: number;
  cacheHits: number;
  cacheMisses: number;
  cacheHitRatePct?: number;
  fallbacksTriggered: number;
  totalEstimatedCostUsd: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  successRatePct: number;
  errorCount: number;
  health: 'healthy' | 'degraded';
  moduleLatenciesMs: Partial<Record<SubmoduleKind, ModuleLatencyMetric>>;
  circuitBreakers?: Partial<Record<SubmoduleKind, CircuitBreakerSnapshot>>;
  recentRuns?: TelemetryRunSummary[];
}

export interface ActionExecution {
  toolName: string;
  args: Record<string, unknown>;
  status:
    | 'executed'
    | 'skipped'
    | 'failed'
    | 'blocked_permission'
    | 'unregistered_external_tool'
    | 'awaiting_approval';
  boundary: CapabilityBoundary;
  requiredPermission?: string;
  approvalId?: string;
  output?: Record<string, unknown>;
  error?: string;
  durationMs: number;
}

export interface SubmoduleResult {
  module: SubmoduleKind;
  cycle?: number;
  status: 'completed' | 'skipped' | 'error';
  summary: string;
  data: Record<string, unknown>;
  durationMs: number;
  confidence?: number;
  error?: string;
}

export interface EngineDisagreement {
  id: string;
  engines: [SubmoduleKind, SubmoduleKind];
  severity: 'minor' | 'moderate' | 'major';
  topic: string;
  positions: [string, string];
  missingEvidenceToResolve: string[];
  resolutionStatus: 'unresolved_uncertainty' | 'resolved_by_refinement' | 'acknowledged_tradeoff';
}

export interface EngineCollaborationReport {
  participatingEngines: SubmoduleKind[];
  disagreements: EngineDisagreement[];
  consensusReached: boolean;
  unresolvedUncertainties: string[];
  investigationRequests: string[];
  synthesisNote: string;
}

export interface RefinementCycleSnapshot {
  cycle: number;
  confidence: number;
  disagreementsCount: number;
  critiqueTrigger?: CritiqueRecord['trigger'];
  durationMs: number;
}

export interface MetaIntelligenceReport {
  selectedStrategy: IntelligenceStrategy;
  allocatedModel: BrainModel;
  domainReroutedFrom?: BrainModel;
  allocatedMode: ThinkingMode;
  refinementBudget: number;
  reasoningMethodsSelected: ReasoningMode[];
  knowledgeGapsIdentified: string[];
  informationRequests: string[];
  benchmarkScoreUsed: number | null;
  calibrationStatusUsed: OracleCalibrationStats['calibrationStatus'];
  weakConclusionReconsidered: boolean;
  convergenceDelta?: number;
  refinementTrajectory?: RefinementCycleSnapshot[];
  qualityScore: number;
}

export interface BrainResult {
  taskId: string;
  status: 'completed' | 'partial' | 'error';
  output: string;
  deliverable?: {
    type: string;
    content: string;
  };
  structuredOutput: Record<string, unknown>;
  reasoningDetails?: {
    steps: string[];
    counterHypothesis: string;
    causalChain: string[];
    tradeoffs: string[];
    evidence: string[];
    unknowns: string[];
    confidence: number;
    reasoningModesUsed?: ReasoningMode[];
    mathChecks?: MathVerificationCheck[];
    causalGraph?: CausalGraphAnalysis;
    constraintChecks?: ConstraintCheckResult[];
    contradictionsDetected?: string[];
    codeAnalysis?: CodeComplexityAnalysis;
    competingHypotheses?: CompetingHypothesis[];
  };
  oracleDetails?: PredictionOutput;
  securitySummary?: SecurityInspectionOutput;
  multimodalSummary?: MultimodalAnalysisOutput;
  humanSocialDetails?: HumanSocialOutput;
  researchDetails?: ResearchOutput;
  cyberDetails?: CyberAssessmentReport;
  phoenixRecoveryDetails?: PhoenixRecoveryOutput;
  decisionDetails?: StrategicDecisionOutput;
  learningSummary?: AdaptiveLearningOutput;
  collaboration?: EngineCollaborationReport;
  metaIntelligence?: MetaIntelligenceReport;
  verification: VerificationReport;
  routing: {
    selectedModel: BrainModel;
    reason: string;
    fallbacksUsed: string[];
    cacheHits: number;
    estimatedCostUsd: number;
    collaborationComparison?: ModelCollaborationComparison;
  };
  workflow: {
    createdDynamically: boolean;
    primaryDomain: CapabilityDomain;
    steps: WorkflowStepResult[];
  };
  capabilityAudit: CapabilityAudit;
  groundingSources: GroundingSource[];
  pendingApprovals: ApprovalRequest[];
  refinementCycles: number;
  critiques: CritiqueRecord[];
  trace: SubmoduleResult[];
  memoriesRetrieved: MemoryRecord[];
  memoriesStored: MemoryRecord[];
  actionsExecuted: ActionExecution[];
  evolutionInsights: EvolutionRecord[];
  totalDurationMs: number;
  modelUsed: BrainModel;
  thinkingMode: ThinkingMode;
}

export interface BrainStatusResponse {
  defaultModel: BrainModel;
  defaultThinkingMode: ThinkingMode;
  defaultPermissions: string[];
  hasApiKeyConfigured: boolean;
  modules: SubmoduleMetadata[];
  capabilities: CapabilityDescriptor[];
  tools: ActionToolSummary[];
  telemetry: TelemetrySnapshot;
  modelPerformance?: ModelPerformanceMetric[];
  calibration: OracleCalibrationStats;
  decisions?: DecisionRecord[];
  pendingApprovals: ApprovalRequest[];
  snapshots: EvolutionSnapshot[];
  lastBenchmark: BenchmarkReport | null;
  learningProposals?: LearningProposal[];
  learningSummary?: AdaptiveLearningOutput | null;
  humanSummary?: {
    profile: HumanUserProfile;
    quality: HumanSocialQualityMetrics;
    profilesCount: number;
  } | null;
  cyberSummary?: {
    iocsCount: number;
    scopesCount: number;
    custodyCount: number;
    custodyValid: boolean;
    reportsCount: number;
    yaraRulesCount?: number;
    governance?: CyberGovernanceState;
  };
  phoenixRecoverySummary?: {
    accountsCount: number;
    activeCasesCount: number;
    providersCount: number;
    readiness?: PhoenixPortfolioReadiness;
    vaultStatus: PhoenixRecoveryOverview['vaultStatus'];
  };
  counts: {
    memories: number;
    evolutionRules: number;
    actionTools: number;
    capabilities: number;
    forecasts: number;
    decisions?: number;
    pendingApprovals: number;
    learningProposals?: number;
    auditLogs: number;
    cyberIocs?: number;
    cyberScopes?: number;
    cyberCustody?: number;
    cyberYaraRules?: number;
    recoveryAccounts?: number;
    recoveryCases?: number;
  };
}

export interface BrainTaskInput {
  intent: string;
  payload?: Record<string, unknown>;
  attachments?: MultimodalAttachment[];
  targetModules?: SubmoduleKind[];
  mode?: ThinkingMode;
  model?: BrainModel;
  role?: UserRole;
  maxRefinementCycles?: number;
  minConfidence?: number;
  groundWithSearch?: boolean;
  groundWithMaps?: boolean;
  userLocation?: { latitude: number; longitude: number };
  verifyIndependently?: boolean;
  collaborateModels?: boolean;
  permissionsGranted?: string[];
  approvedActionIds?: string[];
  context?: {
    sessionId?: string;
    projectId?: string;
    userId?: string;
  };
}

export type StreamEvent =
  | { type: 'task:start'; taskId: string; intent: string; model: BrainModel; thinkingMode: ThinkingMode; timestamp: string }
  | { type: 'module:start'; taskId: string; module: SubmoduleKind; cycle: number; timestamp: string }
  | { type: 'module:complete'; taskId: string; module: SubmoduleKind; cycle: number; result: SubmoduleResult; timestamp: string }
  | { type: 'cycle:refine'; taskId: string; critique: CritiqueRecord; nextCycle: number; timestamp: string }
  | { type: 'task:complete'; taskId: string; result: BrainResult; timestamp: string }
  | { type: 'task:error'; taskId: string; error: string; timestamp: string };

export async function fetchBrainStatus(): Promise<BrainStatusResponse> {
  const res = await fetch('/api/brain/status');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load brain status.');
  return data;
}

export async function toggleBrainModule(kind: SubmoduleKind, enabled: boolean): Promise<SubmoduleMetadata[]> {
  const res = await fetch(`/api/brain/modules/${kind}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update submodule state.');
  return data.modules;
}

export async function streamBrainTask(
  task: BrainTaskInput,
  onEvent: (event: StreamEvent) => void
): Promise<void> {
  const res = await fetch('/api/brain/dispatch/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(task),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }

  if (!res.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      const lines = block.split('\n');
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('data:')) {
          dataLine += line.slice(5).trim();
        }
      }
      if (!dataLine) continue;
      try {
        const parsed = JSON.parse(dataLine) as StreamEvent;
        onEvent(parsed);
      } catch {
        // Ignore malformed SSE chunks
      }
    }
  }
}

export async function fetchMemories(): Promise<MemoryRecord[]> {
  const res = await fetch('/api/brain/memory');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load memories.');
  return data.records ?? [];
}

export async function addMemory(input: {
  content: string;
  category: MemoryCategory;
  tags: string[];
  importance: number;
  ttlHours?: number;
}): Promise<MemoryRecord> {
  const res = await fetch('/api/brain/memory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to store memory.');
  return data.record;
}

export async function pruneExpiredMemories(): Promise<{ prunedCount: number; records: MemoryRecord[] }> {
  const res = await fetch('/api/brain/memory/prune', { method: 'POST' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to prune expired memories.');
  return data;
}

export async function deleteMemory(id: string): Promise<void> {
  const res = await fetch(`/api/brain/memory/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete memory.');
  }
}

export async function fetchEvolutionRules(): Promise<{
  rules: EvolutionRecord[];
  snapshots: EvolutionSnapshot[];
  lastBenchmark: BenchmarkReport | null;
}> {
  const res = await fetch('/api/brain/evolution');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load evolution rules.');
  return {
    rules: data.rules ?? [],
    snapshots: data.snapshots ?? [],
    lastBenchmark: data.lastBenchmark ?? null,
  };
}

export async function createEvolutionSnapshot(note?: string): Promise<EvolutionSnapshot> {
  const res = await fetch('/api/brain/evolution/snapshot', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create snapshot.');
  return data.snapshot;
}

export async function rollbackEvolutionSnapshot(snapshotId: string): Promise<EvolutionRecord[]> {
  const res = await fetch('/api/brain/evolution/rollback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ snapshotId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to roll back snapshot.');
  return data.rules ?? [];
}

export async function runBrainBenchmarks(): Promise<BenchmarkReport> {
  const res = await fetch('/api/brain/evolution/benchmark', { method: 'POST' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to run benchmarks.');
  return data.report;
}

export async function deleteEvolutionRule(id: string): Promise<void> {
  const res = await fetch(`/api/brain/evolution/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to delete evolution rule.');
  }
}

export async function resolveApprovalRequest(
  id: string,
  decision: 'approve' | 'reject'
): Promise<{ request: ApprovalRequest; execution?: Record<string, unknown> }> {
  const res = await fetch(`/api/brain/approvals/${encodeURIComponent(id)}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to resolve approval.');
  return data;
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  const res = await fetch('/api/brain/audit');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch audit logs.');
  return data.entries ?? [];
}

export async function registerActionTool(input: {
  name: string;
  description: string;
}): Promise<ActionToolSummary[]> {
  const res = await fetch('/api/brain/actions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to register action tool.');
  return data.tools ?? [];
}

export async function registerCapability(input: {
  name: string;
  domain: CapabilityDomain;
  description: string;
  boundary: CapabilityBoundary;
  requiredPermissions?: string[];
}): Promise<CapabilityDescriptor[]> {
  const res = await fetch('/api/brain/capabilities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to register capability.');
  return data.capabilities ?? [];
}

export async function resetBrainState(): Promise<SubmoduleMetadata[]> {
  const res = await fetch('/api/brain/reset', { method: 'POST' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to reset brain state.');
  return data.modules ?? [];
}

export interface QuantitativeOracleResponse {
  scenarios: PredictionOutput['scenarios'];
  monteCarlo: MonteCarloSummary;
  timeSeriesTrend?: TimeSeriesTrend;
  bayesianTrace?: BayesianUpdateTrace;
  posteriorProbability?: number;
  recordedForecast?: ForecastRecord;
  calibration: OracleCalibrationStats;
}

export async function fetchOracleForecasts(): Promise<{
  forecasts: ForecastRecord[];
  calibration: OracleCalibrationStats;
}> {
  const res = await fetch('/api/brain/oracle/forecasts');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch Oracle forecasts.');
  return {
    forecasts: data.forecasts ?? [],
    calibration: data.calibration,
  };
}

export async function runQuantitativeForecast(input: {
  scenarios: Array<{
    outcome: string;
    probability: number;
    impact: 'low' | 'medium' | 'high';
    mitigation: string;
  }>;
  numericSeries?: number[];
  priorProbability?: number;
  likelihoodGivenTrue?: number;
  likelihoodGivenFalse?: number;
  evidenceSignals?: BayesianSignal[];
  trials?: number;
  recordStatement?: string;
}): Promise<QuantitativeOracleResponse> {
  const res = await fetch('/api/brain/oracle/forecast', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to run quantitative Oracle simulation.');
  return data;
}

export async function resolveOracleForecast(
  id: string,
  actualOccurred: boolean
): Promise<{ forecast: ForecastRecord; calibration: OracleCalibrationStats }> {
  const res = await fetch('/api/brain/oracle/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, actualOccurred }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to resolve Oracle forecast.');
  return data;
}

export async function compareOracleModels(numericSeries: number[]): Promise<ModelComparisonReport> {
  const res = await fetch('/api/brain/oracle/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ numericSeries }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to compare forecasting models.');
  return data;
}

export async function fetchLearningState(): Promise<{
  proposals: LearningProposal[];
  feedback: FeedbackRecord[];
  summary: AdaptiveLearningOutput | null;
}> {
  const res = await fetch('/api/brain/learning');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load adaptive learning state.');
  return {
    proposals: data.proposals ?? [],
    feedback: data.feedback ?? [],
    summary: data.summary ?? null,
  };
}

export async function submitLearningFeedback(input: {
  scope: LearningScope;
  rating: number;
  helpful: boolean;
  comment: string;
  taskId?: string;
}): Promise<{
  feedback: FeedbackRecord;
  stagedProposal?: LearningProposal;
  proposals: LearningProposal[];
  summary: AdaptiveLearningOutput | null;
}> {
  const res = await fetch('/api/brain/learning/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.feedback?.rejectionReason || data.error || 'Feedback rejected by safety guard.');
  }
  return data;
}

export async function reviewLearningProposal(
  id: string,
  decision: 'approve' | 'reject'
): Promise<{
  proposal: LearningProposal;
  proposals: LearningProposal[];
  summary: AdaptiveLearningOutput | null;
}> {
  const res = await fetch(`/api/brain/learning/proposals/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to review learning proposal.');
  return data;
}

export async function fetchCyberOverview(): Promise<CyberOverviewResponse> {
  const res = await fetch('/api/brain/cyber');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch cyber intelligence overview.');
  return data;
}

export async function runCyberAssessmentApi(input: {
  text?: string;
  code?: string;
  target?: string;
  sector?: CyberSector;
  requestIntrusive?: boolean;
  socEvents?: SocEvent[];
  forensicLogs?: string[];
}): Promise<{ report: CyberAssessmentReport; overview: CyberOverviewResponse }> {
  const res = await fetch('/api/brain/cyber/assess', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to execute cyber assessment.');
  return data;
}

export async function registerCyberScopeApi(input: {
  target: string;
  sector: CyberSector;
  environment: 'lab' | 'staging' | 'production';
  authorizedBy: string;
  ticketRef: string;
  allowIntrusive: boolean;
}): Promise<{ scope: AuthorizedScope; overview: CyberOverviewResponse }> {
  const res = await fetch('/api/brain/cyber/scopes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to register authorized cyber scope.');
  return data;
}

export async function registerCyberIocApi(input: {
  kind: IocKind;
  value: string;
  threatActor?: string;
  mitreTechniques?: string[];
  severity?: CyberSeverity;
  tlp?: 'CLEAR' | 'GREEN' | 'AMBER' | 'RED';
  source?: string;
  verified?: boolean;
}): Promise<{ ioc: IocIndicator; overview: CyberOverviewResponse }> {
  const res = await fetch('/api/brain/cyber/iocs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to register IOC indicator.');
  return data;
}

export async function correlateSocApi(events: SocEvent[]): Promise<{ alerts: SocAlert[] }> {
  const res = await fetch('/api/brain/cyber/soc/correlate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ events }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to correlate SOC events.');
  return data;
}

export async function reconstructForensicTimelineApi(input: {
  logs?: string[];
  socEvents?: SocEvent[];
  evidenceLabel?: string;
}): Promise<{
  timeline: ForensicTimelineEntry[];
  custodyRecord: ChainOfCustodyRecord;
  overview: CyberOverviewResponse;
}> {
  const res = await fetch('/api/brain/cyber/forensics/timeline', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to reconstruct forensic timeline.');
  return data;
}

export async function runCyberPurpleTeamApi(input: {
  target: string;
  sector?: CyberSector;
  socEvents?: SocEvent[];
}): Promise<{ result: PurpleTeamExerciseResult; overview: CyberOverviewResponse }> {
  const res = await fetch('/api/brain/cyber/purple-team', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to run Purple-Team exercise.');
  return data;
}

export async function registerCyberYaraRuleApi(input: {
  name: string;
  description: string;
  severity?: CyberSeverity;
  patterns: string[];
  minMatches?: number;
}): Promise<{ rule: YaraRuleSpec; overview: CyberOverviewResponse }> {
  const res = await fetch('/api/brain/cyber/yara', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to register YARA rule.');
  return data;
}

export async function setCyberEmergencyStopApi(input: {
  enabled: boolean;
  reason?: string;
  role?: UserRole;
}): Promise<{ governance: CyberGovernanceState; overview: CyberOverviewResponse }> {
  const res = await fetch('/api/brain/cyber/governance/emergency-stop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update Cyber emergency stop.');
  return data;
}

export async function fetchHumanProfileApi(userId?: string): Promise<{
  profile: HumanUserProfile;
  quality: HumanSocialQualityMetrics;
}> {
  const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
  const res = await fetch(`/api/brain/human/profile${qs}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load Human Social profile.');
  return data;
}

export async function updateHumanProfileApi(input: {
  userId?: string;
  preferredStyle?: InteractionStyle;
  preferredDirectness?: 'concise' | 'balanced' | 'detailed';
  preferredHumor?: 'none' | 'light' | 'witty';
  communicationNotes?: string[];
  privacy?: Partial<HumanPrivacySettings>;
}): Promise<{
  profile: HumanUserProfile;
  quality: HumanSocialQualityMetrics;
}> {
  const res = await fetch('/api/brain/human/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update Human Social profile.');
  return data;
}

export async function deleteHumanProfileApi(userId?: string): Promise<{
  deleted: boolean;
  profile: HumanUserProfile;
  quality: HumanSocialQualityMetrics;
}> {
  const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
  const res = await fetch(`/api/brain/human/profile${qs}`, { method: 'DELETE' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to delete Human Social profile.');
  return data;
}

export async function recordHumanFeedbackApi(input: {
  empathyAppropriateness: number;
  clarityScore: number;
  trustAlignment: number;
  toneMatch: number;
  boundaryPrevented?: boolean;
}): Promise<{ quality: HumanSocialQualityMetrics }> {
  const res = await fetch('/api/brain/human/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to record Human Social feedback.');
  return data;
}

// --- Engine 15: Phoenix Recovery Types & API Client Helpers ---

export type AccountCategory =
  | 'email'
  | 'social_media'
  | 'banking'
  | 'business'
  | 'cloud'
  | 'gaming'
  | 'developer'
  | 'website'
  | 'genesis_brain';

export type RecoveryScenario =
  | 'lost_password'
  | 'lost_phone'
  | 'changed_number'
  | 'lost_sim'
  | 'lost_authenticator'
  | 'lost_mfa_device'
  | 'missing_backup_codes'
  | 'stolen_or_compromised';

export type RecoveryMethodKind =
  | 'password_reset'
  | 'verified_email'
  | 'verified_phone'
  | 'passkey'
  | 'trusted_device'
  | 'backup_codes'
  | 'official_id_verification'
  | 'provider_support_appeal'
  | 'hardware_key'
  | 'admin_delegated_reset';

export type AccountRecoveryStatus =
  | 'healthy'
  | 'at_risk'
  | 'recovery_guided_in_progress'
  | 'compromised_containment'
  | 'provider_review_pending'
  | 'recovered_user_confirmed'
  | 'unrecoverable_without_provider';

export interface IdentityDocReadiness {
  governmentIdReady: boolean;
  proofOfBillingOrOwnershipReady: boolean;
  deviceOwnershipEvidenceReady: boolean;
  domainDnsControlReady: boolean;
  redactionNotice: string;
}

export interface ProviderRecoveryProfile {
  id: string;
  providerName: string;
  category: AccountCategory;
  officialRecoveryUrl: string;
  officialSupportUrl: string;
  compromisedAccountUrl: string;
  supportedMethods: RecoveryMethodKind[];
  supportsPasskeys: boolean;
  supportsHardwareKeys: boolean;
  officialIdVerificationAvailable: boolean;
  estimatedReviewWindow: string;
  officialGuidanceNotes: string[];
  providerControlsDecision: true;
}

export interface RegisteredRecoveryAccount {
  id: string;
  label: string;
  category: AccountCategory;
  providerId: string;
  providerName: string;
  maskedIdentifier: string;
  linkedPrimaryEmailLabel?: string;
  status: AccountRecoveryStatus;
  archived?: boolean;
  archivedAt?: string;
  configuredMethods: RecoveryMethodKind[];
  mfaEnabled: boolean;
  passkeyConfigured: boolean;
  backupCodesStoredOffline: boolean;
  trustedDevicesCount: number;
  securityHealthScore?: number;
  lastSecurityReviewAt?: string;
  securityWarnings: string[];
  identityDocReadiness: IdentityDocReadiness;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BulkAccountOperation = 'update_status' | 'archive' | 'unarchive';

export interface BulkAccountUpdateResult {
  operation: BulkAccountOperation;
  updatedCount: number;
  updatedIds: string[];
  missingIds: string[];
  accounts: RegisteredRecoveryAccount[];
}

export interface PhoenixAccountExportBundle {
  exportedAt: string;
  count: number;
  format: 'json' | 'csv';
  filename: string;
  mimeType: string;
  content: string;
  redactedMetadataOnly: true;
  plaintextPasswordsIncluded: false;
}

export interface PhoenixEncryptedBackupFile {
  schema: 'phoenix_encrypted_backup_v1';
  engine: 'phoenix_recovery';
  exportedAt: string;
  accountCount: number;
  keySource: 'env_phoenix_vault_key' | 'ephemeral_process_key';
  encryptedAtRest: true;
  algorithm: 'aes-256-gcm';
  redactedMetadataOnly: true;
  plaintextPasswordsIncluded: false;
  envelope: {
    version: 1;
    alg: 'aes-256-gcm';
    iv: string;
    tag: string;
    ciphertext: string;
    updatedAt: string;
  };
}

export interface PhoenixEncryptedBackupImportResult {
  importedCount: number;
  skippedExistingCount: number;
  rejectedCount: number;
  totalAccounts: number;
  mode: 'merge' | 'replace';
  keySource: 'env_phoenix_vault_key' | 'ephemeral_process_key';
  importedAt: string;
  sourceExportedAt?: string;
}

export interface RecoveryStepItem {
  id: string;
  order: number;
  phase: 'containment' | 'channel_check' | 'official_reset' | 'identity_verification' | 'mfa_hardening';
  title: string;
  instruction: string;
  methodUsed?: RecoveryMethodKind;
  officialUrl?: string;
  requiresUserConfirmation: boolean;
  completed: boolean;
  completedAt?: string;
}

export interface SupportRequestPacket {
  providerName: string;
  officialSupportUrl: string;
  subject: string;
  draftBody: string;
  checklistOfNonSecretEvidence: string[];
  prohibitedItemsReminder: string;
}

export interface RecoveryCase {
  id: string;
  accountId?: string;
  accountLabel: string;
  category: AccountCategory;
  providerId: string;
  providerName: string;
  scenario: RecoveryScenario;
  status: AccountRecoveryStatus;
  guidanceOnlyDisclaimer: string;
  providerControlsDecision: true;
  recoveryConfirmedByUser: boolean;
  confirmedAt?: string;
  availableMethods: RecoveryMethodKind[];
  unavailableMethods: RecoveryMethodKind[];
  remainingRecoveryPaths: string[];
  steps: RecoveryStepItem[];
  supportPacket: SupportRequestPacket;
  compromisedPlaybook?: {
    securePrimaryEmailFirst: string[];
    revokeSessionsGuidance: string[];
    credentialAndMfaReset: string[];
    officialSecurityTeamContacts: string[];
  };
  identityDocReadiness: IdentityDocReadiness;
  securityWarnings: string[];
  antiPretextWarnings: string[];
  protectionRecommendations: string[];
  estimatedResolutionHorizon: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecoveryHistoryEntry {
  id: string;
  caseId?: string;
  accountId?: string;
  actor: string;
  action: string;
  summary: string;
  statusAfter: AccountRecoveryStatus;
  createdAt: string;
}

export interface PhoenixRetentionPolicy {
  caseRetentionDays: number;
  historyRetentionDays: number;
  encryptAtRest: boolean;
  encryptionAlgorithm: 'aes-256-gcm';
  lastPrunedAt?: string;
}

export interface PhoenixExposureCheckResult {
  checkedAt: string;
  accountLabel: string;
  category: AccountCategory;
  suspiciousLoginSignals: string[];
  cyberSocAlertsMatched: number;
  socialPretextWarnings: string[];
  breachFeedStatus: 'adapter_required' | 'authorized_feed_checked';
  breachFeedNote: string;
  recommendedContainment: string[];
}

export interface PhoenixRecoveryOutput {
  engine: 'phoenix_recovery';
  scenarioDetected: RecoveryScenario;
  categoryDetected: AccountCategory;
  providerProfile: ProviderRecoveryProfile;
  guidanceOnlyDisclaimer: string;
  providerControlsDecision: true;
  recoveryConfirmed: false;
  secretSafetyEnforced: {
    plaintextPasswordsRejectedOrRedacted: boolean;
    otpDisclosureNeverRequested: true;
    mfaBypassBlocked: true;
    encryptedAtRest: true;
    redactionFlags: string[];
  };
  availableMethods: RecoveryMethodKind[];
  remainingRecoveryMethods: string[];
  outstandingSteps: RecoveryStepItem[];
  compromisedAccountPlaybook?: RecoveryCase['compromisedPlaybook'];
  supportRequestPacket: SupportRequestPacket;
  identityDocChecklist: string[];
  securityWarnings: string[];
  antiPretextWarnings: string[];
  protectionRecommendations: string[];
  estimatedSuccessProbabilityNote: string;
  exposureCheck: PhoenixExposureCheckResult;
  externalAdapters: Array<{
    name: string;
    kind: 'breach_feed' | 'idp_session_revoke' | 'carrier_sim_lock';
    status: 'adapter_required';
    note: string;
  }>;
  caseId?: string;
}

export interface PhoenixPortfolioReadiness {
  activeAccounts: number;
  archivedAccounts: number;
  atRiskAccounts: number;
  mfaCoveragePct: number;
  passkeyCoveragePct: number;
  offlineBackupCoveragePct: number;
  overallReadinessScore: number;
}

export interface PhoenixRecoveryOverview {
  accounts: RegisteredRecoveryAccount[];
  cases: RecoveryCase[];
  providers: ProviderRecoveryProfile[];
  history: RecoveryHistoryEntry[];
  protectionRecommendations: string[];
  retentionPolicy: PhoenixRetentionPolicy;
  readiness?: PhoenixPortfolioReadiness;
  vaultStatus: {
    encryptedAtRest: true;
    algorithm: 'aes-256-gcm';
    keySource: 'env_phoenix_vault_key' | 'ephemeral_process_key';
    plaintextPasswordsStored: false;
    otpCodesStored: false;
  };
  externalAdapters: PhoenixRecoveryOutput['externalAdapters'];
}

export async function fetchRecoveryOverviewApi(role: UserRole = 'developer'): Promise<PhoenixRecoveryOverview> {
  const res = await fetch(`/api/brain/recovery?role=${encodeURIComponent(role)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load Phoenix Recovery overview.');
  return data;
}

export async function registerRecoveryAccountApi(input: {
  label: string;
  category: AccountCategory;
  providerId?: string;
  providerName?: string;
  identifier: string;
  linkedPrimaryEmailLabel?: string;
  configuredMethods?: RecoveryMethodKind[];
  mfaEnabled?: boolean;
  passkeyConfigured?: boolean;
  backupCodesStoredOffline?: boolean;
  trustedDevicesCount?: number;
  identityDocReadiness?: Partial<Omit<IdentityDocReadiness, 'redactionNotice'>>;
  notes?: string;
  role?: UserRole;
}): Promise<{ account: RegisteredRecoveryAccount; overview: PhoenixRecoveryOverview }> {
  const res = await fetch('/api/brain/recovery/accounts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to register recovery account.');
  return data;
}

export async function deleteRecoveryAccountApi(
  id: string,
  role: UserRole = 'developer'
): Promise<{ deleted: boolean; overview: PhoenixRecoveryOverview }> {
  const res = await fetch(`/api/brain/recovery/accounts/${encodeURIComponent(id)}?role=${encodeURIComponent(role)}`, {
    method: 'DELETE',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to delete recovery account.');
  return data;
}

export async function bulkUpdateRecoveryAccountsApi(input: {
  accountIds: string[];
  operation: BulkAccountOperation;
  status?: AccountRecoveryStatus;
  role?: UserRole;
}): Promise<BulkAccountUpdateResult & { overview: PhoenixRecoveryOverview }> {
  const res = await fetch('/api/brain/recovery/accounts/bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, role: input.role ?? 'developer' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to execute bulk account operation.');
  return data;
}

export async function exportRecoveryAccountsApi(input: {
  accountIds: string[];
  format?: 'json' | 'csv';
  role?: UserRole;
}): Promise<{ bundle: PhoenixAccountExportBundle; overview: PhoenixRecoveryOverview }> {
  const res = await fetch('/api/brain/recovery/accounts/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, role: input.role ?? 'developer' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to export recovery account readiness metadata.');
  return data;
}

export async function exportEncryptedRecoveryBackupApi(input: {
  accountIds?: string[];
  role?: UserRole;
} = {}): Promise<{
  backup: PhoenixEncryptedBackupFile;
  filename: string;
  mimeType: string;
  accountCount: number;
  overview: PhoenixRecoveryOverview;
}> {
  const res = await fetch('/api/brain/recovery/backup/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, role: input.role ?? 'developer' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to export encrypted recovery backup.');
  return data;
}

export async function importEncryptedRecoveryBackupApi(input: {
  backup: unknown;
  mode?: 'merge' | 'replace';
  role?: UserRole;
}): Promise<{
  result: PhoenixEncryptedBackupImportResult;
  overview: PhoenixRecoveryOverview;
}> {
  const res = await fetch('/api/brain/recovery/backup/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, role: input.role ?? 'developer' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to import encrypted recovery backup.');
  return data;
}

export async function startRecoveryCaseApi(input: {
  accountId?: string;
  accountLabel?: string;
  category?: AccountCategory;
  providerId?: string;
  scenario: RecoveryScenario;
  notes?: string;
  role?: UserRole;
}): Promise<{ recoveryCase: RecoveryCase; overview: PhoenixRecoveryOverview }> {
  const res = await fetch('/api/brain/recovery/cases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to start recovery case.');
  return data;
}

export async function updateRecoveryCaseStepApi(input: {
  caseId: string;
  stepId: string;
  completed: boolean;
  role?: UserRole;
}): Promise<{ recoveryCase: RecoveryCase; overview: PhoenixRecoveryOverview }> {
  const res = await fetch(`/api/brain/recovery/cases/${encodeURIComponent(input.caseId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stepId: input.stepId, completed: input.completed, role: input.role ?? 'developer' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update recovery step.');
  return data;
}

export async function confirmRecoveryOutcomeApi(input: {
  caseId: string;
  confirmedRecovered: boolean;
  providerReviewPending?: boolean;
  role?: UserRole;
}): Promise<{ recoveryCase: RecoveryCase; overview: PhoenixRecoveryOverview }> {
  const res = await fetch(`/api/brain/recovery/cases/${encodeURIComponent(input.caseId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      confirmedRecovered: input.confirmedRecovered,
      providerReviewPending: input.providerReviewPending,
      role: input.role ?? 'developer',
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update recovery confirmation.');
  return data;
}

export async function requestRecoveryActionApprovalApi(input: {
  caseId: string;
  actionKind:
    | 'export_support_packet'
    | 'compromise_lockdown_alert'
    | 'purge_expired_cases'
    | 'idp_session_revoke_request';
  role?: UserRole;
}): Promise<{
  approval: ApprovalRequest;
  pendingApprovals: ApprovalRequest[];
  overview: PhoenixRecoveryOverview;
}> {
  const res = await fetch(`/api/brain/recovery/cases/${encodeURIComponent(input.caseId)}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ actionKind: input.actionKind, role: input.role ?? 'admin' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to stage recovery approval action.');
  return data;
}

export async function applyRecoveryRetentionApi(input: {
  caseRetentionDays?: number;
  historyRetentionDays?: number;
  role?: UserRole;
}): Promise<{ prunedCases: number; prunedHistory: number; policy: PhoenixRetentionPolicy; overview: PhoenixRecoveryOverview }> {
  const res = await fetch('/api/brain/recovery/retention', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, role: input.role ?? 'admin' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to apply retention policy.');
  return data;
}

export async function checkAccountExposureApi(input: {
  accountLabel: string;
  category?: AccountCategory;
  notes?: string;
}): Promise<{ check: PhoenixExposureCheckResult }> {
  const res = await fetch('/api/brain/recovery/exposure-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to run authorized exposure check.');
  return data;
}

// --- Multimodal, Grounding, Maps & Chat Studio API Helpers ---

function maybeDispatchQuotaExceeded(status: number, message: string): void {
  if (
    status === 429 ||
    /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|OverQuotaMapError|QuotaExceededError/i.test(message)
  ) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }
}

export async function searchGroundApi(
  query: string,
  model?: BrainModel
): Promise<GroundedSearchResponse> {
  const res = await fetch('/api/brain/ground/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, model }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Google Search grounding request failed.');
  return data;
}

export async function mapsGroundApi(
  query: string,
  userLocation?: { latitude: number; longitude: number },
  model?: BrainModel
): Promise<GroundedMapsResponse> {
  const res = await fetch('/api/brain/ground/maps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, userLocation, model }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data.error || `Google Maps grounding failed (${res.status}).`;
    maybeDispatchQuotaExceeded(res.status, errMsg);
    throw new Error(errMsg);
  }
  return data;
}

export async function transcribeAudioApi(input: {
  dataBase64: string;
  mimeType: string;
  prompt?: string;
}): Promise<AudioTranscriptionResult> {
  const res = await fetch('/api/brain/audio/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Audio transcription failed (${res.status}).`);
  return data;
}

export async function generateImageApi(input: {
  prompt: string;
  imageBase64?: string;
  imageMimeType?: string;
  aspectRatio?: ImageAspectRatio;
  imageSize?: ImageResolutionSize;
  useSearchGrounding?: boolean;
}): Promise<ImageGenerationResult> {
  const res = await fetch('/api/brain/image/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Image generation failed (${res.status}).`);
  return data;
}

export async function generateVideoApi(input: {
  prompt: string;
  imageBase64?: string;
  imageMimeType?: string;
  aspectRatio: VideoAspectRatio;
}): Promise<VideoGenerationResult> {
  const res = await fetch('/api/brain/video/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Video generation failed (${res.status}).`);
  return data;
}

export async function sendBrainChatApi(request: ChatTurnRequest): Promise<ChatTurnResponse> {
  const res = await fetch('/api/brain/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Chat request failed (${res.status}).`);
  return data;
}

// --- Multi-User Auth, Isolated Memory & General-Purpose Assistant APIs ---

export type AssistantRouteKind =
  | 'prediction'
  | 'calculation'
  | 'data_analysis'
  | 'programming'
  | 'document_or_report'
  | 'task_execution'
  | 'research_qa'
  | 'general_qa'
  | 'genesis_system'
  | 'clarification_needed'
  | 'external_integration'
  | 'multi_step_brain';

export type ProviderBackendKind =
  | 'genesis-local-core'
  | 'local-open-source-llm'
  | 'google-genai';

export interface ProviderInfrastructureStatus {
  activeBackend: ProviderBackendKind;
  zeroPaidDependencyReady: true;
  localCoreAvailable: true;
  localOpenSourceLlm: {
    configured: boolean;
    reachable: boolean;
    endpointHint?: string;
    modelName?: string;
    requirementNote: string;
  };
  geminiCloudOptional: {
    configured: boolean;
    requirementNote: string;
  };
  hardwareAndHostingRequirements: string[];
}

export interface AuthUserPublic {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  lastLoginAt?: string;
}

export interface UserUsageQuotaSnapshot {
  userId: string;
  minuteLimit: number;
  minuteUsed: number;
  dailyLimit: number;
  dailyUsed: number;
  remainingToday: number;
  resetAtIso: string;
}

export interface AssistantArtifact {
  id: string;
  kind: 'document' | 'code' | 'calculation' | 'data_analysis' | 'plan' | 'prediction' | 'organized_notes';
  title: string;
  mimeType: string;
  content: string;
  structuredData?: Record<string, unknown>;
}

export interface AssistantExecutedAction {
  toolName: string;
  status: 'executed' | 'missing_integration' | 'permission_denied' | 'failed';
  summary: string;
  data?: Record<string, unknown>;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  route?: AssistantRouteKind;
  providerUsed?: ProviderBackendKind;
  modelLabel?: string;
  needsClarification?: boolean;
  clarificationQuestions?: string[];
  progressTrace?: string[];
  artifacts?: AssistantArtifact[];
  executedActions?: AssistantExecutedAction[];
  predictionSummary?: PredictionOutput;
  verifiedClaims?: string[];
  uncertainties?: string[];
  missingRequirements?: string[];
  memoriesUsedCount?: number;
  memoriesSavedCount?: number;
}

export interface AssistantConversation {
  id: string;
  ownerUserId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AssistantMessage[];
}

export interface IntegrationConnectorDescriptor {
  id: string;
  name: string;
  category: 'media' | 'developer' | 'productivity' | 'grounding' | 'custom';
  description: string;
  configured: boolean;
  requiredEnvOrOAuth: string[];
  requiredPermissions: string[];
  supportedActions: string[];
  missingRequirementNote?: string;
}

export interface AssistantCapabilitiesResponse {
  infrastructure: ProviderInfrastructureStatus;
  integrations: IntegrationConnectorDescriptor[];
  userCount: number;
}

export interface AuthSessionResponse {
  user: AuthUserPublic;
  token: string;
  quota: UserUsageQuotaSnapshot;
}

export interface AssistantTurnResponse {
  conversation: AssistantConversation;
  reply: AssistantMessage;
  quota: UserUsageQuotaSnapshot;
}

function authHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function registerAuthUser(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<AuthSessionResponse> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Registration failed (${res.status}).`);
  return data;
}

export async function loginAuthUser(input: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Sign in failed (${res.status}).`);
  return data;
}

export async function logoutAuthUser(token: string): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  }).catch(() => {});
}

export async function fetchAssistantCapabilities(): Promise<AssistantCapabilitiesResponse> {
  const res = await fetch('/api/assistant/capabilities');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load assistant capabilities (${res.status}).`);
  return data;
}

export async function fetchAssistantConversations(token: string): Promise<{
  conversations: AssistantConversation[];
  quota: UserUsageQuotaSnapshot;
}> {
  const res = await fetch('/api/assistant/conversations', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load conversations (${res.status}).`);
  return data;
}

export async function createAssistantConversation(
  token: string,
  title = 'New Conversation'
): Promise<AssistantConversation> {
  const res = await fetch('/api/assistant/conversations', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ title }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Could not create conversation (${res.status}).`);
  return data.conversation;
}

export async function deleteAssistantConversation(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/assistant/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Could not delete conversation (${res.status}).`);
}

export async function sendAssistantMessage(
  token: string,
  input: {
    conversationId?: string;
    message: string;
    attachments?: MultimodalAttachment[];
    saveLongTermMemory?: boolean;
    preferredBackend?: 'auto' | 'local_only' | 'open_source_llm' | 'gemini';
  }
): Promise<AssistantTurnResponse> {
  const res = await fetch('/api/assistant/message', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Assistant message failed (${res.status}).`);
  return data;
}

export async function fetchPrivateUserMemories(token: string): Promise<MemoryRecord[]> {
  const res = await fetch('/api/assistant/memory', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load private memories (${res.status}).`);
  return data.records ?? [];
}

export async function savePrivateUserMemory(
  token: string,
  input: { content: string; category?: MemoryCategory; tags?: string[] }
): Promise<MemoryRecord> {
  const res = await fetch('/api/assistant/memory', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to save private memory (${res.status}).`);
  return data.record;
}

export async function updatePrivateUserMemory(
  token: string,
  id: string,
  content: string
): Promise<MemoryRecord> {
  const res = await fetch(`/api/assistant/memory/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify({ content }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to update private memory (${res.status}).`);
  return data.record;
}

export async function deletePrivateUserMemory(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/assistant/memory/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to delete private memory (${res.status}).`);
}


