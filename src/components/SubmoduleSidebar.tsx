import {
  BookOpen,
  Brain,
  CheckCircle2,
  Cpu,
  Database,
  GitBranch,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  Layers,
  Play,
  Radar,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  BrainModel,
  SubmoduleKind,
  SubmoduleMetadata,
  SubmoduleResult,
  TelemetrySnapshot,
} from '../lib/brainClient.ts';

export type LiveModuleStatus = 'idle' | 'running' | 'completed' | 'skipped' | 'error';

interface SubmoduleSidebarProps {
  modules: SubmoduleMetadata[];
  activeModule: SubmoduleKind | null;
  selectedModule: SubmoduleKind | null;
  liveStatuses: Partial<Record<SubmoduleKind, LiveModuleStatus>>;
  latestTrace: Partial<Record<SubmoduleKind, SubmoduleResult>>;
  togglingKind: SubmoduleKind | null;
  isConnected?: boolean;
  defaultModel?: BrainModel;
  telemetry?: TelemetrySnapshot | null;
  onToggleModule: (kind: SubmoduleKind, enabled: boolean) => void;
  onSelectModule: (kind: SubmoduleKind | null) => void;
}

const MODULE_ICONS: Record<SubmoduleKind, typeof Brain> = {
  security: ShieldCheck,
  multimodal: Layers,
  intelligence: Cpu,
  memory: Database,
  human_social: HeartHandshake,
  research: BookOpen,
  cyber: Radar,
  reasoning: Brain,
  prediction: TrendingUp,
  decision: Scale,
  action: Play,
  verification: CheckCircle2,
  evolution: GitBranch,
  learning: GraduationCap,
  phoenix_recovery: KeyRound,
};

function getStatusText(enabled: boolean, live: LiveModuleStatus | undefined): {
  label: string;
  toneClass: string;
  nodeClass: string;
} {
  if (!enabled) {
    return { label: 'Disabled', toneClass: 'text-slate-400', nodeClass: 'bg-slate-200 border-slate-300' };
  }
  switch (live) {
    case 'running':
      return { label: 'Running', toneClass: 'text-blue-600 font-medium', nodeClass: 'bg-blue-600 border-blue-700' };
    case 'completed':
      return { label: 'Completed', toneClass: 'text-emerald-700 font-medium', nodeClass: 'bg-emerald-600 border-emerald-700' };
    case 'skipped':
      return { label: 'Skipped', toneClass: 'text-amber-700', nodeClass: 'bg-amber-500 border-amber-600' };
    case 'error':
      return { label: 'Error', toneClass: 'text-red-600 font-medium', nodeClass: 'bg-red-600 border-red-700' };
    default:
      return { label: 'Ready', toneClass: 'text-slate-500', nodeClass: 'bg-white border-slate-400' };
  }
}

export function SubmoduleSidebar({
  modules,
  activeModule,
  selectedModule,
  liveStatuses,
  latestTrace,
  togglingKind,
  isConnected = true,
  defaultModel,
  telemetry,
  onToggleModule,
  onSelectModule,
}: SubmoduleSidebarProps) {
  const activeCount = modules.filter((m) => m.enabled).length;

  return (
    <aside className="w-full lg:w-[272px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white">
      <div className="p-5 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">Central Controller</h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {activeCount}/{modules.length} linked
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          <span className={isConnected ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
            {isConnected ? 'Brain Connected' : 'Link Interrupted'}
          </span>
          {defaultModel && (
            <>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-slate-600">{defaultModel}</span>
            </>
          )}
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500 tabular-nums">
          {telemetry && telemetry.totalTasks > 0
            ? `${telemetry.totalTasks} run${telemetry.totalTasks === 1 ? '' : 's'} · ${telemetry.avgLatencyMs}ms avg · Toggle nodes below.`
            : 'Toggle any submodule on or off to rewire pipeline routing.'}
        </p>
      </div>

      <div className="relative divide-y divide-slate-100">
        {/* Continuous vertical neural spine rail */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute left-3 top-4 bottom-4 w-px bg-slate-200 pointer-events-none"
        />

        {modules.map((mod, index) => {
          const Icon = MODULE_ICONS[mod.kind] ?? Sparkles;
          const live = activeModule === mod.kind ? 'running' : liveStatuses[mod.kind];
          const trace = latestTrace[mod.kind];
          const status = getStatusText(mod.enabled, live);
          const isSelected = selectedModule === mod.kind;

          return (
            <div
              key={mod.kind}
              className={`relative pl-6 pr-4 py-3.5 transition-colors ${
                isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
              }`}
            >
              {/* Neural spine junction node */}
              <span
                aria-hidden="true"
                className={`hidden sm:block absolute left-[9.5px] top-5 w-2 h-2 rounded-full border ${status.nodeClass}`}
              />

              <div className="flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectModule(isSelected ? null : mod.kind)}
                  className="flex items-center gap-2 text-left min-w-0 flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded cursor-pointer"
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      mod.enabled ? 'text-slate-700' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-sm font-medium truncate ${
                          mod.enabled ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {mod.name}
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={mod.enabled}
                  aria-label={`Toggle ${mod.name} submodule`}
                  disabled={togglingKind === mod.kind}
                  onClick={() => onToggleModule(mod.kind, !mod.enabled)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                    mod.enabled ? 'bg-blue-600' : 'bg-slate-200'
                  } ${togglingKind === mod.kind ? 'opacity-60' : ''}`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      mod.enabled ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="mt-1.5 pl-6 flex items-center justify-between gap-2 text-xs">
                <span className={status.toneClass}>{status.label}</span>
                {trace && trace.status === 'completed' ? (
                  <span className="font-mono text-slate-500 tabular-nums">
                    {trace.durationMs}ms
                  </span>
                ) : (
                  <span className="font-mono text-slate-400 tabular-nums">v{mod.version}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
