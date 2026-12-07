import type { ActionToolDefinition } from './brain/types.ts';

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
      'Search the live web for any non-football topic including current events, coding, documentation, science, finance, technology and product comparisons. For breaking or latest news, set topic to news and time_range to day or week. Use only for non-football topics.',
      'research',
      ['web', 'search', 'research', 'sources', 'current'],
      {
        query: { type: 'string', description: 'Clear, unbiased web search query.', required: true },
        topic: { type: 'string', description: 'Topic filter: general, news, or finance.', required: false },
        time_range: { type: 'string', description: 'Recency filter: day, week, month, or year.', required: false },
      },
    ),
    hostTool(
      'zed_news_search',
      'Search current news through Zed\'s configured search providers. Use for breaking, latest, or today news and provide actual publication dates returned.',
      'research',
      ['news', 'search', 'current', 'publisher'],
      {
        query: { type: 'string', description: 'News topic or named subject.', required: true },
        time_range: { type: 'string', description: 'Recency filter: day or week.', required: false },
      },
    ),
    hostTool(
      'zed_football_intel_search',
      'Search specialized football sources for xG, corners, cards, odds markets, injuries, suspensions, lineups and tactics. Use only for football. This returns search evidence, not a guaranteed prediction.',
      'research',
      ['football', 'soccer', 'stats', 'odds', 'injuries', 'lineups'],
      {
        query: { type: 'string', description: 'Focused football research query.', required: true },
        focus: { type: 'string', description: 'stats, odds_markets, injuries, lineups, tactics, odds_xg, or live_scores.', required: false },
        deep_search: { type: 'boolean', description: 'Enable deeper multi-source research.', required: false },
      },
    ),
    hostTool(
      'zed_football_match_data',
      'Retrieve Zed-verified structured evidence for one football fixture, including future fixture verification, recent completed-match samples, form, H2H, team news and available odds. Never invent missing data.',
      'external',
      ['football', 'match-data', 'fixtures', 'form', 'injuries', 'odds'],
      {
        home_team: { type: 'string', description: 'Home team name.', required: true },
        away_team: { type: 'string', description: 'Away team name.', required: true },
        league: { type: 'string', description: 'Optional competition name.', required: false },
        date: { type: 'string', description: 'Optional target date in YYYY-MM-DD format or live.', required: false },
      },
    ),
    hostTool(
      'zed_accumulator_evidence',
      'Gather Zed-verified structured evidence in parallel for 2 to 4 football fixtures. Returns evidence and missing-data warnings per leg; it does not guarantee a winning accumulator.',
      'external',
      ['football', 'accumulator', 'multi-match', 'evidence'],
      {
        matches: { type: 'array', description: 'Two to four objects containing home_team, away_team and optional league.', required: true },
        risk_profile: { type: 'string', description: 'Target profile: safe, balanced, or high_value.', required: false },
      },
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
