import { useState } from 'react';
import {
  BookOpen,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Presentation,
  Sparkles,
  Volume2,
} from 'lucide-react';

interface PromptStudioViewProps {
  savedPrompts: Array<{
    id: string;
    title: string;
    category: string;
    prompt: string;
    createdAt: string;
  }>;
  onPromptsUpdated: (
    prompts: Array<{
      id: string;
      title: string;
      category: string;
      prompt: string;
      createdAt: string;
    }>
  ) => void;
  onSpeakText: (text: string) => Promise<void>;
  onSaveToWorkspace: (filePath: string, content: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

type StudioMode = 'prompt' | 'image' | 'thumbnail' | 'presentation' | 'writing' | 'learning';

function buildHtmlDeck(title: string, markdown: string): string {
  const sections = markdown
    .split(/\n(?=#{1,3}\s|Slide\s+\d+)/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const slides = (sections.length > 0 ? sections : [markdown]).map(
    (s) => `<section class="slide">${s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br/>')}</section>`
  );
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
body{margin:0;background:#040712;color:#f1f5f9;font-family:system-ui,sans-serif;overflow:hidden}
.slide{display:none;height:100vh;padding:8vh 10vw;box-sizing:border-box;font-size:1.35rem;line-height:1.7}
.slide.active{display:flex;flex-direction:column;justify-content:center}
.nav{position:fixed;bottom:24px;right:32px;display:flex;gap:12px}
button{background:#0f172a;color:#e2e8f0;border:1px solid #334155;padding:10px 18px;border-radius:8px;cursor:pointer}
</style></head><body>
${slides.join('\n')}
<div class="nav"><button onclick="go(-1)">Prev</button><button onclick="go(1)">Next</button></div>
<script>
let idx=0;const slides=document.querySelectorAll('.slide');
function show(){slides.forEach((s,i)=>s.classList.toggle('active',i===idx));}
function go(d){idx=Math.max(0,Math.min(slides.length-1,idx+d));show();}
document.addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(1);if(e.key==='ArrowLeft')go(-1);});
show();
</script></body></html>`;
}

export function PromptStudioView({
  savedPrompts,
  onPromptsUpdated,
  onSpeakText,
  onSaveToWorkspace,
  onNotify,
}: PromptStudioViewProps) {
  const [mode, setMode] = useState<StudioMode>('prompt');
  const [topic, setTopic] = useState('Futuristic AI personal assistant on holographic desk');
  const [audience, setAudience] = useState('YouTube creators & students');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1' | '4:3'>('16:9');
  const [output, setOutput] = useState('');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      if (mode === 'image') {
        const res = await fetch('/api/media/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: topic, aspectRatio }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Image generation failed');
        setGeneratedImageUrl(json.imageUrl);
        setOutput(`Generated ${aspectRatio} image using ${json.model}.`);
        return;
      }

      const res = await fetch('/api/studio/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, topic, audience }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Generation failed');
      setOutput(json.output);
      if (json.savedPrompts) {
        onPromptsUpdated(json.savedPrompts);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Studio error');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateThumbnailVisual = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/media/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `High-contrast YouTube thumbnail artwork, bold focal subject, studio rim lighting, clean composition for: ${topic}`,
          aspectRatio: '16:9',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Thumbnail image generation failed');
      setGeneratedImageUrl(json.imageUrl);
      onNotify('Generated YouTube thumbnail image!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Thumbnail error');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadHtmlSlides = () => {
    if (!output) return;
    const html = buildHtmlDeck(topic, output);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presentation_${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <h2 className="text-xl font-semibold text-slate-100">
          Prompt Studio, AI Image, Presentations & Learning
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Generate AI images, YouTube thumbnails, interactive HTML presentations, scripts, or simple Hindi explanations.
        </p>
      </div>

      {/* Mode selector tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#0A1024] border border-slate-800 w-fit">
        {(
          [
            { id: 'prompt', label: 'Prompt Pack', icon: Sparkles },
            { id: 'image', label: 'AI Image Creator', icon: ImageIcon },
            { id: 'thumbnail', label: 'Thumbnail Creator', icon: ImageIcon },
            { id: 'presentation', label: 'Presentation Maker', icon: Presentation },
            { id: 'writing', label: 'Writing Assistant', icon: FileText },
            { id: 'learning', label: 'Hindi Learning', icon: BookOpen },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Topic, Prompt, or Instruction
            </label>
            <textarea
              rows={3}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter topic, e.g., Explain Quantum Computing in simple Hindi..."
              className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400/60"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end">
            {mode === 'image' ? (
              <div className="flex-1 w-full">
                <label className="block text-xs text-slate-400 mb-1">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) =>
                    setAspectRatio(e.target.value as '16:9' | '9:16' | '1:1' | '4:3')
                  }
                  className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200"
                >
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                  <option value="4:3">4:3 Standard</option>
                </select>
              </div>
            ) : (
              <div className="flex-1 w-full">
                <label className="block text-xs text-slate-400 mb-1">
                  Target Audience / Style
                </label>
                <input
                  type="text"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={loading}
              className="px-5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {loading ? 'Generating...' : mode === 'image' ? 'Generate Image' : 'Generate with MAYA'}
            </button>
            {mode === 'thumbnail' && (
              <button
                type="button"
                onClick={() => void handleGenerateThumbnailVisual()}
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Render Thumbnail Image
              </button>
            )}
          </div>

          {generatedImageUrl && (
            <div className="rounded-lg border border-slate-800 bg-[#050814] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Generated Image Result</span>
                <a
                  href={generatedImageUrl}
                  download={`maya_image_${Date.now()}.png`}
                  className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </a>
              </div>
              <img
                src={generatedImageUrl}
                alt={topic}
                className="w-full max-h-72 object-contain rounded"
              />
            </div>
          )}

          {output && (
            <div className="space-y-3 pt-2 border-t border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-cyan-300">Generated Result</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onSpeakText(output.slice(0, 700))}
                    className="px-2.5 py-1 rounded-md border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1 hover:bg-slate-800"
                  >
                    <Volume2 className="w-3 h-3" />
                    Read Aloud
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(output);
                      onNotify('Copied output to clipboard.');
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1 hover:bg-slate-800"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                  {mode === 'presentation' && (
                    <button
                      type="button"
                      onClick={handleDownloadHtmlSlides}
                      className="px-2.5 py-1 rounded-md border border-cyan-500/40 text-xs text-cyan-300 inline-flex items-center gap-1 hover:bg-cyan-950/30"
                    >
                      <Download className="w-3 h-3" />
                      Download HTML Slides
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void onSaveToWorkspace(
                        `studio/${mode}_${Date.now()}.md`,
                        output
                      )
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-700 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    Save to Workspace
                  </button>
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#050814] p-4 text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto">
                {output}
              </div>
            </div>
          )}
        </div>

        {/* Saved Favorite Prompt Library */}
        <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Saved Prompt Formats & Concepts
          </h3>
          <div className="divide-y divide-slate-800/80 max-h-[28rem] overflow-y-auto">
            {savedPrompts.map((item) => (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-100 truncate">
                    {item.title}
                  </span>
                  <span className="text-[11px] text-cyan-300 shrink-0">
                    {item.category}
                  </span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                  {item.prompt}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(item.prompt);
                    onNotify('Prompt copied.');
                  }}
                  className="text-[11px] text-slate-300 hover:text-cyan-300 inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  Copy Prompt
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
