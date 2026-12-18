import React, { useMemo, useState } from 'react';
import {
  Confederation,
  DecisionMemoryEntry,
  GameState,
  LeagueRankingEntry,
  SignatureMoveCategory,
} from '../types/game';
import {
  computePlayingIdentity,
  formatAttributeLabel,
  SIGNATURE_MOVES_BY_ID,
  SIGNATURE_MOVES_CATALOG,
} from '../engine/signatureMovesEngine';
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles, Trophy, History } from 'lucide-react';

const SIGNATURE_CATEGORIES: ('All' | SignatureMoveCategory)[] = [
  'All',
  'Dribbling',
  'Passing & Playmaking',
  'Shooting',
  'Movement & Attacking',
  'Defending',
  'Goalkeeping',
];

function getAllPlayerAttrs(state: GameState): Record<string, number> {
  const a = state.player.attributes;
  return {
    ...a.technical,
    ...a.physical,
    ...a.mental,
    ...a.goalkeeper,
  };
}

export const SignatureProfileView: React.FC<{ state: GameState }> = ({ state }) => {
  const [catFilter, setCatFilter] = useState<'All' | SignatureMoveCategory>('All');
  const [showAllPositions, setShowAllPositions] = useState(false);

  const p = state.player;
  const attrs = getAllPlayerAttrs(state);
  const identity = computePlayingIdentity(p, state.signatureMoves, state.decisionMemory);

  const unlockedMoves = state.signatureMoves.filter((m) => m.level !== 'Locked');
  const totalSuccesses = state.signatureMoves.reduce((s, m) => s + m.successfulUses, 0);
  const mostUsed = [...unlockedMoves].sort((a, b) => b.successfulUses - a.successfulUses)[0];
  const mostUsedDef = mostUsed ? SIGNATURE_MOVES_BY_ID.get(mostUsed.moveId) : undefined;

  const progressById = new Map(state.signatureMoves.map((m) => [m.moveId, m]));

  const visibleDefs = SIGNATURE_MOVES_CATALOG.filter((def) => {
    if (catFilter !== 'All' && def.category !== catFilter) return false;
    if (showAllPositions) return true;
    const prog = progressById.get(def.id);
    if (prog && prog.level !== 'Locked') return true;
    return (
      def.allowedPositions.includes(p.primaryPosition) ||
      (p.secondaryPosition ? def.allowedPositions.includes(p.secondaryPosition) : false)
    );
  });

  return (
    <div className="space-y-6">
      {/* Playing Identity Summary */}
      <div className="bg-[#101829] border border-white/8 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Playing Identity · {p.primaryPosition}
          </p>
          <h2 className="text-2xl font-bold text-white">{identity.title}</h2>
          <p className="text-sm text-slate-300 max-w-2xl">{identity.subtitle}</p>
        </div>

        <div className="grid grid-cols-3 gap-5 shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 pt-4 lg:pt-0 lg:pl-6">
          <div>
            <p className="text-xs text-slate-400">Unlocked</p>
            <p className="text-2xl font-bold text-emerald-400 tabular-nums mt-0.5">
              {unlockedMoves.length}/{SIGNATURE_MOVES_CATALOG.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Signature Uses</p>
            <p className="text-2xl font-bold text-white tabular-nums mt-0.5">{totalSuccesses}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Trademark Move</p>
            <p className="text-sm font-semibold text-white mt-1.5 truncate max-w-[160px]">
              {mostUsedDef ? mostUsedDef.name : 'None Unlocked Yet'}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#101829] border border-white/8 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {SIGNATURE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                catFilter === cat
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#080E1A] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showAllPositions}
            onChange={(e) => setShowAllPositions(e.target.checked)}
          />
          Show all positions ({SIGNATURE_MOVES_CATALOG.length})
        </label>
      </div>

      {/* Signature Move Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleDefs.map((def) => {
          const prog = progressById.get(def.id);
          const level = prog?.level || 'Locked';
          const isUnlocked = level !== 'Locked';
          const pAttr = attrs[def.primaryAttr] ?? p.ovr;
          const sAttr = attrs[def.secondaryAttr] ?? p.ovr;

          const unlockPct = Math.min(
            100,
            Math.round(
              ((Math.min(1, pAttr / def.minAttrThreshold) +
                Math.min(1, sAttr / def.secondaryAttrThreshold) +
                Math.min(1, (prog?.actionCountTowardUnlock || 0) / def.requiredSuccessfulActions) +
                Math.min(1, (prog?.consistentMatches || 0) / def.requiredMatchesConsistency)) /
                4) *
                100
            )
          );

          return (
            <div
              key={def.id}
              className={`rounded-xl p-5 border space-y-3 ${
                isUnlocked
                  ? 'bg-[#101829] border-emerald-500/35'
                  : 'bg-[#0C1322] border-white/8'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-400">
                    {def.category} · <span className={isUnlocked ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>{level}</span>
                  </p>
                  <h3 className="text-base font-bold text-white mt-0.5">{def.name}</h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
                  {isUnlocked ? `${prog?.successfulUses || 0}/${prog?.totalAttempts || 0} uses` : `${unlockPct}% ready`}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>

              {isUnlocked ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Mastery Progression</span>
                    <span className="font-mono tabular-nums text-emerald-400">
                      {level === 'Mastered' ? 'Mastered' : `${prog?.progressXp || 0}/100 XP`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${level === 'Mastered' ? 100 : Math.max(8, prog?.progressXp || 0)}%` }}
                    />
                  </div>
                  {prog?.bestMatchDescription && (
                    <p className="text-[11px] text-slate-400">
                      Best Match: <span className="text-slate-200">{prog.bestMatchDescription}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2 pt-1 text-[11px] text-slate-400">
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.max(4, unlockPct)}%` }} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 tabular-nums pt-1">
                    <span>
                      {formatAttributeLabel(def.primaryAttr)}: <strong className={pAttr >= def.minAttrThreshold ? 'text-emerald-400' : 'text-slate-200'}>{pAttr}/{def.minAttrThreshold}</strong>
                    </span>
                    <span>
                      {formatAttributeLabel(def.secondaryAttr)}: <strong className={sAttr >= def.secondaryAttrThreshold ? 'text-emerald-400' : 'text-slate-200'}>{sAttr}/{def.secondaryAttrThreshold}</strong>
                    </span>
                    <span>
                      Actions: <strong className={(prog?.actionCountTowardUnlock || 0) >= def.requiredSuccessfulActions ? 'text-emerald-400' : 'text-slate-200'}>{prog?.actionCountTowardUnlock || 0}/{def.requiredSuccessfulActions}</strong>
                    </span>
                    <span>
                      Consistent Matches: <strong className={(prog?.consistentMatches || 0) >= def.requiredMatchesConsistency ? 'text-emerald-400' : 'text-slate-200'}>{prog?.consistentMatches || 0}/{def.requiredMatchesConsistency}</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const DecisionHistoryView: React.FC<{ state: GameState }> = ({ state }) => {
  const [contextFilter, setContextFilter] = useState<'All' | DecisionMemoryEntry['context']>('All');
  const dm = state.decisionMemory;
  const t = dm.tendencies;

  const filteredEntries = dm.entries.filter((e) => contextFilter === 'All' || e.context === contextFilter);

  const tendencyRows = [
    { label: 'Risk Appetite', val: t.riskAppetite, note: t.riskAppetite >= 62 ? 'Bold & aggressive' : t.riskAppetite <= 40 ? 'Calculated & cautious' : 'Balanced' },
    { label: 'Creativity', val: t.creativity, note: t.creativity >= 62 ? 'Line-breaking flair' : 'Structured' },
    { label: 'Reliability', val: t.reliability, note: t.reliability >= 65 ? 'High ball security' : 'Developing consistency' },
    { label: 'Professionalism', val: t.professionalism, note: t.professionalism >= 68 ? 'Model training & media poise' : 'Growing maturity' },
    { label: 'Composure', val: t.composureUnderPressure, note: t.composureUnderPressure >= 65 ? 'Calm in key moments' : 'Tested under press' },
    { label: 'Team Orientation', val: t.teamOrientation, note: t.teamOrientation >= 65 ? 'Squad-first mindset' : 'Individual initiative' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> Decision Profile & Tendencies
            </p>
            <h2 className="text-xl font-bold text-white mt-0.5">How Your Choices Shape Your Career</h2>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">{dm.entries.length} decisions recorded</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {tendencyRows.map((row) => (
            <div key={row.label} className="p-3.5 rounded-lg bg-[#080E1A] border border-white/6 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">{row.label}</span>
                <span className="font-mono tabular-nums font-bold text-emerald-400">{row.val}/100</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${row.val}%` }} />
              </div>
              <p className="text-[11px] text-slate-400">{row.note}</p>
            </div>
          ))}
        </div>

        {dm.lastTurnaroundNotes.length > 0 && (
          <div className="pt-2 border-t border-white/8 space-y-1.5">
            <p className="text-xs font-medium text-slate-400">Coach & Pundit Reputation Notes</p>
            {dm.lastTurnaroundNotes.map((note, idx) => (
              <p key={idx} className="text-xs text-slate-200">
                · {note}
              </p>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Recorded Decisions Timeline</h3>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Match', 'Training', 'Manager', 'Teammate', 'Media', 'Transfer'] as const).map((ctx) => (
              <button
                key={ctx}
                type="button"
                onClick={() => setContextFilter(ctx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  contextFilter === ctx
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#080E1A] border border-white/10 text-slate-300'
                }`}
              >
                {ctx}
              </button>
            ))}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            No decisions recorded in this category yet. Confirm match key moments, coach training prompts, manager talks, or interviews to build your history.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((entry) => (
              <div key={entry.id} className="p-4 rounded-xl bg-[#080E1A] border border-white/8 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-400 font-medium">
                    {entry.context} · {entry.toneOrStyle} · <span className="tabular-nums text-slate-400">{entry.date}</span>
                  </span>
                  <span className="text-slate-300 font-medium">{entry.outcome}</span>
                </div>
                <p className="text-sm font-semibold text-white">{entry.choiceLabel}</p>
                <p className="text-xs text-slate-400">{entry.situation}</p>
                <p className="text-xs text-slate-300 pt-0.5">Impact: {entry.impactSummary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const WorldRankingsView: React.FC<{ state: GameState }> = ({ state }) => {
  const [confFilter, setConfFilter] = useState<'ALL' | Confederation>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [includeYouth, setIncludeYouth] = useState(false);
  const [selectedLeague, setSelectedLeague] = useState<LeagueRankingEntry | null>(
    state.leagueRankings[0] || null
  );

  const userClub = state.clubs.find((c) => c.id === state.player.clubId);

  const filtered = useMemo(() => {
    return state.leagueRankings.filter((r) => {
      if (!includeYouth && r.isYouth) return false;
      if (confFilter !== 'ALL' && r.confederation !== confFilter) return false;
      if (countryFilter !== 'ALL' && r.countryId !== countryFilter) return false;
      return true;
    });
  }, [state.leagueRankings, includeYouth, confFilter, countryFilter]);

  const userLeagueEntry = state.leagueRankings.find((r) => r.leagueId === userClub?.leagueId);

  return (
    <div className="space-y-6">
      {/* Top Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <p className="text-xs text-slate-400">Your Club&apos;s League</p>
          <p className="text-lg font-bold text-white mt-1 truncate">
            {userLeagueEntry ? `${userLeagueEntry.countryFlag} ${userLeagueEntry.leagueName}` : 'Domestic Setup'}
          </p>
          <p className="text-xs text-emerald-400 tabular-nums mt-1">
            {userLeagueEntry
              ? `World Rank #${userLeagueEntry.rank} · Strength ${userLeagueEntry.strengthScore.toFixed(1)}/100`
              : 'Compete to earn senior league status'}
          </p>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <p className="text-xs text-slate-400">#1 Ranked World League</p>
          <p className="text-lg font-bold text-white mt-1 truncate">
            {state.leagueRankings[0]
              ? `${state.leagueRankings[0].countryFlag} ${state.leagueRankings[0].leagueName}`
              : '—'}
          </p>
          <p className="text-xs text-slate-300 tabular-nums mt-1">
            Strength Score {state.leagueRankings[0]?.strengthScore.toFixed(1) || '—'}/100
          </p>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <p className="text-xs text-slate-400">Evaluated Leagues</p>
          <p className="text-2xl font-bold text-white tabular-nums mt-1">{state.leagueRankings.length}</p>
          <p className="text-xs text-slate-400 mt-1">Recalculated every season across 10 weighted metrics</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#101829] border border-white/8 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'UEFA', 'CONMEBOL', 'AFC', 'CAF', 'CONCACAF', 'OFC'] as const).map((conf) => (
            <button
              key={conf}
              type="button"
              onClick={() => setConfFilter(conf)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                confFilter === conf
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#080E1A] border border-white/10 text-slate-300'
              }`}
            >
              {conf === 'ALL' ? 'Global' : conf}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter league rankings by country"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-white"
          >
            <option value="ALL">All Countries</option>
            {state.countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeYouth}
              onChange={(e) => setIncludeYouth(e.target.checked)}
            />
            Include Youth Leagues
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Rankings Table */}
        <div className="lg:col-span-2 bg-[#101829] border border-white/8 rounded-xl p-5 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-emerald-400" /> Global League Strength Table
            </h3>
            <span className="text-xs text-slate-400">Click a league to inspect metric breakdown</span>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-white/8">
                <th className="text-left py-2 w-12">Rank</th>
                <th className="text-left py-2">League</th>
                <th className="text-left py-2">Country</th>
                <th className="text-right py-2">Strength Score</th>
                <th className="text-right py-2">Prev Rank</th>
                <th className="text-right py-2">Movement</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const isUserLeague = row.leagueId === userClub?.leagueId;
                const isSelected = selectedLeague?.leagueId === row.leagueId;
                return (
                  <tr
                    key={row.leagueId}
                    onClick={() => setSelectedLeague(row)}
                    className={`border-b border-white/5 last:border-0 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-950/40 text-white'
                        : isUserLeague
                          ? 'bg-emerald-950/20 text-emerald-300'
                          : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    <td className="py-2.5 font-mono tabular-nums font-bold text-slate-300">#{row.rank}</td>
                    <td className="py-2.5 font-medium">
                      {row.leagueName}
                      {row.isYouth ? ' (Youth)' : ` · Tier ${row.tier}`}
                    </td>
                    <td className="py-2.5 text-slate-300">
                      {row.countryFlag} {row.countryName}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-bold text-emerald-400">
                      {row.strengthScore.toFixed(1)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-400">
                      #{row.previousRank}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {row.movement > 0 ? (
                        <span className="inline-flex items-center justify-end gap-0.5 text-emerald-400">
                          <ArrowUpRight className="w-3.5 h-3.5" />+{row.movement}
                        </span>
                      ) : row.movement < 0 ? (
                        <span className="inline-flex items-center justify-end gap-0.5 text-rose-400">
                          <ArrowDownRight className="w-3.5 h-3.5" />{row.movement}
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-end text-slate-500">
                          <Minus className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Breakdown Inspector + Seasonal History */}
        <div className="space-y-5">
          {selectedLeague && (
            <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
              <div>
                <p className="text-xs text-emerald-400">
                  {selectedLeague.countryFlag} {selectedLeague.countryName} · {selectedLeague.confederation}
                </p>
                <h3 className="text-base font-bold text-white mt-0.5">{selectedLeague.leagueName}</h3>
                <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                  Rank #{selectedLeague.rank} · Composite Strength {selectedLeague.strengthScore.toFixed(1)}/100
                </p>
              </div>
              <div className="space-y-2 text-xs pt-2 border-t border-white/8">
                {[
                  { label: 'Starting XI Quality', val: selectedLeague.breakdown.startingXIQuality },
                  { label: 'Average Player Ability', val: selectedLeague.breakdown.avgPlayerAbility },
                  { label: 'Top Club Strength', val: selectedLeague.breakdown.topClubStrength },
                  { label: 'Continental Performance', val: selectedLeague.breakdown.continentalResults },
                  { label: 'Club Finances', val: selectedLeague.breakdown.clubFinances },
                  { label: 'Manager & Facilities', val: selectedLeague.breakdown.managerAndFacilities },
                  { label: 'Squad Depth', val: selectedLeague.breakdown.squadDepth },
                  { label: 'Recent League Form', val: selectedLeague.breakdown.recentPerformance },
                  { label: 'Youth Development', val: selectedLeague.breakdown.youthDevelopment },
                  { label: 'Competitive Balance', val: selectedLeague.breakdown.competitiveBalance },
                ].map((m) => (
                  <div key={m.label} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">{m.label}</span>
                      <span className="font-mono tabular-nums text-white font-semibold">{m.val.toFixed(1)}</span>
                    </div>
                    <div className="h-1 rounded-full bg-white/8 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, m.val)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Historical Ranking Snapshots</h3>
            {state.leagueRankingHistory.length === 0 ? (
              <p className="text-xs text-slate-400">
                Complete a full campaign to track year-over-year league strength rises and falls.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {state.leagueRankingHistory.slice(0, 3).map((snap) => (
                  <div key={snap.season} className="p-3 rounded-lg bg-[#080E1A] border border-white/6 space-y-1">
                    <p className="font-semibold text-emerald-400 tabular-nums">{snap.season}/{snap.season + 1} Top 5</p>
                    {snap.topLeagues.slice(0, 5).map((tl) => (
                      <div key={tl.leagueId} className="flex justify-between text-slate-300">
                        <span className="truncate">#{tl.rank} {tl.leagueName}</span>
                        <span className="font-mono tabular-nums text-white">{tl.strengthScore.toFixed(1)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
