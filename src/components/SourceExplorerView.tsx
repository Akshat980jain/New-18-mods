import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import { FileCategory, downloadTextFile, getModFiles } from '../utils/modBundle';

const CATEGORIES: FileCategory[] = ['All', 'Java', 'Mixins', 'Resources', 'Data', 'Tests', 'Gradle & CI'];

export function SourceExplorerView() {
  const files = useMemo(() => getModFiles(), []);
  const [category, setCategory] = useState<FileCategory>('All');
  const [search, setSearch] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.endsWith('VillagerRelations.java'))?.path ?? files[0]?.path ?? ''
  );
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    return files
      .filter((f) => (category === 'All' ? true : f.category === category))
      .filter((f) => f.path.toLowerCase().includes(search.trim().toLowerCase()));
  }, [files, category, search]);

  const activeFile = useMemo(
    () => files.find((f) => f.path === selectedPath) ?? filtered[0] ?? files[0],
    [files, filtered, selectedPath]
  );

  const lines = useMemo(
    () => (activeFile && !activeFile.isBinary ? activeFile.content.split('\n') : []),
    [activeFile]
  );

  async function handleCopy() {
    if (!activeFile || activeFile.isBinary) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                category === cat ? 'bg-[#22C55E] text-slate-950 font-semibold' : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-400 font-mono tabular-nums">
          {filtered.length} / {files.length} files in mod bundle
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden min-h-[600px]">
        {/* File List Sidebar */}
        <div className="border-b lg:border-b-0 lg:border-r border-[#2A2A3E] flex flex-col">
          <div className="p-3 border-b border-[#2A2A3E]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Filter mod files"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter file paths..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70"
              />
            </div>
          </div>
          <div className="overflow-y-auto max-h-[540px] divide-y divide-[#262638]">
            {filtered.map((f) => {
              const active = activeFile?.path === f.path;
              const name = f.path.split('/').pop() ?? f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`w-full text-left px-3 py-2 transition-colors ${
                    active ? 'bg-emerald-500/15 text-emerald-200' : 'hover:bg-[#222136] text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <FileCode2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span className="truncate font-mono">{name}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5 pl-5 font-mono">
                    {f.path}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400">No matching files.</div>
            )}
          </div>
        </div>

        {/* Code Viewer Pane */}
        <div className="flex flex-col min-w-0">
          <div className="px-4 py-2.5 border-b border-[#2A2A3E] bg-[#161524] flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-white truncate">{activeFile?.path}</div>
              <div className="text-[11px] text-slate-400">
                {activeFile?.category} · {activeFile?.isBinary ? 'Binary PNG Texture' : `${lines.length} lines`}
              </div>
            </div>
            {activeFile && !activeFile.isBinary && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] text-slate-200 rounded-lg hover:bg-[#232238]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(activeFile.path.split('/').pop() ?? 'file.txt', activeFile.content)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] text-slate-200 rounded-lg hover:bg-[#232238]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save File
                </button>
              </div>
            )}
          </div>

          {activeFile?.isBinary && activeFile.url ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 bg-[#0D0D16] gap-3">
              <div className="p-6 bg-[#191926] border border-[#2D2D42] rounded-lg">
                <img src={activeFile.url} alt={activeFile.path} className="w-32 h-32 pixelated" />
              </div>
              <span className="text-xs font-mono text-slate-400">{activeFile.path}</span>
            </div>
          ) : (
            <div className="flex-1 overflow-auto bg-[#0D0D16] text-slate-100 p-4 font-mono text-[12px] leading-relaxed max-h-[540px]">
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, idx) => (
                    <tr key={idx}>
                      <td className="pr-4 text-right text-slate-500 select-none w-10 align-top tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
