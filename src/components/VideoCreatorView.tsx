import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Music,
  Play,
  Sparkles,
  Users,
  Video,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { VideoProject, VideoScene } from '../types/maya';

interface VideoCreatorViewProps {
  projects: VideoProject[];
  onProjectCreated: (project: VideoProject) => void;
  onProjectUpdated: (project: VideoProject) => void;
  onPlayAudioBase64: (base64Wav: string) => void;
  onLaunchWebsiteAutomation: (project: VideoProject) => Promise<void>;
  onSaveFileToWorkspace: (filePath: string, content: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

function buildSrtContent(scenes: VideoScene[]): string {
  let currentSec = 0;
  const fmt = (sec: number) => {
    const hrs = String(Math.floor(sec / 3600)).padStart(2, '0');
    const mins = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const secs = String(sec % 60).padStart(2, '0');
    return `${hrs}:${mins}:${secs},000`;
  };
  return scenes
    .map((scene, idx) => {
      const start = fmt(currentSec);
      const end = fmt(currentSec + (scene.durationSec || 5));
      currentSec += scene.durationSec || 5;
      return `${idx + 1}\n${start} --> ${end}\n${scene.subtitleText || scene.narratorVoiceover}\n`;
    })
    .join('\n');
}

export function VideoCreatorView({
  projects,
  onProjectCreated,
  onProjectUpdated,
  onPlayAudioBase64,
  onLaunchWebsiteAutomation,
  onSaveFileToWorkspace,
  onNotify,
}: VideoCreatorViewProps) {
  const [topic, setTopic] = useState(
    'Ek Korean drama style emotional kahani jahan do purane dost baarish mein Seoul ki gali mein saalon baad milte hain'
  );
  const [style, setStyle] = useState('Korean Drama Emotional Cinematic');
  const [format, setFormat] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [platform, setPlatform] = useState<
    'YouTube Shorts' | 'Instagram Reels' | 'YouTube Video'
  >('YouTube Shorts');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '4K'>('1080p');
  const [sceneCount, setSceneCount] = useState(4);
  const [targetWebsite, setTargetWebsite] = useState('https://runwayml.com');

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    projects[0]?.id || ''
  );
  const [generating, setGenerating] = useState(false);
  const [voiceLoadingScene, setVoiceLoadingScene] = useState<number | null>(null);
  const [dialogueLoadingScene, setDialogueLoadingScene] = useState<number | null>(null);
  const [imageLoadingScene, setImageLoadingScene] = useState<number | null>(null);
  const [videoLoadingScene, setVideoLoadingScene] = useState<number | null>(null);
  const [musicLoading, setMusicLoading] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) || projects[0] || null;

