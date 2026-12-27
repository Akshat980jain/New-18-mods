import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { DEFAULT_CONFIG, VRConfig } from '../sim/relationshipEngine';
import { downloadTextFile } from '../utils/modBundle';

interface ConfigSpecViewProps {
  config: VRConfig;
  rawJson: string;
  onApplyConfig: (next: VRConfig, raw: string) => void;
}

const MIXIN_ROWS = [
  ['VillagerEntity', 'writeCustomDataToNbt / readCustomDataFromNbt', 'Persist RelationshipComponent NBT'],
  ['VillagerEntity', 'initDataTracker', 'Register synced TrackedData fields'],
  ['VillagerEntity', 'tick', 'Affection decay, mourning timer, idle penalty'],
  ['VillagerEntityRenderer', 'getText (client)', 'Append relationship glyph alongside gender symbol'],
  ['LivingEntity', 'onDeath', 'Trigger WIDOWED transition on spouse death'],
  ['BedBlock', 'onLandedUpon', 'Update BED_DOUBLE_OCCUPANT flag'],
  ['PlayerEntity', 'interact', 'Gift giving & shift-right-click affection GUI'],
];

const REGISTRY_ROWS = [
  ['VillagerProfession', 'villagerrelations:officiant'],
  ['PointOfInterestType', 'villagerrelations:altar_stand (range 1 / search 48)'],
  ['Blocks', 'altar_stand, cradle, registry_board, 16× <color>_double_bed'],
  ['BlockEntities', 'altar_stand, cradle, registry_board'],
  ['Items', 'wedding_ring_iron, wedding_ring_gold, wedding_ring_diamond, divorce_scroll, guide_book'],
  ['ScreenHandlers', 'officiant, gift_exchange, registry_board'],
  ['Advancements', 'first_wedding, first_child_raised, village_mayor_elected'],
  ['SoundEvents', 'wedding_bell_chime, mourning_wisp'],
];

export function ConfigSpecView({ rawJson, onApplyConfig }: ConfigSpecViewProps) {
  const [draft, setDraft] = useState(rawJson);
  const [error, setError] = useState<string | null>(null);

  function handleApply() {
    try {
      const parsed = JSON.parse(draft) as VRConfig;
      if (!parsed.affection || !parsed.gifts || !parsed.divorce || !parsed.standing || !parsed.elections) {
        setError('Config is missing one or more required sections (affection, gifts, divorce, standing, elections).');
        return;
      }
      setError(null);
      onApplyConfig(parsed, JSON.stringify(parsed, null, 2));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON');
    }
  }

  function handleReset() {
    const formatted = JSON.stringify(DEFAULT_CONFIG, null, 2);
    setDraft(formatted);
    setError(null);
    onApplyConfig(DEFAULT_CONFIG, formatted);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr] gap-6 items-start">
      {/* Editable villagerrelations.json */}
      <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#2A2A3E] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">config/villagerrelations.json</h2>
            <p className="text-xs text-slate-400">Changes immediately update the live Village Sim and exported ZIP.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] text-slate-200 rounded-lg hover:bg-[#232238]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile('villagerrelations.json', draft, 'application/json')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] text-slate-200 rounded-lg hover:bg-[#232238]"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-3 py-1.5 text-xs font-semibold bg-[#22C55E] text-slate-950 rounded-lg hover:bg-[#16A34A] hover:text-white transition-colors"
            >
              Apply to Sim
            </button>
          </div>
        </div>
        {error && (
          <div className="px-4 py-2 bg-red-950/40 border-b border-red-500/40 text-xs text-red-200">
            {error}
          </div>
        )}
        <textarea
          aria-label="Edit villagerrelations.json"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          className="w-full h-[540px] p-4 bg-[#0D0D16] text-slate-100 font-mono text-xs leading-relaxed focus:outline-none resize-none"
        />
      </section>

      {/* Mixin & Registry Tables */}
      <div className="space-y-6">
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2A2A3E]">
            <h3 className="text-sm font-semibold text-white">Mixin Injection Summary (Sec. 17)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#14141F] border-b border-[#2A2A3E] text-slate-400">
                <tr>
                  <th className="px-4 py-2 font-medium">Target Class</th>
                  <th className="px-4 py-2 font-medium">Method</th>
                  <th className="px-4 py-2 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262638]">
                {MIXIN_ROWS.map(([target, method, purpose]) => (
                  <tr key={`${target}-${method}`} className="hover:bg-[#222136]">
                    <td className="px-4 py-2 font-mono text-slate-100 whitespace-nowrap">{target}</td>
                    <td className="px-4 py-2 font-mono text-emerald-300">{method}</td>
                    <td className="px-4 py-2 text-slate-300">{purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2A2A3E]">
            <h3 className="text-sm font-semibold text-white">Registries Checklist (Sec. 18)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#14141F] border-b border-[#2A2A3E] text-slate-400">
                <tr>
                  <th className="px-4 py-2 font-medium">Registry</th>
                  <th className="px-4 py-2 font-medium">Registered Entries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262638]">
                {REGISTRY_ROWS.map(([reg, entries]) => (
                  <tr key={reg} className="hover:bg-[#222136]">
                    <td className="px-4 py-2 font-medium text-slate-100 whitespace-nowrap">{reg}</td>
                    <td className="px-4 py-2 font-mono text-slate-300">{entries}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
