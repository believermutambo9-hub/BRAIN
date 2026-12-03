import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createZedHostTools } from './src/zedHostTools.ts';
import {
  ActionModule,
  AuthService,
  createGenesisHostIntegration,
  DEFAULT_PERMISSIONS,
  EvolutionModule,
  GenesisAssistantService,
  HumanSocialModule,
  HybridLLMProvider,
  IntegrationRegistry,
  LearningModule,
  MemoryModule,
  normalizeMemoryCategory,
  PIPELINE_ORDER,
  PredictionModule,
  resolveEffectivePermissions,
  UserConversationStore,
  UserUsageQuotaTracker,
  VALID_ACCOUNT_CATEGORIES,
  VALID_ACCOUNT_STATUSES,
  VALID_CYBER_SECTORS,
  VALID_RECOVERY_METHODS,
  VALID_RECOVERY_SCENARIOS,
  type AccountCategory,
  type AccountRecoveryStatus,
  type BrainModel,
  type BrainTask,
  type BulkAccountOperation,
  type CapabilityBoundary,
  type CapabilityDomain,
  type ChatTurnMessage,
  type CyberSector,
  type CyberSeverity,
  type HumanPrivacySettings,
  type ImageAspectRatio,
  type ImageResolutionSize,
  type InteractionStyle,
  type IocKind,
  type MultimodalAttachment,
  type RecoveryMethodKind,
  type RecoveryScenario,
  type SbomDependencyInput,
  type SocEvent,
  type SubmoduleKind,
  type ThinkingMode,
  type UserRole,
  type VideoAspectRatio,
} from './src/brain/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_MODULES = new Set<SubmoduleKind>(PIPELINE_ORDER);
const VALID_MODES = new Set<ThinkingMode>(['fast', 'balanced', 'high', 'xhigh']);
const VALID_ROLES = new Set<UserRole>(['viewer', 'operator', 'developer', 'admin']);
const VALID_MODELS = new Set<BrainModel>([
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-3.1-flash-lite',
]);
const VALID_DOMAINS = new Set<CapabilityDomain>([
  'reasoning',
  'programming',
  'research',
  'multimodal',
  'creative',
  'prediction',
  'decision',
  'automation',
  'memory',
  'mathematics',
  'finance',
  'security',
  'cyber',
  'forensics',
  'identity_recovery',
  'science',
  'education',
  'business',
  'communication',
  'external',
]);
const VALID_BOUNDARIES = new Set<CapabilityBoundary>([
  'direct',
  'external_tool_required',
  'permission_required',
]);
const VALID_IMAGE_ASPECT_RATIOS = new Set<ImageAspectRatio>([
  '1:1',
  '3:4',
  '4:3',
  '9:16',
  '16:9',
  '1:4',
  '1:8',
  '4:1',
  '8:1',
]);
const VALID_IMAGE_SIZES = new Set<ImageResolutionSize>(['1K', '2K', '4K']);
const VALID_VIDEO_ASPECT_RATIOS = new Set<VideoAspectRatio>(['16:9', '9:16']);

function parseUserLocation(
  raw: unknown
): { ok: true; value?: { latitude: number; longitude: number } } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: undefined };
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Field "userLocation" must be an object with latitude and longitude.' };
  }
  const rec = raw as Record<string, unknown>;
  const lat = rec.latitude;
  const lng = rec.longitude;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return { ok: false, error: 'Field "userLocation" must contain valid latitude (-90..90) and longitude (-180..180).' };
  }
  return { ok: true, value: { latitude: lat, longitude: lng } };
}

const DATA_DIR = path.join(__dirname, '.brain-data');
const hybridProvider = new HybridLLMProvider({
  defaultModel: 'gemini-4-hydrogen',
});
const genesis = createGenesisHostIntegration({
  llm: hybridProvider,
  defaultModel: 'gemini-4-hydrogen',
  defaultThinkingMode: 'balanced',
  dataDir: DATA_DIR,
});
const brain = genesis.controller;
const authService = new AuthService({
  filePath: path.join(DATA_DIR, 'users.json'),
});
const usageTracker = new UserUsageQuotaTracker({
  minuteLimit: 25,
  dailyLimit: 400,
});
const conversationStore = new UserConversationStore(
  path.join(DATA_DIR, 'assistant-conversations.json')
);
const integrationRegistry = new IntegrationRegistry();
for (const cap of integrationRegistry.toCapabilityDescriptors()) {
  brain.registerCapability(cap);
}

for (const tool of createZedHostTools()) {
  genesis.bindHostTool(tool);
}

// Bind optional external connectors only when their credentials are actually
// configured. Missing OAuth/API credentials remain visible in status but are
// never advertised as callable tools.
const connectorPermissions = (task: BrainTask) =>
  resolveEffectivePermissions(task.role ?? 'operator', task.permissionsGranted);

if (integrationRegistry.getDescriptor('youtube')?.configured) {
  genesis.bindHostTool({
    name: 'genesis_youtube_search',
    description: 'Search public YouTube videos through the configured YouTube Data API. Returns real video titles, channels, publication dates and links.',
    domain: 'external',
    tags: ['youtube', 'video', 'search', 'media'],
    requiredPermissions: ['network:search'],
    parameters: {
      query: { type: 'string', description: 'YouTube video search query.', required: true },
    },
    execute: async (args, task) => {
      const result = await integrationRegistry.execute({
        connectorId: 'youtube',
        action: 'search_videos',
        params: { query: args.query },
        permissions: connectorPermissions(task),
      });
      if (result.status !== 'executed') throw new Error(result.summary);
      return result.data ?? {};
    },
  });
}

if (integrationRegistry.getDescriptor('github')?.configured) {
  genesis.bindHostTool({
    name: 'genesis_github_repo_summary',
    description: 'Retrieve an authorized GitHub repository summary through the configured GitHub REST API.',
    domain: 'programming',
    tags: ['github', 'repository', 'developer', 'code'],
    requiredPermissions: ['network:search'],
    parameters: {
      repo: { type: 'string', description: 'Repository in owner/name format.', required: true },
    },
    execute: async (args, task) => {
      const result = await integrationRegistry.execute({
        connectorId: 'github',
        action: 'repo_summary',
        params: { repo: args.repo },
        permissions: connectorPermissions(task),
      });
      if (result.status !== 'executed') throw new Error(result.summary);
      return result.data ?? {};
    },
  });
  genesis.bindHostTool({
    name: 'genesis_github_list_issues',
    description: 'List open issues from an authorized GitHub repository through the configured GitHub REST API.',
    domain: 'programming',
    tags: ['github', 'issues', 'developer', 'repository'],
    requiredPermissions: ['network:search'],
    parameters: {
      repo: { type: 'string', description: 'Repository in owner/name format.', required: true },
    },
    execute: async (args, task) => {
      const result = await integrationRegistry.execute({
        connectorId: 'github',
        action: 'list_issues',
        params: { repo: args.repo },
        permissions: connectorPermissions(task),
      });
      if (result.status !== 'executed') throw new Error(result.summary);
      return result.data ?? {};
    },
  });
}
// Native GENESIS studio tools are exposed only when the Gemini credential is
// present. They use the same provider instance as the brain; no extra keys are
// introduced and permission checks remain in the Action engine.
if (process.env.GEMINI_API_KEY?.trim()) {
  genesis.bindHostTool({
    name: 'genesis_google_search_grounding',
    description: 'Ground current factual answers with native Google Search evidence and source metadata.',
    domain: 'research',
    tags: ['google-search', 'grounding', 'sources', 'current'],
    requiredPermissions: ['network:search'],
    parameters: {
      query: { type: 'string', description: 'Specific factual search query.', required: true },
    },
    execute: async (args) => {
      const result = await genesis.searchGround(String(args.query));
      return {
        summary: String(result.summary || '').slice(0, 12000),
        sources: Array.isArray(result.sources) ? result.sources.slice(0, 10) : [],
      };
    },
  });

  genesis.bindHostTool({
    name: 'genesis_google_maps_grounding',
    description: 'Ground place and geographic questions with native Google Maps place results.',
    domain: 'research',
    tags: ['google-maps', 'places', 'location', 'geospatial'],
    requiredPermissions: ['network:search'],
    parameters: {
      query: { type: 'string', description: 'Place, service, or geographic search query.', required: true },
    },
    execute: async (args, task) => {
      const result = await genesis.mapsGround(String(args.query), task.userLocation);
      return {
        summary: String(result.summary || '').slice(0, 8000),
        sources: Array.isArray(result.sources) ? result.sources.slice(0, 10) : [],
        places: Array.isArray(result.places) ? result.places.slice(0, 10) : [],
      };
    },
  });

  genesis.bindHostTool({
    name: 'genesis_audio_transcription',
    description: 'Transcribe an audio attachment supplied in the current Zed request. Never invent words that are not audible.',
    domain: 'multimodal',
    tags: ['audio', 'speech', 'transcription', 'voice'],
    requiredPermissions: ['multimodal:read'],
    parameters: {
      prompt: { type: 'string', description: 'Optional transcription guidance.' },
    },
    execute: async (args, task) => {
      const audio = task.attachments?.find((item) =>
        typeof item.mimeType === 'string' &&
        item.mimeType.startsWith('audio/') &&
        typeof item.dataBase64 === 'string' &&
        item.dataBase64.length > 0
      );
      if (!audio || !audio.dataBase64) {
        throw new Error('No supported audio attachment was supplied with this request.');
      }
      const result = await genesis.transcribeAudio({
        dataBase64: audio.dataBase64,
        mimeType: audio.mimeType,
        prompt: typeof args.prompt === 'string' ? args.prompt.slice(0, 500) : undefined,
      });
      return {
        transcript: result.transcript,
        model: result.model,
      };
    },
  });
}

const assistantService = new GenesisAssistantService({
  controller: brain,
  hybridProvider,
  conversations: conversationStore,
  integrations: integrationRegistry,
});

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

function getAuthenticatedUser(req: Request) {
  return authService.verifyToken(extractBearerToken(req));
}

function parseAttachments(raw: unknown): { ok: true; items?: MultimodalAttachment[] } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true, items: undefined };
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Field "attachments" must be an array.' };
  }
  if (raw.length > 5) {
    return { ok: false, error: 'Maximum of 5 attachments allowed per task.' };
  }

  const items: MultimodalAttachment[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { ok: false, error: 'Each attachment must be an object.' };
    }
    const obj = entry as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 120) : '';
    const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().slice(0, 80) : '';
    if (!name || !mimeType || !/^[a-z]+\/[a-z0-9.+-]+$/i.test(mimeType)) {
      return { ok: false, error: 'Each attachment requires a valid "name" and MIME "mimeType".' };
    }

    const dataBase64 = typeof obj.dataBase64 === 'string' ? obj.dataBase64 : undefined;
    const text = typeof obj.text === 'string' ? obj.text : undefined;
    if (!dataBase64 && !text) {
      return { ok: false, error: `Attachment "${name}" must include either "dataBase64" or "text".` };
    }
    if (dataBase64 && dataBase64.length > 6_000_000) {
      return { ok: false, error: `Attachment "${name}" exceeds size limit.` };
    }
    if (text && text.length > 200_000) {
      return { ok: false, error: `Text attachment "${name}" exceeds 200,000 characters.` };
    }

    items.push({ name, mimeType, dataBase64, text });
  }
  return { ok: true, items };
}

