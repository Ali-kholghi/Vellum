import { useEffect, useMemo, useState } from 'react';
import { AndroidApkView } from './components/AndroidApkView';
import { LibraryView } from './components/LibraryView';
import { SecurityView } from './components/SecurityView';
import { StudioView } from './components/StudioView';
import { TopBar, type AppSection } from './components/TopBar';
import { UploadModal } from './components/UploadModal';
import {
  loadActiveWallpaperId,
  loadAndroidConfig,
  loadPersistedWallpapers,
  loadSecurityPolicy,
  saveActiveWallpaperId,
  saveAndroidConfig,
  savePersistedWallpapers,
  saveSecurityPolicy,
} from './core/storage';
import type {
  AndroidBuildConfig,
  FpsCap,
  SecurityPolicy,
  WallpaperItem,
} from './core/types';

export default function App() {
  const [wallpapers, setWallpapers] = useState<WallpaperItem[]>(() =>
    loadPersistedWallpapers()
  );
  const [activeDefaultId, setActiveDefaultId] = useState<string>(() =>
    loadActiveWallpaperId(loadPersistedWallpapers())
  );
  const [selectedStudioId, setSelectedStudioId] = useState<string>(() =>
    loadActiveWallpaperId(loadPersistedWallpapers())
  );
  const [policy, setPolicy] = useState<SecurityPolicy>(() => loadSecurityPolicy());
  const [androidConfig, setAndroidConfig] = useState<AndroidBuildConfig>(() =>
    loadAndroidConfig()
  );
  const [section, setSection] = useState<AppSection>('studio');
  const [uploadOpen, setUploadOpen] = useState(false);

  useEffect(() => {
    savePersistedWallpapers(wallpapers);
  }, [wallpapers]);

  useEffect(() => {
    saveActiveWallpaperId(activeDefaultId);
  }, [activeDefaultId]);

  useEffect(() => {
    saveSecurityPolicy(policy);
  }, [policy]);

  useEffect(() => {
    saveAndroidConfig(androidConfig);
  }, [androidConfig]);

  const activeWallpaper = useMemo(() => {
    return (
      wallpapers.find((w) => w.id === selectedStudioId) ??
      wallpapers[0]
    );
  }, [wallpapers, selectedStudioId]);

  const handleImportWallpaper = (item: WallpaperItem) => {
    setWallpapers((prev) => [item, ...prev]);
    setSelectedStudioId(item.id);
    setActiveDefaultId(item.id);
    setSection('studio');
  };

  const handleUpdateWallpaperHtml = (id: string, html: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setWallpapers((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, html, updatedAt: today } : item
      )
    );
  };

  const handleDeleteWallpaper = (id: string) => {
    setWallpapers((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) return prev;
      if (selectedStudioId === id) {
        setSelectedStudioId(next[0].id);
      }
      if (activeDefaultId === id) {
        setActiveDefaultId(next[0].id);
      }
      return next;
    });
  };

  const handleUpdatePolicy = (patch: Partial<SecurityPolicy>) => {
    setPolicy((prev) => ({ ...prev, ...patch }));
  };

  const handleChangeFpsCap = (defaultFpsCap: FpsCap) => {
    setPolicy((prev) => ({ ...prev, defaultFpsCap }));
  };

  const handleChangeAndroidConfig = (patch: Partial<AndroidBuildConfig>) => {
    setAndroidConfig((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F7F5] text-[#111315]">
      <TopBar
        activeSection={section}
        onSelectSection={setSection}
        onOpenUpload={() => setUploadOpen(true)}
      />

      <main className="flex-1">
        {section === 'studio' && activeWallpaper && (
          <StudioView
            wallpapers={wallpapers}
            activeWallpaper={activeWallpaper}
            activeDefaultId={activeDefaultId}
            policy={policy}
            androidConfig={androidConfig}
            onSelectWallpaper={setSelectedStudioId}
            onDeleteWallpaper={handleDeleteWallpaper}
            onSetDefaultWallpaper={setActiveDefaultId}
            onUpdateWallpaperHtml={handleUpdateWallpaperHtml}
            onChangeFpsCap={handleChangeFpsCap}
            onUpdatePolicy={handleUpdatePolicy}
            onOpenUpload={() => setUploadOpen(true)}
            onGoToAndroidExport={() => setSection('android')}
          />
        )}

        {section === 'library' && (
          <LibraryView
            wallpapers={wallpapers}
            activeDefaultId={activeDefaultId}
            policy={policy}
            onPreviewWallpaper={(id) => {
              setSelectedStudioId(id);
              setSection('studio');
            }}
            onSetDefaultWallpaper={setActiveDefaultId}
            onDeleteWallpaper={handleDeleteWallpaper}
            onImportQuickFile={handleImportWallpaper}
            onOpenUploadModal={() => setUploadOpen(true)}
          />
        )}

        {section === 'security' && (
          <SecurityView
            wallpapers={wallpapers}
            policy={policy}
            onUpdatePolicy={handleUpdatePolicy}
            onInspectWallpaper={(id) => {
              setSelectedStudioId(id);
              setSection('studio');
            }}
          />
        )}

        {section === 'android' && activeWallpaper && (
          <AndroidApkView
            config={androidConfig}
            policy={policy}
            wallpapers={wallpapers}
            activeWallpaper={activeWallpaper}
            activeDefaultId={activeDefaultId}
            onChangeConfig={handleChangeAndroidConfig}
            onSelectWallpaper={setSelectedStudioId}
            onDeleteWallpaper={handleDeleteWallpaper}
            onSetDefaultWallpaper={setActiveDefaultId}
            onOpenUpload={() => setUploadOpen(true)}
            onChangeFpsCap={handleChangeFpsCap}
            onUpdatePolicy={handleUpdatePolicy}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E5E0] bg-[#F7F7F5]">
        <div className="mx-auto flex max-w-[1380px] flex-col gap-2 px-5 py-5 text-xs text-[#6B727A] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Vellum · Local-first HTML Live Wallpaper Studio for Android</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setSection('security')}
              className="hover:text-[#111315] transition-colors"
            >
              Offline Sandbox Policy
            </button>
            <button
              type="button"
              onClick={() => setSection('android')}
              className="hover:text-[#111315] transition-colors"
            >
              GitHub APK Export
            </button>
          </div>
        </div>
      </footer>

      <UploadModal
        open={uploadOpen}
        policy={policy}
        onClose={() => setUploadOpen(false)}
        onImport={handleImportWallpaper}
      />
    </div>
  );
}
