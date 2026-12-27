import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Gift,
  HeartCrack,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  UserMinus,
} from 'lucide-react';
import {
  STATE_META,
  SimVillageState,
  VRConfig,
  advanceDayAction,
  divorcePairAction,
  executeCommand,
  giveGiftAction,
  isFamilyHome,
  proposeAction,
  triggerSpouseDeathAction,
} from '../sim/relationshipEngine';

interface VillageSimViewProps {
  village: SimVillageState;
  config: VRConfig;
  onUpdateVillage: (next: SimVillageState, toast?: string) => void;
  onToggleClientConfig: (key: 'showRelationshipIcons' | 'showAffectionTooltip') => void;
  onOpenCeremonyModal: () => void;
  onResetVillage: () => void;
}

export function VillageSimView({
  village,
  config,
  onUpdateVillage,
  onToggleClientConfig,
  onOpenCeremonyModal,
  onResetVillage,
}: VillageSimViewProps) {
  const [selectedUuid, setSelectedUuid] = useState<string>(village.villagers[2]?.uuid ?? village.villagers[0].uuid);
  const [partnerUuid, setPartnerUuid] = useState<string>('v-10-sylvie');
  const [selectedGift, setSelectedGift] = useState<string>('minecraft:poppy');
  const [inspectorMode, setInspectorMode] = useState<'controls' | 'nbt'>('controls');
  const [commandInput, setCommandInput] = useState<string>('/vrelations info Clara');
  const [commandLog, setCommandLog] = useState<{ cmd: string; output: string; ok: boolean }[]>([
    { cmd: '/vrelations info Elena', output: 'Elena (v-01-elena) | State=MARRIED | Affection=92/100 | Spouse=v-02-marcus | Standing=34 | Elder=false | Mayor=true', ok: true },
  ]);
  const [divorceDialog, setDivorceDialog] = useState<{ open: boolean; reason: string }>({ open: false, reason: '' });

  const selected = useMemo(
    () => village.villagers.find((v) => v.uuid === selectedUuid) ?? village.villagers[0],
    [village.villagers, selectedUuid]
  );

  const partnerOptions = useMemo(
    () => village.villagers.filter((v) => !v.isBaby && v.uuid !== selected.uuid && (v.state === 'SINGLE' || v.uuid === selected.courtingUuid)),
    [village.villagers, selected]
  );

  const activeFamilyHomes = useMemo(() => {
    const pairs: { bedId: string; cradleId: string; occupied: boolean }[] = [];
    for (const bed of village.doubleBeds) {
      for (const cradle of village.cradles) {
        if (isFamilyHome(bed, cradle)) {
          pairs.push({ bedId: bed.id, cradleId: cradle.id, occupied: Boolean(cradle.babyUuid) });
        }
      }
    }
    return pairs;
  }, [village.doubleBeds, village.cradles]);

  const counts = useMemo(() => {
    const married = village.villagers.filter((v) => v.state === 'MARRIED').length / 2;
    const engaged = village.villagers.filter((v) => v.state === 'ENGAGED').length / 2;
    const courting = village.villagers.filter((v) => v.state === 'COURTING').length / 2;
    const widowed = village.villagers.filter((v) => v.state === 'WIDOWED').length;
    return { married, engaged, courting, widowed };
  }, [village.villagers]);

  function handleGiveGift() {
    const targetPartner = selected.courtingUuid ?? (partnerOptions.some((p) => p.uuid === partnerUuid) ? partnerUuid : partnerOptions[0]?.uuid ?? null);
    const res = giveGiftAction(village, selected.uuid, targetPartner, selectedGift, config);
    onUpdateVillage(res.state, res.message);
  }

  function handlePropose() {
    const res = proposeAction(village, selected.uuid, config);
    onUpdateVillage(res.state, res.message);
  }

  function handleConfirmDivorce() {
    if (!selected.spouseUuid) return;
    const res = divorcePairAction(village, selected.uuid, selected.spouseUuid, divorceDialog.reason, config);
    setDivorceDialog({ open: false, reason: '' });
    onUpdateVillage(res.state, res.message);
  }

  function handleSpouseDeath() {
    const res = triggerSpouseDeathAction(village, selected.uuid, config);
    onUpdateVillage(res.state, res.message);
  }

  function handleRunCommand(e: React.FormEvent) {
    e.preventDefault();
    if (!commandInput.trim()) return;
    const res = executeCommand(village, commandInput, config);
    setCommandLog((prev) => [{ cmd: commandInput.trim(), output: res.output, ok: res.ok }, ...prev].slice(0, 6));
    if (res.ok && res.state !== village) {
      onUpdateVillage(res.state, res.output);
    }
  }

  const nbtPreview = useMemo(() => JSON.stringify({
    RelationshipData: {
      state: ['SINGLE', 'COURTING', 'ENGAGED', 'MARRIED', 'WIDOWED'].indexOf(selected.state),
      affection: selected.affection,
      spouseUuid: selected.spouseUuid,
      courtingUuid: selected.courtingUuid,
      giftLog: selected.giftLog.map((g) => ({ giver: g.giverUuid, item: g.itemId, day: g.day })),
      marriageDay: selected.marriageDay,
      standingScore: selected.standingScore,
      standingHistory: selected.standingHistory.slice(0, 5),
      widowedSince: selected.widowedSince,
      mourningTicksRemaining: selected.mourningTicksRemaining,
      isElder: selected.isElder,
      isMayor: selected.isMayor,
    },
  }, null, 2), [selected]);

  return (
    <div className="space-y-6">
      {/* Compact single-line summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-[#2A2A3E] bg-[#1B1A2A] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#2A2A3E]">
        <div className="px-4 py-3">
          <div className="text-xs text-slate-400">World Day</div>
          <div className="text-lg font-semibold text-white tabular-nums font-mono">Day {village.day}</div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-400">Married Pairs</div>
          <div className="text-lg font-semibold text-white tabular-nums">{counts.married}</div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-400">Engaged / Courting</div>
          <div className="text-lg font-semibold text-white tabular-nums">{counts.engaged} / {counts.courting}</div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-400">Family Homes (8×8×4)</div>
          <div className="text-lg font-semibold text-white tabular-nums">{activeFamilyHomes.length}</div>
        </div>
        <div className="px-4 py-3 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-400">Mayor Decree</div>
          <div className="text-sm font-medium text-slate-100 truncate">{village.activeDecree || 'None active'}</div>
        </div>
      </div>

      {/* Main 2-column workspace: Live Village Map + Villager Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_410px] gap-6 items-start">
        {/* Left: Interactive Village Map with Nametag Overlay */}
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#2A2A3E]">
            <div>
              <h2 className="text-sm font-semibold text-white">Live Village Preview — Oakridge</h2>
              <p className="text-xs text-slate-400">Click any villager to inspect TrackedData, give gifts, or run transitions.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleClientConfig('showRelationshipIcons')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  config.client.showRelationshipIcons
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#14141F] border-[#2A2A3E] text-slate-300 hover:bg-[#232336]'
                }`}
              >
                Icons: {config.client.showRelationshipIcons ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => onToggleClientConfig('showAffectionTooltip')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  config.client.showAffectionTooltip
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-[#14141F] border-[#2A2A3E] text-slate-300 hover:bg-[#232336]'
                }`}
              >
                Sneak %: {config.client.showAffectionTooltip ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateVillage(advanceDayAction(village, config), `Advanced world to Day ${village.day + 1}.`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#22C55E] text-slate-950 hover:bg-[#16A34A] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Advance Day
              </button>
              <button
                type="button"
                onClick={onResetVillage}
                aria-label="Reset simulation"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#2A2A3E] bg-[#14141F] text-slate-300 hover:text-white hover:bg-[#232336] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* 2D Village Spatial Field (Twilight Meadow Palette) */}
          <div
            data-testid="village-map"
            className="relative w-full h-[460px] overflow-hidden select-none"
            style={{
              backgroundColor: '#19281E',
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          >
            {/* Central Village Stone-Brick Paths */}
            <div className="absolute left-[46%] top-[14%] bottom-[12%] w-[8%] bg-[#3D414A] border-x border-[#525866]" />
            <div className="absolute top-[46%] left-[10%] right-[10%] h-[9%] bg-[#3D414A] border-y border-[#525866]" />

            {/* Wedding Hall / Chapel Structure (Sec. 10) */}
            <div className="absolute left-[38%] top-[6%] w-[24%] h-[20%] bg-[#221E2E] border border-[#473D5C] rounded-md shadow-md">
              <div className="flex items-center justify-between px-2 py-1 border-b border-[#3A324C] text-[11px] font-medium text-slate-200">
                <span>Wedding Hall</span>
                <span className="font-mono text-[10px] text-slate-400">12 seats</span>
              </div>
              {/* Altar Stand */}
              <div
                title="Altar Stand (Officiant POI)"
                className="absolute left-1/2 -translate-x-1/2 top-[48%] w-8 h-5 bg-amber-500/20 border border-amber-400/70 rounded-sm flex items-center justify-center text-[9px] font-mono font-semibold text-amber-200"
              >
                ALTAR
              </div>
              {/* Benches */}
              <div className="absolute bottom-2 left-3 w-7 h-1.5 bg-amber-700/80 rounded-xs" />
              <div className="absolute bottom-2 right-3 w-7 h-1.5 bg-amber-700/80 rounded-xs" />
            </div>

            {/* Family Home 1 (Double Bed + Cradle 8x8x4 box) */}
            <div className="absolute left-[7%] top-[20%] w-[23%] h-[28%] border border-dashed border-emerald-400/60 bg-emerald-950/35 rounded-md">
              <div className="px-2 py-1 text-[10px] font-medium text-emerald-300">
                Family Home 1 · 8×8×4 Detected
              </div>
            </div>

            {/* Unclaimed Home 2 (Double Bed + Empty Cradle) */}
            <div className="absolute left-[70%] top-[60%] w-[23%] h-[25%] border border-dashed border-slate-500/70 bg-[#14141F]/45 rounded-md">
              <div className="px-2 py-1 text-[10px] font-medium text-slate-300">
                Home 2 · 8×8×4 Ready
              </div>
            </div>

            {/* Village Registry Board Block */}
            <div
              title="Registry Board (5-tab GUI)"
              className="absolute left-[46.5%] top-[47.5%] w-[7%] h-[7%] bg-amber-900 border border-amber-500/60 rounded-xs flex items-center justify-center text-[9px] font-mono text-amber-100 shadow-xs"
            >
              BOARD
            </div>

            {/* Grave Marker near Arthur */}
            <div
              title="Grave Marker (Mourning visit point)"
              className="absolute left-[13%] top-[73%] w-4 h-5 bg-slate-600 border border-slate-400 rounded-t-sm flex items-center justify-center text-[9px] text-white font-bold"
            >
              +
            </div>

            {/* Double Beds */}
            {village.doubleBeds.map((bed) => (
              <div
                key={bed.id}
                style={{ left: `${bed.x}%`, top: `${bed.y}%` }}
                title={`Double Bed (${bed.ownerUuid ? 'Claimed' : 'Unclaimed'})`}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-6 rounded-xs border border-slate-900 shadow-xs overflow-hidden flex"
              >
                <div className="w-1/3 h-full bg-slate-100 border-r border-slate-400" />
                <div className="w-2/3 h-full" style={{ backgroundColor: bed.color }} />
              </div>
            ))}

            {/* Nursery Cradles */}
            {village.cradles.map((cradle) => (
              <div
                key={cradle.id}
                style={{ left: `${cradle.x}%`, top: `${cradle.y}%` }}
                title={cradle.babyUuid ? 'Cradle (Occupied)' : 'Cradle (Empty)'}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-5 rounded-xs border text-[8px] font-mono flex items-center justify-center ${
                  cradle.babyUuid
                    ? 'bg-amber-300 border-amber-700 text-amber-950 font-semibold'
                    : 'bg-amber-200/80 border-amber-700/70 text-amber-900'
                }`}
              >
                {cradle.babyUuid ? 'B' : '·'}
              </div>
            ))}

            {/* Relationship Link Lines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {village.villagers.map((v) => {
                const partnerId = v.spouseUuid ?? v.courtingUuid;
                if (!partnerId || v.uuid > partnerId) return null;
                const p = village.villagers.find((x) => x.uuid === partnerId);
                if (!p) return null;
                const stroke = v.state === 'MARRIED' ? '#EF4444' : v.state === 'ENGAGED' ? '#F59E0B' : '#F472B6';
                return (
                  <line
                    key={`${v.uuid}-${p.uuid}`}
                    x1={`${v.x}%`}
                    y1={`${v.y}%`}
                    x2={`${p.x}%`}
                    y2={`${p.y}%`}
                    stroke={stroke}
                    strokeWidth={v.state === 'MARRIED' ? 2 : 1.5}
                    strokeDasharray={v.state === 'MARRIED' ? undefined : '4 3'}
                    opacity={0.78}
                  />
                );
              })}
            </svg>

            {/* Villagers with Nametag Overlay (Sec. 5.2) */}
            {village.villagers.map((v) => {
              const meta = STATE_META[v.state];
              const isSelected = v.uuid === selected.uuid;
              return (
                <button
                  key={v.uuid}
                  type="button"
                  onClick={() => setSelectedUuid(v.uuid)}
                  style={{ left: `${v.x}%`, top: `${v.y}%` }}
                  aria-label={`Inspect ${v.name}, ${meta.label}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none z-10"
                >
                  {/* Minecraft-style nametag overlay */}
                  <div className="mb-1 px-1.5 py-0.5 bg-[#0D0D16]/90 border border-white/10 text-white text-[10px] leading-none rounded-xs whitespace-nowrap flex items-center gap-1 shadow-xs font-mono">
                    <span>{v.gender === 'F' ? '■' : '□'}</span>
                    <span>{v.name}</span>
                    {config.client.showRelationshipIcons && meta.glyph && (
                      <span style={{ color: meta.color === '#475569' ? '#CBD5E1' : meta.color }}>{meta.glyph}</span>
                    )}
                    {config.client.showAffectionTooltip && (
                      <span className="text-slate-300">{v.affection}%</span>
                    )}
                  </div>
                  {/* Villager Avatar */}
                  <div
                    className={`relative mx-auto w-7 h-7 rounded-sm border-2 flex items-center justify-center text-[11px] font-semibold text-white transition-transform ${
                      isSelected ? 'scale-110 border-emerald-400 ring-2 ring-emerald-500/60' : 'border-slate-200/85 group-hover:scale-105'
                    }`}
                    style={{ backgroundColor: v.color }}
                  >
                    {v.isBaby ? 'p' : v.name.slice(0, 1)}
                    {v.isMayor && (
                      <span title="Mayor Sash" className="absolute -right-1.5 -bottom-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-900" />
                    )}
                    {v.isElder && (
                      <span title="Elder" className="absolute -left-1.5 -bottom-1 w-2.5 h-2.5 rounded-full bg-slate-300 border border-slate-900" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Icon Legend Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-[#2A2A3E] bg-[#14141F] text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span><strong className="text-pink-400">♡</strong> Courting</span>
              <span><strong className="text-amber-400">♡○</strong> Engaged</span>
              <span><strong className="text-red-400">♥</strong> Married</span>
              <span><strong className="text-slate-300">💔</strong> Widowed</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">Amber dot = Mayor</span>
              <span className="text-slate-400">Gray dot = Elder</span>
            </div>
            <button
              type="button"
              onClick={onOpenCeremonyModal}
              className="text-emerald-400 font-medium hover:text-emerald-300 hover:underline whitespace-nowrap"
            >
              Open Officiant Ceremony GUI →
            </button>
          </div>
        </section>

        {/* Right: Selected Villager Inspector */}
        <aside className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2A2A3E] flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                {selected.name}
                <span className="text-xs font-normal text-slate-400">
                  {selected.profession} · {selected.ageDays}d
                </span>
              </h3>
              <div className="text-xs text-slate-400 mt-0.5 font-mono">
                {selected.uuid}
                {selected.isMayor ? ' · Mayor' : ''}
                {selected.isElder ? ' · Elder' : ''}
              </div>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-[#14141F] border border-[#262638] rounded-lg">
              <button
                type="button"
                onClick={() => setInspectorMode('controls')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  inspectorMode === 'controls' ? 'bg-[#22C55E] text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Actions
              </button>
              <button
                type="button"
                onClick={() => setInspectorMode('nbt')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  inspectorMode === 'nbt' ? 'bg-[#22C55E] text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                NBT
              </button>
            </div>
          </div>

          {inspectorMode === 'controls' ? (
            <div className="p-4 space-y-5">
              {/* Relationship State & Affection Meter */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Relationship State</span>
                  <span
                    className="font-semibold"
                    style={{ color: STATE_META[selected.state].color === '#475569' ? '#CBD5E1' : STATE_META[selected.state].color }}
                  >
                    {STATE_META[selected.state].glyph ? `${STATE_META[selected.state].glyph} ` : ''}
                    {STATE_META[selected.state].label}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Affection Meter</span>
                  <span className="font-mono tabular-nums font-semibold text-white">{selected.affection}/100</span>
                </div>
                <div className="w-full h-2.5 bg-[#12121C] rounded-full overflow-hidden border border-[#262638]">
                  <div
                    className="h-full transition-all duration-200 rounded-full"
                    style={{
                      width: `${selected.affection}%`,
                      background:
                        selected.affection >= config.affection.engagementThreshold
                          ? 'linear-gradient(90deg, #EC4899, #F59E0B)'
                          : selected.affection >= config.affection.courtingThreshold
                            ? '#EC4899'
                            : '#EF4444',
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                  <span>0</span>
                  <span>Court ({config.affection.courtingThreshold})</span>
                  <span>Engage ({config.affection.engagementThreshold})</span>
                  <span>100</span>
                </div>
              </div>

              {/* Standing Score & Spouse */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#2A2A3E] text-xs">
                <div>
                  <div className="text-slate-400">Standing Score</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-white">{selected.standingScore}</div>
                </div>
                <div>
                  <div className="text-slate-400">Spouse / Partner</div>
                  <div className="text-sm font-medium text-slate-100 truncate">
                    {village.villagers.find((v) => v.uuid === (selected.spouseUuid ?? selected.courtingUuid))?.name ?? 'None'}
                  </div>
                </div>
              </div>

              {/* Gift Exchange Controls */}
              <div className="space-y-2.5 pt-3 border-t border-[#2A2A3E]">
                <div className="text-xs font-semibold text-slate-200">Courtship Gift Exchange</div>
                {!selected.courtingUuid && selected.state === 'SINGLE' && !selected.isBaby && (
                  <label className="block text-xs text-slate-400">
                    Partner Villager
                    <select
                      value={partnerUuid}
                      onChange={(e) => setPartnerUuid(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 text-xs bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100"
                    >
                      {partnerOptions.map((p) => (
                        <option key={p.uuid} value={p.uuid}>
                          {p.name} ({p.profession})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Gift item"
                    value={selectedGift}
                    onChange={(e) => setSelectedGift(e.target.value)}
                    className="flex-1 px-2.5 py-2 text-xs bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100"
                  >
                    {Object.entries(config.gifts).map(([itemId, boost]) => (
                      <option key={itemId} value={itemId}>
                        {itemId.replace('minecraft:', '')} (+{boost})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleGiveGift}
                    disabled={selected.isBaby || selected.state === 'MARRIED' || selected.state === 'WIDOWED'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#22C55E] text-slate-950 hover:bg-[#16A34A] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    Give Gift
                  </button>
                </div>

                {/* Proposal Button */}
                {selected.state === 'COURTING' && (
                  <button
                    type="button"
                    onClick={handlePropose}
                    disabled={selected.affection < config.affection.engagementThreshold}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Propose Engagement ({selected.affection}/{config.affection.engagementThreshold})
                  </button>
                )}

                {selected.state === 'ENGAGED' && (
                  <button
                    type="button"
                    onClick={onOpenCeremonyModal}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-[#22C55E] text-slate-950 hover:bg-[#16A34A] hover:text-white transition-colors"
                  >
                    Schedule Wedding at Altar Stand
                  </button>
                )}

                {selected.state === 'MARRIED' && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDivorceDialog({ open: true, reason: '' })}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-[#2D2D42] bg-[#14141F] text-slate-200 hover:bg-[#232336]"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      Divorce
                    </button>
                    <button
                      type="button"
                      onClick={handleSpouseDeath}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-red-500/40 bg-red-950/30 text-red-300 hover:bg-red-950/60"
                    >
                      <HeartCrack className="w-3.5 h-3.5" />
                      Spouse Death
                    </button>
                  </div>
                )}

                {selected.state === 'WIDOWED' && (
                  <div className="p-2.5 bg-[#14141F] border border-[#2A2A3E] rounded-lg text-xs text-slate-300">
                    Mourning active · {selected.mourningTicksRemaining.toLocaleString()} ticks remaining · −{config.mourning.workSpeedDebuffPercent}% work speed
                  </div>
                )}
              </div>

              {/* Divorce Confirm Inline Dialog */}
              {divorceDialog.open && (
                <div className="p-3 bg-red-950/30 border border-red-500/40 rounded-lg space-y-2">
                  <div className="text-xs font-semibold text-red-200">Confirm Divorce (−{config.divorce.standingPenalty} standing)</div>
                  <input
                    type="text"
                    value={divorceDialog.reason}
                    onChange={(e) => setDivorceDialog((d) => ({ ...d, reason: e.target.value }))}
                    placeholder="Optional reason (stored in standingHistory)"
                    className="w-full px-2.5 py-1.5 text-xs bg-[#12121C] border border-red-500/35 rounded-md text-slate-100 placeholder:text-slate-500"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDivorceDialog({ open: false, reason: '' })}
                      className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDivorce}
                      className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700"
                    >
                      Confirm Divorce
                    </button>
                  </div>
                </div>
              )}

              {/* Recent Gift History */}
              <div className="pt-3 border-t border-[#2A2A3E]">
                <div className="text-xs font-semibold text-slate-200 mb-2">Gift History ({selected.giftLog.length}/10)</div>
                {selected.giftLog.length === 0 ? (
                  <p className="text-xs text-slate-400">No gifts logged yet.</p>
                ) : (
                  <ul className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                    {selected.giftLog.map((g, i) => (
                      <li key={i} className="flex items-center justify-between text-slate-300">
                        <span>{g.giverName} · {g.itemId.replace('minecraft:', '')}</span>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">Day {g.day}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4">
              <pre className="p-3 bg-[#0D0D16] border border-[#262638] text-slate-100 rounded-lg text-[11px] leading-relaxed font-mono overflow-x-auto max-h-[420px]">
                {nbtPreview}
              </pre>
            </div>
          )}
        </aside>
      </div>

      {/* Bottom 2-column strip: Live /vrelations Console + Event Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Terminal className="w-4 h-4 text-emerald-400" />
            Live /vrelations Command Runner
          </div>
          <form onSubmit={handleRunCommand} className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Run vrelations command"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              className="flex-1 px-3 py-2 text-xs font-mono bg-[#12121C] border border-[#2D2D42] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70"
              placeholder="/vrelations info Clara"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#22C55E] text-slate-950 rounded-lg hover:bg-[#16A34A] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Run
            </button>
          </form>
          <div className="space-y-1.5 max-h-36 overflow-y-auto font-mono text-[11px]">
            {commandLog.map((entry, idx) => (
              <div key={idx} className="p-2 rounded-lg bg-[#12121C] border border-[#262638]">
                <div className="text-slate-400">&gt; {entry.cmd}</div>
                <div className={entry.ok ? 'text-emerald-300' : 'text-red-300'}>{entry.output}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[#1B1A2A] border border-[#2A2A3E] rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-white">Village Event Log</h3>
          <ul className="space-y-2 max-h-48 overflow-y-auto text-xs">
            {village.eventLog.map((ev, i) => (
              <li key={i} className="flex items-start justify-between gap-3 py-1.5 border-b border-[#262638] last:border-b-0">
                <span className="text-slate-200">{ev.message}</span>
                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">Day {ev.day}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
