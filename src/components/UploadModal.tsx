import { useRef, useState } from 'react';
import { FileCode2, Upload, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { analyzeWallpaperHtml } from '../core/analyzer';
import { STARTER_HTML_TEMPLATE } from '../core/presets';
import type { SecurityPolicy, WallpaperItem } from '../core/types';

interface UploadModalProps {
  open: boolean;
  policy: SecurityPolicy;
  onClose: () => void;
  onImport: (wallpaper: WallpaperItem) => void;
}

export function UploadModal({
  open,
  policy,
  onClose,
  onImport,
}: UploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'file' | 'code'>('file');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [html, setHtml] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!open) return null;

  const analysis = html.trim() ? analyzeWallpaperHtml(html, policy) : null;

  const handleFile = async (file: File) => {
    setError(null);
    if (!/\.html?$/i.test(file.name) && file.type !== 'text/html') {
      setError('Please select a standalone .html or .htm file.');
      return;
    }
    const text = await file.text();
    const cleanedName = file.name.replace(/\.html?$/i, '').replace(/[-_]+/g, ' ');
    setName((prev) => prev.trim() || cleanedName);
    setDescription(
      (prev) => prev.trim() || 'Imported interactive HTML live wallpaper.'
    );
    setHtml(text);
    setMode('code');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedHtml = html.trim();
    if (!trimmedName) {
      setError('Enter a wallpaper name before importing.');
      return;
    }
    if (!trimmedHtml) {
      setError('Upload an .html file or load the starter template first.');
      return;
    }
    const report = analyzeWallpaperHtml(trimmedHtml, policy);
    if (report.verdict === 'Blocked') {
      const blockingFinding = report.findings.find((f) => f.severity === 'block');
      setError(
        blockingFinding?.detail ||
          'Blocked by active Security Policy. Adjust HTML or review Security settings.'
      );
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const newItem: WallpaperItem = {
      id: `custom-${Date.now().toString(36)}`,
      name: trimmedName,
      description:
        description.trim() || 'User-uploaded interactive HTML live wallpaper.',
      author: 'Local Upload',
      source: 'uploaded',
      html: trimmedHtml,
      accentHex: '#0F766E',
      surfaceHex: '#10151C',
      createdAt: today,
      updatedAt: today,
    };

    onImport(newItem);
    setName('');
    setDescription('');
    setHtml('');
    setError(null);
    setMode('file');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#E5E5E0] bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E5E5E0] px-6 py-4">
          <h2
            id="upload-modal-title"
            className="font-display text-lg font-semibold text-[#111315]"
          >
            Import Interactive HTML Wallpaper
          </h2>
          <button
            type="button"
            aria-label="Close import dialog"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6067] transition-colors hover:bg-[#F2F2EE] hover:text-[#111315]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* Input Mode Switcher */}
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex rounded-lg border border-[#E5E5E0] bg-[#F7F7F5] p-1">
              <button
                type="button"
                onClick={() => setMode('file')}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'file'
                    ? 'bg-white text-[#111315] shadow-xs'
                    : 'text-[#5A6067] hover:text-[#111315]'
                }`}
              >
                Upload .html File
              </button>
              <button
                type="button"
                onClick={() => setMode('code')}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'code'
                    ? 'bg-white text-[#111315] shadow-xs'
                    : 'text-[#5A6067] hover:text-[#111315]'
                }`}
              >
                Paste / Write HTML
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setName((prev) => prev.trim() || 'Orbital Ripples');
                setDescription(
                  (prev) =>
                    prev.trim() || 'Touch-reactive orbital canvas wallpaper.'
                );
                setHtml(STARTER_HTML_TEMPLATE);
                setError(null);
                setMode('code');
              }}
              className="text-xs font-medium text-[#0F766E] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Load Starter Template
            </button>
          </div>

          {mode === 'file' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleFile(dropped);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? 'border-[#0F766E] bg-[#0F766E]/5'
                  : 'border-[#D4D4CE] bg-[#FAFAFA]'
              }`}
            >
              <Upload className="h-7 w-7 text-[#5A6067]" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-[#111315]">
                Drop a standalone .html wallpaper file here
              </p>
              <p className="mt-1 text-xs text-[#5A6067]">
                Single-file HTML with inline CSS/JS · Max {policy.maxFileSizeKb} KB · Runs 100% offline
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,text/html"
                aria-label="Choose HTML wallpaper file"
                className="sr-only"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) void handleFile(selected);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 h-10 rounded-lg border border-[#D4D4CE] bg-white px-4 text-sm font-medium text-[#111315] transition-colors hover:bg-[#F2F2EE]"
              >
                Choose File
              </button>
            </div>
          )}

          {/* Metadata & HTML Fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="import-wallpaper-name"
                className="block text-xs font-medium text-[#5A6067]"
              >
                Wallpaper name
              </label>
              <input
                id="import-wallpaper-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Solar Pulse"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#DCDBD6] bg-white px-3 text-sm text-[#111315] placeholder:text-[#9AA0A6] focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="import-wallpaper-desc"
                className="block text-xs font-medium text-[#5A6067]"
              >
                Short description
              </label>
              <input
                id="import-wallpaper-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note about touch or motion"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#DCDBD6] bg-white px-3 text-sm text-[#111315] placeholder:text-[#9AA0A6] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          {mode === 'code' && (
            <div>
              <label
                htmlFor="import-wallpaper-html"
                className="flex items-center justify-between text-xs font-medium text-[#5A6067]"
              >
                <span>Standalone HTML source</span>
                <span className="font-mono text-[11px] text-[#7A8087] tabular-nums">
                  {analysis ? analysis.formattedSize : '0 B'}
                </span>
              </label>
              <textarea
                id="import-wallpaper-html"
                rows={8}
                value={html}
                onChange={(e) => {
                  setHtml(e.target.value);
                  setError(null);
                }}
                placeholder="<!doctype html><html>...</html>"
                spellCheck={false}
                className="mt-1.5 w-full rounded-lg border border-[#DCDBD6] bg-[#FAFAFA] p-3 font-mono text-xs leading-relaxed text-[#111315] placeholder:text-[#9AA0A6] focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {/* Live Security Scan Summary */}
          {analysis && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#E5E5E0] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
              {analysis.verdict === 'Blocked' ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="font-medium text-[#111315]">
                  {analysis.verdict} · {analysis.formattedSize}
                  {analysis.supportsTouch ? ' · Touch reactive' : ''}
                </p>
                <p className="mt-0.5 text-[#5A6067]">
                  {analysis.findings.find((f) => f.severity !== 'pass')?.detail ||
                    'Self-contained HTML ready for sandboxed Android WebView execution.'}
                </p>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#E5E5E0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg px-4 text-sm font-medium text-[#5A6067] transition-colors hover:bg-[#F2F2EE] hover:text-[#111315]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F766E] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0D635C]"
            >
              <FileCode2 className="h-4 w-4" aria-hidden="true" />
              <span>Add to Studio</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
