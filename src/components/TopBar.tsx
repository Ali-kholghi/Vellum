import { Upload } from 'lucide-react';

export type AppSection = 'studio' | 'library' | 'security' | 'android';

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenUpload: () => void;
}

const NAV_ITEMS: { id: AppSection; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'library', label: 'Library' },
  { id: 'security', label: 'Security' },
  { id: 'android', label: 'Android APK' },
];

export function TopBar({
  activeSection,
  onSelectSection,
  onOpenUpload,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E5E0] bg-[#F7F7F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('studio')}
          className="font-display text-lg font-semibold tracking-tight text-[#111315] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E]"
        >
          Vellum
        </button>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectSection(item.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                  isActive
                    ? 'text-[#111315]'
                    : 'text-[#5A6067] hover:text-[#111315]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0F766E]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#111315] px-4 text-sm font-medium text-white transition-colors hover:bg-[#262B30] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload HTML</span>
          </button>
        </div>
      </div>

      {/* Compact single-row mobile navigation (keeps total mobile sticky height well under 15%) */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-between border-t border-[#E5E5E0] bg-[#F7F7F5] px-3"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectSection(item.id)}
              className={`relative flex-1 min-h-[44px] px-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive ? 'text-[#0F766E]' : 'text-[#5A6067]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 bottom-0 h-[2px] bg-[#0F766E]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
