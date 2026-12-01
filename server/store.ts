import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  ComputerActionLog,
  ExecutionPlan,
  MayaMemory,
  ResearchReport,
  ScheduledTaskItem,
  VideoProject,
} from '../src/types/maya.ts';

export interface MayaPersistedStore {
  memory: MayaMemory;
  projects: VideoProject[];
  plans: ExecutionPlan[];
  logs: ComputerActionLog[];
  researchReports: ResearchReport[];
  scheduledTasks: ScheduledTaskItem[];
  savedPrompts: Array<{
    id: string;
    title: string;
    category: string;
    prompt: string;
    createdAt: string;
  }>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'maya_store.json');
export const WORKSPACE_DIR = path.resolve(process.cwd(), 'maya_workspace');

const DEFAULT_STORE: MayaPersistedStore = {
  memory: {
    preferredLanguage: 'hinglish',
    preferredVoice: 'Kore',
    voiceSpeed: 1.0,
    videoStyle: 'Korean Drama Emotional Cinematic',
    videoFormat: '9:16',
    frequentlyUsedWebsites: [
      'https://en.wikipedia.org',
      'https://runwayml.com',
      'https://leonardo.ai',
      'https://canva.com',
    ],
    favoritePromptFormats: [
      'Cinematic 35mm Film Still — Character + Lighting + Lens + Emotion',
      'Image-to-Video Camera Motion — Dolly + Ambient Physics + Mood',
    ],
    userName: 'Friend',
    customNotes: [
      'Prefers simple Hindi/Hinglish explanations with clear next steps',
      'Likes 9:16 vertical format for YouTube Shorts & Reels',
    ],
  },
  projects: [
    {
      id: 'proj-kdrama-sample',
      title: 'Monsoon Letter in Seoul',
      style: 'Korean Drama Emotional Cinematic',
      format: '9:16',
      platform: 'YouTube Shorts',
      resolution: '1080p',
      storyline:
        'A quiet architect waits beneath a rain-drenched convenience store awning in Seoul, holding an unsent handwritten letter until footsteps echo across the wet cobblestones.',
      characterBible: [
        {
          name: 'Seo-yeon',
          appearance: 'Mid-20s Korean woman, dark hair loosely tied back, expressive warm eyes',
          wardrobe: 'Olive trench coat over cream knit sweater, carrying a clear umbrella',
          personality: 'Gentle, nostalgic, quietly resilient',
        },
        {
          name: 'Min-ho',
          appearance: 'Late-20s Korean man, rain-damp dark hair, subtle tired smile',
          wardrobe: 'Charcoal wool overcoat, leather messenger bag',
          personality: 'Earnest, thoughtful, hesitant at first',
        },
      ],
      locationBible: [
        {
          name: 'Twilight Seoul Alleyway',
          lighting: 'Warm amber paper-lantern glow contrasting cool twilight blue rain',
          atmosphere: 'Wet reflective cobblestones, soft rising mist, quiet evening calm',
        },
      ],
      scenes: [
        {
          sceneNumber: 1,
          title: 'The Rain Begins',
          durationSec: 6,
          visualSummary: 'Seo-yeon steps under the warm lantern glow holding a clear umbrella.',
          imagePrompt:
            'Cinematic 35mm film still of Seo-yeon, mid-20s Korean woman in olive trench coat and cream sweater holding a clear umbrella in a rain-slicked Seoul alley at twilight, warm amber streetlamp reflections on wet cobblestones, shallow depth of field, emotional K-drama grading',
          videoMotionPrompt:
            'Slow cinematic push-in towards Seo-yeon as soft raindrops streak across the clear umbrella, gentle coat fabric movement, warm lantern bokeh shimmering on wet ground',
          narratorVoiceover:
            'Kabhi kabhi ek adhoora khat, poori kahani se zyada gehra hota hai...',
          characterDialogue: 'Seo-yeon (softly): "Kya tum ab bhi usi mod par miloge?"',
          cameraMovement: 'Slow 24fps dolly-in, eye-level medium close-up',
          transition: 'Soft rain-blur cross-dissolve (0.6s)',
          musicCue: 'Solo felt piano in D minor, gentle vinyl rain texture',
          subtitleText: 'Kabhi kabhi ek adhoora khat, poori kahani se zyada gehra hota hai.',
        },
        {
          sceneNumber: 2,
          title: 'Footsteps Across Cobblestones',
          durationSec: 6,
          visualSummary: 'Min-ho appears at the far end of the alley as neon and amber reflections ripple.',
          imagePrompt:
            'Cinematic 35mm wide-angle film still of Min-ho, late-20s Korean man in charcoal overcoat walking through twilight rain in the same Seoul cobblestone alley, warm golden doorway light, atmospheric mist, emotional K-drama tone',
          videoMotionPrompt:
            'Smooth lateral tracking shot as Min-ho walks forward, puddles rippling around footsteps, gentle handheld breath motion',
          narratorVoiceover:
            'Aur jab intezar khatam hota hai, toh waqt ek pal ke liye tham jaata hai.',
          characterDialogue: 'Min-ho: "Main der se aaya... par aa gaya."',
          cameraMovement: 'Low-angle tracking shot slowly tilting up',
          transition: 'L-cut audio bridge into warm close-up',
          musicCue: 'Warm cello swell joins felt piano',
          subtitleText: 'Aur jab intezar khatam hota hai, toh waqt ek pal ke liye tham jaata hai.',
        },
      ],
      targetWebsite: 'https://runwayml.com',
      createdAt: '2026-11-15T01:00:00.000Z',
    },
  ],
  plans: [],
  logs: [
    {
      id: 'log-init-1',
      timestamp: new Date().toISOString(),
      type: 'verify',
      target: 'MAYA Core',
      detail: 'Initialized local preference memory and safe workspace directory',
      status: 'ok',
    },
  ],
  researchReports: [],
  scheduledTasks: [
    {
      id: 'sched-morning-brief',
      title: 'Daily Project Workspace Check',
      command: 'Check maya_workspace folder for new scripts and summarize pending tasks',
      scheduleTime: '09:00',
      recurrence: 'daily',
      enabled: false,
    },
  ],
  savedPrompts: [
    {
      id: 'prompt-kdrama-still',
      title: 'K-Drama Rainy Twilight Still',
      category: 'Image Prompt',
      prompt:
        '35mm cinematic film frame, rainy Seoul cobblestone street at twilight, warm amber lantern glow vs cool indigo sky, shallow depth of field, authentic emotion, subtle film grain',
      createdAt: '2026-11-15T01:00:00.000Z',
    },
    {
      id: 'prompt-yt-thumb',
      title: 'High-Contrast Tech Tutorial Thumbnail',
      category: 'YouTube Thumbnail',
      prompt:
        'Clean studio editorial composition, dramatic rim lighting, expressive reaction subject on left third, luminous holographic UI elements on right, deep midnight background, sharp focal clarity',
      createdAt: '2026-11-15T01:00:00.000Z',
    },
  ],
};

