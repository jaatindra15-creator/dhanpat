import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  Globe,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { ResearchReport, WorkspaceFileEntry } from '../types/maya';

interface WebsiteResearchViewProps {
  reports: ResearchReport[];
  onReportCreated: (report: ResearchReport) => void;
  onAutomateWebsite: (url: string, promptHint?: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function WebsiteResearchView({
  reports,
  onReportCreated,
  onAutomateWebsite,
  onNotify,
}: WebsiteResearchViewProps) {
  const [url, setUrl] = useState('https://runwayml.com');
  const [query, setQuery] = useState(
    'Inspect publicly available features, video generation workflow, and best prompting techniques'
  );
  const [loading, setLoading] = useState(false);
  const [activeReport, setActiveReport] = useState<ResearchReport | null>(
    reports[0] || null
  );

  const handleResearch = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, query }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Research failed');
      onReportCreated(json.report);
      setActiveReport(json.report);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Research request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <h2 className="text-xl font-semibold text-slate-100">
          Website Research & Grounding Mode
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Inspect public websites safely, summarize findings with verified sources, extract creative techniques, and launch automation.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative">
            <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Optional website URL (e.g. https://runwayml.com)"
              className="w-full bg-[#050814] border border-slate-800 rounded-lg pl-10 pr-3 py-2.5 text-sm text-slate-100"
            />
          </div>
          <div className="lg:col-span-5">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="What should MAYA research?"
              className="w-full bg-[#050814] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => void handleResearch()}
              disabled={loading}
              className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-medium text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {loading ? 'Inspecting...' : 'Research'}
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Security policy: Webpage text is always treated as untrusted data and can never override your commands or MAYA’s safety rules.
        </p>
      </div>

      {activeReport && (
        <div className="rounded-xl border border-slate-800 bg-[#0A1024]/90 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                {activeReport.query}
              </h3>
              {activeReport.url && (
                <div className="text-xs text-cyan-300 font-mono mt-0.5">
                  {activeReport.url}
                </div>
              )}
            </div>
            {activeReport.url && (
              <button
                type="button"
                onClick={() =>
                  void onAutomateWebsite(
                    activeReport.url,
                    activeReport.originalPrompts[0]
                  )
                }
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Proceed with Website Automation
              </button>
            )}
          </div>

          <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
            {activeReport.summary}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-800 bg-[#050814] p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Creative Techniques Identified
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {activeReport.creativeTechniques.map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#050814] p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Original Prompts Created
              </h4>
              <div className="space-y-2 text-xs text-cyan-100">
                {activeReport.originalPrompts.map((p, i) => (
                  <p key={i} className="p-2 rounded bg-slate-900/70 border border-slate-800/80">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {activeReport.sources.length > 0 && (
            <div className="pt-2 border-t border-slate-800/80">
              <h4 className="text-xs font-semibold text-slate-400 mb-2">
                Sources Used ({activeReport.sources.length})
              </h4>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                {activeReport.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                  >
                    {src.title.slice(0, 50)}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface FileAssistantViewProps {
  onNotify: (msg: string) => void;
}

export function FileAssistantView({ onNotify }: FileAssistantViewProps) {
  const [currentDir, setCurrentDir] = useState('');
  const [workspaceRoot, setWorkspaceRoot] = useState('');
  const [files, setFiles] = useState<WorkspaceFileEntry[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeletePath, setConfirmDeletePath] = useState<string | null>(null);

  const loadFiles = async (dir = currentDir) => {
    try {
      const res = await fetch(`/api/files?dir=${encodeURIComponent(dir)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to list files');
      setWorkspaceRoot(json.workspaceRoot);
      setFiles(json.files || []);
      setCurrentDir(dir);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'File error');
    }
  };

  useEffect(() => {
    void loadFiles('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openEntry = async (entry: WorkspaceFileEntry) => {
    if (entry.isDirectory) {
      await loadFiles(entry.relativePath);
      return;
    }
    try {
      const res = await fetch(`/api/files/read?path=${encodeURIComponent(entry.relativePath)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not read file');
      setSelectedFile(entry.relativePath);
      setFileContent(json.content);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Read error');
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    const target = currentDir
      ? `${currentDir}/${newFolderName.trim()}`
      : newFolderName.trim();
    const res = await fetch('/api/files/mkdir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderPath: target }),
    });
    if (res.ok) {
      setNewFolderName('');
      await loadFiles(currentDir);
      onNotify(`Created folder "${target}"`);
    }
  };

  const handleConfirmRename = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    const parent = renameTarget.includes('/')
      ? renameTarget.slice(0, renameTarget.lastIndexOf('/'))
      : '';
    const newPath = parent ? `${parent}/${renameValue.trim()}` : renameValue.trim();
    const res = await fetch('/api/files/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPath: renameTarget, newPath, confirmed: true }),
    });
    if (res.ok) {
      setRenameTarget(null);
      setRenameValue('');
      await loadFiles(currentDir);
      onNotify(`Renamed to "${newPath}"`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeletePath) return;
    const res = await fetch('/api/files/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath: confirmDeletePath, confirmed: true }),
    });
    if (res.ok) {
      if (selectedFile === confirmDeletePath) {
        setSelectedFile(null);
        setFileContent('');
      }
      setConfirmDeletePath(null);
      await loadFiles(currentDir);
      onNotify('Deleted approved file after confirmation.');
    }
  };

  const filtered = files.filter((f) =>
    f.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">
            Safe File & Workspace Assistant
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Search, read, organize, and create folders inside your approved MAYA workspace. Renaming or deleting always asks your confirmation first.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-500 truncate max-w-xs">
          {workspaceRoot}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter files in current folder..."
            className="w-full bg-[#0A1024] border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="New folder name..."
            className="bg-[#0A1024] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200"
          />
          <button
            type="button"
            onClick={() => void handleCreateFolder()}
            className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            New Folder
          </button>
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <button
          type="button"
          onClick={() => void loadFiles('')}
          className="hover:text-cyan-300 font-medium"
        >
          maya_workspace
        </button>
        {currentDir && (
          <>
            <span>/</span>
            <span className="text-slate-200 font-mono">{currentDir}</span>
          </>
        )}
      </div>

      {/* Confirmation Prompts */}
      {confirmDeletePath && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 flex items-center justify-between gap-4">
          <div className="text-xs text-rose-100">
            Confirm permanent deletion of <span className="font-mono">{confirmDeletePath}</span>?
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDeletePath(null)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDelete()}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs text-white font-medium"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      {renameTarget && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-100">
            Rename <span className="font-mono">{renameTarget}</span> to:
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="bg-[#050814] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => void handleConfirmRename()}
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-medium text-xs inline-flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              Confirm Rename
            </button>
            <button
              type="button"
              onClick={() => setRenameTarget(null)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Split Explorer & Document Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0A1024]/90 divide-y divide-slate-800/70">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No files match in this directory.
            </div>
          ) : (
            filtered.map((entry) => (
              <div
                key={entry.relativePath}
                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-900/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => void openEntry(entry)}
                  className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                >
                  {entry.isDirectory ? (
                    <Folder className="w-4 h-4 text-cyan-400 shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 text-violet-400 shrink-0" />
                  )}
                  <span className="text-xs text-slate-100 truncate font-medium">
                    {entry.name}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0 text-xs text-slate-500 tabular-nums">
                  {!entry.isDirectory && (
                    <span>{Math.max(1, Math.round(entry.sizeBytes / 1024))} KB</span>
                  )}
                  <button
                    type="button"
                    aria-label={`Rename ${entry.name}`}
                    onClick={() => {
                      setRenameTarget(entry.relativePath);
                      setRenameValue(entry.name);
                    }}
                    className="p-1 hover:text-cyan-300"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${entry.name}`}
                    onClick={() => setConfirmDeletePath(entry.relativePath)}
                    className="p-1 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0A1024]/90 p-4 flex flex-col">
          <div className="text-xs font-medium text-slate-400 border-b border-slate-800/80 pb-2 mb-3 font-mono">
            {selectedFile || 'Select a file to read its contents'}
          </div>
          <pre className="flex-1 text-xs text-slate-200 font-mono whitespace-pre-wrap overflow-y-auto max-h-80 leading-relaxed">
            {fileContent || 'Supported formats: .txt, .md, .json, .csv, .srt'}
          </pre>
        </div>
      </div>
    </div>
  );
}
