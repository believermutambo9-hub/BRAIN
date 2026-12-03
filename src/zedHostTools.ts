import type { ActionToolDefinition } from './src/brain/types.ts';

const DEFAULT_ZED_HOST_URL = 'http://127.0.0.1:10000';

async function callZedHostTool(
  toolName: string,
  args: Record<string, unknown>,
  userId?: string,
): Promise<Record<string, unknown>> {
  const token = process.env.ZED_BRAIN_INTERNAL_TOKEN?.trim();
  const hostUrl = (process.env.ZED_HOST_URL || DEFAULT_ZED_HOST_URL).replace(/\/$/, '');
  if (!token) throw new Error('The private Zed host-tool credential is not configured.');
  if (!userId || userId.length > 128) throw new Error('A signed-in Zed user is required for host tools.');

  const response = await fetch(`${hostUrl}/internal/genesis/tools/${encodeURIComponent(toolName)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ userId, args }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok || data.ok !== true) {
    throw new Error(typeof data.error === 'string' ? data.error : `Zed host tool failed (HTTP ${response.status}).`);
  }
  return data.result && typeof data.result === 'object' && !Array.isArray(data.result)
    ? data.result as Record<string, unknown>
    : { result: data.result ?? null };
}

function hostTool(
  name: string,
  description: string,
  domain: NonNullable<ActionToolDefinition['domain']>,
  tags: string[],
  parameters: ActionToolDefinition['parameters'],
  requiredPermissions: string[] = ['network:search'],
): ActionToolDefinition {
  return {
    name,
    description,
    domain,
    tags,
    requiredPermissions,
    parameters,
    execute: async (args, task) => callZedHostTool(name, args, task.context?.userId),
  };
}

/**
 * Read-only tools that let GENESIS use the real services already owned by Zed.
 * The parent app exposes a loopback-only, token-protected allowlist; no provider
 * credentials are passed into the brain or returned to the model.
 */
export function createZedHostTools(): ActionToolDefinition[] {
  return [
    hostTool(
      'zed_web_search',
      'Search the live web through Zed\'s configured search providers when current facts, source links, or verification are needed. Returns real dated results and provider status.',
      'research',
      ['web', 'search', 'research', 'sources', 'current'],
      { query: { type: 'string', description: 'Specific web search query.', required: true } },
    ),
    hostTool(
      'zed_news_search',
      'Search current news through Zed\'s configured search providers. Use for recent developments and report the actual publication dates returned.',
      'research',
      ['news', 'search', 'current', 'publisher'],
      { query: { type: 'string', description: 'News topic or named subject.', required: true } },
    ),
    hostTool(
      'zed_football_lookup',
      'Retrieve football fixtures, results, team or league evidence through Zed\'s existing football services only. Never invent fixtures, scores, or statistics.',
      'external',
      ['football', 'fixtures', 'results', 'team', 'league', 'sports-data'],
      { query: { type: 'string', description: 'Team, league, fixture, or football data request.', required: true } },
    ),
    hostTool(
      'zed_live_data_lookup',
      'Retrieve live weather or exchange-rate information using Zed\'s existing live-data service. Requires a specific location or currency pair.',
      'research',
      ['weather', 'currency', 'exchange-rate', 'live-data'],
      { query: { type: 'string', description: 'Weather location or currency conversion request.', required: true } },
    ),
    hostTool(
      'zed_memory_search',
      'Search only the currently signed-in Zed user\'s own saved memories for relevant context. Never request or search another user\'s data.',
      'memory',
      ['memory', 'recall', 'personal-context'],
      { query: { type: 'string', description: 'Topic or detail to recall from this user\'s saved memories.', required: true } },
      [],
    ),
    hostTool(
      'zed_provider_status',
      'Check which Zed web-search and football data providers are configured and their current safety budgets. This does not reveal credentials.',
      'external',
      ['providers', 'status', 'health', 'football', 'search'],
      {},
      [],
    ),
  ];
}
