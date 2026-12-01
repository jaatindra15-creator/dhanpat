export type LanguageMode = 'hinglish' | 'hindi' | 'english';
export type FemaleVoiceName = 'Kore' | 'Zephyr';

export type NavSection =
  | 'home'
  | 'talk'
  | 'computer'
  | 'video'
  | 'tasks'
  | 'prompt-studio'
  | 'research'
  | 'files'
  | 'projects'
  | 'history'
  | 'settings';

export type StepEngine = 'browser' | 'desktop' | 'gemini' | 'research' | 'file';

export interface TaskStep {
  id: string;
  title: string;
  detail: string;
  engine: StepEngine;
  risk: 'safe' | 'approval_required';
  status:
    | 'pending'
    | 'running'
    | 'paused'
    | 'awaiting_approval'
    | 'completed'
    | 'skipped'
    | 'failed';
  verificationNote?: string;
  actionPayload?: Record<string, string>;
}

export interface ExecutionPlan {
  id: string;
  goal: string;
  summaryHindi: string;
  status:
    | 'planned'
    | 'running'
    | 'paused'
    | 'awaiting_approval'
    | 'completed'
    | 'stopped'
    | 'failed';
  progress: number;
  steps: TaskStep[];
  createdAt: string;
  updatedAt: string;
}

export interface ComputerActionLog {
  id: string;
  timestamp: string;
  type:
    | 'navigate'
    | 'click'
    | 'type'
    | 'scroll'
    | 'screenshot'
    | 'inspect'
    | 'verify'
    | 'approval'
    | 'stop'
    | 'desktop';
  target: string;
  detail: string;
  status: 'ok' | 'warning' | 'blocked' | 'stopped';
}

export interface DetectedUiElement {
  index: number;
  tag: string;
  text: string;
  role: string;
  x: number;
  y: number;
}

export interface BrowserTabInfo {
  index: number;
  title: string;
  url: string;
  active: boolean;
}

export interface BrowserSessionState {
  active: boolean;
  engineMode: 'playwright' | 'inspector';
  currentUrl: string;
  pageTitle: string;
  screenshotBase64: string | null;
  detectedElements: DetectedUiElement[];
  tabs: BrowserTabInfo[];
  clipboardText?: string;
  visibleTextSnippet?: string;
  statusText: string;
  isStopped: boolean;
}

export interface VideoScene {
  sceneNumber: number;
  title: string;
  durationSec: number;
  visualSummary: string;
  imagePrompt: string;
  videoMotionPrompt: string;
  narratorVoiceover: string;
  characterDialogue: string;
  cameraMovement: string;
  transition: string;
  musicCue: string;
  subtitleText: string;
  voiceoverAudioBase64?: string;
  dialogueAudioBase64?: string;
  generatedImageUrl?: string;
  generatedVideoUrl?: string;
}

export interface VideoProject {
  id: string;
  title: string;
  style: string;
  format: '9:16' | '16:9' | '1:1';
  platform: 'YouTube Shorts' | 'Instagram Reels' | 'YouTube Video';
  resolution: '720p' | '1080p' | '4K';
  storyline: string;
  characterBible: Array<{
    name: string;
    appearance: string;
    wardrobe: string;
    personality: string;
  }>;
  locationBible: Array<{
    name: string;
    lighting: string;
    atmosphere: string;
  }>;
  scenes: VideoScene[];
  backgroundMusicUrl?: string;
  targetWebsite?: string;
  createdAt: string;
}

export interface MayaMemory {
  preferredLanguage: LanguageMode;
  preferredVoice: FemaleVoiceName;
  voiceSpeed: number;
  videoStyle: string;
  videoFormat: '9:16' | '16:9' | '1:1';
  frequentlyUsedWebsites: string[];
  favoritePromptFormats: string[];
  userName: string;
  customNotes: string[];
}

export interface CapabilityStatus {
  geminiApiConfigured: boolean;
  liveVoiceReady: boolean;
  playwrightAvailable: boolean;
  playwrightReason: string;
  windowsDesktopShell: boolean;
  screenCaptureApi: boolean;
  workspacePath: string;
}

export interface ApprovalRequest {
  id: string;
  actionType:
    | 'delete_file'
    | 'overwrite_file'
    | 'upload_file'
    | 'submit_form'
    | 'send_message'
    | 'payment_blocked';
  title: string;
  description: string;
  target: string;
  planId?: string;
  stepId?: string;
  createdAt: string;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'maya';
  text: string;
  timestamp: string;
  source: 'voice' | 'text' | 'system';
  audioBase64?: string;
}

export interface ResearchReport {
  id: string;
  url: string;
  query: string;
  summary: string;
  creativeTechniques: string[];
  originalPrompts: string[];
  sources: Array<{ title: string; uri: string }>;
  createdAt: string;
}

export interface ScheduledTaskItem {
  id: string;
  title: string;
  command: string;
  scheduleTime: string;
  recurrence: 'once' | 'daily' | 'weekly';
  enabled: boolean;
  lastRun?: string;
}

export interface WorkspaceFileEntry {
  name: string;
  relativePath: string;
  isDirectory: boolean;
  sizeBytes: number;
  updatedAt: string;
}
