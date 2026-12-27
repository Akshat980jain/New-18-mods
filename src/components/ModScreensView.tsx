import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Heart,
  Search,
  Vote,
} from 'lucide-react';
import {
  RelationshipState,
  STATE_META,
  SimVillageState,
  VRConfig,
  giveGiftAction,
  isFamilyHome,
  marryPairAction,
  proposeAction,
  resolveDeterministicElection,
} from '../sim/relationshipEngine';
import { getTextureAssets } from '../utils/modBundle';

interface ModScreensViewProps {
  village: SimVillageState;
  config: VRConfig;
  initialScreen?: 'registry' | 'officiant' | 'gift' | 'guide' | 'assets';
  onUpdateVillage: (next: SimVillageState, toast?: string) => void;
}

const GUIDE_PAGES = [
  {
    title: 'Page 1 — Mod Overview',
    body: 'Villager Relations adds Officiants, courtship gifts, wedding ceremonies, divorce handling, double beds, nursery cradles, village standing, elder/mayor elections, mourning, and this in-game guide. Integrates softly with villagergender, golemfamily, and villagerbuilder.',
  },
  {
    title: 'Page 2 — Relationship States & Icon Key',
    body: 'Every villager displays a status glyph next to their gender symbol: (none) Single, pink outline heart Courting, gold heart + ring Engaged, solid red heart Married, and gray broken heart Widowed. Toggle icons or sneak-tooltip % in config/villagerrelations.json.',
  },
  {
    title: 'Page 3 — Courtship & Gift Table',
    body: 'Right-click a Single or Courting villager with a gift: Emerald (+5), Poppy (+8), Cake (+15), Enchanted Book (+20), Netherite Scrap (+30). Reaching 60 affection transitions to COURTING; reaching 85 enables the proposal checkmark.',
  },
  {
    title: 'Page 4 — Holding a Wedding Ceremony',
    body: 'Craft an Altar Stand so a villager claims the Officiant profession. Right-click the Officiant or Altar Stand to pick an Engaged couple, schedule Immediate / Next Morning / Next Festival, and select an Iron, Gold (+2 standing), or Diamond (+5 standing) ring.',
  },
  {
    title: 'Page 5 — Double Beds & Nursery Cradles',
    body: 'A Family Home is auto-detected whenever 1 Double Bed and 1 Nursery Cradle sit within an 8×8×4 bounding box. Married pairs share the Double Bed simultaneously; newborns anchor inside the Cradle.',
  },
  {
    title: 'Page 6 — Standing System & Elections',
    body: 'Work +1/day, Marriage +10, Divorce −5, Child Raised +15, Idle 3+ days −1/day. The oldest eligible resident automatically becomes Village Elder. High-standing players or operators can call Mayor Elections from the Registry Board.',
  },
  {
    title: 'Page 7 — Operator Command Reference',
    body: '/vrelations info <target>\n/vrelations setaffection <uuid1> <uuid2> <0-100>\n/vrelations marry <uuid1> <uuid2>\n/vrelations divorce <uuid1> <uuid2>\n/vrelations standing <uuid> <delta> <reason>\n/vrelations election start <villageId>\n/vrelations reload',
  },
];

