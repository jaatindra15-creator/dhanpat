import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  FastForward,
  Globe,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Square,
  X,
} from 'lucide-react';
import type {
  ApprovalRequest,
  BrowserSessionState,
  ComputerActionLog,
  ExecutionPlan,
} from '../types/maya';

interface RightControlPanelProps {
  activePlan: ExecutionPlan | null;
  browserSession: BrowserSessionState;
  logs: ComputerActionLog[];
  pendingApprovals: ApprovalRequest[];
  notifications: string[];
  onRunStep: (planId: string, stepId: string) => Promise<void>;
  onRunFullPlan: (planId: string) => Promise<void>;
  onControlPlan: (
    planId: string,
    action: 'pause' | 'resume' | 'stop' | 'skip' | 'retry' | 'edit_step' | 'add_step',
    stepId?: string,
    newTitle?: string
  ) => Promise<void>;
  onResolveApproval: (id: string, approved: boolean) => Promise<void>;
  onOpenComputerControl: () => void;
  embeddedMobile?: boolean;
}

export function RightControlPanel({
  activePlan,
  browserSession,
  logs,
  pendingApprovals,
  notifications,
  onRunStep,
  onRunFullPlan,
  onControlPlan,
  onResolveApproval,
  onOpenComputerControl,
  embeddedMobile = false,
}: RightControlPanelProps) {
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [newStepTitle, setNewStepTitle] = useState('');
  const [runningAll, setRunningAll] = useState(false);

  return (
    <aside
      className={
        embeddedMobile
          ? 'w-full rounded-xl border border-slate-800/80 bg-[#060B1A]/95 flex flex-col overflow-hidden'
          : 'hidden lg:flex w-80 xl:w-[340px] shrink-0 border-l border-slate-800/80 bg-[#060B1A]/95 flex-col overflow-y-auto'
      }
    >
      {/* Pending Safety Approvals */}
      {pendingApprovals.length > 0 && (
        <div className="p-4 border-b border-rose-500/30 bg-rose-950/20 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Permission Required ({pendingApprovals.length})
          </div>
          {pendingApprovals.map((req) => (
            <div key={req.id} className="space-y-2 text-xs">
              <div className="font-medium text-slate-100">{req.title}</div>
              <p className="text-slate-300 leading-relaxed">{req.description}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void onResolveApproval(req.id, true)}
                  className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium inline-flex items-center justify-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => void onResolveApproval(req.id, false)}
                  className="flex-1 py-1.5 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center justify-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  Deny
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Current Task & Progress */}
      <div className="p-4 border-b border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Current Task & Plan
          </h3>
          {activePlan && (
            <span className="text-xs font-mono text-cyan-300 tabular-nums">
              {activePlan.progress}%
            </span>
          )}
        </div>

        {activePlan ? (
          <div className="space-y-3">
            <div>
              <div className="text-sm font-medium text-slate-100 leading-snug">
                {activePlan.goal}
              </div>
              <p className="text-xs text-slate-400 mt-1">{activePlan.summaryHindi}</p>
            </div>

            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-300"
                style={{ width: `${activePlan.progress}%` }}
              />
            </div>

            {/* Auto-Run Full Plan + Pause / Resume / Stop */}
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              <button
                type="button"
                disabled={runningAll || activePlan.status === 'completed'}
                onClick={async () => {
                  setRunningAll(true);
                  try {
                    await onRunFullPlan(activePlan.id);
                  } finally {
                    setRunningAll(false);
                  }
                }}
                className="py-1.5 px-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 whitespace-nowrap"
              >
                <FastForward className="w-3 h-3" />
                {runningAll ? 'Running...' : 'Run All'}
              </button>
              {activePlan.status === 'paused' ? (
                <button
                  type="button"
                  onClick={() => void onControlPlan(activePlan.id, 'resume')}
                  className="py-1.5 px-2 rounded-lg bg-violet-600 text-white font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <Play className="w-3 h-3" /> Resume
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void onControlPlan(activePlan.id, 'pause')}
                  className="py-1.5 px-2 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <Pause className="w-3 h-3" /> Pause
                </button>
              )}
              <button
                type="button"
                onClick={() => void onControlPlan(activePlan.id, 'stop')}
                className="py-1.5 px-2 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-950/40 inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Square className="w-3 h-3" /> Stop
              </button>
            </div>

            {/* Steps List */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {activePlan.steps.map((step, idx) => (
                <div
                  key={step.id}
                  className="rounded-lg border border-slate-800/90 bg-[#040712] p-2.5 text-xs space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    {editingStepId === step.id ? (
                      <div className="flex-1 flex gap-1.5">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void onControlPlan(
                              activePlan.id,
                              'edit_step',
                              step.id,
                              editTitle
                            );
                            setEditingStepId(null);
                          }}
                          className="px-2 py-1 rounded bg-cyan-500 text-slate-950 font-medium"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStepId(step.id);
                          setEditTitle(step.title);
                        }}
                        title="Click to edit step while MAYA works"
                        className="text-left font-medium text-slate-200 hover:text-cyan-300"
                      >
                        <span className="font-mono text-slate-500 mr-1.5">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        {step.title}
                      </button>
                    )}
                    <span
                      className={`text-[11px] shrink-0 capitalize ${
                        step.status === 'completed'
                          ? 'text-emerald-400'
                          : step.status === 'running'
                            ? 'text-cyan-300'
                            : step.status === 'awaiting_approval'
                              ? 'text-amber-300'
                              : 'text-slate-500'
                      }`}
                    >
                      {step.status.replace('_', ' ')}
                    </span>
                  </div>

                  {step.verificationNote && (
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {step.verificationNote}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-0.5">
                    {step.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void onRunStep(activePlan.id, step.id)}
                        className="text-[11px] text-cyan-300 hover:underline inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" /> Execute Step
                      </button>
                    )}
                    {step.status !== 'completed' && step.status !== 'skipped' && (
                      <button
                        type="button"
                        onClick={() =>
                          void onControlPlan(activePlan.id, 'skip', step.id)
                        }
                        className="text-[11px] text-slate-400 hover:text-slate-200 inline-flex items-center gap-1"
                      >
                        <SkipForward className="w-3 h-3" /> Skip
                      </button>
                    )}
                    {(step.status === 'failed' || step.status === 'skipped') && (
                      <button
                        type="button"
                        onClick={() =>
                          void onControlPlan(activePlan.id, 'retry', step.id)
                        }
                        className="text-[11px] text-amber-300 hover:underline inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Retry
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Modify plan dynamically while working */}
            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={newStepTitle}
                onChange={(e) => setNewStepTitle(e.target.value)}
                placeholder="Add new step to plan..."
                className="flex-1 bg-[#040712] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newStepTitle.trim()) return;
                  void onControlPlan(
                    activePlan.id,
                    'add_step',
                    undefined,
                    newStepTitle.trim()
                  );
                  setNewStepTitle('');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 leading-relaxed">
            No active multi-step plan. Speak or type any complex goal and MAYA will break it down here.
          </p>
        )}
      </div>

      {/* Browser Activity */}
      <div className="p-4 border-b border-slate-800/80 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Browser Activity
          </h3>
          <button
            type="button"
            onClick={onOpenComputerControl}
            className="text-[11px] text-cyan-300 hover:underline"
          >
            Inspect
          </button>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#040712] p-2.5 space-y-2">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate font-mono">
              {browserSession.currentUrl || 'Idle'}
            </span>
          </div>
          {browserSession.screenshotBase64 && (
            <img
              src={browserSession.screenshotBase64}
              alt="Live Browser Thumbnail"
              referrerPolicy="no-referrer"
              onClick={onOpenComputerControl}
              className="w-full h-24 object-cover rounded border border-slate-800 cursor-pointer"
            />
          )}
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {browserSession.statusText}
          </p>
        </div>
      </div>

      {/* Notifications */}
      {notifications.length > 0 && (
        <div className="p-4 border-b border-slate-800/80 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Notifications
          </h3>
          <div className="space-y-1.5">
            {notifications.slice(0, 3).map((n, i) => (
              <div key={i} className="text-xs text-cyan-200 leading-relaxed">
                {n}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Actions */}
      <div className="p-4 space-y-2.5 flex-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Recent Actions
        </h3>
        <div className="divide-y divide-slate-800/60">
          {logs.slice(0, 7).map((log) => (
            <div key={log.id} className="py-2 first:pt-0 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-200 font-medium truncate">
                  {log.target}
                </span>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                {log.detail}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
