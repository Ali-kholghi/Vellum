import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { analyzeWallpaperHtml } from '../core/analyzer';
import type { SecurityPolicy, WallpaperItem } from '../core/types';

type LibraryFilter = 'all' | 'uploaded' | 'builtin';

interface LibraryViewProps {
  wallpapers: WallpaperItem[];
  activeDefaultId: string;
  policy: SecurityPolicy;
  onPreviewWallpaper: (id: string) => void;
  onSetDefaultWallpaper: (id: string) => void;
  onDeleteWallpaper: (id: string) => void;
  onImportQuickFile: (wallpaper: WallpaperItem) => void;
  onOpenUploadModal: () => void;
}

export function LibraryView({
  wallpapers,
  activeDefaultId,
  policy,
  onPreviewWallpaper,
  onSetDefaultWallpaper,
  onDeleteWallpaper,
  onImportQuickFile,
  onOpenUploadModal,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [dropError, setDropError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const quickFileRef = useRef<HTMLInputElement | null>(null);

  const enriched = useMemo(
    () =>
      wallpapers.map((item) => ({
        item,
        analysis: analyzeWallpaperHtml(item.html, policy),
      })),
    [wallpapers, policy]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(({ item }) => {
      if (filter === 'uploaded' && item.source === 'builtin') return false;
      if (filter === 'builtin' && item.source !== 'builtin') return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [enriched, filter, query]);

  const handleQuickFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setDropError(null);
    const file = files[0];
    if (!/\.html?$/i.test(file.name) && file.type !== 'text/html') {
      setDropError('Only standalone .html or .htm wallpaper files can be imported.');
      return;
    }
    const html = await file.text();
    const report = analyzeWallpaperHtml(html, policy);
    if (report.verdict === 'Blocked') {
      const reason = report.findings.find((f) => f.severity === 'block')?.detail;
      setDropError(reason || 'File blocked by active Security Policy.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    onImportQuickFile({
      id: `upload-${Date.now().toString(36)}`,
      name: file.name.replace(/\.html?$/i, '').replace(/[-_]+/g, ' '),
      description: 'Imported standalone interactive HTML live wallpaper.',
      author: 'Local Upload',
      source: 'uploaded',
      html,
      accentHex: '#0F766E',
      surfaceHex: '#10161B',
      createdAt: today,
      updatedAt: today,
    });
  };

  const handleDownload = (item: WallpaperItem) => {
    const blob = new Blob([item.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-8 px-5 py-8 sm:px-8 lg:py-10">
      {/* Header Row */}
      <div className="flex flex-col gap-4 border-b border-[#E5E5E0] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111315] sm:text-3xl">
            Wallpaper Library
          </h1>
          <p className="mt-1.5 text-sm text-[#5A6067]">
            Upload standalone HTML files to test on the Android simulator or bundle directly into your release APK.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenUploadModal}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F766E] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0D635C] self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>New HTML Wallpaper</span>
        </button>
      </div>

      {/* Instant Dropzone Strip */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleQuickFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed px-6 py-5 sm:flex-row sm:items-center transition-colors ${
          isDragging
            ? 'border-[#0F766E] bg-[#0F766E]/5'
            : 'border-[#D4D4CE] bg-white'
        }`}
      >
        <div>
          <p className="text-sm font-medium text-[#111315]">
            Drop any interactive .html file to add it locally
          </p>
          <p className="mt-0.5 text-xs text-[#5A6067]">
            Scanned locally before rendering · Stored privately in browser storage · Max {policy.maxFileSizeKb} KB
          </p>
          {dropError && (
            <p role="alert" className="mt-2 text-xs font-medium text-[#DC2626]">
              {dropError}
            </p>
          )}
        </div>
        <div className="shrink-0">
          <input
            ref={quickFileRef}
            type="file"
            accept=".html,.htm,text/html"
            aria-label="Quick upload HTML wallpaper"
            className="sr-only"
            onChange={(e) => void handleQuickFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => quickFileRef.current?.click()}
            className="h-10 rounded-lg border border-[#DCDBD6] bg-[#F7F7F5] px-4 text-sm font-medium text-[#111315] transition-colors hover:bg-[#ECECE7] whitespace-nowrap shrink-0"
          >
            Browse Files
          </button>
        </div>
      </div>

      {/* Search + Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8087]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search wallpapers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name or behavior..."
            className="h-10 w-full rounded-lg border border-[#DCDBD6] bg-white pl-9 pr-3 text-sm text-[#111315] placeholder:text-[#9AA0A6] focus:border-[#0F766E] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter wallpapers by source"
          className="inline-flex rounded-lg border border-[#E5E5E0] bg-white p-1 self-start"
        >
          {(
            [
              { id: 'all', label: `All (${wallpapers.length})` },
              {
                id: 'uploaded',
                label: `Uploaded (${wallpapers.filter((w) => w.source !== 'builtin').length})`,
              },
              {
                id: 'builtin',
                label: `Built-in (${wallpapers.filter((w) => w.source === 'builtin').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-[#111315] text-white'
                  : 'text-[#5A6067] hover:text-[#111315]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gallery Grid or Clean Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E5E0] bg-white px-6 py-14 text-center">
          <p className="font-display text-base font-semibold text-[#111315]">
            No matching wallpapers found
          </p>
          <p className="mt-1 text-sm text-[#5A6067]">
            {filter === 'uploaded'
              ? 'Upload your first interactive .html file to build a personalized Android wallpaper collection.'
              : 'Try clearing your search term or switching filters.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {query || filter !== 'all' ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="h-10 rounded-lg border border-[#DCDBD6] bg-white px-4 text-sm font-medium text-[#111315] hover:bg-[#F2F2EE]"
              >
                Reset Filters
              </button>
            ) : null}
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="h-10 rounded-lg bg-[#0F766E] px-4 text-sm font-medium text-white hover:bg-[#0D635C]"
            >
              Import HTML Wallpaper
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ item, analysis }) => {
            const isDefault = item.id === activeDefaultId;
            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white transition-colors hover:border-[#C8C8C0]"
              >
                {/* Lightweight Geometric Artwork Preview Header */}
                <div
                  className="relative h-40 w-full overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 28% 30%, ${item.accentHex}88 0%, transparent 62%), linear-gradient(155deg, ${item.surfaceHex} 0%, #171D22 100%)`,
                  }}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 360 160"
                    className="h-full w-full opacity-40"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 112 Q 90 76, 180 104 T 360 88"
                      fill="none"
                      stroke="rgba(255,255,255,0.45)"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M0 132 Q 110 92, 210 122 T 360 108"
                      fill="none"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="1"
                    />
                    <circle
                      cx="265"
                      cy="56"
                      r="34"
                      fill="none"
                      stroke="rgba(255,255,255,0.24)"
                      strokeWidth="1"
                    />
                  </svg>
                </div>

                {/* Card Body (Zero Pills, Clean Unboxed Metadata) */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#6B727A]">
                      <span>
                        {item.source === 'builtin' ? 'Built-in' : 'Uploaded'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {analysis.formattedSize}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          analysis.verdict === 'Verified Offline'
                            ? 'text-[#0F766E]'
                            : 'text-[#B45309]'
                        }
                      >
                        {analysis.verdict}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-lg font-semibold text-[#111315]">
                      {item.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#5A6067]">
                      {item.description}
                    </p>
                  </div>

                  {/* Card Action Bar */}
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#EEEEEA] pt-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onPreviewWallpaper(item.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111315] px-3 text-xs font-medium text-white transition-colors hover:bg-[#262B30] whitespace-nowrap shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetDefaultWallpaper(item.id)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          isDefault
                            ? 'border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E]'
                            : 'border-[#DCDBD6] bg-white text-[#111315] hover:bg-[#F2F2EE]'
                        }`}
                      >
                        {isDefault && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span>{isDefault ? 'Active' : 'Set Active'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Download ${item.name} HTML`}
                        onClick={() => handleDownload(item)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6067] transition-colors hover:bg-[#F2F2EE] hover:text-[#111315]"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                      </button>
                      {item.source !== 'builtin' && (
                        <button
                          type="button"
                          aria-label={`Delete ${item.name}`}
                          onClick={() => onDeleteWallpaper(item.id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6067] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
