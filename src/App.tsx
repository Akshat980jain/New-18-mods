import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  DEFAULT_CONFIG,
  SimVillageState,
  VRConfig,
  createInitialVillage,
} from './sim/relationshipEngine';
import { downloadModZip, getModFiles } from './utils/modBundle';
import { HeroDioramaSection } from './components/HeroDioramaSection';
import { VillageSimView } from './components/VillageSimView';
import { ModScreensView } from './components/ModScreensView';
import { SourceExplorerView } from './components/SourceExplorerView';
import { ConfigSpecView } from './components/ConfigSpecView';
import { CiCdPipelineView } from './components/CiCdPipelineView';

type TabKey = 'diorama' | 'sim' | 'screens' | 'source' | 'config' | 'cicd';

const NAV_ITEMS: { key: TabKey; label: string }[] = [
  { key: 'diorama', label: '3D Preview' },
  { key: 'sim', label: 'Village Sim' },
  { key: 'screens', label: 'Mod Screens' },
  { key: 'source', label: 'Source Files' },
  { key: 'cicd', label: 'CI/CD Pipeline' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('diorama');
  const [initialScreenMode, setInitialScreenMode] = useState<'registry' | 'officiant' | 'gift' | 'guide' | 'assets'>('registry');
  const [village, setVillage] = useState<SimVillageState>(() => createInitialVillage());
  const [config, setConfig] = useState<VRConfig>(DEFAULT_CONFIG);
  const [rawConfigJson, setRawConfigJson] = useState(() => JSON.stringify(DEFAULT_CONFIG, null, 2));
  const [toast, setToast] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const modFileCount = useMemo(() => getModFiles().length, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3200);
  }

  function handleUpdateVillage(next: SimVillageState, message?: string) {
    setVillage(next);
    if (message) showToast(message);
  }

  function handleToggleClientConfig(key: 'showRelationshipIcons' | 'showAffectionTooltip') {
    const next: VRConfig = {
      ...config,
      client: {
        ...config.client,
        [key]: !config.client[key],
      },
    };
    setConfig(next);
    setRawConfigJson(JSON.stringify(next, null, 2));
  }

  function handleApplyConfig(next: VRConfig, raw: string) {
    setConfig(next);
    setRawConfigJson(raw);
    showToast('Updated villagerrelations.json — live simulator synced.');
  }

  function handleNavigateFromCard(
    tab: 'sim' | 'screens' | 'source' | 'config' | 'cicd',
    screenMode?: 'registry' | 'officiant' | 'gift' | 'guide' | 'assets'
  ) {
    if (screenMode) setInitialScreenMode(screenMode);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDownloadZip() {
    setDownloading(true);
    try {
      const count = await downloadModZip(rawConfigJson);
      showToast(`Exported villagerrelations-fabric-26_2.zip (${count} files including CI/CD workflow).`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0F0F16] text-[#F1F5F9] flex flex-col">
      {/* Dark 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#14141F] border-b border-[#262638] px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setActiveTab('diorama')}
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Villager Relations
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === item.key
                  ? 'text-white border-[#22C55E]'
                  : 'border-transparent hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={downloading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-[#22C55E] rounded-lg hover:bg-[#16A34A] hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          {downloading ? 'Packaging...' : 'Download Mod ZIP'}
        </button>
      </header>

      {/* Mobile navigation strip */}
      <nav className="md:hidden flex items-center gap-1 overflow-x-auto px-4 py-2 bg-[#14141F] border-b border-[#262638]">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setActiveTab(item.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeTab === item.key ? 'bg-[#22C55E] text-slate-950 font-semibold' : 'text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Transient Feedback Banner */}
      {toast && (
        <div
          role="status"
          className="bg-[#1A2E22] border-b border-emerald-700/50 text-emerald-100 text-xs px-6 py-2.5 flex items-center justify-between"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-emerald-300 hover:text-white ml-4 text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 py-6">
        {activeTab === 'diorama' && (
          <HeroDioramaSection
            modFileCount={modFileCount}
            onNavigateCard={handleNavigateFromCard}
          />
        )}

        {/* Secondary interactive studio views styled in unified dark obsidian */}
        {activeTab !== 'diorama' && (
          <div className="bg-[#14141F] text-[#F1F5F9] rounded-2xl border border-[#262638] p-5 lg:p-6 shadow-xl">
            {activeTab === 'sim' && (
              <VillageSimView
                village={village}
                config={config}
                onUpdateVillage={handleUpdateVillage}
                onToggleClientConfig={handleToggleClientConfig}
                onOpenCeremonyModal={() => {
                  setInitialScreenMode('officiant');
                  setActiveTab('screens');
                }}
                onResetVillage={() => {
                  setVillage(createInitialVillage());
                  showToast('Reset Oakridge village simulation.');
                }}
              />
            )}

            {activeTab === 'screens' && (
              <ModScreensView
                key={initialScreenMode}
                village={village}
                config={config}
                initialScreen={initialScreenMode}
                onUpdateVillage={handleUpdateVillage}
              />
            )}

            {activeTab === 'source' && <SourceExplorerView />}

            {activeTab === 'config' && (
              <ConfigSpecView
                config={config}
                rawJson={rawConfigJson}
                onApplyConfig={handleApplyConfig}
              />
            )}

            {activeTab === 'cicd' && <CiCdPipelineView config={config} />}
          </div>
        )}
      </main>

      <footer className="border-t border-[#262638] bg-[#14141F] px-6 py-4 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>villagerrelations-fabric-26_2 · Target: Minecraft 26.2 · Fabric Loader 0.20.1 · Java 25</span>
        <button
          type="button"
          onClick={() => setActiveTab('config')}
          className="text-slate-300 hover:text-white underline-offset-4 hover:underline"
        >
          Config &amp; Mixin Spec
        </button>
      </footer>
    </div>
  );
}
