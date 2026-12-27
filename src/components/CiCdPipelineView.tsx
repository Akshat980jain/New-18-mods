import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Play, XCircle } from 'lucide-react';
import { VRConfig, runAutomatedSpecTests } from '../sim/relationshipEngine';
import { downloadTextFile, getWorkflowYaml } from '../utils/modBundle';

interface CiCdPipelineViewProps {
  config: VRConfig;
}

const MANUAL_CHECKS = [
  'Status overlay icons render cleanly alongside gender symbols without overlap',
  'Officiant GUI navigates all 3 panels and disables confirm until valid',
  'Gift Exchange GUI updates affection meter live and lights proposal checkmark at threshold',
  'Registry Board loads all 5 tabs with search, filter, sort, and pagination',
  'Wedding Hall blueprint places Altar Stand and seats up to 12 guests',
  'CI pipeline tag push (e.g. v1.0.0) publishes a GitHub Release with attached .jar',
  'Load standalone and alongside villagergender + golemfamily + villagerbuilder without mixin conflicts',
];

const STORAGE_KEY = 'vr_manual_checklist_v1';

export function CiCdPipelineView({ config }: CiCdPipelineViewProps) {
  const workflowYaml = useMemo(() => getWorkflowYaml(), []);
  const [testResults, setTestResults] = useState(() => runAutomatedSpecTests(config));
  const [copied, setCopied] = useState(false);
  const [checked, setChecked] = useState<Record<number, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<number, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // Ignore storage quota errors
    }
  }, [checked]);

  const passedCount = testResults.filter((r) => r.passed).length;

  async function handleCopyYaml() {
    await navigator.clipboard.writeText(workflowYaml);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-6">
      {/* Zero-Local-Build GitHub Actions Pipeline Diagram */}
      <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">GitHub Actions CI/CD Pipeline (.github/workflows/build.yml)</h2>
            <p className="text-xs text-slate-400">Uses <span className="font-mono text-slate-300">gradle/actions/setup-gradle@v4</span> + Temurin Java 25 so GitHub compiles the <span className="font-mono text-slate-300">.jar</span> without any local Gradle wrapper or setup.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyYaml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] text-slate-200 rounded-lg hover:bg-[#232238]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy YAML'}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile('build.yml', workflowYaml, 'text/yaml')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] text-slate-200 rounded-lg hover:bg-[#232238]"
            >
              <Download className="w-3.5 h-3.5" />
              Save build.yml
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {[
            { step: '1. Trigger', title: 'Push / PR / Tag v*', desc: 'Also supports manual workflow_dispatch from GitHub UI' },
            { step: '2. Job: test', title: 'Java 25 + Gradle 9.9.4', desc: 'Runs gradle test runGametest and uploads junit.xml' },
            { step: '3. Job: build', title: 'needs: test gate', desc: 'Runs gradle build to produce remapped Fabric .jar' },
            { step: '4. Publish', title: 'Artifact & Release', desc: 'Uploads villagerrelations-jar and releases on v* tags' },
          ].map((stage) => (
            <div key={stage.step} className="p-3.5 bg-[#14141F] border border-[#2A2A3E] rounded-lg">
              <div className="text-[11px] font-mono text-emerald-400">{stage.step}</div>
              <div className="text-sm font-semibold text-white mt-0.5">{stage.title}</div>
              <div className="text-xs text-slate-300 mt-1">{stage.desc}</div>
            </div>
          ))}
        </div>

        <div className="p-4 bg-emerald-950/35 border border-emerald-500/35 rounded-lg text-xs text-emerald-100 space-y-1">
          <div className="font-semibold text-emerald-300">How to compile on GitHub with zero local tools:</div>
          <p className="text-emerald-100/90">
            1) Click <strong>Download Mod ZIP</strong> in the top bar · 2) Extract and upload its contents (including <span className="font-mono">.github/workflows/build.yml</span>) to a new GitHub repository · 3) Open the <strong>Actions</strong> tab to download your compiled <span className="font-mono">.jar</span> artifact, or create a tag like <span className="font-mono">v1.0.0</span> for a GitHub Release.
          </p>
        </div>
      </section>

      {/* Automated Spec Runner + Manual Verification Checklist */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2A2A3E] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Automated Spec Verification (Sec. 21.1)</h3>
              <p className="text-xs text-slate-400 font-mono tabular-nums">{passedCount} / {testResults.length} passing against active config</p>
            </div>
            <button
              type="button"
              onClick={() => setTestResults(runAutomatedSpecTests(config))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#22C55E] text-slate-950 rounded-lg hover:bg-[#16A34A] hover:text-white transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Re-run Checks
            </button>
          </div>
          <ul className="divide-y divide-[#262638]">
            {testResults.map((res) => (
              <li key={res.id} className="px-4 py-2.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  {res.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100">{res.name}</div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">{res.detail}</div>
                  </div>
                </div>
                <span className={`text-[11px] font-mono font-semibold shrink-0 ${res.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                  {res.passed ? 'PASS' : 'FAIL'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2A2A3E]">
            <h3 className="text-sm font-semibold text-white">Manual Release Checklist (Sec. 21.2)</h3>
            <p className="text-xs text-slate-400">Saved locally in your browser as you verify inside Minecraft.</p>
          </div>
          <ul className="divide-y divide-[#262638]">
            {MANUAL_CHECKS.map((item, idx) => (
              <li key={idx} className="px-4 py-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(checked[idx])}
                    onChange={(e) => setChecked((prev) => ({ ...prev, [idx]: e.target.checked }))}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <span className={checked[idx] ? 'line-through text-slate-500' : ''}>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Full Workflow YAML Viewer */}
      <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#2A2A3E] bg-[#161524] text-xs font-mono font-semibold text-white">
          .github/workflows/build.yml
        </div>
        <pre className="p-4 bg-[#0D0D16] text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto max-h-[380px]">
          {workflowYaml}
        </pre>
      </section>
    </div>
  );
}