  const updateSceneInProject = (sceneNumber: number, patch: Partial<VideoScene>) => {
    if (!activeProject) return;
    const updated: VideoProject = {
      ...activeProject,
      scenes: activeProject.scenes.map((s) =>
        s.sceneNumber === sceneNumber ? { ...s, ...patch } : s
      ),
    };
    onProjectUpdated(updated);
  };

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/video/generate-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          style,
          format,
          platform,
          resolution,
          sceneCount,
          targetWebsite,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to generate video project');
      onProjectCreated(json.project);
      setSelectedProjectId(json.project.id);
      onNotify(`Created "${json.project.title}" with ${json.project.scenes.length} consistent scenes.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video generation error');
    } finally {
      setGenerating(false);
    }
  };

  const handlePlaySceneVoiceover = async (scene: VideoScene) => {
    setVoiceLoadingScene(scene.sceneNumber);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scene.narratorVoiceover,
          style: 'Emotional, cinematic female storyteller in Hinglish/Hindi',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Voiceover TTS failed');
      onPlayAudioBase64(json.audioBase64);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not play voiceover');
    } finally {
      setVoiceLoadingScene(null);
    }
  };

  const handlePlayDualDialogue = async (scene: VideoScene) => {
    setDialogueLoadingScene(scene.sceneNumber);
    try {
      const res = await fetch('/api/tts/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          narratorLine: scene.narratorVoiceover,
          characterLine: scene.characterDialogue,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Dialogue TTS failed');
      onPlayAudioBase64(json.audioBase64);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not play dialogue');
    } finally {
      setDialogueLoadingScene(null);
    }
  };

  const handleGenerateSceneImage = async (scene: VideoScene) => {
    if (!activeProject) return;
    setImageLoadingScene(scene.sceneNumber);
    try {
      const res = await fetch('/api/media/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: scene.imagePrompt,
          aspectRatio: activeProject.format,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Scene image generation failed');
      updateSceneInProject(scene.sceneNumber, { generatedImageUrl: json.imageUrl });
      onNotify(`Generated keyframe image for Scene ${scene.sceneNumber}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Image generation failed');
    } finally {
      setImageLoadingScene(null);
    }
  };

  const handleGenerateSceneVideo = async (scene: VideoScene) => {
    if (!activeProject) return;
    setVideoLoadingScene(scene.sceneNumber);
    try {
      const ratio = activeProject.format === '16:9' ? '16:9' : '9:16';
      const res = await fetch('/api/media/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: scene.videoMotionPrompt,
          aspectRatio: ratio,
          duration: `${Math.min(10, Math.max(4, scene.durationSec || 6))}s`,
          resolution: activeProject.resolution === '4K' ? '1080p' : activeProject.resolution,
          imageDataUrl: scene.generatedImageUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Scene video generation failed');
      updateSceneInProject(scene.sceneNumber, { generatedVideoUrl: json.videoUrl });
      onNotify(`Generated AI video clip for Scene ${scene.sceneNumber}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video generation failed');
    } finally {
      setVideoLoadingScene(null);
    }
  };

  const handleGenerateMusic = async () => {
    if (!activeProject) return;
    setMusicLoading(true);
    try {
      const cues = activeProject.scenes.map((s) => s.musicCue).slice(0, 2).join('; ');
      const res = await fetch('/api/media/generate-music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${activeProject.style} soundtrack: ${cues}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Music generation failed');
      onProjectUpdated({ ...activeProject, backgroundMusicUrl: json.audioDataUrl });
      onNotify('Generated 30-second background music track.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Music generation failed');
    } finally {
      setMusicLoading(false);
    }
  };

  const handleCopyAllPrompts = async () => {
    if (!activeProject) return;
    const text = activeProject.scenes
      .map(
        (s) =>
          `=== Scene ${s.sceneNumber}: ${s.title} (${s.durationSec}s) ===\nImage Prompt: ${s.imagePrompt}\nMotion Prompt: ${s.videoMotionPrompt}\nCamera: ${s.cameraMovement}\nVoiceover: ${s.narratorVoiceover}\nDialogue: ${s.characterDialogue}\nMusic: ${s.musicCue}`
      )
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleExportSrt = () => {
    if (!activeProject) return;
    const srt = buildSrtContent(activeProject.scenes);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.title.toLowerCase().replace(/\s+/g, '_')}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportProjectJson = async () => {
    if (!activeProject) return;
    const slug = activeProject.title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    await onSaveFileToWorkspace(
      `video_projects/${slug}.json`,
      JSON.stringify(activeProject, null, 2)
    );
    await onSaveFileToWorkspace(
      `video_projects/${slug}.srt`,
      buildSrtContent(activeProject.scenes)
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">
            Complete AI Video Creator Studio
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Generate storyline, character consistency bible, scene images, video clips, female voiceovers, music, subtitles, and automate on your chosen website.
          </p>
        </div>
        {projects.length > 0 && (
          <select
            value={activeProject?.id || ''}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="bg-[#0A1024] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/50"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.format} · {p.scenes.length} scenes)
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Story & Format Builder Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
          <label className="block text-xs font-medium text-slate-300">
            Describe your video idea or story (Hindi, Hinglish, or English)
          </label>
          <textarea
            rows={3}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Style</label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full bg-[#050814] border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200"
              >
                <option>Korean Drama Emotional Cinematic</option>
                <option>Sci-Fi Futuristic Thriller</option>
                <option>Hindi Motivational Storytelling</option>
                <option>3D Stylized Short Film</option>
                <option>Documentary Visual Essay</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Aspect Ratio</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as '9:16' | '16:9' | '1:1')}
                className="w-full bg-[#050814] border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200"
              >
                <option value="9:16">9:16 Vertical</option>
                <option value="16:9">16:9 Landscape</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Platform</label>
              <select
                value={platform}
                onChange={(e) =>
                  setPlatform(
                    e.target.value as 'YouTube Shorts' | 'Instagram Reels' | 'YouTube Video'
                  )
                }
                className="w-full bg-[#050814] border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200"
              >
                <option>YouTube Shorts</option>
                <option>Instagram Reels</option>
                <option>YouTube Video</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Resolution</label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as '720p' | '1080p' | '4K')}
                className="w-full bg-[#050814] border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-slate-200"
              >
                <option value="720p">720p HD</option>
                <option value="1080p">1080p Full HD</option>
                <option value="4K">4K Ultra HD</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="block text-xs text-slate-400 mb-1">Scenes</label>
              <input
                type="number"
                min={2}
                max={8}
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 tabular-nums"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs text-slate-400 mb-1">
                Target AI Video Website
              </label>
              <input
                type="url"
                value={targetWebsite}
                onChange={(e) => setTargetWebsite(e.target.value)}
                className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200"
              />
            </div>
            <div className="sm:col-span-4">
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={generating}
                className="w-full px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-medium text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                {generating ? 'Generating Blueprint...' : 'Build Video Project'}
              </button>
            </div>
          </div>
        </div>

        {/* Visual Lookbook Reference Frame */}
        <div className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0A1024]/90 overflow-hidden flex flex-col">
          <div className="relative h-44 w-full bg-[#050814]">
            <img
              src="/src/assets/images/kdrama_scene_preview_1794735761916.jpg"
              alt="Cinematic K-drama scene aesthetic preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A1024] via-transparent to-transparent" />
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Character & Visual Continuity
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                MAYA locks character wardrobe, lighting temperature, and lens style across every scene and can synthesize keyframe images, clips, voiceovers, and soundtrack.
              </p>
            </div>
            {activeProject && (
              <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 tabular-nums">
                <span>{activeProject.platform}</span>
                <span>
                  {activeProject.format} · {activeProject.resolution}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Generated Video Project Workspace */}
      {activeProject && (
        <div className="space-y-5">
          {/* Action Toolbar */}
          <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-cyan-300">
                <Film className="w-3.5 h-3.5" />
                <span>{activeProject.style}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeProject.scenes.length} Scenes</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-100 mt-1">
                {activeProject.title}
              </h3>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed max-w-3xl">
                {activeProject.storyline}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleGenerateMusic()}
                disabled={musicLoading}
                className="px-3.5 py-2 rounded-lg border border-violet-500/40 bg-violet-950/30 hover:bg-violet-900/40 text-xs text-violet-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Music className="w-3.5 h-3.5" />
                {musicLoading ? 'Composing...' : 'Generate Soundtrack'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyAllPrompts()}
                className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-600 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedAll ? 'Copied All' : 'Copy All Prompts'}
              </button>
              <button
                type="button"
                onClick={handleExportSrt}
                className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-600 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export .SRT
              </button>
              <button
                type="button"
                onClick={() => void handleExportProjectJson()}
                className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-600 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Save to Workspace
              </button>
              <button
                type="button"
                onClick={() => void onLaunchWebsiteAutomation(activeProject)}
                className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Automate on Website
              </button>
            </div>
          </div>

          {activeProject.backgroundMusicUrl && (
            <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs font-medium text-violet-200">
                Generated AI Soundtrack (Lyria 30s)
              </div>
              <audio controls src={activeProject.backgroundMusicUrl} className="w-full sm:w-96 h-9" />
            </div>
          )}

          {/* Video Editing Assistant Timeline Strip */}
          <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-4 space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Video Editing Assistant Timeline
            </h4>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {activeProject.scenes.map((scene) => (
                <div
                  key={scene.sceneNumber}
                  className="min-w-[180px] rounded-lg border border-slate-800 bg-[#050814] p-2.5 text-xs space-y-1 shrink-0"
                >
                  <div className="flex items-center justify-between font-mono text-[11px] text-cyan-300 tabular-nums">
                    <span>SC {String(scene.sceneNumber).padStart(2, '0')}</span>
                    <span>{scene.durationSec}s</span>
                  </div>
                  <div className="font-medium text-slate-100 truncate">{scene.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{scene.transition}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Character & Location Bible */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-4 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Character Consistency Bible
              </h4>
              <div className="divide-y divide-slate-800/70">
                {activeProject.characterBible.map((c, i) => (
                  <div key={i} className="py-2.5 first:pt-0 last:pb-0 text-xs space-y-1">
                    <div className="font-medium text-slate-100">{c.name}</div>
                    <div className="text-slate-400">Look: {c.appearance}</div>
                    <div className="text-slate-400">Wardrobe: {c.wardrobe}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-4 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Location & Lighting Continuity
              </h4>
              <div className="divide-y divide-slate-800/70">
                {activeProject.locationBible.map((loc, i) => (
                  <div key={i} className="py-2.5 first:pt-0 last:pb-0 text-xs space-y-1">
                    <div className="font-medium text-slate-100">{loc.name}</div>
                    <div className="text-slate-400">Lighting: {loc.lighting}</div>
                    <div className="text-slate-400">Atmosphere: {loc.atmosphere}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Scene-by-Scene Builder */}
          <div className="space-y-4">
            {activeProject.scenes.map((scene) => (
              <div
                key={scene.sceneNumber}
                className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                  <div>
                    <div className="text-xs text-cyan-300 font-mono tabular-nums">
                      Scene {String(scene.sceneNumber).padStart(2, '0')} · {scene.durationSec}s · {scene.cameraMovement}
                    </div>
                    <h4 className="text-base font-semibold text-slate-100 mt-0.5">
                      {scene.title}
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleGenerateSceneImage(scene)}
                      disabled={imageLoadingScene === scene.sceneNumber}
                      className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-500/40 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-cyan-300" />
                      {imageLoadingScene === scene.sceneNumber
                        ? 'Rendering Image...'
                        : 'Generate Scene Image'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleGenerateSceneVideo(scene)}
                      disabled={videoLoadingScene === scene.sceneNumber}
                      className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-violet-500/40 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Video className="w-3.5 h-3.5 text-violet-300" />
                      {videoLoadingScene === scene.sceneNumber
                        ? 'Rendering Video...'
                        : 'Generate Video Clip'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePlaySceneVoiceover(scene)}
                      disabled={voiceLoadingScene === scene.sceneNumber}
                      className="px-3 py-1.5 rounded-lg bg-violet-600/90 hover:bg-violet-500 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {voiceLoadingScene === scene.sceneNumber ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {voiceLoadingScene === scene.sceneNumber ? 'Synthesizing...' : 'Voiceover'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePlayDualDialogue(scene)}
                      disabled={dialogueLoadingScene === scene.sceneNumber}
                      className="px-3 py-1.5 rounded-lg border border-violet-500/40 text-violet-200 hover:bg-violet-950/30 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5" />
                      {dialogueLoadingScene === scene.sceneNumber ? 'Loading...' : 'Dual Dialogue'}
                    </button>
                  </div>
                </div>

                {(scene.generatedImageUrl || scene.generatedVideoUrl) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {scene.generatedImageUrl && (
                      <div className="rounded-lg border border-slate-800 bg-[#050814] p-2 space-y-1.5">
                        <div className="text-[11px] text-slate-400">Generated Keyframe</div>
                        <img
                          src={scene.generatedImageUrl}
                          alt={scene.title}
                          className="w-full max-h-60 object-contain rounded"
                        />
                      </div>
                    )}
                    {scene.generatedVideoUrl && (
                      <div className="rounded-lg border border-slate-800 bg-[#050814] p-2 space-y-1.5">
                        <div className="text-[11px] text-slate-400">Generated AI Video Clip</div>
                        <video
                          controls
                          src={scene.generatedVideoUrl}
                          className="w-full max-h-60 rounded"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2">
                    <div>
                      <span className="text-slate-400 font-medium">Image Generation Prompt:</span>
                      <p className="mt-1 p-2.5 rounded-lg bg-[#050814] border border-slate-800/80 text-slate-200 leading-relaxed">
                        {scene.imagePrompt}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400 font-medium">Image-to-Video Motion Prompt:</span>
                      <p className="mt-1 p-2.5 rounded-lg bg-[#050814] border border-slate-800/80 text-slate-200 leading-relaxed">
                        {scene.videoMotionPrompt}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <span className="text-slate-400 font-medium">Narrator Voiceover:</span>
                      <p className="mt-1 p-2.5 rounded-lg bg-[#050814] border border-slate-800/80 text-cyan-100 leading-relaxed">
                        “{scene.narratorVoiceover}”
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div className="p-2.5 rounded-lg bg-[#050814] border border-slate-800/80">
                        <span className="text-slate-500 block">Character Dialogue</span>
                        <span className="text-slate-200 mt-0.5 block">{scene.characterDialogue}</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#050814] border border-slate-800/80">
                        <span className="text-slate-500 block">Music & Transition</span>
                        <span className="text-slate-200 mt-0.5 block">
                          {scene.musicCue} · {scene.transition}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