export function ModScreensView({
  village,
  config,
  initialScreen = 'registry',
  onUpdateVillage,
}: ModScreensViewProps) {
  const [activeScreen, setActiveScreen] = useState<'registry' | 'officiant' | 'gift' | 'guide' | 'assets'>(initialScreen);
  const [selectedTex, setSelectedTex] = useState<{ name: string; path: string; url: string; kind: string } | null>(null);
  const [texBg, setTexBg] = useState<'checker' | 'dark' | 'light'>('checker');
  const [registryTab, setRegistryTab] = useState<'directory' | 'housing' | 'standing' | 'elections' | 'help'>('directory');

  // Registry Board Directory state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RelationshipState>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'ageDays' | 'standingScore' | 'profession'>('standingScore');

  // Officiant GUI state
  const engagedCouples = useMemo(() => {
    const pairs: { a: typeof village.villagers[0]; b: typeof village.villagers[0] }[] = [];
    const seen = new Set<string>();
    for (const v of village.villagers) {
      if (v.state === 'ENGAGED' && v.courtingUuid && !seen.has(v.uuid)) {
        const p = village.villagers.find((x) => x.uuid === v.courtingUuid);
        if (p) {
          pairs.push({ a: v, b: p });
          seen.add(v.uuid);
          seen.add(p.uuid);
        }
      }
    }
    return pairs;
  }, [village.villagers]);

  const [selectedCoupleIdx, setSelectedCoupleIdx] = useState(0);
  const [scheduleSlot, setScheduleSlot] = useState<'immediate' | 'next_morning' | 'next_festival'>('immediate');
  const [ringTier, setRingTier] = useState<'iron' | 'gold' | 'diamond'>('gold');

  // Gift Exchange GUI state
  const [giftTargetUuid, setGiftTargetUuid] = useState('v-05-mira');
  const giftTarget = village.villagers.find((v) => v.uuid === giftTargetUuid) ?? village.villagers[0];

  // Guide Book state
  const [guidePage, setGuidePage] = useState(0);
  const textures = useMemo(() => getTextureAssets(), []);

  const filteredDirectory = useMemo(() => {
    return village.villagers
      .filter((v) => (statusFilter === 'ALL' ? true : v.state === statusFilter))
      .filter((v) => v.name.toLowerCase().includes(search.trim().toLowerCase()))
      .sort((a, b) => {
        if (sortBy === 'ageDays') return b.ageDays - a.ageDays;
        if (sortBy === 'standingScore') return b.standingScore - a.standingScore;
        if (sortBy === 'profession') return a.profession.localeCompare(b.profession);
        return a.name.localeCompare(b.name);
      });
  }, [village.villagers, statusFilter, search, sortBy]);

  const standingHistoryAll = useMemo(() => {
    return village.villagers
      .flatMap((v) => v.standingHistory.map((h) => ({ name: v.name, ...h })))
      .sort((a, b) => b.day - a.day)
      .slice(0, 12);
  }, [village.villagers]);

  function handleConfirmCeremony() {
    const couple = engagedCouples[selectedCoupleIdx];
    if (!couple) return;
    const res = marryPairAction(village, couple.a.uuid, couple.b.uuid, ringTier, config);
    onUpdateVillage(res.state, `${res.message} (${scheduleSlot.replace('_', ' ')})`);
  }

  function handleCallElection() {
    const res = resolveDeterministicElection(village, config);
    onUpdateVillage(res.state, res.message);
  }

  return (
    <div className="space-y-5">
      {/* Screen Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl">
          {([
            ['registry', 'Registry Board (5 Tabs)'],
            ['officiant', 'Officiant Ceremony GUI'],
            ['gift', 'Gift Exchange Panel'],
            ['guide', 'Guide Book (7 Pages)'],
            ['assets', 'Pixel Textures'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveScreen(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeScreen === key
                  ? 'bg-[#22C55E] text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-400">Live preview bound to the Village Sim state</span>
      </div>

      {/* 1. Registry Board GUI (5 tabs) */}
      {activeScreen === 'registry' && (
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
          <div className="px-5 pt-4 pb-3 border-b border-[#2A2A3E] flex flex-wrap items-center justify-between gap-3 bg-[#171624]">
            <div>
              <h2 className="text-base font-semibold text-white">Village Registry Board</h2>
              <p className="text-xs text-slate-400">Synced from VillageStandingLedger · {village.villageId} · Refreshes every 200 ticks</p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#12121C] border border-[#262638] rounded-lg">
              {([
                ['directory', 'Directory'],
                ['housing', 'Housing Map'],
                ['standing', 'Standing Ledger'],
                ['elections', 'Elections'],
                ['help', 'Help'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRegistryTab(key)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    registryTab === key ? 'bg-[#2A2A40] text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {registryTab === 'directory' && (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label="Search residents"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search resident by name..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70"
                  />
                </div>
                <select
                  aria-label="Filter by marital status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RelationshipState)}
                  className="px-3 py-2 text-xs bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SINGLE">Single</option>
                  <option value="COURTING">Courting</option>
                  <option value="ENGAGED">Engaged</option>
                  <option value="MARRIED">Married</option>
                  <option value="WIDOWED">Widowed</option>
                </select>
                <select
                  aria-label="Sort directory"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="px-3 py-2 text-xs bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100"
                >
                  <option value="standingScore">Sort: Standing</option>
                  <option value="ageDays">Sort: Age</option>
                  <option value="profession">Sort: Profession</option>
                  <option value="name">Sort: Name</option>
                </select>
              </div>

              <div className="overflow-x-auto border border-[#2A2A3E] rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#14141F] border-b border-[#2A2A3E] text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Name</th>
                      <th className="px-3 py-2.5 font-medium">Age</th>
                      <th className="px-3 py-2.5 font-medium">Profession</th>
                      <th className="px-3 py-2.5 font-medium">Marital Status</th>
                      <th className="px-3 py-2.5 font-medium text-right">Standing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262638]">
                    {filteredDirectory.map((v) => {
                      const meta = STATE_META[v.state];
                      return (
                        <tr key={v.uuid} className="hover:bg-[#222136]">
                          <td className="px-3 py-2.5 font-medium text-slate-100">
                            {v.name}
                            {v.isMayor && <span className="ml-2 text-amber-400 font-normal">· Mayor</span>}
                            {v.isElder && <span className="ml-2 text-slate-400 font-normal">· Elder</span>}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-slate-300">{v.ageDays}d</td>
                          <td className="px-3 py-2.5 text-slate-300">{v.profession}</td>
                          <td
                            className="px-3 py-2.5 font-medium"
                            style={{ color: meta.color === '#475569' ? '#CBD5E1' : meta.color }}
                          >
                            {meta.glyph ? `${meta.glyph} ` : ''}{meta.label}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-right font-semibold text-white">
                            {v.standingScore}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredDirectory.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-slate-400">
                          No villagers match the active filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {registryTab === 'housing' && (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {village.doubleBeds.map((bed) => {
                const owner = village.villagers.find((v) => v.uuid === bed.ownerUuid);
                const spouse = village.villagers.find((v) => v.uuid === bed.spouseUuid);
                const pairedCradle = village.cradles.find((c) => isFamilyHome(bed, c));
                return (
                  <div key={bed.id} className="p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-white">{bed.id}</span>
                      <span className={`text-xs font-medium ${pairedCradle ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {pairedCradle ? 'Family Home (8×8×4)' : 'No Cradle Detected'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      Coords: ({bed.x}, 64, {bed.y})
                    </div>
                    <div className="text-xs text-slate-200">
                      Occupants: {owner && spouse ? `${owner.name} & ${spouse.name}` : 'Unclaimed'}
                    </div>
                    <div className="text-xs text-slate-300">
                      Cradle: {pairedCradle ? (pairedCradle.babyUuid ? 'Occupied (Pip)' : 'Empty & Ready') : 'None'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {registryTab === 'standing' && (
            <div className="p-5 space-y-3">
              <div className="text-xs text-slate-400">Recent village-wide standingHistory entries (capped ring buffer, last 20 per villager).</div>
              <div className="overflow-x-auto border border-[#2A2A3E] rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#14141F] border-b border-[#2A2A3E] text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-medium">Resident</th>
                      <th className="px-3 py-2 font-medium">Reason</th>
                      <th className="px-3 py-2 font-medium">Day</th>
                      <th className="px-3 py-2 font-medium text-right">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262638]">
                    {standingHistoryAll.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#222136]">
                        <td className="px-3 py-2 font-medium text-slate-100">{row.name}</td>
                        <td className="px-3 py-2 text-slate-300">{row.reason}</td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-400">Day {row.day}</td>
                        <td className={`px-3 py-2 font-mono tabular-nums text-right font-semibold ${row.delta >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {row.delta >= 0 ? `+${row.delta}` : row.delta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {registryTab === 'elections' && (
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg">
                  <div className="text-xs text-slate-400">Current Mayor</div>
                  <div className="text-lg font-semibold text-white mt-1">
                    {village.villagers.find((v) => v.uuid === village.mayorUuid)?.name ?? 'Vacant'}
                  </div>
                </div>
                <div className="p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg">
                  <div className="text-xs text-slate-400">Village Elder (Oldest ≥ 10)</div>
                  <div className="text-lg font-semibold text-white mt-1">
                    {village.villagers.find((v) => v.uuid === village.elderUuid)?.name ?? 'None'}
                  </div>
                </div>
                <div className="p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg">
                  <div className="text-xs text-slate-400">Min Standing to Run</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-white mt-1">
                    {config.elections.minStandingToRun}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg">
                <div className="text-xs text-slate-300">
                  Deterministic voting resolves among residents with standing ≥ {config.elections.minStandingToRun} ({config.elections.votingWindowTicks}-tick window).
                </div>
                <button
                  type="button"
                  onClick={handleCallElection}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-slate-950 rounded-lg hover:bg-[#16A34A] hover:text-white transition-colors whitespace-nowrap"
                >
                  <Vote className="w-3.5 h-3.5" />
                  Call Election
                </button>
              </div>
            </div>
          )}

          {registryTab === 'help' && (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 p-3 bg-[#14141F] border border-[#2A2A3E] rounded-lg text-xs text-slate-300">
                <span className="font-semibold text-white">Icon Key:</span>
                <span>Single (none)</span>
                <span><strong className="text-pink-400">♡</strong> Courting</span>
                <span><strong className="text-amber-400">♡○</strong> Engaged</span>
                <span><strong className="text-red-400">♥</strong> Married</span>
                <span><strong className="text-slate-300">💔</strong> Widowed</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {GUIDE_PAGES.map((p) => (
                  <div key={p.title} className="p-3.5 bg-[#14141F] border border-[#2A2A3E] rounded-lg">
                    <h4 className="text-xs font-semibold text-white">{p.title}</h4>
                    <p className="text-xs text-slate-300 mt-1 whitespace-pre-line leading-relaxed">{p.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. Officiant Ceremony GUI (3 panels) */}
      {activeScreen === 'officiant' && (
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-white">Officiant Ceremony Scheduler</h2>
            <p className="text-xs text-slate-400">Opened by right-clicking the Officiant villager near an Altar Stand (32-block scan).</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg space-y-3">
              <div className="text-xs font-semibold text-white">1. Eligible Couples (ENGAGED)</div>
              {engagedCouples.length === 0 ? (
                <p className="text-xs text-slate-400">No engaged couples currently within 32 blocks. Raise affection to {config.affection.engagementThreshold} and propose in the Village Sim.</p>
              ) : (
                <div className="space-y-2">
                  {engagedCouples.map((c, i) => (
                    <button
                      key={`${c.a.uuid}-${c.b.uuid}`}
                      type="button"
                      onClick={() => setSelectedCoupleIdx(i)}
                      className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                        i === selectedCoupleIdx ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200' : 'bg-[#1B1A2A] border-[#2A2A3E] text-slate-200 hover:bg-[#232238]'
                      }`}
                    >
                      <div className="font-semibold">{c.a.name} &amp; {c.b.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">Affection {c.a.affection}/100</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg space-y-3">
              <div className="text-xs font-semibold text-white">2. Ceremony Scheduler</div>
              {([
                ['immediate', 'Immediate', 'Starts 100-tick Altar ceremony now'],
                ['next_morning', 'Next Morning', 'Triggers at world tick 0'],
                ['next_festival', 'Next Festival', 'Uses Festival Organizer if loaded'],
              ] as const).map(([key, title, desc]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScheduleSlot(key)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    scheduleSlot === key ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200' : 'bg-[#1B1A2A] border-[#2A2A3E] text-slate-200 hover:bg-[#232238]'
                  }`}
                >
                  <div className="font-semibold">{title}</div>
                  <div className="text-[11px] text-slate-400">{desc}</div>
                </button>
              ))}
            </div>

            <div className="p-4 bg-[#14141F] border border-[#2A2A3E] rounded-lg space-y-3">
              <div className="text-xs font-semibold text-white">3. Vow / Ring Tier</div>
              {([
                ['iron', 'Iron Ring', '+0 bonus standing'],
                ['gold', 'Gold Ring', '+2 bonus standing'],
                ['diamond', 'Diamond Ring', '+5 bonus standing'],
              ] as const).map(([key, title, desc]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRingTier(key)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    ringTier === key ? 'bg-amber-500/15 border-amber-400/50 text-amber-200' : 'bg-[#1B1A2A] border-[#2A2A3E] text-slate-200 hover:bg-[#232238]'
                  }`}
                >
                  <div className="font-semibold">{title}</div>
                  <div className="text-[11px] text-slate-400">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleConfirmCeremony}
              disabled={engagedCouples.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#22C55E] text-slate-950 rounded-lg hover:bg-[#16A34A] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Heart className="w-3.5 h-3.5" />
              Confirm &amp; Perform Ceremony
            </button>
          </div>
        </section>
      )}

      {/* 3. Gift Exchange / Affection Panel */}
      {activeScreen === 'gift' && (
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl p-5 max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Gift Exchange / Affection Panel</h2>
              <p className="text-xs text-slate-400">Opened in-game by shift-right-clicking a courting or engaged villager.</p>
            </div>
            <select
              value={giftTargetUuid}
              onChange={(e) => setGiftTargetUuid(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100"
            >
              {village.villagers.filter((v) => !v.isBaby).map((v) => (
                <option key={v.uuid} value={v.uuid}>{v.name} ({v.state})</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Affection toward partner</span>
              <span className="font-mono font-semibold tabular-nums text-white">{giftTarget.affection}/100</span>
            </div>
            <div className="h-3.5 bg-[#12121C] border border-[#262638] rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${giftTarget.affection}%`,
                  background: 'linear-gradient(90deg, #EF4444 0%, #EC4899 55%, #F59E0B 100%)',
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.entries(config.gifts).map(([itemId, boost]) => (
              <button
                key={itemId}
                type="button"
                onClick={() => {
                  const res = giveGiftAction(village, giftTarget.uuid, giftTarget.courtingUuid, itemId, config);
                  onUpdateVillage(res.state, res.message);
                }}
                disabled={giftTarget.state === 'MARRIED' || giftTarget.state === 'WIDOWED'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2A2A3E] text-slate-200 rounded-lg hover:bg-[#232238] hover:border-emerald-500/40 disabled:opacity-40 transition-colors"
              >
                <Gift className="w-3.5 h-3.5 text-emerald-400" />
                {itemId.replace('minecraft:', '')} (+{boost})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#14141F] border border-[#2A2A3E] rounded-lg">
            <div className="text-xs text-slate-300">
              Proposal readiness: requires affection ≥ {config.affection.engagementThreshold} &amp; adult/unrelated check
            </div>
            <button
              type="button"
              onClick={() => {
                const res = proposeAction(village, giftTarget.uuid, config);
                onUpdateVillage(res.state, res.message);
              }}
              disabled={giftTarget.state !== 'COURTING' || giftTarget.affection < config.affection.engagementThreshold}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              Propose
            </button>
          </div>
        </section>
      )}

      {/* 4. 7-Page In-Game Guide Book (dark obsidian folio housing authentic parchment pages) */}
      {activeScreen === 'guide' && (
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl p-6 max-w-2xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-300 font-semibold text-base">
              <BookOpen className="w-4 h-4 text-amber-400" />
              Villager Relations Guide Book
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {guidePage + 1} / {GUIDE_PAGES.length}
            </span>
          </div>
          <div className="min-h-[180px] bg-[#F5EAC6] border-2 border-[#A67C46] rounded-lg p-5 space-y-2 shadow-inner">
            <h3 className="text-sm font-bold text-[#2C1E12]">{GUIDE_PAGES[guidePage].title}</h3>
            <p className="text-xs text-[#3D2B1B] whitespace-pre-line leading-relaxed">{GUIDE_PAGES[guidePage].body}</p>
          </div>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setGuidePage((p) => Math.max(0, p - 1))}
              disabled={guidePage === 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] rounded-lg text-slate-200 hover:bg-[#232238] disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              onClick={() => setGuidePage((p) => Math.min(GUIDE_PAGES.length - 1, p + 1))}
              disabled={guidePage === GUIDE_PAGES.length - 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#14141F] border border-[#2D2D42] rounded-lg text-slate-200 hover:bg-[#232238] disabled:opacity-40"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* 5. Pixel Texture Atlas (real generated PNGs inside /mod/) */}
      {activeScreen === 'assets' && (
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">Bundled Mod Pixel-Art Textures</h2>
              <p className="text-xs text-slate-400">
                Faithful-style shaded PNGs inside <span className="font-mono text-slate-300">src/main/resources/assets/villagerrelations/</span> ({textures.length} files). Click any texture to zoom in and inspect every pixel.
              </p>
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Blocks &amp; Items: 32×32 · Entities: 128×128 UV · GUI: 128×32
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {textures.map((tex) => (
              <button
                key={tex.path}
                type="button"
                onClick={() => setSelectedTex(tex)}
                className="group p-3 border border-[#2A2A3E] hover:border-[#22C55E] rounded-xl flex flex-col items-center gap-2.5 bg-[#14141F] hover:bg-[#1E1D2F] transition-colors text-left"
              >
                <div
                  className="w-28 h-28 border border-[#2E2E44] rounded-md flex items-center justify-center p-1.5"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #242436 25%, transparent 25%), linear-gradient(-45deg, #242436 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #242436 75%), linear-gradient(-45deg, transparent 75%, #242436 75%)',
                    backgroundSize: '12px 12px',
                    backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                    backgroundColor: '#191926',
                  }}
                >
                  <img
                    src={tex.url}
                    alt={tex.name}
                    className={`pixelated transition-transform group-hover:scale-105 ${tex.kind === 'GUI' ? 'w-24 h-auto' : 'w-24 h-24 object-contain'}`}
                  />
                </div>
                <div className="text-center w-full">
                  <div className="text-xs font-medium text-slate-100 break-all leading-snug">{tex.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{tex.kind} PNG · Zoom</div>
                </div>
              </button>
            ))}
          </div>

          {selectedTex && (
            <div
              className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
              onClick={() => setSelectedTex(null)}
            >
              <div
                className="bg-[#1B1A2A] rounded-xl border border-[#2D2D44] shadow-2xl max-w-lg w-full p-5 space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">{selectedTex.name}.png</h3>
                    <p className="text-xs font-mono text-slate-400 mt-0.5 break-all">{selectedTex.path}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTex(null)}
                    className="px-2.5 py-1 text-xs font-medium rounded-md border border-[#2D2D42] bg-[#14141F] text-slate-200 hover:bg-[#232238]"
                  >
                    Close
                  </button>
                </div>

                <div
                  className="w-full h-80 rounded-lg border border-[#2A2A3E] flex items-center justify-center p-4"
                  style={
                    texBg === 'checker'
                      ? {
                          backgroundImage:
                            'linear-gradient(45deg, #27273a 25%, transparent 25%), linear-gradient(-45deg, #27273a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27273a 75%), linear-gradient(-45deg, transparent 75%, #27273a 75%)',
                          backgroundSize: '16px 16px',
                          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          backgroundColor: '#191926',
                        }
                      : { backgroundColor: texBg === 'dark' ? '#0d0d16' : '#f8fafc' }
                  }
                >
                  <img
                    src={selectedTex.url}
                    alt={selectedTex.name}
                    className="pixelated max-w-full max-h-full w-64 h-64 object-contain"
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    {(['checker', 'dark', 'light'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setTexBg(mode)}
                        className={`px-2.5 py-1 text-xs rounded-md border capitalize ${
                          texBg === mode
                            ? 'bg-[#22C55E] text-slate-950 font-semibold border-[#22C55E]'
                            : 'bg-[#14141F] text-slate-300 border-[#2D2D42] hover:bg-[#232238]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <a
                    href={selectedTex.url}
                    download={`${selectedTex.name}.png`}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#22C55E] text-slate-950 hover:bg-[#16A34A] hover:text-white transition-colors"
                  >
                    Download PNG
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
