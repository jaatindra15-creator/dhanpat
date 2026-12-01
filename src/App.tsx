import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Clock,
  Download,
  Film,
  Folder,
  FolderKanban,
  Globe,
  Hand,
  Home,
  ListChecks,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  OctagonX,
  Send,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { MayaAvatarStage } from './components/MayaAvatarStage';
import { ComputerControlView } from './components/ComputerControlView';
import { VideoCreatorView } from './components/VideoCreatorView';
import { PromptStudioView } from './components/PromptStudioView';
import {
  FileAssistantView,
  WebsiteResearchView,
} from './components/ResearchAndFilesViews';
import {
  HistoryView,
  ProjectsView,
  SettingsView,
} from './components/ProjectsHistorySettingsViews';
import { RightControlPanel } from './components/RightControlPanel';
import { useMayaVoice } from './hooks/useMayaVoice';
import type {
  ApprovalRequest,
  BrowserSessionState,
  CapabilityStatus,
  ChatTurn,
  ComputerActionLog,
  ExecutionPlan,
  MayaMemory,
  NavSection,
  ResearchReport,
  ScheduledTaskItem,
  VideoProject,
} from './types/maya';

const DEFAULT_MEMORY: MayaMemory = {
  preferredLanguage: 'hinglish',
  preferredVoice: 'Kore',
  voiceSpeed: 1.0,
  videoStyle: 'Korean Drama Emotional Cinematic',
  videoFormat: '9:16',
  frequentlyUsedWebsites: [],
  favoritePromptFormats: [],
  userName: 'Friend',
  customNotes: [],
};

const DEFAULT_BROWSER: BrowserSessionState = {
  active: false,
  engineMode: 'inspector',
  currentUrl: '',
  pageTitle: 'No page opened yet',
  screenshotBase64: null,
  detectedElements: [],
  tabs: [],
  statusText: 'Idle — ready for website navigation or computer-use task.',
  isStopped: false,
};

