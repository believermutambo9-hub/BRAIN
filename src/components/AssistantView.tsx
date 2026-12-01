import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Database,
  FileText,
  Lock,
  LogOut,
  MessageSquare,
  Paperclip,
  Plug,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  createAssistantConversation,
  deleteAssistantConversation,
  deletePrivateUserMemory,
  fetchAssistantCapabilities,
  fetchAssistantConversations,
  fetchPrivateUserMemories,
  loginAuthUser,
  logoutAuthUser,
  registerAuthUser,
  savePrivateUserMemory,
  sendAssistantMessage,
  updatePrivateUserMemory,
  type AssistantCapabilitiesResponse,
  type AssistantConversation,
  type AssistantMessage,
  type AuthUserPublic,
  type MemoryCategory,
  type MemoryRecord,
  type MultimodalAttachment,
  type UserUsageQuotaSnapshot,
} from '../lib/brainClient.ts';

interface AssistantViewProps {
  authToken: string | null;
  authUser: AuthUserPublic | null;
  quota: UserUsageQuotaSnapshot | null;
  onAuthChange: (session: {
    token: string | null;
    user: AuthUserPublic | null;
    quota: UserUsageQuotaSnapshot | null;
  }) => void;
  onQuotaUpdate: (quota: UserUsageQuotaSnapshot) => void;
}

type AssistantSubTab = 'chat' | 'memory' | 'integrations';

const STARTER_PROMPTS = [
  {
    label: 'Analyze a game & safest bet',
    text: 'Examine Arsenal vs Everton like a disciplined human analyst and find the safest betting option with a safety score.',
  },
  {
    label: 'Solve math / calculus',
    text: 'Calculate the derivative of 3*x^2 + 4*x - 5 at x = 2',
  },
  {
    label: 'Analyze a dataset',
    text: 'Analyze this dataset [112, 118, 124, 129, 141, 155, 162] and forecast the next steps',
  },
  {
    label: 'Organize notes into actions',
    text: 'Organize these notes: Fix login timeout bug urgent; Verify backup retention policy?; Team wants weekly sprint summary; Deploy staging build tomorrow',
  },
  {
    label: 'Write a report',
    text: 'Write a structured executive report on Q1 operational readiness and prediction engine reliability',
  },
  {
    label: 'Ask about Genesis system',
    text: 'How does your prediction engine work and what are your hosting requirements?',
  },
];

const ROUTE_LABELS: Record<string, string> = {
  prediction: 'Prediction Engine',
  calculation: 'Calculation & Calculus',
  data_analysis: 'Data & Statistics',
  programming: 'Programming & Code Audit',
  document_or_report: 'Document & Organization Tool',
  task_execution: 'Task Execution',
  research_qa: 'Research Q&A',
  general_qa: 'General Assistant',
  genesis_system: 'Genesis Architecture & Oracle',
  clarification_needed: 'Clarification Request',
  external_integration: 'External Integration Check',
  multi_step_brain: 'Full 15-Engine Brain',
};