function parseBrainTask(body: unknown): { ok: true; task: BrainTask } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;
  const intent = typeof record.intent === 'string' ? record.intent.trim() : '';
  if (!intent) {
    return { ok: false, error: 'Field "intent" is required and must be a non-empty string.' };
  }
  if (intent.length > 12000) {
    return { ok: false, error: 'Field "intent" exceeds maximum length of 12000 characters.' };
  }

  let payload: Record<string, unknown> | undefined;
  if (record.payload !== undefined) {
    if (!record.payload || typeof record.payload !== 'object' || Array.isArray(record.payload)) {
      return { ok: false, error: 'Field "payload" must be a JSON object when provided.' };
    }
    payload = record.payload as Record<string, unknown>;
  }

  const parsedAttachments = parseAttachments(record.attachments);
  if (!parsedAttachments.ok) {
    return parsedAttachments;
  }

  let targetModules: SubmoduleKind[] | undefined;
  if (record.targetModules !== undefined) {
    if (!Array.isArray(record.targetModules)) {
      return { ok: false, error: 'Field "targetModules" must be an array of submodule names.' };
    }
    const invalid = record.targetModules.find(
      (m) => typeof m !== 'string' || !VALID_MODULES.has(m as SubmoduleKind)
    );
    if (invalid !== undefined) {
      return {
        ok: false,
        error: `Invalid submodule name "${String(invalid)}". Allowed: ${PIPELINE_ORDER.join(', ')}.`,
      };
    }
    targetModules = record.targetModules as SubmoduleKind[];
  }

  let mode: ThinkingMode | undefined;
  if (record.mode !== undefined) {
    if (typeof record.mode !== 'string' || !VALID_MODES.has(record.mode as ThinkingMode)) {
      return { ok: false, error: 'Field "mode" must be one of: fast, balanced, high, xhigh.' };
    }
    mode = record.mode as ThinkingMode;
  }

  let model: BrainModel | undefined;
  if (record.model !== undefined) {
    if (typeof record.model !== 'string' || !VALID_MODELS.has(record.model as BrainModel)) {
      return {
        ok: false,
        error: 'Field "model" must be one of: gemini-4-hydrogen, gemini-4-carbon, gemini-4-neon, gemini-3.1-flash-lite.',
      };
    }
    model = record.model as BrainModel;
  }

  let role: UserRole | undefined;
  if (record.role !== undefined) {
    if (typeof record.role !== 'string' || !VALID_ROLES.has(record.role as UserRole)) {
      return { ok: false, error: 'Field "role" must be one of: viewer, operator, developer, admin.' };
    }
    role = record.role as UserRole;
  }

  let maxRefinementCycles: number | undefined;
  if (record.maxRefinementCycles !== undefined) {
    if (
      typeof record.maxRefinementCycles !== 'number' ||
      !Number.isInteger(record.maxRefinementCycles) ||
      record.maxRefinementCycles < 1 ||
      record.maxRefinementCycles > 3
    ) {
      return { ok: false, error: 'Field "maxRefinementCycles" must be an integer between 1 and 3.' };
    }
    maxRefinementCycles = record.maxRefinementCycles;
  }

  let minConfidence: number | undefined;
  if (record.minConfidence !== undefined) {
    if (
      typeof record.minConfidence !== 'number' ||
      !Number.isFinite(record.minConfidence) ||
      record.minConfidence < 0.1 ||
      record.minConfidence > 0.99
    ) {
      return { ok: false, error: 'Field "minConfidence" must be a number between 0.1 and 0.99.' };
    }
    minConfidence = record.minConfidence;
  }

  let groundWithSearch: boolean | undefined;
  if (record.groundWithSearch !== undefined) {
    if (typeof record.groundWithSearch !== 'boolean') {
      return { ok: false, error: 'Field "groundWithSearch" must be a boolean.' };
    }
    groundWithSearch = record.groundWithSearch;
  }

  let groundWithMaps: boolean | undefined;
  if (record.groundWithMaps !== undefined) {
    if (typeof record.groundWithMaps !== 'boolean') {
      return { ok: false, error: 'Field "groundWithMaps" must be a boolean.' };
    }
    groundWithMaps = record.groundWithMaps;
  }

  const parsedLocation = parseUserLocation(record.userLocation);
  if (!parsedLocation.ok) {
    return parsedLocation;
  }
  const userLocation = parsedLocation.value;

  let verifyIndependently: boolean | undefined;
  if (record.verifyIndependently !== undefined) {
    if (typeof record.verifyIndependently !== 'boolean') {
      return { ok: false, error: 'Field "verifyIndependently" must be a boolean.' };
    }
    verifyIndependently = record.verifyIndependently;
  }

  let permissionsGranted: string[] | undefined;
  if (record.permissionsGranted !== undefined) {
    if (!Array.isArray(record.permissionsGranted)) {
      return { ok: false, error: 'Field "permissionsGranted" must be an array of permission scope strings.' };
    }
    permissionsGranted = record.permissionsGranted
      .filter((p): p is string => typeof p === 'string' && /^[a-z0-9_:*.-]{1,64}$/i.test(p))
      .slice(0, 32);
  }

  let approvedActionIds: string[] | undefined;
  if (record.approvedActionIds !== undefined && Array.isArray(record.approvedActionIds)) {
    approvedActionIds = record.approvedActionIds
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .slice(0, 20);
  }

  let collaborateModels: boolean | undefined;
  if (record.collaborateModels !== undefined) {
    if (typeof record.collaborateModels !== 'boolean') {
      return { ok: false, error: 'Field "collaborateModels" must be a boolean.' };
    }
    collaborateModels = record.collaborateModels;
  }

  let context: BrainTask['context'];
  if (record.context !== undefined) {
    if (!record.context || typeof record.context !== 'object' || Array.isArray(record.context)) {
      return { ok: false, error: 'Field "context" must be a JSON object.' };
    }
    const rawCtx = record.context as Record<string, unknown>;
    context = {
      sessionId: typeof rawCtx.sessionId === 'string' ? rawCtx.sessionId.slice(0, 128) : undefined,
      projectId: typeof rawCtx.projectId === 'string' ? rawCtx.projectId.slice(0, 128) : undefined,
      userId: typeof rawCtx.userId === 'string' ? rawCtx.userId.slice(0, 128) : undefined,
      metadata:
        rawCtx.metadata && typeof rawCtx.metadata === 'object' && !Array.isArray(rawCtx.metadata)
          ? (rawCtx.metadata as Record<string, unknown>)
          : undefined,
    };
  }

  return {
    ok: true,
    task: {
      id: typeof record.id === 'string' ? record.id.slice(0, 64) : undefined,
      intent,
      payload,
      attachments: parsedAttachments.items,
      targetModules,
      mode,
      model,
      role,
      maxRefinementCycles,
      minConfidence,
      groundWithSearch,
      groundWithMaps,
      userLocation,
      verifyIndependently,
      permissionsGranted,
      approvedActionIds,
      collaborateModels,
      context,
    },
  };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'API key rejected or missing permissions. Check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('over_query_limit') || lower.includes('429')) {
    return {
      status: 429,
      message:
        'Rate limit or paid-model quota reached (429). Use gemini-4-hydrogen or attach a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (lower.includes('gemini_api_key is not configured')) {
    return { status: 503, message };
  }
  return { status: 500, message };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // GENESIS runs as a private sidecar inside Zed. Never expose its status,
  // dispatch, streaming, or administration routes without the shared secret.
  const internalBrainToken = process.env.ZED_BRAIN_INTERNAL_TOKEN?.trim() ?? '';
  app.use('/api/brain', (req: Request, res: Response, next: () => void) => {
    const supplied = Buffer.from(
      typeof req.headers.authorization === 'string'
        ? req.headers.authorization.replace(/^Bearer\s+/i, '')
        : '',
    );
    const expected = Buffer.from(internalBrainToken);
    if (!expected.length || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      res.status(401).json({ error: 'Private GENESIS brain authentication required.' });
      return;
    }
    next();
  });

  // --- GENESIS Brain API Routes ---

  app.get('/api/brain/status', async (_req: Request, res: Response) => {
    try {
      const modules = await brain.listModules();
      const actionMod = brain.getModule<ActionModule>('action');
      const memoryMod = brain.getModule<MemoryModule>('memory');
      const evolutionMod = brain.getModule<EvolutionModule>('evolution');
      const predMod = brain.getModule<PredictionModule>('prediction');
      const learningMod = brain.getModule<LearningModule>('learning');
      const humanMod = brain.getModule<HumanSocialModule>('human_social');
      const cyberOverview = genesis.getCyberOverview();
      const recoveryOverview = genesis.getRecoveryOverview();

      res.json({
        defaultModel: brain.defaultModel,
        defaultThinkingMode: brain.defaultThinkingMode,
        defaultPermissions: [...DEFAULT_PERMISSIONS],
        hasApiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
        modules,
        capabilities: brain.listAllCapabilities(),
        tools: actionMod ? actionMod.listTools() : [],
        integrations: integrationRegistry.listDescriptors(),
        telemetry: brain.getTelemetry(),
        modelPerformance: brain.getModelPerformanceStats(),
        calibration: brain.getOracleCalibration(),
        decisions: brain.listDecisions(20),
        pendingApprovals: brain.listApprovals('pending'),
        snapshots: evolutionMod ? evolutionMod.listSnapshots() : [],
        lastBenchmark: evolutionMod ? evolutionMod.getLastBenchmark() ?? null : null,
        learningProposals: learningMod ? learningMod.listProposals() : [],
        learningSummary: learningMod ? learningMod.getSummary() : null,
        humanSummary: humanMod
          ? {
              profile: humanMod.getProfile(),
              quality: humanMod.getQualityMetrics(),
              profilesCount: humanMod.listProfiles().length,
            }
          : null,
        cyberSummary: {
          iocsCount: cyberOverview.iocs.length,
          scopesCount: cyberOverview.scopes.length,
          custodyCount: cyberOverview.custody.length,
          custodyValid: cyberOverview.custodyVerification.valid,
          reportsCount: cyberOverview.reports.length,
          yaraRulesCount: cyberOverview.yaraRules.length,
          governance: cyberOverview.governance,
        },
        phoenixRecoverySummary: {
          accountsCount: recoveryOverview.accounts.length,
          activeCasesCount: recoveryOverview.cases.length,
          providersCount: recoveryOverview.providers.length,
          readiness: recoveryOverview.readiness,
          vaultStatus: recoveryOverview.vaultStatus,
        },
        counts: {
          memories: memoryMod ? (await memoryMod.listAll()).length : 0,
          evolutionRules: evolutionMod ? evolutionMod.listRules().length : 0,
          actionTools: actionMod ? actionMod.listTools().length : 0,
          capabilities: brain.listAllCapabilities().length,
          forecasts: predMod ? predMod.listForecasts(200).length : 0,
          decisions: brain.listDecisions(100).length,
          pendingApprovals: brain.listApprovals('pending').length,
          learningProposals: learningMod ? learningMod.listProposals().length : 0,
          auditLogs: brain.listAuditLogs(200).length,
          cyberIocs: cyberOverview.iocs.length,
          cyberScopes: cyberOverview.scopes.length,
          cyberCustody: cyberOverview.custody.length,
          cyberYaraRules: cyberOverview.yaraRules.length,
          recoveryAccounts: recoveryOverview.accounts.length,
          recoveryCases: recoveryOverview.cases.length,
        },
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/brain/capabilities', (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const capabilities = query ? brain.discoverCapabilities(query) : brain.listAllCapabilities();
    res.json({ capabilities });
  });

  app.post('/api/brain/capabilities', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const domain = req.body?.domain as CapabilityDomain;
    const boundary = (req.body?.boundary ?? 'external_tool_required') as CapabilityBoundary;

    if (!name || name.length > 80) {
      res.status(400).json({ error: 'Field "name" must be 1..80 characters.' });
      return;
    }
    if (!description || description.length > 300) {
      res.status(400).json({ error: 'Field "description" must be 1..300 characters.' });
      return;
    }
    if (!VALID_DOMAINS.has(domain)) {
      res.status(400).json({ error: 'Invalid capability domain.' });
      return;
    }
    if (!VALID_BOUNDARIES.has(boundary)) {
      res.status(400).json({ error: 'Invalid capability boundary.' });
      return;
    }

    const requiredPermissions = Array.isArray(req.body?.requiredPermissions)
      ? req.body.requiredPermissions.filter((p: unknown): p is string => typeof p === 'string').slice(0, 8)
      : [];
    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 12)
      : [name.toLowerCase(), domain];

    const id = `cap:${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    brain.registerCapability({
      id,
      name,
      domain,
      description,
      boundary,
      recommendedModel: typeof req.body?.recommendedModel === 'string' ? req.body.recommendedModel : 'gemini-4-hydrogen',
      requiredPermissions,
      tags,
      available: boundary === 'direct',
    });

    res.status(201).json({ capabilities: brain.listAllCapabilities() });
  });

  app.post('/api/brain/dispatch', async (req: Request, res: Response) => {
    const parsed = parseBrainTask(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    try {
      const result = await genesis.processTask(parsed.task);
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/brain/dispatch/stream', async (req: Request, res: Response) => {
    const parsed = parseBrainTask(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const taskId = parsed.task.id?.trim() || `task_${Date.now().toString(36)}`;
    const taskWithId: BrainTask = { ...parsed.task, id: taskId };

    const sendEvent = (eventName: string, data: unknown) => {
      res.write(`event: ${eventName}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    const unsubscribe = brain.on((evt) => {
      if (evt.taskId === taskId) {
        sendEvent(evt.type, evt);
      }
    });

    try {
      await genesis.processTask(taskWithId);
      res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      sendEvent('task:error', {
        type: 'task:error',
        taskId,
        error: formatted.message,
        status: formatted.status,
        timestamp: new Date().toISOString(),
      });
      res.end();
    } finally {
      unsubscribe();
    }
  });

  // --- GENESIS Multimodal, Maps Grounding & Chat Studio Routes ---

  app.post('/api/brain/ground/search', async (req: Request, res: Response) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query || query.length > 4000) {
      res.status(400).json({ error: 'Field "query" is required (1..4000 chars).' });
      return;
    }
    const model =
      typeof req.body?.model === 'string' && VALID_MODELS.has(req.body.model as BrainModel)
        ? (req.body.model as BrainModel)
        : undefined;
    try {
      const result = await genesis.searchGround(query, model);
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/brain/ground/maps', async (req: Request, res: Response) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query || query.length > 4000) {
      res.status(400).json({ error: 'Field "query" is required (1..4000 chars).' });
      return;
    }
    const parsedLoc = parseUserLocation(req.body?.userLocation);
    if (!parsedLoc.ok) {
      res.status(400).json({ error: parsedLoc.error });
      return;
    }
    const model =
      typeof req.body?.model === 'string' && VALID_MODELS.has(req.body.model as BrainModel)
        ? (req.body.model as BrainModel)
        : undefined;
    try {
      const result = await genesis.mapsGround(query, parsedLoc.value, model);
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/brain/audio/transcribe', async (req: Request, res: Response) => {
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 500) : undefined;
    if (!dataBase64 || dataBase64.length > 20_000_000) {
      res.status(400).json({ error: 'Field "dataBase64" is required and must be under ~15 MB.' });
      return;
    }
    if (!/^audio\/[a-z0-9.+-]+(?:;\s*codecs=[a-z0-9.,_-]+)?$/i.test(mimeType)) {
      res.status(400).json({ error: 'Field "mimeType" must be a valid audio/* MIME type.' });
      return;
    }
    // Strip codec parameters like ';codecs=opus' for widest Gemini inlineData compatibility if simple container
    const cleanMime = mimeType.split(';')[0].trim();
    try {
      const result = await genesis.transcribeAudio({
        dataBase64,
        mimeType: cleanMime,
        prompt,
      });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/brain/image/generate', async (req: Request, res: Response) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > 4000) {
      res.status(400).json({ error: 'Field "prompt" is required (1..4000 chars).' });
      return;
    }
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' && req.body.imageBase64.trim()
        ? req.body.imageBase64.trim()
        : undefined;
    const imageMimeType =
      typeof req.body?.imageMimeType === 'string' && /^image\/[a-z0-9.+-]+$/i.test(req.body.imageMimeType.trim())
        ? req.body.imageMimeType.trim()
        : 'image/png';
    if (imageBase64 && imageBase64.length > 15_000_000) {
      res.status(400).json({ error: 'Uploaded image exceeds maximum payload size.' });
      return;
    }
    const aspectRatioRaw =
      typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio.trim() : '1:1';
    if (!VALID_IMAGE_ASPECT_RATIOS.has(aspectRatioRaw as ImageAspectRatio)) {
      res.status(400).json({ error: 'Invalid "aspectRatio" for image generation.' });
      return;
    }
    const imageSizeRaw = typeof req.body?.imageSize === 'string' ? req.body.imageSize.trim() : '1K';
    if (!VALID_IMAGE_SIZES.has(imageSizeRaw as ImageResolutionSize)) {
      res.status(400).json({ error: 'Field "imageSize" must be one of 1K, 2K, 4K.' });
      return;
    }
    const useSearchGrounding = Boolean(req.body?.useSearchGrounding);

    try {
      const result = await genesis.generateOrEditImage({
        prompt,
        imageBase64,
        imageMimeType,
        aspectRatio: aspectRatioRaw as ImageAspectRatio,
        imageSize: imageSizeRaw as ImageResolutionSize,
        useSearchGrounding,
      });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/brain/video/generate', async (req: Request, res: Response) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > 4000) {
      res.status(400).json({ error: 'Field "prompt" is required (1..4000 chars).' });
      return;
    }
    const aspectRatioRaw =
      typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio.trim() : '16:9';
    if (!VALID_VIDEO_ASPECT_RATIOS.has(aspectRatioRaw as VideoAspectRatio)) {
      res.status(400).json({ error: 'Field "aspectRatio" must be "16:9" or "9:16".' });
      return;
    }
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' && req.body.imageBase64.trim()
        ? req.body.imageBase64.trim()
        : undefined;
    const imageMimeType =
      typeof req.body?.imageMimeType === 'string' && /^image\/[a-z0-9.+-]+$/i.test(req.body.imageMimeType.trim())
        ? req.body.imageMimeType.trim()
        : 'image/png';
    if (imageBase64 && imageBase64.length > 15_000_000) {
      res.status(400).json({ error: 'Uploaded starting image exceeds maximum payload size.' });
      return;
    }

    try {
      const result = await genesis.generateVideo({
        prompt,
        imageBase64,
        imageMimeType,
        aspectRatio: aspectRatioRaw as VideoAspectRatio,
      });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/brain/chat', async (req: Request, res: Response) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 16000) {
      res.status(400).json({ error: 'Field "message" is required (1..16000 chars).' });
      return;
    }
    const model =
      typeof req.body?.model === 'string' && VALID_MODELS.has(req.body.model as BrainModel)
        ? (req.body.model as BrainModel)
        : undefined;
    const thinkingMode =
      typeof req.body?.thinkingMode === 'string' && VALID_MODES.has(req.body.thinkingMode as ThinkingMode)
        ? (req.body.thinkingMode as ThinkingMode)
        : undefined;
    const systemInstruction =
      typeof req.body?.systemInstruction === 'string'
        ? req.body.systemInstruction.trim().slice(0, 4000)
        : undefined;

    const historyRaw = Array.isArray(req.body?.history) ? req.body.history : [];
    const history: ChatTurnMessage[] = [];
    for (const item of historyRaw.slice(-40)) {
      if (
        item &&
        typeof item === 'object' &&
        (item.role === 'user' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim()
      ) {
        history.push({
          role: item.role,
          text: item.text.slice(0, 16000),
        });
      }
    }

    try {
      const result = await genesis.sendChatTurn({
        model,
        thinkingMode,
        systemInstruction,
        history,
        message,
      });
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.patch('/api/brain/modules/:kind', async (req: Request, res: Response) => {
    const kind = req.params.kind as SubmoduleKind;
    if (!VALID_MODULES.has(kind)) {
      res.status(400).json({ error: `Unknown submodule "${String(kind)}".` });
      return;
    }
    const enabled = req.body?.enabled;
    if (typeof enabled !== 'boolean') {
      res.status(400).json({ error: 'Field "enabled" must be a boolean.' });
      return;
    }
    const updated = brain.setModuleEnabled(kind, enabled);
    if (!updated) {
      res.status(404).json({ error: `Submodule "${kind}" is not registered.` });
      return;
    }
    res.json({ kind, enabled, modules: await brain.listModules() });
  });

  // --- Memory Governance Routes ---
  app.get('/api/brain/memory', async (_req: Request, res: Response) => {
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.json({ records: [] });
      return;
    }
    res.json({ records: await memoryMod.listAll() });
  });

  app.post('/api/brain/memory', async (req: Request, res: Response) => {
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.status(404).json({ error: 'Memory submodule is not registered.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content || content.length > 2000) {
      res.status(400).json({ error: 'Field "content" must be 1..2000 characters.' });
      return;
    }
    const category = normalizeMemoryCategory(req.body?.category);
    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 10)
      : [];
    const importance =
      typeof req.body?.importance === 'number' && Number.isFinite(req.body.importance)
        ? req.body.importance
        : 0.75;
    const ttlHours =
      typeof req.body?.ttlHours === 'number' && req.body.ttlHours > 0 ? req.body.ttlHours : undefined;
    const source = typeof req.body?.source === 'string' ? req.body.source.slice(0, 120) : 'host';

    const record = await memoryMod.remember({ content, category, tags, importance, ttlHours, source });
    res.status(201).json({ record });
  });

  app.put('/api/brain/memory/:id', async (req: Request, res: Response) => {
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.status(404).json({ error: 'Memory submodule is not registered.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content || content.length > 2000) {
      res.status(400).json({ error: 'Field "content" must be 1..2000 characters.' });
      return;
    }
    const updated = await memoryMod.updateMemory(String(req.params.id), content, 'host-update');
    if (!updated) {
      res.status(404).json({ error: 'Memory record not found.' });
      return;
    }
    res.json({ record: updated });
  });

  app.post('/api/brain/memory/prune', async (_req: Request, res: Response) => {
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.json({ prunedCount: 0 });
      return;
    }
    const prunedCount = await memoryMod.pruneExpired();
    res.json({ prunedCount, records: await memoryMod.listAll() });
  });

  app.delete('/api/brain/memory/:id', async (req: Request, res: Response) => {
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.status(404).json({ error: 'Memory submodule is not registered.' });
      return;
    }
    const removed = await memoryMod.forget(String(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'Memory record not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Evolution, Snapshots, Rollback & Benchmarks ---
  app.get('/api/brain/evolution', (_req: Request, res: Response) => {
    const evolutionMod = brain.getModule<EvolutionModule>('evolution');
    res.json({
      rules: evolutionMod ? evolutionMod.listRules() : [],
      snapshots: evolutionMod ? evolutionMod.listSnapshots() : [],
      lastBenchmark: evolutionMod ? evolutionMod.getLastBenchmark() ?? null : null,
    });
  });

  app.post('/api/brain/evolution/snapshot', (req: Request, res: Response) => {
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 120) : 'Manual checkpoint';
    const snapshot = brain.createEvolutionSnapshot(note || 'Manual checkpoint');
    res.status(201).json({ snapshot });
  });

  app.post('/api/brain/evolution/rollback', (req: Request, res: Response) => {
    const snapshotId = typeof req.body?.snapshotId === 'string' ? req.body.snapshotId.trim() : '';
    if (!snapshotId) {
      res.status(400).json({ error: 'Field "snapshotId" is required.' });
      return;
    }
    const restored = brain.rollbackEvolution(snapshotId, 'admin');
    if (!restored) {
      res.status(404).json({ error: 'Evolution snapshot not found.' });
      return;
    }
    const evolutionMod = brain.getModule<EvolutionModule>('evolution');
    res.json({ restored, rules: evolutionMod ? evolutionMod.listRules() : [] });
  });

  app.post('/api/brain/evolution/benchmark', (_req: Request, res: Response) => {
    const report = genesis.runBenchmarks();
    res.json({ report });
  });

  app.delete('/api/brain/evolution/:id', (req: Request, res: Response) => {
    const evolutionMod = brain.getModule<EvolutionModule>('evolution');
    if (!evolutionMod) {
      res.status(404).json({ error: 'Evolution submodule is not registered.' });
      return;
    }
    const removed = evolutionMod.removeRule(String(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'Evolution rule not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Oracle Forecast Calibration Routes ---
  app.get('/api/brain/oracle/forecasts', (_req: Request, res: Response) => {
    res.json({
      forecasts: brain.listForecasts(100),
      calibration: brain.getOracleCalibration(),
    });
  });

  app.post('/api/brain/oracle/forecast', (req: Request, res: Response) => {
    const rawScenarios = Array.isArray(req.body?.scenarios) ? req.body.scenarios : [];
    const scenarios = rawScenarios
      .filter((s: unknown): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .slice(0, 10)
      .map((s: Record<string, unknown>) => ({
        outcome: typeof s.outcome === 'string' && s.outcome.trim() ? s.outcome.trim().slice(0, 200) : 'Scenario',
        probability:
          typeof s.probability === 'number' && Number.isFinite(s.probability)
            ? Math.min(1, Math.max(0, s.probability))
            : 0.5,
        impact: (s.impact === 'low' || s.impact === 'medium' || s.impact === 'high'
          ? s.impact
          : 'medium') as 'low' | 'medium' | 'high',
        mitigation: typeof s.mitigation === 'string' ? s.mitigation.slice(0, 240) : 'Monitor metrics.',
      }));

    const numericSeries = Array.isArray(req.body?.numericSeries)
      ? req.body.numericSeries.filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 200)
      : undefined;
    const priorProbability =
      typeof req.body?.priorProbability === 'number' && Number.isFinite(req.body.priorProbability)
        ? Math.min(0.999, Math.max(0.001, req.body.priorProbability))
        : undefined;
    const likelihoodGivenTrue =
      typeof req.body?.likelihoodGivenTrue === 'number' && Number.isFinite(req.body.likelihoodGivenTrue)
        ? Math.min(0.999, Math.max(0.001, req.body.likelihoodGivenTrue))
        : undefined;
    const likelihoodGivenFalse =
      typeof req.body?.likelihoodGivenFalse === 'number' && Number.isFinite(req.body.likelihoodGivenFalse)
        ? Math.min(0.999, Math.max(0.001, req.body.likelihoodGivenFalse))
        : undefined;
    const evidenceSignals = Array.isArray(req.body?.evidenceSignals)
      ? req.body.evidenceSignals
          .filter((sig: unknown): sig is Record<string, unknown> => Boolean(sig && typeof sig === 'object'))
          .filter(
            (sig: Record<string, unknown>) =>
              typeof sig.label === 'string' &&
              typeof sig.likelihoodGivenTrue === 'number' &&
              typeof sig.likelihoodGivenFalse === 'number'
          )
          .slice(0, 12)
          .map((sig: Record<string, unknown>) => ({
            label: String(sig.label).slice(0, 120),
            likelihoodGivenTrue: Number(sig.likelihoodGivenTrue),
            likelihoodGivenFalse: Number(sig.likelihoodGivenFalse),
          }))
      : undefined;
    const trials =
      typeof req.body?.trials === 'number' && Number.isFinite(req.body.trials)
        ? req.body.trials
        : undefined;
    const recordStatement =
      typeof req.body?.recordStatement === 'string' && req.body.recordStatement.trim()
        ? req.body.recordStatement.trim().slice(0, 240)
        : undefined;

    const result = genesis.runQuantitativeForecast({
      scenarios,
      numericSeries,
      priorProbability,
      likelihoodGivenTrue,
      likelihoodGivenFalse,
      evidenceSignals,
      trials,
      recordStatement,
    });
    res.json(result);
  });

  app.post('/api/brain/oracle/resolve', (req: Request, res: Response) => {
    const id = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
    const actualOccurred = req.body?.actualOccurred;
    if (!id || typeof actualOccurred !== 'boolean') {
      res.status(400).json({ error: 'Fields "id" (string) and "actualOccurred" (boolean) are required.' });
      return;
    }
    const resolved = genesis.resolveForecast(id, actualOccurred);
    if (!resolved) {
      res.status(404).json({ error: 'Forecast record not found.' });
      return;
    }
    res.json({ forecast: resolved, calibration: brain.getOracleCalibration() });
  });

  app.post('/api/brain/oracle/compare', (req: Request, res: Response) => {
    const rawSeries = Array.isArray(req.body?.numericSeries) ? req.body.numericSeries : [];
    const numericSeries = rawSeries
      .filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n))
      .slice(0, 200);
    if (numericSeries.length < 4) {
      res.status(400).json({
        error: 'Field "numericSeries" must contain at least 4 finite numeric observations.',
      });
      return;
    }
    try {
      const report = genesis.compareOracleModels(numericSeries);
      res.json(report);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to evaluate forecasting models.',
      });
    }
  });

  app.post('/api/brain/oracle/hypothesis', (req: Request, res: Response) => {
    const groupA = Array.isArray(req.body?.groupA)
      ? req.body.groupA.filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 500)
      : [];
    const groupB = Array.isArray(req.body?.groupB)
      ? req.body.groupB.filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 500)
      : undefined;
    const nullMean =
      typeof req.body?.nullMean === 'number' && Number.isFinite(req.body.nullMean)
        ? req.body.nullMean
        : undefined;

    if (groupA.length < 2) {
      res.status(400).json({ error: 'Field "groupA" must contain at least 2 finite numeric observations.' });
      return;
    }
    if ((!groupB || groupB.length < 2) && nullMean === undefined) {
      res.status(400).json({
        error: 'Provide either "groupB" (at least 2 finite numeric observations) or numeric "nullMean".',
      });
      return;
    }
    try {
      res.json(genesis.runHypothesisTest({ groupA, groupB, nullMean }));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to execute hypothesis test.',
      });
    }
  });

  // --- Engine 9 (Strategic Decision) & Engine 12 (Adaptive Learning) Routes ---
  app.get('/api/brain/decisions', (_req: Request, res: Response) => {
    res.json({ decisions: brain.listDecisions(50) });
  });

  app.post('/api/brain/decisions/:id/evaluate', (req: Request, res: Response) => {
    const score = req.body?.actualOutcomeScore;
    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) {
      res.status(400).json({ error: 'Field "actualOutcomeScore" must be a number between 0 and 1.' });
      return;
    }
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 400) : undefined;
    const updated = genesis.evaluateDecisionOutcome(String(req.params.id), score, notes);
    if (!updated) {
      res.status(404).json({ error: 'Decision record not found.' });
      return;
    }
    res.json({ decision: updated, decisions: brain.listDecisions(50) });
  });

  app.post('/api/brain/decision/analyze', (req: Request, res: Response) => {
    const rawOptions = Array.isArray(req.body?.options) ? req.body.options : [];
    const options = rawOptions
      .filter((o: unknown): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
      .slice(0, 12)
      .map((o: Record<string, unknown>, idx: number) => ({
        id: typeof o.id === 'string' && o.id.trim() ? o.id.trim().slice(0, 64) : `opt_${idx + 1}`,
        label: typeof o.label === 'string' && o.label.trim() ? o.label.trim().slice(0, 140) : `Option ${idx + 1}`,
        scores:
          o.scores && typeof o.scores === 'object' && !Array.isArray(o.scores)
            ? (o.scores as Record<string, number>)
            : {},
        riskLevel: (o.riskLevel === 'low' || o.riskLevel === 'medium' || o.riskLevel === 'high'
          ? o.riskLevel
          : 'medium') as 'low' | 'medium' | 'high',
        estimatedCost: typeof o.estimatedCost === 'number' ? o.estimatedCost : undefined,
        estimatedBenefit: typeof o.estimatedBenefit === 'number' ? o.estimatedBenefit : undefined,
        reversibility:
          o.reversibility === 'reversible' ||
          o.reversibility === 'partially_reversible' ||
          o.reversibility === 'irreversible'
            ? o.reversibility
            : undefined,
      }));

    if (options.length === 0) {
      res.status(400).json({ error: 'Field "options" must be a non-empty array of DecisionOption objects.' });
      return;
    }

    const rawCriteria = Array.isArray(req.body?.criteria) ? req.body.criteria : [];
    const criteria = rawCriteria
      .filter((c: unknown): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .slice(0, 12)
      .map((c: Record<string, unknown>) => ({
        name: typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 64) : 'utility',
        weight: typeof c.weight === 'number' && Number.isFinite(c.weight) ? c.weight : 1,
        direction: (c.direction === 'minimize' ? 'minimize' : 'maximize') as 'maximize' | 'minimize',
      }));

    const oracleMeanRiskExposure =
      typeof req.body?.oracleMeanRiskExposure === 'number' && Number.isFinite(req.body.oracleMeanRiskExposure)
        ? req.body.oracleMeanRiskExposure
        : undefined;

    try {
      res.json(genesis.evaluateDecision({ options, criteria, oracleMeanRiskExposure }));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/brain/learning', (_req: Request, res: Response) => {
    const learningMod = brain.getModule<LearningModule>('learning');
    if (!learningMod) {
      res.json({ proposals: [], feedback: [], summary: null });
      return;
    }
    res.json({
      proposals: learningMod.listProposals(),
      feedback: learningMod.listFeedback(50),
      summary: learningMod.getSummary(),
    });
  });

  app.post('/api/brain/learning/feedback', (req: Request, res: Response) => {
    const scope = req.body?.scope === 'user_preference' ? 'user_preference' : 'general_knowledge';
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    const rating =
      typeof req.body?.rating === 'number' && Number.isFinite(req.body.rating) ? req.body.rating : 4;
    const helpful = typeof req.body?.helpful === 'boolean' ? req.body.helpful : rating >= 3;
    const taskId = typeof req.body?.taskId === 'string' ? req.body.taskId.slice(0, 64) : undefined;

    if (!comment || comment.length > 800) {
      res.status(400).json({ error: 'Field "comment" must be 1..800 characters.' });
      return;
    }

    const learningMod = brain.getModule<LearningModule>('learning');
    if (!learningMod) {
      res.status(404).json({ error: 'Adaptive Learning module is not registered.' });
      return;
    }

    const outcome = learningMod.recordFeedback({
      taskId,
      scope,
      rating,
      helpful,
      comment,
      source: 'host-ui',
    });

    res.status(outcome.feedback.accepted ? 201 : 400).json({
      ...outcome,
      summary: learningMod.getSummary(),
      proposals: learningMod.listProposals(),
    });
  });

  app.post('/api/brain/learning/proposals/:id/review', async (req: Request, res: Response) => {
    const decision = req.body?.decision;
    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'Field "decision" must be "approve" or "reject".' });
      return;
    }
    try {
      const updated = await genesis.reviewLearningProposal(
        String(req.params.id),
        decision,
        'host-operator',
        'admin'
      );
      if (!updated) {
        res.status(404).json({ error: 'Learning proposal not found.' });
        return;
      }
      const learningMod = brain.getModule<LearningModule>('learning');
      res.json({
        proposal: updated,
        proposals: learningMod ? learningMod.listProposals() : [],
        summary: learningMod ? learningMod.getSummary() : null,
      });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Engine 14 (Human Behavior & Social Intelligence) Routes ---
  const VALID_STYLES = new Set<InteractionStyle>([
    'professional',
    'friendly',
    'casual',
    'serious',
    'humorous',
    'supportive',
    'executive',
    'coaching',
  ]);
  const VALID_DIRECTNESS = new Set(['concise', 'balanced', 'detailed']);
  const VALID_HUMOR = new Set(['none', 'light', 'witty']);

  function sanitizeUserId(raw: unknown): string {
    if (typeof raw !== 'string') return 'default-host-user';
    const trimmed = raw.trim().slice(0, 80);
    return /^[a-zA-Z0-9_.:-]+$/.test(trimmed) ? trimmed : 'default-host-user';
  }

  app.get('/api/brain/human/profile', (req: Request, res: Response) => {
    const userId = sanitizeUserId(req.query.userId);
    res.json({
      profile: genesis.getHumanProfile(userId),
      quality: genesis.getHumanQualityMetrics(),
    });
  });

  app.put('/api/brain/human/profile', (req: Request, res: Response) => {
    const userId = sanitizeUserId(req.body?.userId);
    const patch: {
      preferredStyle?: InteractionStyle;
      preferredDirectness?: 'concise' | 'balanced' | 'detailed';
      preferredHumor?: 'none' | 'light' | 'witty';
      communicationNotes?: string[];
      privacy?: Partial<HumanPrivacySettings>;
    } = {};

    if (req.body?.preferredStyle !== undefined) {
      if (typeof req.body.preferredStyle !== 'string' || !VALID_STYLES.has(req.body.preferredStyle as InteractionStyle)) {
        res.status(400).json({ error: 'Invalid "preferredStyle".' });
        return;
      }
      patch.preferredStyle = req.body.preferredStyle as InteractionStyle;
    }

    if (req.body?.preferredDirectness !== undefined) {
      if (typeof req.body.preferredDirectness !== 'string' || !VALID_DIRECTNESS.has(req.body.preferredDirectness)) {
        res.status(400).json({ error: 'Invalid "preferredDirectness".' });
        return;
      }
      patch.preferredDirectness = req.body.preferredDirectness as 'concise' | 'balanced' | 'detailed';
    }

    if (req.body?.preferredHumor !== undefined) {
      if (typeof req.body.preferredHumor !== 'string' || !VALID_HUMOR.has(req.body.preferredHumor)) {
        res.status(400).json({ error: 'Invalid "preferredHumor".' });
        return;
      }
      patch.preferredHumor = req.body.preferredHumor as 'none' | 'light' | 'witty';
    }

    if (req.body?.communicationNotes !== undefined) {
      if (!Array.isArray(req.body.communicationNotes)) {
        res.status(400).json({ error: 'Field "communicationNotes" must be an array of strings.' });
        return;
      }
      patch.communicationNotes = req.body.communicationNotes
        .filter((n: unknown): n is string => typeof n === 'string' && n.trim().length > 0)
        .slice(0, 20)
        .map((n: string) => n.trim().slice(0, 240));
    }

    if (req.body?.privacy !== undefined) {
      if (!req.body.privacy || typeof req.body.privacy !== 'object' || Array.isArray(req.body.privacy)) {
        res.status(400).json({ error: 'Field "privacy" must be an object.' });
        return;
      }
      const p = req.body.privacy as Record<string, unknown>;
      patch.privacy = {
        ...(typeof p.allowMemoryRetention === 'boolean' ? { allowMemoryRetention: p.allowMemoryRetention } : {}),
        ...(typeof p.allowBehavioralAdaptation === 'boolean' ? { allowBehavioralAdaptation: p.allowBehavioralAdaptation } : {}),
        ...(typeof p.allowMultimodalCueAnalysis === 'boolean' ? { allowMultimodalCueAnalysis: p.allowMultimodalCueAnalysis } : {}),
      };
    }

    const profile = genesis.updateHumanProfile(userId, patch);
    res.json({ profile, quality: genesis.getHumanQualityMetrics() });
  });

  app.delete('/api/brain/human/profile', (req: Request, res: Response) => {
    const userId = sanitizeUserId(req.query.userId ?? req.body?.userId);
    const deleted = genesis.deleteHumanProfile(userId);
    res.json({ deleted, profile: genesis.getHumanProfile(userId), quality: genesis.getHumanQualityMetrics() });
  });

  app.post('/api/brain/human/analyze', (req: Request, res: Response) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 8000) : '';
    if (!text) {
      res.status(400).json({ error: 'Field "text" must be a non-empty string.' });
      return;
    }
    const requestedStyle =
      typeof req.body?.requestedStyle === 'string' && VALID_STYLES.has(req.body.requestedStyle as InteractionStyle)
        ? (req.body.requestedStyle as InteractionStyle)
        : undefined;
    const audience =
      req.body?.audience === 'end_user' || req.body?.audience === 'executive' || req.body?.audience === 'technical_team'
        ? req.body.audience
        : undefined;
    const analysis = genesis.analyzeHumanCommunication({
      text,
      userId: sanitizeUserId(req.body?.userId),
      requestedStyle,
      audience,
      hasCyberContext: Boolean(req.body?.hasCyberContext),
      optOutMemory: Boolean(req.body?.optOutMemory),
    });
    res.json({ analysis });
  });

  app.post('/api/brain/human/feedback', (req: Request, res: Response) => {
    const num = (val: unknown) =>
      typeof val === 'number' && Number.isFinite(val) ? Math.min(1, Math.max(0, val)) : null;
    const empathyAppropriateness = num(req.body?.empathyAppropriateness);
    const clarityScore = num(req.body?.clarityScore);
    const trustAlignment = num(req.body?.trustAlignment);
    const toneMatch = num(req.body?.toneMatch);
    if (
      empathyAppropriateness === null ||
      clarityScore === null ||
      trustAlignment === null ||
      toneMatch === null
    ) {
      res.status(400).json({
        error: 'Fields "empathyAppropriateness", "clarityScore", "trustAlignment", and "toneMatch" must be numbers in [0, 1].',
      });
      return;
    }
    const quality = genesis.recordHumanQualityFeedback({
      empathyAppropriateness,
      clarityScore,
      trustAlignment,
      toneMatch,
      boundaryPrevented: Boolean(req.body?.boundaryPrevented),
    });
    res.status(201).json({ quality });
  });

  // --- Cyber Fortress X Intelligence & Defense Routes ---
  const VALID_IOC_KINDS = new Set<IocKind>(['ipv4', 'domain', 'url', 'sha256', 'cve']);
  const VALID_CYBER_SEVERITIES = new Set<CyberSeverity>(['info', 'low', 'medium', 'high', 'critical']);
  const VALID_TLPS = new Set<'CLEAR' | 'GREEN' | 'AMBER' | 'RED'>(['CLEAR', 'GREEN', 'AMBER', 'RED']);

  function normalizeTlp(raw: unknown): 'CLEAR' | 'GREEN' | 'AMBER' | 'RED' {
    if (typeof raw !== 'string') return 'AMBER';
    const stripped = raw.trim().toUpperCase().replace(/^TLP:/, '');
    return VALID_TLPS.has(stripped as 'CLEAR' | 'GREEN' | 'AMBER' | 'RED')
      ? (stripped as 'CLEAR' | 'GREEN' | 'AMBER' | 'RED')
      : 'AMBER';
  }

  const VALID_ECOSYSTEMS = new Set(['npm', 'pypi', 'maven', 'go', 'cargo', 'container', 'other']);

  function sanitizeDependencies(raw: unknown): SbomDependencyInput[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const items = raw
      .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object' && !Array.isArray(d)))
      .filter((d) => typeof d.name === 'string' && d.name.trim().length > 0 && typeof d.version === 'string' && d.version.trim().length > 0)
      .slice(0, 200)
      .map((d) => {
        const ecoRaw = typeof d.ecosystem === 'string' ? d.ecosystem.trim().toLowerCase() : 'other';
        return {
          name: String(d.name).trim().slice(0, 120),
          version: String(d.version).trim().slice(0, 80),
          ecosystem: (VALID_ECOSYSTEMS.has(ecoRaw) ? ecoRaw : 'other') as SbomDependencyInput['ecosystem'],
          pinnedDigest: typeof d.pinnedDigest === 'boolean' ? d.pinnedDigest : undefined,
        };
      });
    return items.length > 0 ? items : undefined;
  }

  function sanitizeSocEvents(raw: unknown): SocEvent[] {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && !Array.isArray(item)))
      .slice(0, 500)
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : `evt_${idx + 1}`,
        timestamp:
          typeof item.timestamp === 'string' && item.timestamp.trim()
            ? item.timestamp.trim().slice(0, 64)
            : new Date().toISOString(),
        host:
          typeof item.host === 'string' && item.host.trim()
            ? item.host.trim().slice(0, 120)
            : typeof item.sourceHost === 'string' && item.sourceHost.trim()
              ? item.sourceHost.trim().slice(0, 120)
              : 'unknown-host',
        eventType: typeof item.eventType === 'string' && item.eventType.trim() ? item.eventType.trim().slice(0, 64) : 'api_anomaly',
        user:
          typeof item.user === 'string'
            ? item.user.slice(0, 120)
            : typeof item.actor === 'string'
              ? item.actor.slice(0, 120)
              : undefined,
        sourceIp: typeof item.sourceIp === 'string' ? item.sourceIp.slice(0, 80) : undefined,
        destIp: typeof item.destIp === 'string' ? item.destIp.slice(0, 160) : undefined,
        outcome:
          item.outcome === 'success' || item.outcome === 'failure' || item.outcome === 'blocked' || item.outcome === 'allowed'
            ? item.outcome
            : undefined,
        detail:
          typeof item.detail === 'string' && item.detail.trim()
            ? item.detail.trim().slice(0, 600)
            : 'Telemetry event',
        severity: VALID_CYBER_SEVERITIES.has(item.severity as CyberSeverity)
          ? (item.severity as CyberSeverity)
          : undefined,
      }));
  }

  app.get('/api/brain/cyber', (_req: Request, res: Response) => {
    res.json(genesis.getCyberOverview());
  });

  app.post('/api/brain/cyber/assess', (req: Request, res: Response) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, 50_000) : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 50_000) : '';
    const target = typeof req.body?.target === 'string' ? req.body.target.trim().slice(0, 200) : undefined;
    const sectorRaw = typeof req.body?.sector === 'string' ? req.body.sector.trim() : 'enterprise';
    const sector: CyberSector = VALID_CYBER_SECTORS.has(sectorRaw as CyberSector)
      ? (sectorRaw as CyberSector)
      : 'enterprise';
    const requestIntrusive = Boolean(req.body?.requestIntrusive);
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const explicitPermissions = Array.isArray(req.body?.permissionsGranted)
      ? req.body.permissionsGranted.filter((p: unknown): p is string => typeof p === 'string').slice(0, 32)
      : undefined;
    const effectivePermissions = Array.from(resolveEffectivePermissions(role, explicitPermissions));
    const actor =
      typeof req.body?.actor === 'string' && req.body.actor.trim()
        ? req.body.actor.trim().slice(0, 100)
        : `host-${role}`;
    const socEvents = sanitizeSocEvents(req.body?.socEvents);
    const dependencies = sanitizeDependencies(req.body?.dependencies);
    const forensicLogs = Array.isArray(req.body?.forensicLogs)
      ? req.body.forensicLogs
          .filter((l: unknown): l is string => typeof l === 'string' && l.trim().length > 0)
          .slice(0, 500)
          .map((l: string) => l.slice(0, 1000))
      : undefined;
    const parsedAtt = parseAttachments(req.body?.attachments);
    if (!parsedAtt.ok) {
      res.status(400).json({ error: parsedAtt.error });
      return;
    }

    if (
      !text.trim() &&
      !code.trim() &&
      socEvents.length === 0 &&
      (!dependencies || dependencies.length === 0) &&
      (!forensicLogs || forensicLogs.length === 0) &&
      (!parsedAtt.items || parsedAtt.items.length === 0)
    ) {
      res.status(400).json({
        error: 'Provide at least one input: "text", "code", "socEvents", "dependencies", "forensicLogs", or "attachments".',
      });
      return;
    }

    try {
      const report = genesis.runCyberAssessment({
        text: text || undefined,
        code: code || undefined,
        target,
        sector,
        requestIntrusive,
        socEvents: socEvents.length > 0 ? socEvents : undefined,
        dependencies,
        forensicLogs,
        attachments: parsedAtt.items,
        actor,
        permissionsGranted: effectivePermissions,
      });
      res.status(201).json({ report, overview: genesis.getCyberOverview() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/brain/cyber/soc/correlate', (req: Request, res: Response) => {
    const events = sanitizeSocEvents(req.body?.events);
    if (events.length === 0) {
      res.status(400).json({ error: 'Field "events" must be a non-empty array of SOC events.' });
      return;
    }
    res.json({ alerts: genesis.correlateSocTelemetry(events) });
  });

  app.post('/api/brain/cyber/forensics/timeline', (req: Request, res: Response) => {
    const logs = Array.isArray(req.body?.logs)
      ? req.body.logs
          .filter((l: unknown): l is string => typeof l === 'string' && l.trim().length > 0)
          .slice(0, 500)
          .map((l: string) => l.slice(0, 1000))
      : undefined;
    const socEvents = sanitizeSocEvents(req.body?.socEvents);
    const evidenceLabel =
      typeof req.body?.evidenceLabel === 'string' && req.body.evidenceLabel.trim()
        ? req.body.evidenceLabel.trim().slice(0, 160)
        : undefined;
    const collectedBy =
      typeof req.body?.collectedBy === 'string' && req.body.collectedBy.trim()
        ? req.body.collectedBy.trim().slice(0, 100)
        : typeof req.body?.actor === 'string' && req.body.actor.trim()
          ? req.body.actor.trim().slice(0, 100)
          : 'dfir-operator';

    if ((!logs || logs.length === 0) && socEvents.length === 0) {
      res.status(400).json({ error: 'Provide non-empty "logs" or "socEvents" to reconstruct timeline.' });
      return;
    }

    const result = genesis.reconstructForensicTimeline({
      logs,
      socEvents: socEvents.length > 0 ? socEvents : undefined,
      evidenceLabel,
      collectedBy,
    });
    res.status(201).json({ ...result, overview: genesis.getCyberOverview() });
  });

  app.post('/api/brain/cyber/scopes', (req: Request, res: Response) => {
    const target = typeof req.body?.target === 'string' ? req.body.target.trim() : '';
    const authorizedBy = typeof req.body?.authorizedBy === 'string' ? req.body.authorizedBy.trim() : '';
    const ticketRef = typeof req.body?.ticketRef === 'string' ? req.body.ticketRef.trim() : '';
    const sectorRaw = typeof req.body?.sector === 'string' ? req.body.sector.trim() : 'enterprise';
    const sector: CyberSector = VALID_CYBER_SECTORS.has(sectorRaw as CyberSector)
      ? (sectorRaw as CyberSector)
      : 'enterprise';
    const environment =
      req.body?.environment === 'lab' || req.body?.environment === 'production'
        ? req.body.environment
        : 'staging';
    const allowIntrusive = Boolean(req.body?.allowIntrusive);

    if (!target || target.length > 200) {
      res.status(400).json({ error: 'Field "target" must be 1..200 characters.' });
      return;
    }
    if (!authorizedBy || authorizedBy.length > 120) {
      res.status(400).json({ error: 'Field "authorizedBy" must be 1..120 characters.' });
      return;
    }
    if (!ticketRef || ticketRef.length > 80) {
      res.status(400).json({ error: 'Field "ticketRef" must be 1..80 characters.' });
      return;
    }

    const scope = genesis.registerCyberScope({
      target,
      authorizedBy,
      ticketRef,
      sector,
      environment,
      allowIntrusive,
    });
    res.status(201).json({ scope, overview: genesis.getCyberOverview() });
  });

  app.post('/api/brain/cyber/iocs', (req: Request, res: Response) => {
    const kind = req.body?.kind as IocKind;
    const value = typeof req.body?.value === 'string' ? req.body.value.trim() : '';
    if (!VALID_IOC_KINDS.has(kind)) {
      res.status(400).json({ error: 'Field "kind" must be one of: ipv4, domain, url, sha256, cve.' });
      return;
    }
    if (!value || value.length > 500) {
      res.status(400).json({ error: 'Field "value" must be 1..500 characters.' });
      return;
    }

    const severityRaw = req.body?.severity as CyberSeverity;
    const severity: CyberSeverity = VALID_CYBER_SEVERITIES.has(severityRaw) ? severityRaw : 'medium';
    const tlp = normalizeTlp(req.body?.tlp);
    const mitreTechniques = Array.isArray(req.body?.mitreTechniques)
      ? req.body.mitreTechniques.filter((t: unknown): t is string => typeof t === 'string').slice(0, 10)
      : undefined;

    const ioc = genesis.registerCyberIoc({
      kind,
      value,
      threatActor: typeof req.body?.threatActor === 'string' ? req.body.threatActor.trim().slice(0, 120) : undefined,
      mitreTechniques,
      severity,
      tlp,
      source: typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 120) : 'host-cti',
      verified: typeof req.body?.verified === 'boolean' ? req.body.verified : false,
    });
    res.status(201).json({ ioc, overview: genesis.getCyberOverview() });
  });

  app.post('/api/brain/cyber/purple-team', (req: Request, res: Response) => {
    const target = typeof req.body?.target === 'string' ? req.body.target.trim().slice(0, 200) : '';
    if (!target) {
      res.status(400).json({ error: 'Field "target" is required.' });
      return;
    }
    const sectorRaw = typeof req.body?.sector === 'string' ? req.body.sector.trim() : 'enterprise';
    const sector: CyberSector = VALID_CYBER_SECTORS.has(sectorRaw as CyberSector)
      ? (sectorRaw as CyberSector)
      : 'enterprise';
    const socEvents = sanitizeSocEvents(req.body?.socEvents);
    const result = genesis.runCyberPurpleTeam({ target, sector, socEvents });
    res.json({ result, overview: genesis.getCyberOverview() });
  });

  app.post('/api/brain/cyber/yara', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 300) : '';
    const rawList = Array.isArray(req.body?.patterns)
      ? req.body.patterns
      : Array.isArray(req.body?.strings)
        ? req.body.strings
        : [];
    const patterns = rawList
      .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      .slice(0, 20)
      .map((s: string) => s.trim().slice(0, 160));
    if (!name || !description || patterns.length === 0) {
      res.status(400).json({ error: 'Fields "name", "description", and non-empty "patterns" array are required.' });
      return;
    }
    const severityRaw = req.body?.severity as CyberSeverity;
    const severity: CyberSeverity = VALID_CYBER_SEVERITIES.has(severityRaw) ? severityRaw : 'high';
    const minMatches =
      typeof req.body?.minMatches === 'number' && Number.isFinite(req.body.minMatches)
        ? Math.max(1, Math.round(req.body.minMatches))
        : 1;
    const rule = genesis.registerCyberYaraRule({ name, description, severity, patterns, minMatches });
    res.status(201).json({ rule, overview: genesis.getCyberOverview() });
  });

  app.post('/api/brain/cyber/governance/emergency-stop', (req: Request, res: Response) => {
    if (typeof req.body?.enabled !== 'boolean') {
      res.status(400).json({ error: 'Field "enabled" must be a boolean.' });
      return;
    }
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'admin';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!req.body.enabled && !perms.has('*') && !perms.has('approval:grant')) {
      res.status(403).json({ error: `Role "${role}" cannot lift Cyber Emergency Stop; admin approval required.` });
      return;
    }
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 200)
        : req.body.enabled
          ? 'Operator emergency stop activated'
          : 'Operator cleared emergency stop';
    const actor =
      typeof req.body?.actor === 'string' && req.body.actor.trim()
        ? req.body.actor.trim().slice(0, 80)
        : `host-${role}`;
    const governance = genesis.toggleCyberEmergencyStop(req.body.enabled, reason, actor);
    res.json({ governance, overview: genesis.getCyberOverview() });
  });

  // --- Engine 15: Phoenix Recovery & Digital Identity Protection Routes ---
  app.get('/api/brain/recovery', (req: Request, res: Response) => {
    const roleRaw = typeof req.query.role === 'string' ? req.query.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:read')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:read" permission.` });
      return;
    }
    res.json(genesis.getRecoveryOverview());
  });

  app.post('/api/brain/recovery/accounts', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:write')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:write" permission.` });
      return;
    }

    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 120) : '';
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().slice(0, 160) : '';
    const categoryRaw = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    if (!label || !identifier) {
      res.status(400).json({ error: 'Fields "label" and "identifier" are required.' });
      return;
    }
    if (!VALID_ACCOUNT_CATEGORIES.has(categoryRaw as AccountCategory)) {
      res.status(400).json({
        error: `Field "category" must be one of: ${Array.from(VALID_ACCOUNT_CATEGORIES).join(', ')}.`,
      });
      return;
    }
    const configuredMethods = Array.isArray(req.body?.configuredMethods)
      ? (req.body.configuredMethods as unknown[])
          .filter((m): m is RecoveryMethodKind => typeof m === 'string' && VALID_RECOVERY_METHODS.has(m as RecoveryMethodKind))
          .slice(0, 10)
      : [];

    try {
      const account = genesis.registerRecoveryAccount({
        label,
        category: categoryRaw as AccountCategory,
        providerId: typeof req.body?.providerId === 'string' ? req.body.providerId.trim().slice(0, 80) : undefined,
        providerName: typeof req.body?.providerName === 'string' ? req.body.providerName.trim().slice(0, 120) : undefined,
        identifier,
        linkedPrimaryEmailLabel:
          typeof req.body?.linkedPrimaryEmailLabel === 'string'
            ? req.body.linkedPrimaryEmailLabel.trim().slice(0, 120)
            : undefined,
        configuredMethods,
        mfaEnabled: typeof req.body?.mfaEnabled === 'boolean' ? req.body.mfaEnabled : undefined,
        passkeyConfigured: typeof req.body?.passkeyConfigured === 'boolean' ? req.body.passkeyConfigured : undefined,
        backupCodesStoredOffline:
          typeof req.body?.backupCodesStoredOffline === 'boolean' ? req.body.backupCodesStoredOffline : undefined,
        trustedDevicesCount:
          typeof req.body?.trustedDevicesCount === 'number' ? req.body.trustedDevicesCount : undefined,
        identityDocReadiness:
          req.body?.identityDocReadiness && typeof req.body.identityDocReadiness === 'object'
            ? {
                governmentIdReady: Boolean(req.body.identityDocReadiness.governmentIdReady),
                proofOfBillingOrOwnershipReady: Boolean(
                  req.body.identityDocReadiness.proofOfBillingOrOwnershipReady
                ),
                deviceOwnershipEvidenceReady: Boolean(
                  req.body.identityDocReadiness.deviceOwnershipEvidenceReady
                ),
                domainDnsControlReady: Boolean(req.body.identityDocReadiness.domainDnsControlReady),
              }
            : undefined,
        notes: typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 1000) : undefined,
        actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
        permissionsGranted: Array.from(perms),
      });
      res.status(201).json({ account, overview: genesis.getRecoveryOverview() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/brain/recovery/accounts/:id', (req: Request, res: Response) => {
    const roleRaw = typeof req.query.role === 'string' ? req.query.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:write')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:write" permission.` });
      return;
    }
    const deleted = genesis.deleteRecoveryAccount(String(req.params.id), `host-${role}`, Array.from(perms));
    if (!deleted) {
      res.status(404).json({ error: 'Recovery account profile not found.' });
      return;
    }
    res.json({ deleted: true, overview: genesis.getRecoveryOverview() });
  });

  app.post('/api/brain/recovery/accounts/bulk', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:write')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:write" permission.` });
      return;
    }

    const accountIds = Array.isArray(req.body?.accountIds)
      ? req.body.accountIds
          .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id: string) => id.trim().slice(0, 80))
          .slice(0, 200)
      : [];
    if (accountIds.length === 0) {
      res.status(400).json({ error: 'Field "accountIds" must be a non-empty array of account IDs.' });
      return;
    }

    const operationRaw = typeof req.body?.operation === 'string' ? req.body.operation.trim() : '';
    if (operationRaw !== 'update_status' && operationRaw !== 'archive' && operationRaw !== 'unarchive') {
      res.status(400).json({ error: 'Field "operation" must be "update_status", "archive", or "unarchive".' });
      return;
    }

    let status: AccountRecoveryStatus | undefined;
    if (operationRaw === 'update_status') {
      const statusRaw = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
      if (!VALID_ACCOUNT_STATUSES.has(statusRaw as AccountRecoveryStatus)) {
        res.status(400).json({ error: 'Field "status" must be a valid recovery account status.' });
        return;
      }
      status = statusRaw as AccountRecoveryStatus;
    }

    try {
      const result = genesis.bulkUpdateRecoveryAccounts({
        accountIds,
        operation: operationRaw as BulkAccountOperation,
        status,
        actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
        permissionsGranted: Array.from(perms),
      });
      res.json({ ...result, overview: genesis.getRecoveryOverview() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/brain/recovery/accounts/export', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:read')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:read" permission.` });
      return;
    }

    const accountIds = Array.isArray(req.body?.accountIds)
      ? req.body.accountIds
          .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id: string) => id.trim().slice(0, 80))
          .slice(0, 200)
      : [];
    if (accountIds.length === 0) {
      res.status(400).json({ error: 'Field "accountIds" must be a non-empty array of account IDs.' });
      return;
    }

    const format = req.body?.format === 'csv' ? 'csv' : 'json';

    try {
      const bundle = genesis.exportRecoveryAccounts({
        accountIds,
        format,
        actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
        permissionsGranted: Array.from(perms),
      });
      res.json({ bundle, overview: genesis.getRecoveryOverview() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/brain/recovery/backup/export', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:read')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:read" permission.` });
      return;
    }

    const accountIds = Array.isArray(req.body?.accountIds)
      ? req.body.accountIds
          .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id: string) => id.trim().slice(0, 80))
          .slice(0, 200)
      : undefined;

    try {
      const result = genesis.exportEncryptedRecoveryBackup({
        accountIds: accountIds && accountIds.length > 0 ? accountIds : undefined,
        actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
        permissionsGranted: Array.from(perms),
      });
      res.json({ ...result, overview: genesis.getRecoveryOverview() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/brain/recovery/backup/import', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:write')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:write" permission.` });
      return;
    }

    const backup = req.body?.backup;
    if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
      res.status(400).json({ error: 'Field "backup" must be a valid encrypted backup JSON object.' });
      return;
    }

    const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'merge';
    if (modeRaw !== 'merge' && modeRaw !== 'replace') {
      res.status(400).json({ error: 'Field "mode" must be "merge" or "replace".' });
      return;
    }

    try {
      const result = genesis.importEncryptedRecoveryBackup({
        backup,
        mode: modeRaw,
        actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
        permissionsGranted: Array.from(perms),
      });
      res.json({ result, overview: genesis.getRecoveryOverview() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/brain/recovery/cases', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:write')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:write" permission.` });
      return;
    }

    const scenarioRaw = typeof req.body?.scenario === 'string' ? req.body.scenario.trim() : '';
    if (!VALID_RECOVERY_SCENARIOS.has(scenarioRaw as RecoveryScenario)) {
      res.status(400).json({
        error: `Field "scenario" must be one of: ${Array.from(VALID_RECOVERY_SCENARIOS).join(', ')}.`,
      });
      return;
    }
    const categoryRaw = typeof req.body?.category === 'string' ? req.body.category.trim() : undefined;
    if (categoryRaw && !VALID_ACCOUNT_CATEGORIES.has(categoryRaw as AccountCategory)) {
      res.status(400).json({ error: 'Invalid "category" value.' });
      return;
    }

    try {
      const recoveryCase = genesis.startRecoveryCase({
        accountId: typeof req.body?.accountId === 'string' ? req.body.accountId.trim() : undefined,
        accountLabel:
          typeof req.body?.accountLabel === 'string' ? req.body.accountLabel.trim().slice(0, 120) : undefined,
        category: categoryRaw as AccountCategory | undefined,
        providerId: typeof req.body?.providerId === 'string' ? req.body.providerId.trim().slice(0, 80) : undefined,
        scenario: scenarioRaw as RecoveryScenario,
        notes: typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 1000) : undefined,
        actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
        permissionsGranted: Array.from(perms),
      });
      res.status(201).json({ recoveryCase, overview: genesis.getRecoveryOverview() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.patch('/api/brain/recovery/cases/:id', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:write')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:write" permission.` });
      return;
    }
    const caseId = String(req.params.id);
    const actor = typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`;

    let updated = null;
    if (typeof req.body?.stepId === 'string' && typeof req.body?.completed === 'boolean') {
      updated = genesis.updateRecoveryStep({
        caseId,
        stepId: req.body.stepId,
        completed: req.body.completed,
        actor,
        permissionsGranted: Array.from(perms),
      });
    } else if (typeof req.body?.confirmedRecovered === 'boolean') {
      updated = genesis.confirmRecoveryOutcome({
        caseId,
        confirmedRecovered: req.body.confirmedRecovered,
        providerReviewPending:
          typeof req.body?.providerReviewPending === 'boolean' ? req.body.providerReviewPending : undefined,
        actor,
        permissionsGranted: Array.from(perms),
      });
    } else {
      res.status(400).json({
        error: 'Provide either ("stepId" + "completed") or "confirmedRecovered" boolean.',
      });
      return;
    }

    if (!updated) {
      res.status(404).json({ error: 'Recovery case or step not found.' });
      return;
    }
    res.json({ recoveryCase: updated, overview: genesis.getRecoveryOverview() });
  });

  app.post('/api/brain/recovery/cases/:id/action', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'developer';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    const actionKind = req.body?.actionKind;
    const validActions = new Set([
      'export_support_packet',
      'compromise_lockdown_alert',
      'purge_expired_cases',
      'idp_session_revoke_request',
    ]);
    if (typeof actionKind !== 'string' || !validActions.has(actionKind)) {
      res.status(400).json({ error: 'Invalid "actionKind" for recovery action approval.' });
      return;
    }
    try {
      const approval = genesis.requestRecoveryActionApproval({
        caseId: String(req.params.id),
        actionKind: actionKind as
          | 'export_support_packet'
          | 'compromise_lockdown_alert'
          | 'purge_expired_cases'
          | 'idp_session_revoke_request',
        actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
        role,
        permissionsGranted: Array.from(perms),
      });
      res.status(202).json({
        approval,
        pendingApprovals: brain.listApprovals('pending'),
        overview: genesis.getRecoveryOverview(),
      });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/brain/recovery/retention', (req: Request, res: Response) => {
    const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'admin';
    const role: UserRole = VALID_ROLES.has(roleRaw as UserRole) ? (roleRaw as UserRole) : 'developer';
    const perms = resolveEffectivePermissions(role);
    if (!perms.has('*') && !perms.has('recovery:action') && !perms.has('approval:grant')) {
      res.status(403).json({ error: `Role "${role}" lacks "recovery:action" permission for retention updates.` });
      return;
    }
    const result = genesis.applyRecoveryRetention({
      caseRetentionDays:
        typeof req.body?.caseRetentionDays === 'number' ? req.body.caseRetentionDays : undefined,
      historyRetentionDays:
        typeof req.body?.historyRetentionDays === 'number' ? req.body.historyRetentionDays : undefined,
      actor: typeof req.body?.actor === 'string' ? req.body.actor.trim().slice(0, 80) : `host-${role}`,
      permissionsGranted: Array.from(perms),
    });
    res.json({ ...result, overview: genesis.getRecoveryOverview() });
  });

  app.post('/api/brain/recovery/exposure-check', (req: Request, res: Response) => {
    const accountLabel =
      typeof req.body?.accountLabel === 'string' ? req.body.accountLabel.trim().slice(0, 120) : '';
    if (!accountLabel) {
      res.status(400).json({ error: 'Field "accountLabel" is required.' });
      return;
    }
    const categoryRaw = typeof req.body?.category === 'string' ? req.body.category.trim() : undefined;
    const socEvents = sanitizeSocEvents(req.body?.socEvents);
    try {
      const check = genesis.checkAccountExposure({
        accountLabel,
        category: VALID_ACCOUNT_CATEGORIES.has(categoryRaw as AccountCategory)
          ? (categoryRaw as AccountCategory)
          : undefined,
        notes: typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 1000) : undefined,
        socEvents: socEvents.length > 0 ? socEvents : undefined,
      });
      res.json({ check });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Approval Workflow & Governance Audit Routes ---
  app.get('/api/brain/approvals', (_req: Request, res: Response) => {
    res.json({ approvals: brain.listApprovals() });
  });

  app.post('/api/brain/approvals/:id/resolve', async (req: Request, res: Response) => {
    const decision = req.body?.decision;
    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'Field "decision" must be "approve" or "reject".' });
      return;
    }
    try {
      const outcome = await genesis.resolvePendingApproval(
        String(req.params.id),
        decision,
        'host-operator',
        'admin'
      );
      if (!outcome) {
        res.status(404).json({ error: 'Approval request not found.' });
        return;
      }
      res.json(outcome);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/brain/audit', (_req: Request, res: Response) => {
    res.json({ entries: brain.listAuditLogs(150) });
  });

  // --- Action Tool Routes ---
  app.get('/api/brain/actions', (_req: Request, res: Response) => {
    const actionMod = brain.getModule<ActionModule>('action');
    res.json({ tools: actionMod ? actionMod.listTools() : [] });
  });

  app.post('/api/brain/actions', (req: Request, res: Response) => {
    const actionMod = brain.getModule<ActionModule>('action');
    if (!actionMod) {
      res.status(404).json({ error: 'Action submodule is not registered.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (!/^[a-z0-9_]{2,48}$/.test(name)) {
      res.status(400).json({ error: 'Tool "name" must match ^[a-z0-9_]{2,48}$.' });
      return;
    }
    if (!description || description.length > 300) {
      res.status(400).json({ error: 'Tool "description" must be 1..300 characters.' });
      return;
    }
    const requiredPermissions = Array.isArray(req.body?.requiredPermissions)
      ? req.body.requiredPermissions.filter((p: unknown): p is string => typeof p === 'string').slice(0, 6)
      : ['automation:execute'];

    brain.registerActionTool({
      name,
      description,
      requiredPermissions,
      requiresApproval: Boolean(req.body?.requiresApproval),
      parameters: {
        summary: { type: 'string', description: 'Primary payload summary', required: true },
        metadata: { type: 'string', description: 'Optional context string', required: false },
      },
      execute: (args, task) => ({
        artifactType: 'custom_host_tool',
        toolName: name,
        invokedForTask: task.id,
        receivedArgs: args,
        status: 'acknowledged',
        executedAt: new Date().toISOString(),
      }),
    });

    res.status(201).json({
      tools: actionMod.listTools(),
      capabilities: brain.listAllCapabilities(),
    });
  });

  // --- Backup, Restore & Reset ---
  app.get('/api/brain/backup', async (_req: Request, res: Response) => {
    res.json(await genesis.createBackupBundle());
  });

  app.post('/api/brain/restore', async (req: Request, res: Response) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Valid backup JSON payload required.' });
      return;
    }
    const summary = await genesis.restoreBackupBundle(req.body);
    res.json(summary);
  });

  app.post('/api/brain/reset', async (_req: Request, res: Response) => {
    await brain.resetAll();
    res.json({ reset: true, modules: await brain.listModules() });
  });

  // --- Multi-User Auth, Isolation, Quotas & General-Purpose Assistant API ---

  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : '';
      const result = authService.register({ email, password, displayName });
      brain.logAudit({
        event: 'auth:register',
        actor: result.user.id,
        role: result.user.role,
        detail: `Registered isolated user account (${result.user.role}).`,
        severity: 'info',
      });
      res.status(201).json({
        user: result.user,
        token: result.token,
        quota: usageTracker.getSnapshot(result.user.id),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const result = authService.login({ email, password });
      brain.logAudit({
        event: 'auth:login',
        actor: result.user.id,
        role: result.user.role,
        detail: 'User authenticated to Assistant workspace.',
        severity: 'info',
      });
      res.json({
        user: result.user,
        token: result.token,
        quota: usageTracker.getSnapshot(result.user.id),
      });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Authentication failed.' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    authService.revokeToken(token);
    res.json({ loggedOut: true });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    res.json({
      user,
      quota: usageTracker.getSnapshot(user.id),
    });
  });

  app.get('/api/assistant/capabilities', async (_req: Request, res: Response) => {
    const infrastructure = await hybridProvider.getInfrastructureStatus();
    res.json({
      infrastructure,
      integrations: integrationRegistry.listDescriptors(),
      userCount: authService.userCount(),
    });
  });

  app.get('/api/assistant/conversations', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required to access private conversations.' });
      return;
    }
    res.json({
      conversations: conversationStore.listByUser(user.id),
      quota: usageTracker.getSnapshot(user.id),
    });
  });

  app.post('/api/assistant/conversations', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required to create a conversation.' });
      return;
    }
    const title = typeof req.body?.title === 'string' ? req.body.title : 'New Conversation';
    const conversation = conversationStore.createForUser(user.id, title);
    res.status(201).json({ conversation });
  });

  app.delete('/api/assistant/conversations/:id', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required to delete conversations.' });
      return;
    }
    const removed = conversationStore.deleteForUser(String(req.params.id), user.id);
    if (!removed) {
      res.status(404).json({ error: 'Conversation not found for this account.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/assistant/message', async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required to converse with Genesis Assistant.' });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 16000) {
      res.status(400).json({ error: 'Field "message" is required (1..16000 characters).' });
      return;
    }

    const parsedAttachments = parseAttachments(req.body?.attachments);
    if (!parsedAttachments.ok) {
      res.status(400).json({ error: parsedAttachments.error });
      return;
    }

    const quotaCheck = usageTracker.consume(user.id);
    if (!quotaCheck.allowed) {
      res.status(429).json({
        error: quotaCheck.reason,
        quota: quotaCheck.snapshot,
      });
      return;
    }

    const conversationId =
      typeof req.body?.conversationId === 'string' && req.body.conversationId.trim()
        ? req.body.conversationId.trim()
        : undefined;

    const saveLongTermMemory =
      typeof req.body?.saveLongTermMemory === 'boolean' ? req.body.saveLongTermMemory : true;

    const preferredBackendRaw = req.body?.preferredBackend;
    const preferredBackend =
      preferredBackendRaw === 'local_only' ||
      preferredBackendRaw === 'open_source_llm' ||
      preferredBackendRaw === 'gemini'
        ? preferredBackendRaw
        : 'auto';

    const payload =
      req.body?.payload && typeof req.body.payload === 'object' && !Array.isArray(req.body.payload)
        ? (req.body.payload as Record<string, unknown>)
        : undefined;

    try {
      const response = await assistantService.handleMessage(
        {
          userId: user.id,
          role: user.role,
          conversationId,
          message,
          attachments: parsedAttachments.items,
          saveLongTermMemory,
          preferredBackend,
          payload,
        },
        quotaCheck.snapshot
      );
      res.json(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Assistant processing error.';
      const status = msg.includes('not found for this account') ? 404 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.get('/api/assistant/memory', async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required to access your private memory.' });
      return;
    }
    const memoryMod = brain.getModule<MemoryModule>('memory');
    const records = memoryMod ? await memoryMod.listAll(user.id) : [];
    res.json({ records });
  });

  app.post('/api/assistant/memory', async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required to save private memory.' });
      return;
    }
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.status(404).json({ error: 'Memory submodule is not registered.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content || content.length > 2000) {
      res.status(400).json({ error: 'Field "content" must be 1..2000 characters.' });
      return;
    }
    const category = normalizeMemoryCategory(req.body?.category ?? 'preference');
    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 10)
      : ['assistant'];
    const record = await memoryMod.remember({
      content,
      category,
      tags,
      importance: 0.8,
      ownerUserId: user.id,
      source: `user:${user.id}`,
    });
    res.status(201).json({ record });
  });

  app.put('/api/assistant/memory/:id', async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.status(404).json({ error: 'Memory submodule is not registered.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content || content.length > 2000) {
      res.status(400).json({ error: 'Field "content" must be 1..2000 characters.' });
      return;
    }
    const updated = await memoryMod.updateMemoryForUser(
      String(req.params.id),
      user.id,
      content,
      `user:${user.id}`
    );
    if (!updated) {
      res.status(404).json({ error: 'Memory record not found for this account.' });
      return;
    }
    res.json({ record: updated });
  });

  app.delete('/api/assistant/memory/:id', async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const memoryMod = brain.getModule<MemoryModule>('memory');
    if (!memoryMod) {
      res.status(404).json({ error: 'Memory submodule is not registered.' });
      return;
    }
    const deleted = await memoryMod.forgetForUser(String(req.params.id), user.id);
    if (!deleted) {
      res.status(404).json({ error: 'Memory record not found for this account.' });
      return;
    }
    res.json({ deleted: true });
  });

  const httpServer = http.createServer(app);

  // --- Frontend Serving (Vite Dev Middleware or Production Static) ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer, loadConfigFromFile } = await import('vite');
    const loaded = await loadConfigFromFile({ command: 'serve', mode: 'development' });
    const baseConfig = loaded?.config ?? {};
    const vite = await createViteServer({
      ...baseConfig,
      configFile: false,
      appType: 'spa',
      server: {
        ...baseConfig.server,
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT ?? 3000);
  const bindHost = process.env.BRAIN_BIND_HOST || '127.0.0.1';
  httpServer.listen(port, bindHost, () => {
    console.log(`Cortexis GENESIS Brain server listening on http://${bindHost}:${port}`);
  });
}

void startServer();