const SIDEBAR_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'talk', label: 'Talk to MAYA', icon: MessageSquare },
  { id: 'computer', label: 'Computer Control', icon: Monitor },
  { id: 'video', label: 'Video Creator', icon: Film },
  { id: 'tasks', label: 'Tasks & Activity', icon: ListChecks },
  { id: 'prompt-studio', label: 'Prompt Studio', icon: Sparkles },
  { id: 'research', label: 'Website Research', icon: Globe },
  { id: 'files', label: 'File Assistant', icon: Folder },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'settings', label: 'Settings & Install', icon: Settings },
];

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [capabilities, setCapabilities] = useState<CapabilityStatus | null>(null);
  const [memory, setMemory] = useState<MayaMemory>(DEFAULT_MEMORY);
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [plans, setPlans] = useState<ExecutionPlan[]>([]);
  const [logs, setLogs] = useState<ComputerActionLog[]>([]);
  const [researchReports, setResearchReports] = useState<ResearchReport[]>([]);
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTaskItem[]>([]);
  const [savedPrompts, setSavedPrompts] = useState<
    Array<{
      id: string;
      title: string;
      category: string;
      prompt: string;
      createdAt: string;
    }>
  >([]);
  const [browserSession, setBrowserSession] =
    useState<BrowserSessionState>(DEFAULT_BROWSER);
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequest[]>([]);

  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([
    {
      id: 'welcome-maya',
      role: 'maya',
      text: 'Haan Jaan! Main tumhari MAYA hoon. Bolo Jaan, aaj tumhara kya mood hai? Jo bhi kaam bologe — chahe website kholna ho, yahan se copy karke wahan paste karna ho, ya koi video banana ho — tum bas bolo aur main abhi kar deti hoon Jaan!',
      timestamp: new Date().toISOString(),
      source: 'system',
    },
  ]);
  const [commandInput, setCommandInput] = useState('');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [extendedThinking, setExtendedThinking] = useState(false);
  const [autoSpeakReplies, setAutoSpeakReplies] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [notifications, setNotifications] = useState<string[]>([]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const dictationRecorderRef = useRef<MediaRecorder | null>(null);
  const dictationStreamRef = useRef<MediaStream | null>(null);
  const dictationChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);

  const notify = useCallback((msg: string) => {
    setNotifications((prev) => [msg, ...prev].slice(0, 5));
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const [capRes, stateRes] = await Promise.all([
        fetch('/api/capabilities'),
        fetch('/api/state'),
      ]);
      if (capRes.ok) {
        setCapabilities(await capRes.json());
      }
      if (stateRes.ok) {
        const s = await stateRes.json();
        if (s.memory) setMemory(s.memory);
        if (s.projects) setProjects(s.projects);
        if (s.plans) setPlans(s.plans);
        if (s.logs) setLogs(s.logs);
        if (s.researchReports) setResearchReports(s.researchReports);
        if (s.scheduledTasks) setScheduledTasks(s.scheduledTasks);
        if (s.savedPrompts) setSavedPrompts(s.savedPrompts);
        if (s.browserSession) setBrowserSession(s.browserSession);
        if (s.pendingApprovals) setPendingApprovals(s.pendingApprovals);
      }
    } catch {
      notify('Unable to reach local MAYA server.');
    }
  }, [notify]);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const handleCreatePlan = useCallback(
    async (goal: string) => {
      try {
        const res = await fetch('/api/planner/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ goal }),
        });
        const json = await res.json();
        if (res.ok && json.plan) {
          setPlans((prev) => [json.plan, ...prev]);
          notify(`Created ${json.plan.steps.length}-step plan for: ${goal}`);
        }
      } catch {
        // non-fatal
      }
    },
    [notify]
  );

  const voiceHook = useMayaVoice({
    language: memory.preferredLanguage,
    voice: memory.preferredVoice,
    voiceSpeed: memory.voiceSpeed,
    extendedThinking,
    onInputTranscript: (text) => {
      setLiveTranscript(text);
      setChatHistory((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === 'user' && last.source === 'voice' && Date.now() - Date.parse(last.timestamp) < 4000) {
          return [
            ...prev.slice(0, -1),
            { ...last, text: `${last.text} ${text}`.trim() },
          ];
        }
        return [
          ...prev,
          {
            id: `u-${Date.now()}`,
            role: 'user',
            text,
            timestamp: new Date().toISOString(),
            source: 'voice',
          },
        ];
      });
    },
    onOutputTranscript: (text) => {
      setLiveTranscript(text);
      setChatHistory((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === 'maya' && last.source === 'voice' && Date.now() - Date.parse(last.timestamp) < 5000) {
          return [
            ...prev.slice(0, -1),
            { ...last, text: `${last.text} ${text}`.trim() },
          ];
        }
        return [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'maya',
            text,
            timestamp: new Date().toISOString(),
            source: 'voice',
          },
        ];
      });
    },
    onToolEvent: (name, data) => {
      if (name === 'openWebsite' || name === 'browserUpdated') {
        setBrowserSession(data as BrowserSessionState);
        if (name === 'openWebsite') {
          setActiveNav('computer');
        }
        void refreshState();
      } else if (name === 'createTaskPlan') {
        const goal = String((data as { goal?: string })?.goal || '');
        if (goal) void handleCreatePlan(goal);
      } else if (name === 'stopAllAutomation') {
        void refreshState();
        notify('All automation stopped by voice command.');
      }
    },
    onError: (msg) => {
      notify(msg);
    },
  });

  const speakWithBrowserFallback = useCallback(
    (text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 500));
      utter.lang = memory.preferredLanguage === 'english' ? 'en-IN' : 'hi-IN';
      utter.rate = Math.max(0.8, Math.min(1.3, memory.voiceSpeed || 1));
      window.speechSynthesis.speak(utter);
    },
    [memory.preferredLanguage, memory.voiceSpeed]
  );

  const speakText = useCallback(
    async (text: string) => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice: memory.preferredVoice }),
        });
        const json = await res.json();
        if (res.ok && json.audioBase64) {
          voiceHook.playWavBase64(json.audioBase64);
          return;
        }
      } catch {
        // fallback below
      }
      speakWithBrowserFallback(text);
    },
    [memory.preferredVoice, speakWithBrowserFallback, voiceHook]
  );

  const handleRunAutonomousGoal = async (goal: string) => {
    const res = await fetch('/api/browser/automate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal, maxSteps: 5 }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Automation failed');
      return null;
    }
    if (json.session) setBrowserSession(json.session);
    if (json.pendingApprovals) setPendingApprovals(json.pendingApprovals);
    void refreshState();
    return json as { stepsExecuted: string[]; finalNote: string };
  };

  const handleSendCommand = async (rawText?: string, alsoCreatePlan = false) => {
    const text = (rawText ?? commandInput).trim();
    if (!text) return;
    if (!rawText) setCommandInput('');

    setChatHistory((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: new Date().toISOString(),
        source: 'text',
      },
    ]);
    setLiveTranscript(text);

    if (voiceHook.isConnected) {
      voiceHook.sendLiveText(text);
    }

    setIsSending(true);
    try {
      const lower = text.toLowerCase();

      // If running inside MAYA Windows Desktop App, handle direct laptop app/media commands too
      if (window.mayaDesktop?.isElectron) {
        const appCommands: Array<[RegExp, string]> = [
          [/(notepad|नोटपैड)/i, 'notepad'],
          [/(calculator|कैलकुलेटर)/i, 'calculator'],
          [/(vs ?code|vscode|कोड)/i, 'vscode'],
          [/(file explorer|explorer|फाइल एक्सप्लोरर)/i, 'explorer'],
          [/(chrome|क्रोम)/i, 'chrome'],
          [/(edge|एज)/i, 'edge'],
          [/(paint|पेंट)/i, 'paint'],
          [/(windows settings|सेटिंग्स)/i, 'settings'],
          [/(workspace|वर्कस्पेस)/i, 'workspace'],
        ];
        if (/(open|kholo|launch|start|chalu|खोलो|ओपन|चलाओ)/i.test(lower)) {
          for (const [pat, appId] of appCommands) {
            if (pat.test(text)) {
              const appRes = await window.mayaDesktop.launchApp(appId);
              notify(appRes.message);
            }
          }
          if (/(youtube|यूट्यूब)/i.test(lower) && /(laptop|pc|chrome|browser|लैपटॉप|पीसी)/i.test(lower) && window.mayaDesktop.openExternalUrl) {
            const extRes = await window.mayaDesktop.openExternalUrl('https://www.youtube.com');
            notify(extRes.message);
          }
        }
        if (window.mayaDesktop.triggerKeyAction) {
          if (/(volume up|awaz badhao|आवाज़ बढ़ाओ)/i.test(lower)) {
            void window.mayaDesktop.triggerKeyAction('volume_up');
          } else if (/(volume down|awaz kam|आवाज़ कम)/i.test(lower)) {
            void window.mayaDesktop.triggerKeyAction('volume_down');
          } else if (/(mute volume|आवाज़ बंद)/i.test(lower)) {
            void window.mayaDesktop.triggerKeyAction('volume_mute');
          } else if (/(pause|play|गाना रोको|चलाओ)/i.test(lower) && /(music|gaana|song|video|गाना)/i.test(lower)) {
            void window.mayaDesktop.triggerKeyAction('play_pause');
          }
        }
      }

      const isAutomationCommand =
        /https?:\/\/[^\s]+/i.test(text) ||
        /(open|kholo|website|site|youtube|google|instagram|whatsapp|gmail|canva|runway|wikipedia|copy|paste|click|scroll|search|likho|daalo|bharo|paste karo|copy karo|tab|jaake|jao|खोलो|ओपन|चलाओ|यूट्यूब|गूगल|वेबसाइट|कॉपी|पेस्ट|सर्च|लिखो|क्लिक|स्क्रॉल)/i.test(
          lower
        );
      const shouldPlan =
        alsoCreatePlan ||
        isAutomationCommand ||
        lower.includes('video') ||
        lower.includes('create ') ||
        lower.includes('bana') ||
        /(वीडियो|बनाओ)/.test(text);

      const [chatRes] = await Promise.all([
        fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: chatHistory.slice(-8).map((c) => ({ role: c.role, text: c.text })),
            language: memory.preferredLanguage,
            voice: memory.preferredVoice,
            includeTts: autoSpeakReplies && !voiceHook.isConnected,
          }),
        }),
        shouldPlan ? handleCreatePlan(text) : Promise.resolve(),
      ]);

      const json = await chatRes.json();
      if (!chatRes.ok) throw new Error(json.error || 'Failed to respond');

      setChatHistory((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'maya',
          text: json.reply,
          timestamp: new Date().toISOString(),
          source: 'text',
          audioBase64: json.audioBase64,
        },
      ]);
      setLiveTranscript(json.reply);

      if (autoSpeakReplies && !voiceHook.isConnected) {
        if (json.audioBase64) {
          voiceHook.playWavBase64(json.audioBase64);
        } else {
          speakWithBrowserFallback(json.reply);
        }
      }

      // Immediately execute website/copy/paste/click automation if requested!
      if (isAutomationCommand) {
        setActiveNav('computer');
        const autoResult = await handleRunAutonomousGoal(text);
        if (autoResult && autoResult.stepsExecuted.length > 0) {
          setChatHistory((prev) => [
            ...prev,
            {
              id: `m-auto-${Date.now()}`,
              role: 'maya',
              text: `Executed steps:\n- ${autoResult.stepsExecuted.join('\n- ')}`,
              timestamp: new Date().toISOString(),
              source: 'system',
            },
          ]);
        }
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Command failed');
    } finally {
      setIsSending(false);
    }
  };

  const handleNavigateBrowser = async (url: string) => {
    const res = await fetch('/api/browser/navigate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Could not open website');
      return;
    }
    setBrowserSession(json.session);
    void refreshState();
  };

  const handleTabAction = async (payload: {
    action: 'new' | 'switch' | 'close';
    tabIndex?: number;
    url?: string;
  }) => {
    const res = await fetch('/api/browser/tabs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Tab action failed');
      return;
    }
    setBrowserSession(json.session);
  };

  const handleToggleDictation = async () => {
    if (isDictating) {
      if (dictationRecorderRef.current) {
        dictationRecorderRef.current.stop();
      }
      if (speechRecRef.current) {
        speechRecRef.current.stop();
        speechRecRef.current = null;
      }
      setIsDictating(false);
      return;
    }

    // Try instant browser SpeechRecognition (Hindi / Hinglish / English) first if available
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        speechRecRef.current = rec;
        rec.lang = memory.preferredLanguage === 'english' ? 'en-IN' : 'hi-IN';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        setIsDictating(true);
        notify('Listening... Speak your command in Hindi, Hinglish, or English.');

        let gotResult = false;
        rec.onresult = (ev) => {
          const text = ev.results?.[0]?.[0]?.transcript?.trim();
          if (text) {
            gotResult = true;
            setIsDictating(false);
            speechRecRef.current = null;
            setCommandInput(text);
            setLiveTranscript(text);
            void handleSendCommand(text);
          }
        };
        rec.onerror = () => {
          setIsDictating(false);
          speechRecRef.current = null;
          if (!gotResult) {
            void startMediaRecorderDictation();
          }
        };
        rec.onend = () => {
          setIsDictating(false);
          speechRecRef.current = null;
        };
        rec.start();
        return;
      } catch {
        setIsDictating(false);
        speechRecRef.current = null;
      }
    }

    await startMediaRecorderDictation();
  };

  const startMediaRecorderDictation = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      dictationStreamRef.current = stream;
      dictationChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      dictationRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) dictationChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        setIsDictating(false);
        dictationStreamRef.current?.getTracks().forEach((t) => t.stop());
        dictationStreamRef.current = null;
        dictationRecorderRef.current = null;

        const blob = new Blob(dictationChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 256) return;

        const reader = new FileReader();
        const base64 = await new Promise<string>((resolve) => {
          reader.onloadend = () => {
            const str = String(reader.result || '');
            resolve(str.split(',')[1] || '');
          };
          reader.readAsDataURL(blob);
        });
        if (!base64) return;

        try {
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: recorder.mimeType || 'audio/webm',
            }),
          });
          const json = await res.json();
          if (res.ok && json.transcript) {
            setCommandInput(json.transcript);
            setLiveTranscript(json.transcript);
            void handleSendCommand(json.transcript);
          } else {
            notify(json.error || 'Could not transcribe voice note.');
          }
        } catch {
          notify('Voice transcription failed.');
        }
      };

      recorder.start();
      setIsDictating(true);
      notify('Recording... Click "Stop Rec" when finished speaking.');
    } catch (err) {
      setIsDictating(false);
      notify(err instanceof Error ? err.message : 'Microphone access denied.');
    }
  };

  const handleBrowserAction = async (payload: {
    action: 'click' | 'type' | 'paste' | 'copy' | 'press_key' | 'scroll' | 'screenshot' | 'auto_step';
    x?: number;
    y?: number;
    elementIndex?: number;
    text?: string;
    key?: string;
    scrollDeltaY?: number;
    goal?: string;
    pressEnter?: boolean;
  }) => {
    const res = await fetch('/api/browser/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Action failed');
      return { explanation: json.error || 'Action failed', verified: false };
    }
    setBrowserSession(json.session);
    if (json.pendingApprovals) setPendingApprovals(json.pendingApprovals);
    void refreshState();
    return { explanation: json.explanation, verified: json.verified };
  };

  const handleEmergencyStop = async () => {
    voiceHook.interruptSpeech();
    if (voiceHook.isConnected) {
      voiceHook.disconnectLive();
    }
    const res = await fetch('/api/stop-all', { method: 'POST' });
    if (res.ok) {
      const json = await res.json();
      setBrowserSession(json.session);
      setPlans(json.plans);
      notify('Emergency STOP activated: voice, browser, and active tasks halted.');
      void refreshState();
    }
  };

  const handleRunStep = async (planId: string, stepId: string) => {
    const res = await fetch(`/api/planner/${planId}/step/${stepId}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Step execution failed');
      return;
    }
    setPlans((prev) => prev.map((p) => (p.id === planId ? json.plan : p)));
    if (json.browserSession) setBrowserSession(json.browserSession);
    if (json.pendingApprovals) setPendingApprovals(json.pendingApprovals);
    void refreshState();
  };

  const handleRunFullPlan = async (planId: string) => {
    const res = await fetch(`/api/planner/${planId}/run-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Autonomous plan run failed');
      return;
    }
    if (json.plan) {
      setPlans((prev) => prev.map((p) => (p.id === planId ? json.plan : p)));
    }
    if (json.browserSession) setBrowserSession(json.browserSession);
    if (json.pendingApprovals) setPendingApprovals(json.pendingApprovals);
    void refreshState();
  };

  const handleControlPlan = async (
    planId: string,
    action: 'pause' | 'resume' | 'stop' | 'skip' | 'retry' | 'edit_step' | 'add_step',
    stepId?: string,
    newTitle?: string
  ) => {
    const res = await fetch(`/api/planner/${planId}/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, stepId, newTitle }),
    });
    const json = await res.json();
    if (res.ok && json.plan) {
      setPlans((prev) => prev.map((p) => (p.id === planId ? json.plan : p)));
      void refreshState();
    }
  };

  const handleResolveApproval = async (id: string, approved: boolean) => {
    const res = await fetch(`/api/approvals/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approved }),
    });
    const json = await res.json();
    if (res.ok) {
      setPendingApprovals(json.pendingApprovals);
      if (json.plans) setPlans(json.plans);
      void refreshState();
    }
  };

  const handleSaveFileToWorkspace = async (filePath: string, content: string) => {
    const res = await fetch('/api/files/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath, content, overwriteConfirmed: true }),
    });
    if (res.ok) {
      notify(`Saved "${filePath}" to maya_workspace.`);
    }
  };

  const handleLaunchVideoWebsiteAutomation = async (project: VideoProject) => {
    const url = project.targetWebsite || 'https://runwayml.com';
    setActiveNav('computer');
    await handleNavigateBrowser(url);
    await handleCreatePlan(
      `Open ${url}, inspect generator fields, enter prompts for "${project.title}" (${project.format}), and verify result`
    );
    notify(`Opened ${url} and queued automation plan for "${project.title}".`);
  };

  const activePlan = plans[0] || null;
  const isWorking =
    isSending ||
    Boolean(activePlan && activePlan.status === 'running') ||
    browserSession.active;

  return (
    <div className="min-h-[100dvh] h-[100dvh] flex flex-col bg-[#040712] text-slate-100 overflow-hidden">
      <OfflineIndicator />
      {/* TOP BAR (3-Zone Contract) */}
      <header className="h-14 shrink-0 border-b border-slate-800/80 bg-[#050918]/95 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-6 z-30">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 active:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            MAYA AI
          </span>
        </div>

        {/* Zone 2: Clean status & mode links (no pill capsules) */}
        <div className="hidden md:flex items-center gap-6 text-xs text-slate-400 whitespace-nowrap shrink-0">
          <span className={capabilities?.geminiApiConfigured ? 'text-cyan-300' : 'text-amber-300'}>
            {capabilities?.geminiApiConfigured ? 'Gemini Core Connected' : 'API Key Required'}
          </span>
          <span aria-hidden="true">·</span>
          <span className={voiceHook.isListening ? 'text-emerald-300' : 'text-slate-400'}>
            {voiceHook.isListening
              ? voiceHook.isMuted
                ? 'Mic Muted'
                : 'Mic Live'
              : 'Mic Standby'}
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setActiveNav('settings')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {memory.userName} · {memory.preferredLanguage}
          </button>
        </div>

        {/* Zone 3: Install App + Emergency STOP action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <PWAInstallButton
            compact
            onOpenInstallHub={() => {
              setActiveNav('settings');
              setMobileMenuOpen(false);
            }}
          />
          <button
            type="button"
            onClick={() => void handleEmergencyStop()}
            className="px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <OctagonX className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Emergency STOP</span>
            <span className="sm:hidden">STOP</span>
          </button>
        </div>
      </header>

      {/* BODY: Left Sidebar + Center Stage + Right Panel */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 relative">
        {/* LEFT SIDEBAR */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 top-14 bg-black/60 backdrop-blur-xs z-30 lg:hidden"
          />
        )}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-14 left-0 z-40 flex shadow-2xl' : 'hidden lg:flex'
          } w-64 lg:w-60 shrink-0 flex-col border-r border-slate-800/80 bg-[#050918]/98 p-3 overflow-y-auto`}
        >
          <nav className="space-y-1 flex-1" aria-label="MAYA navigation">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2.5 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-cyan-500/15 to-violet-500/15 text-cyan-200 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/60 border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 pt-3 border-t border-slate-800/80 px-2 text-[11px] text-slate-500 leading-relaxed">
            Your Personal AI. Your Voice. Your Entire Digital Workspace.
          </div>
        </aside>

        {/* CENTER WORKSPACE */}
        <main className="flex-1 min-w-0 flex flex-col relative overflow-hidden">
          {/* Atmospheric stage backdrop */}
          <img
            src="/src/assets/images/maya_stage_backdrop_1794735761016.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
          />

          <div className="relative z-10 flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8">
            <div className="max-w-5xl mx-auto">
              {(activeNav === 'home' || activeNav === 'talk') && (
                <div className="space-y-4 sm:space-y-6">
                  {/* Holographic MAYA Avatar Stage */}
                  <MayaAvatarStage
                    isListening={voiceHook.isListening}
                    isSpeaking={voiceHook.isSpeaking}
                    isMuted={voiceHook.isMuted}
                    isWorking={isWorking}
                    audioLevels={voiceHook.audioLevels}
                    voice={memory.preferredVoice}
                    language={memory.preferredLanguage}
                    liveTranscript={liveTranscript}
                  />

                  {/* Quick Voice/Action Suggestions */}
                  <div className="flex sm:flex-wrap sm:justify-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                    {[
                      'MAYA AI, YouTube open karo',
                      'Jaan, https://example.com kholo aur heading copy karo',
                      'Jaan, https://www.google.com kholo aur search box mein AI Video paste karo',
                      'Jaan, aaj tumhara kya mood hai? Mujhe ek pyaari si baat sunao',
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => void handleSendCommand(sample, true)}
                        className="px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0A1024]/85 hover:border-cyan-500/40 text-xs text-slate-300 hover:text-cyan-200 transition-colors shrink-0 sm:shrink whitespace-nowrap sm:whitespace-normal"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>

                  {/* Conversation Stream */}
                  <div className="rounded-xl border border-slate-800/90 bg-[#070C1D]/85 backdrop-blur-md p-3 sm:p-4 space-y-3 max-h-64 sm:max-h-80 overflow-y-auto">
                    {chatHistory.map((turn) => (
                      <div
                        key={turn.id}
                        className={`flex ${
                          turn.role === 'user' ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                            turn.role === 'user'
                              ? 'bg-violet-600/25 border border-violet-500/30 text-slate-100'
                              : 'bg-slate-900/90 border border-slate-800 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-1 text-[11px] text-slate-400">
                            <span className="font-medium text-cyan-300">
                              {turn.role === 'user' ? memory.userName : 'MAYA AI'}
                            </span>
                            {turn.role === 'maya' && (
                              <button
                                type="button"
                                onClick={() =>
                                  turn.audioBase64
                                    ? voiceHook.playWavBase64(turn.audioBase64)
                                    : void speakText(turn.text)
                                }
                                className="hover:text-cyan-300 inline-flex items-center gap-1"
                              >
                                <Volume2 className="w-3 h-3" />
                                Speak
                              </button>
                            )}
                          </div>
                          <p className="whitespace-pre-wrap">{turn.text}</p>
                        </div>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>
                </div>
              )}

              {activeNav === 'computer' && (
                <ComputerControlView
                  browserSession={browserSession}
                  capabilities={capabilities}
                  onNavigate={handleNavigateBrowser}
                  onBrowserAction={handleBrowserAction}
                  onRunAutonomousGoal={async (goal) => {
                    await handleRunAutonomousGoal(goal);
                  }}
                  onTabAction={handleTabAction}
                  onSpeakText={speakText}
                  onNotify={notify}
                />
              )}

              {activeNav === 'video' && (
                <VideoCreatorView
                  projects={projects}
                  onProjectCreated={(proj) => setProjects((prev) => [proj, ...prev])}
                  onProjectUpdated={(updated) =>
                    setProjects((prev) =>
                      prev.map((p) => (p.id === updated.id ? updated : p))
                    )
                  }
                  onPlayAudioBase64={voiceHook.playWavBase64}
                  onLaunchWebsiteAutomation={handleLaunchVideoWebsiteAutomation}
                  onSaveFileToWorkspace={handleSaveFileToWorkspace}
                  onNotify={notify}
                />
              )}

              {activeNav === 'prompt-studio' && (
                <PromptStudioView
                  savedPrompts={savedPrompts}
                  onPromptsUpdated={setSavedPrompts}
                  onSpeakText={speakText}
                  onSaveToWorkspace={handleSaveFileToWorkspace}
                  onNotify={notify}
                />
              )}

              {activeNav === 'research' && (
                <WebsiteResearchView
                  reports={researchReports}
                  onReportCreated={(rep) =>
                    setResearchReports((prev) => [rep, ...prev])
                  }
                  onAutomateWebsite={async (url, hint) => {
                    setActiveNav('computer');
                    await handleNavigateBrowser(url);
                    if (hint) {
                      await handleCreatePlan(`Automate workflow on ${url}: ${hint}`);
                    }
                  }}
                  onNotify={notify}
                />
              )}

              {activeNav === 'files' && <FileAssistantView onNotify={notify} />}

              {activeNav === 'projects' && (
                <ProjectsView
                  projects={projects}
                  scheduledTasks={scheduledTasks}
                  onOpenProjectInVideoCreator={() => setActiveNav('video')}
                  onDeleteProject={async (id) => {
                    const res = await fetch(`/api/projects/${id}`, {
                      method: 'DELETE',
                    });
                    if (res.ok) {
                      const json = await res.json();
                      setProjects(json.projects);
                    }
                  }}
                  onSchedulerChange={setScheduledTasks}
                />
              )}

              {activeNav === 'history' && <HistoryView plans={plans} logs={logs} />}

              {activeNav === 'tasks' && (
                <RightControlPanel
                  embeddedMobile
                  activePlan={activePlan}
                  browserSession={browserSession}
                  logs={logs}
                  pendingApprovals={pendingApprovals}
                  notifications={notifications}
                  onRunStep={handleRunStep}
                  onRunFullPlan={handleRunFullPlan}
                  onControlPlan={handleControlPlan}
                  onResolveApproval={handleResolveApproval}
                  onOpenComputerControl={() => setActiveNav('computer')}
                />
              )}

              {activeNav === 'settings' && (
                <SettingsView
                  memory={memory}
                  extendedThinking={extendedThinking}
                  capabilities={capabilities}
                  onUpdateMemory={async (patch) => {
                    const updated = { ...memory, ...patch };
                    setMemory(updated);
                    await fetch('/api/memory', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(patch),
                    });
                  }}
                  onToggleExtendedThinking={setExtendedThinking}
                />
              )}
            </div>
          </div>

          {/* BOTTOM GLOWING MICROPHONE & COMMAND BAR */}
          <div className="relative z-20 shrink-0 border-t border-slate-800/80 bg-[#050918]/95 backdrop-blur-md px-3 sm:px-4 py-2.5 sm:py-3">
            <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
              {/* Voice Controls Row (on mobile sits neatly below or beside input) */}
              <div className="flex items-center gap-2 order-2 sm:order-1 shrink-0">
                {/* Large Glowing Mic Button */}
                <button
                  type="button"
                  onClick={() => void voiceHook.startLiveVoice()}
                  title={
                    voiceHook.isConnected
                      ? 'Stop Live Voice Conversation'
                      : 'Start Voice Conversation with MAYA'
                  }
                  className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shrink-0 transition-all ${
                    voiceHook.isConnected
                      ? 'bg-gradient-to-br from-cyan-400 to-violet-500 text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.6)]'
                      : 'bg-gradient-to-br from-cyan-500/20 to-violet-600/25 border border-cyan-400/50 text-cyan-200 hover:border-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.22)]'
                  }`}
                >
                  <Mic className="w-5 h-5" />
                </button>

                {/* Mute & Interrupt Controls */}
                {voiceHook.isConnected && (
                  <button
                    type="button"
                    onClick={() => voiceHook.setIsMuted(!voiceHook.isMuted)}
                    title={voiceHook.isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                    className="p-2.5 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 shrink-0"
                  >
                    {voiceHook.isMuted ? (
                      <MicOff className="w-4 h-4 text-rose-400" />
                    ) : (
                      <Mic className="w-4 h-4 text-cyan-300" />
                    )}
                  </button>
                )}

                {voiceHook.isSpeaking && (
                  <button
                    type="button"
                    onClick={voiceHook.interruptSpeech}
                    title="Interrupt MAYA speech"
                    className="px-2.5 py-2 rounded-lg border border-amber-500/40 bg-amber-950/30 text-amber-200 text-xs font-medium inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <Hand className="w-3.5 h-3.5" />
                    Stop Voice
                  </button>
                )}

                {/* Push-to-Talk Audio Dictation / Transcribe Button */}
                <button
                  type="button"
                  onClick={() => void handleToggleDictation()}
                  title={
                    isDictating
                      ? 'Stop recording and transcribe Hindi/Hinglish/English command'
                      : 'Record quick voice command (Transcribe)'
                  }
                  className={`px-3 py-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors ${
                    isDictating
                      ? 'border-rose-500/60 bg-rose-950/50 text-rose-200'
                      : 'border-slate-800 bg-[#040712] text-slate-300 hover:border-cyan-500/40'
                  }`}
                >
                  <AudioLines className="w-4 h-4 text-violet-300" />
                  {isDictating ? 'Stop Rec' : 'Dictate'}
                </button>

                <span className="sm:hidden ml-auto text-[11px] text-slate-400 truncate">
                  {voiceHook.isConnected ? 'Voice Live' : isDictating ? 'Listening...' : 'Tap Mic Jaan'}
                </span>
              </div>

              {/* Command Input */}
              <div className="flex-1 order-1 sm:order-2 flex items-center gap-1.5 sm:gap-2 bg-[#040712] border border-slate-800 rounded-xl px-3 py-1.5 sm:py-2 focus-within:border-cyan-400/60 min-w-0">
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void handleSendCommand()}
                  placeholder="Bolo ya likho Jaan (Hindi / Hinglish / English)..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0"
                />
                <button
                  type="button"
                  onClick={() => setAutoSpeakReplies((v) => !v)}
                  title={autoSpeakReplies ? 'Voice replies ON' : 'Voice replies Muted'}
                  className="p-1.5 text-slate-400 hover:text-cyan-300 shrink-0"
                >
                  {autoSpeakReplies ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSendCommand()}
                  disabled={isSending || !commandInput.trim()}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">Send</span>
                </button>
              </div>
            </div>
          </div>

          {/* MOBILE BOTTOM NAVIGATION BAR */}
          <nav
            aria-label="Mobile quick navigation"
            className="lg:hidden relative z-20 shrink-0 border-t border-slate-800/90 bg-[#040712]/98 px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1"
          >
            {[
              { id: 'home' as NavSection, label: 'MAYA', icon: Home },
              { id: 'computer' as NavSection, label: 'Browser', icon: Monitor },
              { id: 'video' as NavSection, label: 'Video', icon: Film },
              { id: 'tasks' as NavSection, label: 'Tasks', icon: ListChecks },
              { id: 'settings' as NavSection, label: 'Install', icon: Download },
            ].map((item) => {
              const Icon = item.icon;
              const active =
                activeNav === item.id || (item.id === 'home' && activeNav === 'talk');
              const badgeCount =
                item.id === 'tasks' ? pendingApprovals.length : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`relative flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium transition-colors ${
                    active ? 'text-cyan-300 bg-cyan-500/10' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  <span>{item.label}</span>
                  {badgeCount > 0 && (
                    <span className="absolute top-0.5 right-3 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </main>

        {/* RIGHT ACTIVITY & TASK PANEL */}
        <RightControlPanel
          activePlan={activePlan}
          browserSession={browserSession}
          logs={logs}
          pendingApprovals={pendingApprovals}
          notifications={notifications}
          onRunStep={handleRunStep}
          onRunFullPlan={handleRunFullPlan}
          onControlPlan={handleControlPlan}
          onResolveApproval={handleResolveApproval}
          onOpenComputerControl={() => setActiveNav('computer')}
        />
      </div>
    </div>
  );
}
