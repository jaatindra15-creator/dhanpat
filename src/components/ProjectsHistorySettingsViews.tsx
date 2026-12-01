import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  FileArchive,
  FolderKanban,
  Laptop,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  CapabilityStatus,
  ComputerActionLog,
  ExecutionPlan,
  FemaleVoiceName,
  LanguageMode,
  MayaMemory,
  ScheduledTaskItem,
  VideoProject,
} from '../types/maya';

interface ProjectsViewProps {
  projects: VideoProject[];
  scheduledTasks: ScheduledTaskItem[];
  onOpenProjectInVideoCreator: () => void;
  onDeleteProject: (id: string) => Promise<void>;
  onSchedulerChange: (tasks: ScheduledTaskItem[]) => void;
}

export function ProjectsView({
  projects,
  scheduledTasks,
  onOpenProjectInVideoCreator,
  onDeleteProject,
  onSchedulerChange,
}: ProjectsViewProps) {
  const [title, setTitle] = useState('');
  const [command, setCommand] = useState('');
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [recurrence, setRecurrence] = useState<'once' | 'daily' | 'weekly'>('daily');

  const handleAddSchedule = async () => {
    if (!title.trim() || !command.trim()) return;
    const res = await fetch('/api/scheduler', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add',
        task: { title, command, scheduleTime, recurrence },
      }),
    });
    const json = await res.json();
    if (res.ok) {
      onSchedulerChange(json.scheduledTasks);
      setTitle('');
      setCommand('');
    }
  };

  const handleToggle = async (id: string) => {
    const res = await fetch('/api/scheduler', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle', id }),
    });
    const json = await res.json();
    if (res.ok) onSchedulerChange(json.scheduledTasks);
  };

  const handleDeleteSchedule = async (id: string) => {
    const res = await fetch('/api/scheduler', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    });
    const json = await res.json();
    if (res.ok) onSchedulerChange(json.scheduledTasks);
  };

  const handleRunNow = async (id: string) => {
    const res = await fetch('/api/scheduler/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const json = await res.json();
    if (res.ok) onSchedulerChange(json.scheduledTasks);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800/80 pb-4">
        <h2 className="text-xl font-semibold text-slate-100">
          My Projects & Task Scheduler
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Manage your AI video projects and schedule permitted recurring workflows.
        </p>
      </div>

      {/* Saved Video Projects */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <FolderKanban className="w-4 h-4 text-cyan-400" />
          Saved AI Video Projects ({projects.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="text-xs text-cyan-300 tabular-nums">
                  {p.platform} · {p.format} · {p.scenes.length} scenes
                </div>
                <h4 className="text-base font-semibold text-slate-100 mt-1">
                  {p.title}
                </h4>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {p.storyline}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                <button
                  type="button"
                  onClick={onOpenProjectInVideoCreator}
                  className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  Open in Video Creator
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteProject(p.id)}
                  className="text-xs text-slate-500 hover:text-rose-400 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Task Scheduler */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-violet-400" />
          Permitted Task Scheduler
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Schedule title..."
            className="sm:col-span-3 bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Task command for MAYA..."
            className="sm:col-span-5 bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="time"
            value={scheduleTime}
            onChange={(e) => setScheduleTime(e.target.value)}
            className="sm:col-span-2 bg-[#050814] border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-100 tabular-nums"
          />
          <select
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value as 'once' | 'daily' | 'weekly')}
            className="sm:col-span-2 bg-[#050814] border border-slate-800 rounded-lg px-2 py-2 text-xs text-slate-200"
          >
            <option value="once">Once</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => void handleAddSchedule()}
          className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Scheduled Task
        </button>

        <div className="divide-y divide-slate-800/70 pt-2">
          {scheduledTasks.map((t) => (
            <div
              key={t.id}
              className="py-3 flex items-center justify-between gap-4 text-xs"
            >
              <div className="min-w-0">
                <div className="font-medium text-slate-100">{t.title}</div>
                <div className="text-slate-400 truncate">{t.command}</div>
                <div className="text-slate-500 font-mono tabular-nums mt-0.5">
                  {t.scheduleTime} · {t.recurrence}
                  {t.lastRun ? ` · Last run: ${new Date(t.lastRun).toLocaleTimeString()}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRunNow(t.id)}
                  className="px-2.5 py-1 rounded-md border border-slate-700 hover:border-cyan-500/40 text-xs text-slate-200"
                >
                  Run Now
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggle(t.id)}
                  className={`px-3 py-1 rounded-md border text-xs ${
                    t.enabled
                      ? 'border-cyan-500/40 text-cyan-300 bg-cyan-950/30'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {t.enabled ? 'Enabled' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteSchedule(t.id)}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface HistoryViewProps {
  plans: ExecutionPlan[];
  logs: ComputerActionLog[];
}

export function HistoryView({ plans, logs }: HistoryViewProps) {
  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <h2 className="text-xl font-semibold text-slate-100">
          Task History & Transparent Activity Log
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Full record of completed, paused, and stopped tasks plus every browser and workspace action.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Execution Plans ({plans.length})
          </h3>
          {plans.length === 0 ? (
            <p className="text-xs text-slate-500">
              No execution plans recorded yet. Give MAYA a multi-step command to create one.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70 max-h-96 overflow-y-auto">
              {plans.map((plan) => (
                <div key={plan.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-100 truncate">{plan.goal}</span>
                    <span className="font-mono text-cyan-300 tabular-nums shrink-0">
                      {plan.progress}% · {plan.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{plan.summaryHindi}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Activity Audit Log ({logs.length})
          </h3>
          <div className="divide-y divide-slate-800/70 max-h-96 overflow-y-auto">
            {logs.map((log) => (
              <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-200">{log.target}</span>
                  <span className="font-mono text-slate-500 tabular-nums shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-slate-400">{log.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface SettingsViewProps {
  memory: MayaMemory;
  extendedThinking: boolean;
  capabilities: CapabilityStatus | null;
  onUpdateMemory: (patch: Partial<MayaMemory>) => Promise<void>;
  onToggleExtendedThinking: (val: boolean) => void;
}

export function SettingsView({
  memory,
  extendedThinking,
  capabilities,
  onUpdateMemory,
  onToggleExtendedThinking,
}: SettingsViewProps) {
  const [newNote, setNewNote] = useState('');
  const [newSite, setNewSite] = useState('');

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <h2 className="text-xl font-semibold text-slate-100">
          Voice, AI Memory & Laptop / Mobile Install
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Configure MAYA’s female voice, Hindi/Hinglish/English preference, mobile phone PWA install, and single-file double-click Windows laptop installer.
        </p>
      </div>

      {/* Laptop & Mobile One-Click Install Center */}
      <div className="rounded-xl border border-cyan-500/30 bg-gradient-to-br from-[#0A132C] via-[#0A1024] to-[#120D2A] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
              <Download className="w-4 h-4 text-cyan-400 shrink-0" />
              One-Click Laptop & Mobile App Installer
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Saari MAYA AI files ek hi file mein combined hain — seedha download karke Windows laptop par double-click karein ya mobile browser mein install karein.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <a
            href="/api/download/windows-installer"
            download="MAYA-AI-AllInOne-Installer.cmd"
            className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 p-4 flex items-start gap-3 transition-colors"
          >
            <div className="p-2.5 rounded-lg bg-cyan-500 text-slate-950 shrink-0">
              <Laptop className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-xs sm:text-sm font-semibold text-cyan-100">
                Download Single-File Laptop Installer (.cmd)
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Sab files is ek file ke andar combined hain. Download karke bas double-click karein — automatically install karke Desktop par MAYA AI shortcut bana degi.
              </p>
            </div>
          </a>

          <a
            href="/api/download/windows-bundle.zip"
            download="MAYA-AI-Windows-Bundle.zip"
            className="rounded-xl border border-violet-400/40 bg-violet-500/10 hover:bg-violet-500/20 p-4 flex items-start gap-3 transition-colors"
          >
            <div className="p-2.5 rounded-lg bg-violet-500 text-white shrink-0">
              <FileArchive className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-xs sm:text-sm font-semibold text-violet-100">
                Download Combined ZIP Bundle (.zip)
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Agar browser .cmd block kare toh ye ZIP download karein, extract karein aur andar <span className="font-mono text-violet-200">INSTALL-MAYA-AI.bat</span> par double-click karein.
              </p>
            </div>
          </a>
        </div>

        <div className="rounded-lg border border-slate-800/90 bg-[#050814]/90 px-3.5 py-2.5 text-[11px] text-slate-300 flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
          <span>
            <strong>Mobile Phone Install (Android / iPhone):</strong> Chrome me top bar ke <strong>Install App</strong> button ya Browser menu &gt; <strong>Add to Home Screen / Install app</strong> dabaye — MAYA AI full-screen phone app ki tarah chalegi Jaan!
          </span>
        </div>
      </div>

      {/* Voice & Personality */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-100">
          Voice & Language Preferences
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Language Mode</label>
            <select
              value={memory.preferredLanguage}
              onChange={(e) =>
                void onUpdateMemory({ preferredLanguage: e.target.value as LanguageMode })
              }
              className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
            >
              <option value="hinglish">Hinglish (Hindi + English)</option>
              <option value="hindi">Simple Hindi</option>
              <option value="english">Natural English</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Female Voice Persona</label>
            <select
              value={memory.preferredVoice}
              onChange={(e) =>
                void onUpdateMemory({ preferredVoice: e.target.value as FemaleVoiceName })
              }
              className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
            >
              <option value="Kore">Kore — Warm, Expressive Female</option>
              <option value="Zephyr">Zephyr — Clear, Bright Female</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5 tabular-nums">
              Voice Speed: {memory.voiceSpeed.toFixed(2)}x
            </label>
            <input
              type="range"
              min={0.85}
              max={1.35}
              step={0.05}
              value={memory.voiceSpeed}
              onChange={(e) =>
                void onUpdateMemory({ voiceSpeed: Number(e.target.value) })
              }
              className="w-full accent-cyan-400 mt-1.5"
            />
          </div>
        </div>

        <label className="flex items-center gap-3 pt-2 cursor-pointer text-xs text-slate-300">
          <input
            type="checkbox"
            checked={extendedThinking}
            onChange={(e) => onToggleExtendedThinking(e.target.checked)}
            className="accent-violet-500 w-4 h-4"
          />
          <span>
            Enable Extended Thinking Live Voice (`gemini-3.8-live-extended-thinking`) for deeper multi-step voice planning
          </span>
        </label>
      </div>

      {/* Persistent AI Memory */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-100">
          User-Controlled Persistent AI Memory
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Your Name</label>
            <input
              type="text"
              value={memory.userName}
              onChange={(e) => void onUpdateMemory({ userName: e.target.value })}
              className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Default Video Style</label>
            <input
              type="text"
              value={memory.videoStyle}
              onChange={(e) => void onUpdateMemory({ videoStyle: e.target.value })}
              className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
          </div>
        </div>

        {/* Saved Memory Notes */}
        <div className="space-y-2">
          <label className="block text-xs text-slate-400">Saved Context Notes</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Add preference or context note..."
              className="flex-1 bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                if (!newNote.trim()) return;
                void onUpdateMemory({
                  customNotes: [...memory.customNotes, newNote.trim()],
                });
                setNewNote('');
              }}
              className="px-3.5 py-2 rounded-lg bg-cyan-500 text-slate-950 font-medium text-xs"
            >
              Add Note
            </button>
          </div>
          <div className="divide-y divide-slate-800/70 border border-slate-800 rounded-lg">
            {memory.customNotes.map((note, idx) => (
              <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-200">{note}</span>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateMemory({
                      customNotes: memory.customNotes.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-500 hover:text-rose-400 shrink-0"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Frequently Used Websites */}
        <div className="space-y-2">
          <label className="block text-xs text-slate-400">Frequently Used Websites</label>
          <div className="flex gap-2">
            <input
              type="url"
              value={newSite}
              onChange={(e) => setNewSite(e.target.value)}
              placeholder="https://..."
              className="flex-1 bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                if (!newSite.trim()) return;
                void onUpdateMemory({
                  frequentlyUsedWebsites: [...memory.frequentlyUsedWebsites, newSite.trim()],
                });
                setNewSite('');
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-700 text-xs text-slate-200"
            >
              Add Site
            </button>
          </div>
          <div className="divide-y divide-slate-800/70 border border-slate-800 rounded-lg">
            {memory.frequentlyUsedWebsites.map((site, idx) => (
              <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-cyan-300 truncate">{site}</span>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateMemory({
                      frequentlyUsedWebsites: memory.frequentlyUsedWebsites.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="text-slate-500 hover:text-rose-400 shrink-0"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Capabilities & Windows Desktop Packaging */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
          <Laptop className="w-4 h-4 text-cyan-400" />
          Runtime Capabilities & Windows Desktop Packaging
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            {
              label: 'Gemini Live Female Voice Engine',
              ready: Boolean(capabilities?.liveVoiceReady),
              detail: capabilities?.liveVoiceReady
                ? 'Active (gemini-3.8-live / 24kHz Audio)'
                : 'Needs GEMINI_API_KEY in Secrets',
            },
            {
              label: 'Playwright Chromium Browser Engine',
              ready: Boolean(capabilities?.playwrightAvailable),
              detail: capabilities?.playwrightAvailable
                ? 'Chromium binary active'
                : 'Inspector active in cloud; full Chromium runs on Windows Desktop',
            },
            {
              label: 'Windows Desktop Electron Shell',
              ready: Boolean(capabilities?.windowsDesktopShell),
              detail: capabilities?.windowsDesktopShell
                ? 'Running inside Windows Desktop App'
                : 'Source & NSIS installer config ready in /desktop & WINDOWS_SETUP.md',
            },
            {
              label: 'Safe Workspace File Sandbox',
              ready: true,
              detail: capabilities?.workspacePath || 'maya_workspace',
            },
          ].map((cap) => (
            <div
              key={cap.label}
              className="rounded-lg border border-slate-800 bg-[#050814] p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-100">{cap.label}</span>
                <span className={cap.ready ? 'text-emerald-400' : 'text-amber-300'}>
                  {cap.ready ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Active
                    </span>
                  ) : (
                    'Local Setup'
                  )}
                </span>
              </div>
              <div className="text-slate-400 leading-relaxed">{cap.detail}</div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#050814] p-4 space-y-2 text-xs text-slate-300">
          <div className="font-semibold text-slate-100 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            Windows Desktop Installer Commands (Run on Windows 10/11 PC)
          </div>
          <pre className="font-mono text-[11px] text-cyan-200 overflow-x-auto leading-relaxed">
{`npm install
npx playwright install chromium
npm run build
cd desktop && npm install && npm run dist:win`}
          </pre>
          <p className="text-slate-400">
            Produces the signed-ready Windows NSIS setup executable in <span className="font-mono">desktop/dist/MAYA AI Setup.exe</span>. See <span className="font-mono">WINDOWS_SETUP.md</span> for the complete step-by-step guide.
          </p>
        </div>
      </div>
    </div>
  );
}