let storeCache: MayaPersistedStore | null = null;

async function ensureDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(WORKSPACE_DIR, { recursive: true });
  // Ensure sample files exist inside approved workspace so File Assistant is immediately testable
  const readmePath = path.join(WORKSPACE_DIR, 'README_MAYA_WORKSPACE.txt');
  try {
    await fs.access(readmePath);
  } catch {
    await fs.writeFile(
      readmePath,
      'MAYA AI Approved Workspace\n\nThis folder is the safe sandbox where MAYA AI can search, read, organize, and export your video projects, scripts, and SRT subtitles.\n',
      'utf8'
    );
    await fs.mkdir(path.join(WORKSPACE_DIR, 'scripts'), { recursive: true });
    await fs.writeFile(
      path.join(WORKSPACE_DIR, 'scripts', 'kdrama_monsoon_outline.md'),
      '# Monsoon Letter in Seoul\n\nFormat: 9:16 YouTube Shorts\nLanguage: Hinglish Voiceover\nScenes: 2 core scenes + intro hook.\n',
      'utf8'
    );
  }
}

export async function loadStore(): Promise<MayaPersistedStore> {
  if (storeCache) return storeCache;
  await ensureDirs();
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf8');
    storeCache = { ...DEFAULT_STORE, ...JSON.parse(raw) };
  } catch {
    storeCache = structuredClone(DEFAULT_STORE);
    await fs.writeFile(STORE_FILE, JSON.stringify(storeCache, null, 2), 'utf8');
  }
  return storeCache!;
}

export async function saveStore(store: MayaPersistedStore): Promise<void> {
  await ensureDirs();
  storeCache = store;
  await fs.writeFile(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

export async function appendLog(entry: Omit<ComputerActionLog, 'id' | 'timestamp'>): Promise<ComputerActionLog> {
  const store = await loadStore();
  const item: ComputerActionLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  store.logs = [item, ...store.logs].slice(0, 120);
  await saveStore(store);
  return item;
}
