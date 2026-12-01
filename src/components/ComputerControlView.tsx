import { useRef, useState } from 'react';
import {
  Camera,
  Clipboard,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  FolderOpen,
  Globe,
  Monitor,
  MousePointerClick,
  Play,
  Plus,
  RefreshCw,
  ScrollText,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { BrowserSessionState, CapabilityStatus } from '../types/maya';

interface ComputerControlViewProps {
  browserSession: BrowserSessionState;
  capabilities: CapabilityStatus | null;
  onNavigate: (url: string) => Promise<void>;
  onBrowserAction: (payload: {
    action: 'click' | 'type' | 'paste' | 'copy' | 'press_key' | 'scroll' | 'screenshot' | 'auto_step';
    x?: number;
    y?: number;
    elementIndex?: number;
    text?: string;
    key?: string;
    scrollDeltaY?: number;
    goal?: string;
    pressEnter?: boolean;
  }) => Promise<{ explanation: string; verified: boolean }>;
  onRunAutonomousGoal: (goal: string) => Promise<void>;
  onTabAction: (payload: {
    action: 'new' | 'switch' | 'close';
    tabIndex?: number;
    url?: string;
  }) => Promise<void>;
  onSpeakText: (text: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

declare global {
  interface Window {
    mayaDesktop?: {
      isElectron: boolean;
      launchApp: (appId: string) => Promise<{ ok: boolean; message: string }>;
      openExternalUrl?: (url: string) => Promise<{ ok: boolean; message: string }>;
      triggerKeyAction?: (action: string) => Promise<{ ok: boolean; message: string }>;
      switchWindow?: (titleHint: string) => Promise<{ ok: boolean; message: string }>;
      searchApprovedFiles?: (
        folder: string,
        query: string
      ) => Promise<{ ok: boolean; files: Array<{ name: string; path: string }>; message: string }>;
      organizeApprovedFiles?: (
        folder: string,
        confirmed: boolean
      ) => Promise<{ ok: boolean; moved: number; message: string }>;
      pickApprovedFolder: () => Promise<string | null>;
      captureDesktopScreen: () => Promise<string | null>;
    };
  }
}

export function ComputerControlView({
  browserSession,
  capabilities,
  onNavigate,
  onBrowserAction,
  onRunAutonomousGoal,
  onTabAction,
  onSpeakText,
  onNotify,
}: ComputerControlViewProps) {
  const [urlInput, setUrlInput] = useState(
    browserSession.currentUrl || 'https://en.wikipedia.org/wiki/Artificial_intelligence'
  );
  const [goalInput, setGoalInput] = useState(
    'Inspect the page layout, find the main input or search field, and summarize the next action.'
  );
  const [typeText, setTypeText] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastActionNote, setLastActionNote] = useState('');
  const [screenAnalysis, setScreenAnalysis] = useState('');
  const [screenPreview, setScreenPreview] = useState<string | null>(null);
  const [confirmSaveSnapshot, setConfirmSaveSnapshot] = useState(false);
  const [approvedFolder, setApprovedFolder] = useState<string | null>(null);
  const [windowHint, setWindowHint] = useState('');
  const [confirmOrganizeFolder, setConfirmOrganizeFolder] = useState(false);
  const [pendingWebUpload, setPendingWebUpload] = useState<{
    fileName: string;
    fileBase64: string;
  } | null>(null);
  const [screenQuestion, setScreenQuestion] = useState(
    'Explain what is visible on my screen right now in simple Hinglish and tell me the next best step.'
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const webUploadInputRef = useRef<HTMLInputElement | null>(null);

  const handleOpenUrl = async () => {
    if (!urlInput.trim()) return;
    setBusy(true);
    try {
      await onNavigate(urlInput.trim());
    } finally {
      setBusy(false);
    }
  };

  const handleAutoStep = async () => {
    if (!goalInput.trim()) return;
    setBusy(true);
    try {
      const res = await onBrowserAction({ action: 'auto_step', goal: goalInput.trim() });
      setLastActionNote(res.explanation);
    } finally {
      setBusy(false);
    }
  };

  const handleFullAutoGoal = async () => {
    if (!goalInput.trim()) return;
    setBusy(true);
    try {
      await onRunAutonomousGoal(goalInput.trim());
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSnapshot = async () => {
    const res = await fetch('/api/browser/save-snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
    const json = await res.json();
    setConfirmSaveSnapshot(false);
    if (res.ok) {
      onNotify(`Saved verified result to maya_workspace/${json.saved}`);
    } else {
      onNotify(json.error || 'Could not save snapshot');
    }
  };

  const handleStageWebUpload = async (file: File) => {
    const reader = new FileReader();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
    setPendingWebUpload({ fileName: file.name, fileBase64: dataUrl });
  };

  const handleConfirmWebUpload = async () => {
    if (!pendingWebUpload) return;
    setBusy(true);
    try {
      const res = await fetch('/api/browser/upload-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          fileName: pendingWebUpload.fileName,
          fileBase64: pendingWebUpload.fileBase64,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      setLastActionNote(json.explanation);
      onNotify(`Uploaded ${pendingWebUpload.fileName} to active webpage.`);
      await onBrowserAction({ action: 'screenshot' });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Webpage upload error');
    } finally {
      setPendingWebUpload(null);
      setBusy(false);
    }
  };

  const handleCaptureScreen = async () => {
    setBusy(true);
    try {
      let dataUrl: string | null = null;
      if (window.mayaDesktop?.isElectron && window.mayaDesktop.captureDesktopScreen) {
        dataUrl = await window.mayaDesktop.captureDesktopScreen();
      } else if (navigator.mediaDevices?.getDisplayMedia) {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const video = document.createElement('video');
        video.srcObject = stream;
        await video.play();
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(1280, video.videoWidth || 1280);
        canvas.height = Math.round(
          (canvas.width / (video.videoWidth || 1280)) * (video.videoHeight || 720)
        );
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
        dataUrl = canvas.toDataURL('image/png');
        for (const track of stream.getTracks()) track.stop();
      }

      if (!dataUrl) {
        onNotify('Screen capture was cancelled or is unavailable in this iframe.');
        return;
      }

      setScreenPreview(dataUrl);
      const res = await fetch('/api/screen/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/png',
          question: screenQuestion,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Screen analysis failed');
      setScreenAnalysis(json.explanation);
      void onSpeakText(json.explanation);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Could not capture screen. You can also upload a screenshot image below.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadScreenshot = async (file: File) => {
    setBusy(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      setScreenPreview(dataUrl);
      const res = await fetch('/api/screen/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/png',
          question: screenQuestion,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Screen analysis failed');
      setScreenAnalysis(json.explanation);
      void onSpeakText(json.explanation);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload analysis error');
    } finally {
      setBusy(false);
    }
  };

  const handleDesktopAppLaunch = async (appId: string, label: string) => {
    if (window.mayaDesktop?.isElectron) {
      const res = await window.mayaDesktop.launchApp(appId);
      onNotify(res.message);
    } else {
      onNotify(
        `Desktop launch for "${label}" requires the MAYA Windows Desktop App (Electron). Check Settings > Windows Installer to build & install on Windows.`
      );
    }
  };

  const handlePickApprovedFolder = async () => {
    if (window.mayaDesktop?.isElectron && window.mayaDesktop.pickApprovedFolder) {
      const folder = await window.mayaDesktop.pickApprovedFolder();
      if (folder) {
        setApprovedFolder(folder);
        onNotify(`Approved folder selected: ${folder}`);
      }
    } else {
      onNotify('Native folder picker runs inside the Windows Electron Desktop App.');
    }
  };

  const handleSwitchWindow = async () => {
    if (!windowHint.trim()) return;
    if (window.mayaDesktop?.isElectron && window.mayaDesktop.switchWindow) {
      const res = await window.mayaDesktop.switchWindow(windowHint.trim());
      onNotify(res.message);
    } else {
      onNotify('Window switching requires the MAYA Windows Desktop App (Electron).');
    }
  };

  const handleOrganizeApprovedFolder = async () => {
    setConfirmOrganizeFolder(false);
    if (!approvedFolder) {
      onNotify('Approve a folder first using "Approve Folder".');
      return;
    }
    if (window.mayaDesktop?.isElectron && window.mayaDesktop.organizeApprovedFiles) {
      const res = await window.mayaDesktop.organizeApprovedFiles(approvedFolder, true);
      onNotify(res.message);
    } else {
      onNotify('Approved folder organization runs inside the MAYA Windows Desktop App.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">
            Universal Computer Control & Browser Engine
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Watch MAYA navigate public websites, manage tabs, inspect visible UI elements, and verify actions step by step.
          </p>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-2 shrink-0">
          <span className={capabilities?.playwrightAvailable ? 'text-emerald-400' : 'text-cyan-300'}>
            {capabilities?.playwrightAvailable ? 'Playwright Chromium Active' : 'Safe Page Inspector Mode'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Transparent View</span>
        </div>
      </div>

      {/* Browser Address & Navigation Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleOpenUrl()}
              placeholder="https://runwayml.com or any public website..."
              className="w-full bg-[#050814] border border-slate-800 rounded-lg pl-10 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleOpenUrl()}
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-medium text-sm transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {busy ? 'Opening...' : 'Open Website'}
          </button>
        </div>

        {/* Quick public tool presets */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 mr-1">Quick targets:</span>
          {[
            { label: 'YouTube', url: 'https://www.youtube.com' },
            { label: 'Google', url: 'https://www.google.com' },
            { label: 'Wikipedia AI', url: 'https://en.wikipedia.org/wiki/Artificial_intelligence' },
            { label: 'Runway', url: 'https://runwayml.com' },
            { label: 'Leonardo AI', url: 'https://leonardo.ai' },
            { label: 'Canva', url: 'https://canva.com' },
          ].map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                setUrlInput(preset.url);
                void onNavigate(preset.url);
              }}
              className="px-2.5 py-1 rounded-md border border-slate-800 bg-slate-900/60 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* MAYA Smart Clipboard Buffer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#050814] px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Clipboard className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-slate-400 shrink-0">MAYA Clipboard:</span>
            <span className="text-slate-200 truncate font-mono">
              {browserSession.clipboardText || 'Empty — ask MAYA to copy any text or click Copy on an element'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {browserSession.clipboardText && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(browserSession.clipboardText || '');
                    onNotify('Copied MAYA buffer to PC clipboard.');
                  }}
                  className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  Copy to PC
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onBrowserAction({
                      action: 'paste',
                      text: browserSession.clipboardText,
                    })
                  }
                  disabled={!browserSession.active}
                  className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ClipboardPaste className="w-3 h-3" />
                  Paste Here
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tab Management Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(browserSession.tabs || []).map((tab) => (
            <div
              key={tab.index}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs shrink-0 ${
                tab.active
                  ? 'border-cyan-500/40 bg-cyan-950/30 text-cyan-200'
                  : 'border-slate-800 bg-[#050814] text-slate-400 hover:text-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => void onTabAction({ action: 'switch', tabIndex: tab.index })}
                className="truncate max-w-[140px]"
              >
                {tab.title || `Tab ${tab.index + 1}`}
              </button>
              {(browserSession.tabs || []).length > 1 && (
                <button
                  type="button"
                  aria-label={`Close tab ${tab.index + 1}`}
                  onClick={() => void onTabAction({ action: 'close', tabIndex: tab.index })}
                  className="hover:text-rose-400"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => void onTabAction({ action: 'new' })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#050814] hover:border-cyan-500/40 text-xs text-slate-300 inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Tab
          </button>
        </div>

        {/* Dedicated Live Browser Viewport */}
        <div className="rounded-lg border border-slate-800 bg-[#040712] overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800/80 text-xs text-slate-400 gap-3">
            <span className="truncate font-mono">
              {browserSession.currentUrl || 'No active browser session'}
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-slate-300 tabular-nums">
                {browserSession.detectedElements.length} UI elements
              </span>
              {browserSession.screenshotBase64 && (
                <button
                  type="button"
                  onClick={() => setConfirmSaveSnapshot(true)}
                  className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Save Capture
                </button>
              )}
            </div>
          </div>

          {confirmSaveSnapshot && (
            <div className="px-4 py-2.5 bg-amber-950/30 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs">
              <span className="text-amber-100">
                Approve saving current browser capture to <span className="font-mono">maya_workspace/downloads/</span>?
              </span>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmSaveSnapshot(false)}
                  className="px-2.5 py-1 rounded border border-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveSnapshot()}
                  className="px-2.5 py-1 rounded bg-cyan-500 text-slate-950 font-medium"
                >
                  Approve Save
                </button>
              </div>
            </div>
          )}

          <div className="relative aspect-video w-full bg-[#050814] flex items-center justify-center overflow-hidden">
            {browserSession.screenshotBase64 ? (
              <img
                src={browserSession.screenshotBase64}
                alt={browserSession.pageTitle || 'Browser Viewport'}
                referrerPolicy="no-referrer"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.round(((e.clientX - rect.left) / rect.width) * 1280);
                  const y = Math.round(((e.clientY - rect.top) / rect.height) * 720);
                  void onBrowserAction({ action: 'click', x, y });
                }}
                className="w-full h-full object-contain cursor-crosshair"
              />
            ) : (
              <div className="text-center px-6 max-w-md">
                <Monitor className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-300 font-medium">
                  Dedicated MAYA Browser Viewport
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Enter any public URL above or ask MAYA by voice to open a website. Every click, scroll, tab switch, and inspection happens visibly right here.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Autonomous Computer-Use Instruction Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
          <div className="lg:col-span-8 flex flex-wrap gap-2">
            <input
              type="text"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="e.g. Copy first paragraph and paste on Google..."
              className="flex-1 min-w-[200px] bg-[#050814] border border-slate-800 rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/60"
            />
            <button
              type="button"
              onClick={() => void handleAutoStep()}
              disabled={busy || !browserSession.active}
              className="px-3.5 py-2 rounded-lg border border-violet-500/40 bg-violet-950/40 hover:bg-violet-900/50 text-violet-200 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Next Step
            </button>
            <button
              type="button"
              onClick={() => void handleFullAutoGoal()}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              Run Full Auto Task
            </button>
          </div>
          <div className="lg:col-span-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onBrowserAction({ action: 'scroll', scrollDeltaY: 420 })}
              disabled={!browserSession.active}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-800 bg-slate-900/70 hover:border-slate-700 text-xs text-slate-200 inline-flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
            >
              <ScrollText className="w-3.5 h-3.5" />
              Scroll Down
            </button>
            <button
              type="button"
              onClick={() => void onBrowserAction({ action: 'screenshot' })}
              disabled={!browserSession.active}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-800 bg-slate-900/70 hover:border-slate-700 text-xs text-slate-200 inline-flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Verify Screen
            </button>
          </div>
        </div>

        {/* Manual type input + Approved file upload */}
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={typeText}
            onChange={(e) => setTypeText(e.target.value)}
            placeholder="Type text into focused field..."
            className="flex-1 min-w-[200px] bg-[#050814] border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
          />
          <button
            type="button"
            onClick={() => {
              if (typeText.trim()) {
                void onBrowserAction({ action: 'type', text: typeText });
                setTypeText('');
              }
            }}
            disabled={!browserSession.active || !typeText.trim()}
            className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Send Keystrokes
          </button>
          <button
            type="button"
            onClick={() => webUploadInputRef.current?.click()}
            disabled={!browserSession.active || busy}
            className="px-3.5 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload File to Page
          </button>
          <input
            ref={webUploadInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleStageWebUpload(file);
              e.target.value = '';
            }}
          />
        </div>

        {pendingWebUpload && (
          <div className="px-4 py-2.5 bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-center justify-between gap-3 text-xs">
            <span className="text-amber-100">
              Approve uploading <span className="font-mono">{pendingWebUpload.fileName}</span> into the active website?
            </span>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingWebUpload(null)}
                className="px-2.5 py-1 rounded border border-slate-700 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmWebUpload()}
                className="px-2.5 py-1 rounded bg-cyan-500 text-slate-950 font-medium"
              >
                Approve Upload
              </button>
            </div>
          </div>
        )}

        {lastActionNote && (
          <div className="text-xs text-cyan-200 bg-cyan-950/30 border border-cyan-500/20 rounded-lg px-3.5 py-2.5">
            {lastActionNote}
          </div>
        )}

        {/* Detected interactive elements table */}
        {browserSession.detectedElements.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80">
            <h3 className="text-xs font-medium text-slate-400 mb-2">
              Detected Interactive Elements (click any row to target)
            </h3>
            <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/60 border border-slate-800/80 rounded-lg">
              {browserSession.detectedElements.map((el) => (
                <div
                  key={el.index}
                  className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-900/70 transition-colors text-xs"
                >
                  <button
                    type="button"
                    onClick={() => void onBrowserAction({ action: 'click', x: el.x, y: el.y })}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <span className="font-mono text-cyan-400 shrink-0">[{el.index}]</span>
                    <span className="font-mono text-slate-500 uppercase shrink-0">{el.tag}</span>
                    <span className="text-slate-200 truncate">{el.text}</span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void onBrowserAction({
                          action: 'copy',
                          elementIndex: el.index,
                          text: el.text,
                        })
                      }
                      title="Copy element text to MAYA clipboard"
                      className="px-2 py-0.5 rounded border border-slate-700 text-[11px] text-slate-300 hover:text-cyan-300 inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                    <span className="font-mono text-slate-500 tabular-nums inline-flex items-center gap-1">
                      <MousePointerClick className="w-3 h-3" />
                      {el.x}, {el.y}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* AI Screen Reader + Windows Desktop Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Eye className="w-4 h-4 text-cyan-400" />
              AI Screen Reader
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Share a window or upload a screenshot — MAYA explains what is on your screen in simple Hindi/Hinglish.
            </p>
          </div>

          <input
            type="text"
            value={screenQuestion}
            onChange={(e) => setScreenQuestion(e.target.value)}
            className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/50"
          />

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void handleCaptureScreen()}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              Capture & Explain Screen
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-600 text-slate-200 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Screenshot
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUploadScreenshot(file);
              }}
            />
          </div>

          {screenPreview && (
            <img
              src={screenPreview}
              alt="Captured screen preview"
              className="w-full max-h-44 object-contain rounded-lg border border-slate-800 bg-[#050814]"
            />
          )}

          {screenAnalysis && (
            <div className="rounded-lg border border-slate-800 bg-[#050814] p-3.5 text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
              {screenAnalysis}
            </div>
          )}
        </div>

        {/* Approved Windows Desktop Actions */}
        <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <Play className="w-4 h-4 text-violet-400" />
                Approved Windows Desktop Actions
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Predefined, allowlisted Windows actions.{' '}
                {capabilities?.windowsDesktopShell
                  ? 'Electron Desktop Bridge Connected.'
                  : 'Active inside the MAYA Windows Desktop App.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handlePickApprovedFolder()}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Approve Folder
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'chrome', label: 'Open Chrome' },
              { id: 'edge', label: 'Open Edge' },
              { id: 'explorer', label: 'Open File Explorer' },
              { id: 'notepad', label: 'Open Notepad' },
              { id: 'vscode', label: 'Open VS Code' },
              { id: 'calculator', label: 'Open Calculator' },
              { id: 'paint', label: 'Open Paint' },
              { id: 'workspace', label: 'Open MAYA Workspace' },
            ].map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => void handleDesktopAppLaunch(app.id, app.label)}
                className="px-3.5 py-2.5 rounded-lg border border-slate-800 bg-[#050814] hover:border-violet-500/40 text-left text-xs text-slate-200 transition-colors"
              >
                {app.label}
              </button>
            ))}
          </div>

          {/* Window switcher & Approved folder organizer */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={windowHint}
                onChange={(e) => setWindowHint(e.target.value)}
                placeholder="Window title to focus (e.g., Chrome, Premiere)..."
                className="flex-1 bg-[#050814] border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-400/50"
              />
              <button
                type="button"
                onClick={() => void handleSwitchWindow()}
                className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Switch Window
              </button>
            </div>

            {approvedFolder && (
              <div className="flex items-center justify-between gap-2 text-xs bg-[#050814] border border-slate-800 rounded-lg px-3 py-2">
                <span className="truncate text-slate-300 font-mono">{approvedFolder}</span>
                <button
                  type="button"
                  onClick={() => setConfirmOrganizeFolder(true)}
                  className="text-violet-300 hover:underline shrink-0"
                >
                  Organize Files
                </button>
              </div>
            )}

            {confirmOrganizeFolder && (
              <div className="px-3 py-2 bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-100">
                  Sort files into Images/Videos/Audio/Documents?
                </span>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmOrganizeFolder(false)}
                    className="px-2 py-1 rounded border border-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOrganizeApprovedFolder()}
                    className="px-2 py-1 rounded bg-cyan-500 text-slate-950 font-medium"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