export function AssistantView({
  authToken,
  authUser,
  quota,
  onAuthChange,
  onQuotaUpdate,
}: AssistantViewProps) {
  const [subTab, setSubTab] = useState<AssistantSubTab>('chat');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [capabilities, setCapabilities] = useState<AssistantCapabilitiesResponse | null>(null);
  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<MultimodalAttachment[]>([]);
  const [saveMemoryEnabled, setSaveMemoryEnabled] = useState(true);
  const [preferredBackend, setPreferredBackend] = useState<
    'auto' | 'local_only' | 'open_source_llm' | 'gemini'
  >('auto');
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Private Memory management state
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryCategory, setNewMemoryCategory] = useState<MemoryCategory>('preference');
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryText, setEditingMemoryText] = useState('');

  const loadCapabilities = useCallback(async () => {
    try {
      const cap = await fetchAssistantCapabilities();
      setCapabilities(cap);
    } catch {
      // Non-fatal
    }
  }, []);

  const loadUserWorkspace = useCallback(
    async (token: string) => {
      try {
        const [convRes, memRes] = await Promise.all([
          fetchAssistantConversations(token),
          fetchPrivateUserMemories(token),
        ]);
        setConversations(convRes.conversations);
        onQuotaUpdate(convRes.quota);
        setMemories(memRes);
        if (convRes.conversations.length > 0 && !activeConversationId) {
          setActiveConversationId(convRes.conversations[0].id);
        }
      } catch (err) {
        setNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to load assistant workspace.',
        });
      }
    },
    [activeConversationId, onQuotaUpdate]
  );

  useEffect(() => {
    void loadCapabilities();
  }, [loadCapabilities]);

  useEffect(() => {
    if (authToken) {
      void loadUserWorkspace(authToken);
    } else {
      setConversations([]);
      setMemories([]);
      setActiveConversationId(null);
    }
  }, [authToken, loadUserWorkspace]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res =
        authMode === 'register'
          ? await registerAuthUser({ email, password, displayName })
          : await loginAuthUser({ email, password });
      onAuthChange({ token: res.token, user: res.user, quota: res.quota });
      setPassword('');
      setNotice({
        kind: 'success',
        text: `Signed in as ${res.user.displayName}. Your conversations and memories are isolated to your account.`,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (authToken) {
      await logoutAuthUser(authToken);
    }
    onAuthChange({ token: null, user: null, quota: null });
    setNotice({ kind: 'success', text: 'Signed out cleanly.' });
  };

  const handleNewConversation = async () => {
    if (!authToken) return;
    try {
      const conv = await createAssistantConversation(authToken, 'New Conversation');
      setConversations((prev) => [conv, ...prev]);
      setActiveConversationId(conv.id);
      setSubTab('chat');
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not create conversation.',
      });
    }
  };

  const handleDeleteConversation = async (id: string) => {
    if (!authToken) return;
    try {
      await deleteAssistantConversation(authToken, id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
      }
      setNotice({ kind: 'success', text: 'Conversation deleted.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not delete conversation.',
      });
    }
  };

  const handleFileAttach = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const loaded: MultimodalAttachment[] = [];
    for (const file of Array.from(files).slice(0, 3)) {
      const text = await file.text().catch(() => '');
      loaded.push({
        name: file.name,
        mimeType: file.type || 'text/plain',
        text: text.slice(0, 100_000),
      });
    }
    setAttachments((prev) => [...prev, ...loaded].slice(0, 5));
    e.target.value = '';
  };

  const handleSendMessage = async (overrideText?: string) => {
    if (!authToken) return;
    const text = (overrideText ?? inputText).trim();
    if (!text || isSending) return;

    setIsSending(true);
    setNotice(null);
    try {
      const res = await sendAssistantMessage(authToken, {
        conversationId: activeConversationId ?? undefined,
        message: text,
        attachments: attachments.length > 0 ? attachments : undefined,
        saveLongTermMemory: saveMemoryEnabled,
        preferredBackend,
      });
      setInputText('');
      setAttachments([]);
      onQuotaUpdate(res.quota);
      setActiveConversationId(res.conversation.id);
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === res.conversation.id);
        return exists
          ? prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
          : [res.conversation, ...prev];
      });
      // Refresh private memories if a memory command was saved
      if ((res.reply.memoriesSavedCount ?? 0) > 0) {
        const memList = await fetchPrivateUserMemories(authToken);
        setMemories(memList);
      }
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Message failed.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleAddMemory = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !newMemoryText.trim()) return;
    try {
      const saved = await savePrivateUserMemory(authToken, {
        content: newMemoryText.trim(),
        category: newMemoryCategory,
        tags: ['assistant', 'user_saved'],
      });
      setMemories((prev) => [saved, ...prev]);
      setNewMemoryText('');
      setNotice({ kind: 'success', text: 'Saved to your private account memory.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to save memory.',
      });
    }
  };

  const handleSaveMemoryEdit = async (id: string) => {
    if (!authToken || !editingMemoryText.trim()) return;
    try {
      const updated = await updatePrivateUserMemory(authToken, id, editingMemoryText.trim());
      setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
      setEditingMemoryId(null);
      setEditingMemoryText('');
      setNotice({ kind: 'success', text: 'Updated memory note.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to update memory.',
      });
    }
  };

  const handleDeleteMemory = async (id: string) => {
    if (!authToken) return;
    try {
      await deletePrivateUserMemory(authToken, id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
      setNotice({ kind: 'success', text: 'Deleted memory note.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete memory.',
      });
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? conversations[0] ?? null;

  // Unauthenticated View: Sign In / Sign Up + Transparent Infrastructure Info
  if (!authToken || !authUser) {
    return (
      <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-6 max-w-5xl">
        <div className="border-b border-slate-200 pb-5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Genesis Personal Assistant
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Ask questions naturally, analyze data, solve calculations, draft reports, or consult
            Genesis&apos;s specialized prediction engine — with private per-user accounts, isolated
            memory, and zero mandatory paid AI keys.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Authentication Card */}
          <div className="bg-white border border-slate-200 rounded-md p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-700" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {authMode === 'register' ? 'Create Account' : 'Sign In'}
                </h2>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Sign In
                </button>
              </div>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded disabled:opacity-60 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {authLoading
                    ? 'Authenticating...'
                    : authMode === 'register'
                      ? 'Create Isolated Account'
                      : 'Sign In to Assistant'}
                </span>
              </button>
            </form>

            <p className="text-xs text-slate-500 leading-relaxed">
              Your conversations, long-term memory notes, and request limits are strictly scoped to
              your account on the server. Session tokens stay in memory only.
            </p>
          </div>

          {/* Transparent Infrastructure & Capability Readiness */}
          <div className="bg-white border border-slate-200 rounded-md p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                System Readiness & Infrastructure
              </h2>
            </div>

            {capabilities ? (
              <div className="space-y-4 text-xs text-slate-700">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">Active Runtime Backend</span>
                    <span className="font-mono text-emerald-700">
                      {capabilities.infrastructure.activeBackend}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">Zero Mandatory Paid APIs</span>
                    <span className="font-mono text-emerald-700">Ready</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">Local Open-Source LLM</span>
                    <span className="font-mono text-slate-600">
                      {capabilities.infrastructure.localOpenSourceLlm.configured
                        ? capabilities.infrastructure.localOpenSourceLlm.reachable
                          ? `Connected (${capabilities.infrastructure.localOpenSourceLlm.modelName})`
                          : 'Configured (Offline)'
                        : 'Optional / Not Configured'}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-1.5">
                  <div className="font-medium text-slate-900">
                    Hosting & Computing Requirements
                  </div>
                  <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                    {capabilities.infrastructure.hardwareAndHostingRequirements.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-1.5">
                  <div className="font-medium text-slate-900">Registered External Connectors</div>
                  <div className="grid grid-cols-2 gap-2">
                    {capabilities.integrations.map((conn) => (
                      <div
                        key={conn.id}
                        className="border border-slate-200 rounded px-2.5 py-2 bg-slate-50"
                      >
                        <div className="font-medium text-slate-800 truncate">{conn.name}</div>
                        <div
                          className={`mt-0.5 font-mono text-[11px] ${
                            conn.configured ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {conn.configured ? 'Authorized' : 'Credentials needed'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Loading capability & infrastructure status...</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Assistant Workspace
  return (
    <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-5 max-w-5xl">
      {/* Header Bar with Account & Usage Quota */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Genesis Personal Assistant
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 tabular-nums">
            <span className="font-medium text-slate-900">{authUser.displayName}</span>
            <span className="text-slate-300">·</span>
            <span className="font-mono">{authUser.role}</span>
            {quota && (
              <>
                <span className="text-slate-300">·</span>
                <span className="font-mono">
                  Usage: {quota.dailyUsed}/{quota.dailyLimit} today · {quota.minuteUsed}/
                  {quota.minuteLimit} per min
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'chat', label: 'Conversation', icon: MessageSquare },
              { id: 'memory', label: `My Memory (${memories.length})`, icon: Database },
              { id: 'integrations', label: 'Connectors & Runtime', icon: Plug },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border cursor-pointer ${
                  active
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded border text-xs ${
            notice.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SUB-TAB 1: CONVERSATIONAL ASSISTANT */}
      {subTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Private Thread Sidebar */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="p-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">Your Threads</span>
              <button
                type="button"
                onClick={() => void handleNewConversation()}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-blue-600 hover:bg-blue-700 rounded cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>New</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">
                  Start typing on the right to begin a private conversation.
                </p>
              ) : (
                conversations.map((conv) => {
                  const selected = activeConversation?.id === conv.id;
                  return (
                    <div
                      key={conv.id}
                      className={`px-3 py-2.5 flex items-center justify-between gap-2 ${
                        selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveConversationId(conv.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-xs font-medium text-slate-900 truncate">
                          {conv.title}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {conv.messages.length} msg{conv.messages.length === 1 ? '' : 's'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteConversation(conv.id)}
                        aria-label={`Delete conversation ${conv.title}`}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Conversation Feed & Composer */}
          <div className="lg:col-span-9 bg-white border border-slate-200 rounded-md flex flex-col">
            <div className="p-5 space-y-5 min-h-[380px] max-h-[560px] overflow-y-auto">
              {!activeConversation || activeConversation.messages.length === 0 ? (
                <div className="space-y-4 py-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      How can Genesis help today?
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Speak naturally in plain language. Genesis routes your request to its
                      prediction engine, math solver, data analyzer, document tools, or local/open
                      knowledge models automatically.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {STARTER_PROMPTS.map((starter) => (
                      <button
                        key={starter.label}
                        type="button"
                        onClick={() => void handleSendMessage(starter.text)}
                        className="text-left p-3 border border-slate-200 rounded hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-900">{starter.label}</div>
                        <div className="mt-1 text-[11px] text-slate-600 line-clamp-2">
                          {starter.text}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeConversation.messages.map((msg: AssistantMessage) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-md px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-50 border border-slate-200 text-slate-900 w-full'
                      }`}
                    >
                      <div className="whitespace-pre-wrap break-words">{msg.text}</div>

                      {/* Executed Actions */}
                      {msg.executedActions && msg.executedActions.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-200 space-y-1.5">
                          <div className="text-[11px] font-mono uppercase tracking-wide text-slate-500">
                            Executed Actions
                          </div>
                          {msg.executedActions.map((act, idx) => (
                            <div
                              key={`${act.toolName}-${idx}`}
                              className="text-xs flex items-start justify-between gap-2 bg-white border border-slate-200 rounded px-2.5 py-1.5"
                            >
                              <span className="font-mono text-slate-800">{act.toolName}</span>
                              <span
                                className={`font-medium ${
                                  act.status === 'executed'
                                    ? 'text-emerald-700'
                                    : act.status === 'missing_integration'
                                      ? 'text-amber-700'
                                      : 'text-red-700'
                                }`}
                              >
                                {act.summary}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Generated Artifacts (Documents, Code, Stats, Predictions) */}
                      {msg.artifacts && msg.artifacts.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                          {msg.artifacts.map((art) => (
                            <div
                              key={art.id}
                              className="bg-white border border-slate-200 rounded overflow-hidden"
                            >
                              <div className="px-3 py-2 bg-slate-100/70 border-b border-slate-200 flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                                  {art.title}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(art.id, art.content)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                                >
                                  {copiedId === art.id ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <pre className="p-3 text-xs font-mono text-slate-800 overflow-x-auto max-h-56 whitespace-pre-wrap">
                                {art.content}
                              </pre>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Verified Claims & Honest Uncertainties */}
                      {msg.role === 'assistant' &&
                        ((msg.verifiedClaims && msg.verifiedClaims.length > 0) ||
                          (msg.uncertainties && msg.uncertainties.length > 0) ||
                          (msg.missingRequirements && msg.missingRequirements.length > 0)) && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-1 text-xs">
                            {msg.verifiedClaims?.map((c, idx) => (
                              <div key={`ver-${idx}`} className="text-emerald-800">
                                Verified: {c}
                              </div>
                            ))}
                            {msg.uncertainties?.map((u, idx) => (
                              <div key={`unc-${idx}`} className="text-amber-800">
                                Note / Uncertainty: {u}
                              </div>
                            ))}
                            {msg.missingRequirements?.map((m, idx) => (
                              <div key={`req-${idx}`} className="text-red-800">
                                Missing Requirement: {m}
                              </div>
                            ))}
                          </div>
                        )}

                      {/* Routing & Provider Metadata Footer */}
                      {msg.role === 'assistant' && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                          <span>{ROUTE_LABELS[msg.route ?? 'general_qa'] ?? msg.route}</span>
                          <span>·</span>
                          <span>{msg.providerUsed ?? 'genesis-local-core'}</span>
                          {(msg.memoriesUsedCount ?? 0) > 0 && (
                            <>
                              <span>·</span>
                              <span>{msg.memoriesUsedCount} private memory recalled</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {isSending && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-md px-4 py-3 text-xs text-blue-900">
                  Understanding your request, routing to the appropriate Genesis capability, and
                  verifying output...
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="border-t border-slate-200 p-4 space-y-3 bg-slate-50/50"
            >
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((att, idx) => (
                    <span
                      key={`${att.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-white border border-slate-200 rounded"
                    >
                      <span className="font-mono text-slate-700">{att.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={`Remove attachment ${att.name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                rows={3}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder="Ask a question, request a forecast, give a math/code/data task, or say 'Remember that ...' (Enter to send, Shift+Enter for newline)"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Attach file</span>
                    <input
                      type="file"
                      accept=".txt,.csv,.json,.md,.ts,.tsx,.js,.py"
                      multiple
                      onChange={(e) => void handleFileAttach(e)}
                      className="sr-only"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveMemoryEnabled}
                      onChange={(e) => setSaveMemoryEnabled(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span>Allow memory saving</span>
                  </label>

                  <select
                    aria-label="Preferred AI Backend"
                    value={preferredBackend}
                    onChange={(e) =>
                      setPreferredBackend(
                        e.target.value as 'auto' | 'local_only' | 'open_source_llm' | 'gemini'
                      )
                    }
                    className="px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="auto">Backend: Auto (Local + Optional LLM)</option>
                    <option value="local_only">Backend: Genesis Local Core Only</option>
                    <option value="open_source_llm">Backend: Local Open-Source LLM</option>
                    <option value="gemini">Backend: Gemini Cloud (If Key Set)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isSending || !inputText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSending ? 'Processing...' : 'Send'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PRIVATE USER MEMORY MANAGEMENT */}
      {subTab === 'memory' && (
        <div className="bg-white border border-slate-200 rounded-md p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Your Private Long-Term Memory
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Memories listed here belong strictly to {authUser.email}. Other accounts cannot view,
              recall, edit, or delete them.
            </p>
          </div>

          <form onSubmit={handleAddMemory} className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={newMemoryCategory}
              onChange={(e) => setNewMemoryCategory(e.target.value as MemoryCategory)}
              className="px-3 py-2 text-xs border border-slate-300 rounded bg-white"
            >
              <option value="preference">Preference</option>
              <option value="project">Project Context</option>
              <option value="knowledge">Fact / Knowledge</option>
              <option value="long_term">Long-Term Note</option>
            </select>
            <input
              type="text"
              value={newMemoryText}
              onChange={(e) => setNewMemoryText(e.target.value)}
              placeholder="Save a preference, context, or note for future conversations..."
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={!newMemoryText.trim()}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded disabled:opacity-50 cursor-pointer"
            >
              Save Memory
            </button>
          </form>

          <div className="divide-y divide-slate-100 border-t border-slate-200">
            {memories.length === 0 ? (
              <p className="py-6 text-xs text-slate-500">
                No private memories saved for your account yet.
              </p>
            ) : (
              memories.map((mem) => (
                <div key={mem.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-mono text-slate-500">
                      {mem.category} · v{mem.version} · {new Date(mem.createdAt).toLocaleString()}
                    </div>
                    {editingMemoryId === mem.id ? (
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingMemoryText}
                          onChange={(e) => setEditingMemoryText(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-sm border border-slate-300 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveMemoryEdit(mem.id)}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMemoryId(null)}
                          className="px-2.5 py-1.5 text-xs text-slate-600 border border-slate-200 rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-sm text-slate-900 break-words">{mem.content}</p>
                    )}
                  </div>

                  {editingMemoryId !== mem.id && (
                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMemoryId(mem.id);
                          setEditingMemoryText(mem.content);
                        }}
                        className="px-2.5 py-1 border border-slate-200 rounded text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteMemory(mem.id)}
                        className="px-2.5 py-1 border border-red-200 rounded text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: EXTERNAL INTEGRATIONS & INFRASTRUCTURE TRANSPARENCY */}
      {subTab === 'integrations' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-md p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Modular External Service Connectors
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Genesis only executes external actions when credentials and permissions are verified.
                Unconfigured services explicitly report what credentials or OAuth grants are needed.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(capabilities?.integrations ?? []).map((conn) => (
                <div key={conn.id} className="border border-slate-200 rounded-md p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-slate-900">
                      {conn.name}
                    </span>
                    <span
                      className={`font-mono text-xs font-medium ${
                        conn.configured ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {conn.configured ? 'Configured' : 'Credentials Needed'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{conn.description}</p>
                  <div className="text-[11px] font-mono text-slate-500">
                    Actions: {conn.supportedActions.join(', ')}
                  </div>
                  {conn.missingRequirementNote && (
                    <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                      {conn.missingRequirementNote}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {capabilities && (
            <div className="bg-white border border-slate-200 rounded-md p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Model & Hosting Transparency
              </h2>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {capabilities.infrastructure.hardwareAndHostingRequirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
              <div className="text-xs text-slate-600 pt-1">
                <strong>Local Open-Source LLM:</strong>{' '}
                {capabilities.infrastructure.localOpenSourceLlm.requirementNote}
              </div>
              <div className="text-xs text-slate-600">
                <strong>Commercial Cloud LLM (Optional):</strong>{' '}
                {capabilities.infrastructure.geminiCloudOptional.requirementNote}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
