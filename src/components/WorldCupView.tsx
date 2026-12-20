import React, { useMemo, useState } from 'react';
import { Confederation, Fixture, GameState } from '../types/game';
import wcHero from '../assets/images/worldcup_trophy_hero_1797514441001.jpg';
import {
  canSimulateWorldCupStage,
  createInitialWorldCup,
  getUpcomingWorldCupEditions,
  sortGroupTeams,
} from '../engine/worldCupEngine';
import { Trophy, PlayCircle, FastForward, Calendar, Lock } from 'lucide-react';

interface WorldCupViewProps {
  state: GameState;
  onSimulateGroupStage: () => void;
  onAdvanceKnockout: () => void;
  onAdvanceNextEdition: () => void;
  onPlayWorldCupMatch: (fixture: Fixture) => void;
}

export const WorldCupView: React.FC<WorldCupViewProps> = ({
  state,
  onSimulateGroupStage,
  onAdvanceKnockout,
  onAdvanceNextEdition,
  onPlayWorldCupMatch,
}) => {
  const activeWc = state.worldCup;
  const upcomingEditions = useMemo(
    () => getUpcomingWorldCupEditions(activeWc.year, 3),
    [activeWc.year]
  );
  const [selectedYear, setSelectedYear] = useState<number>(activeWc.year);
  const [tab, setTab] = useState<'groups' | 'fixtures' | 'knockout' | 'qualification' | 'awards'>('groups');
  const [confFilter, setConfFilter] = useState<Confederation>('UEFA');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');

  const isPreview = selectedYear !== activeWc.year;
  const wc = useMemo(() => {
    if (!isPreview) return activeWc;
    return createInitialWorldCup(state.countries, selectedYear, state.settings.worldCupFormat);
  }, [activeWc, isPreview, selectedYear, state.countries, state.settings.worldCupFormat]);

  const userCountry = state.countries.find((c) => c.name === state.player.nationality);
  const userInWC = userCountry ? wc.teams.some((t) => t.countryId === userCountry.id) : false;

  const nextUserWcGroupMatch = !isPreview && userCountry
    ? wc.groupMatches.find((m) => !m.played && (m.homeId === userCountry.id || m.awayId === userCountry.id))
    : undefined;

  const nextUserWcKoMatch = !isPreview && userCountry
    ? wc.knockoutMatches.find((m) => !m.played && (m.homeId === userCountry.id || m.awayId === userCountry.id))
    : undefined;

  const activeUserWcMatch = nextUserWcGroupMatch || nextUserWcKoMatch;
  const wcStageGate = canSimulateWorldCupStage(activeWc, state.currentDate);
  const userWcMatchUnlocked = Boolean(
    activeUserWcMatch && (!activeUserWcMatch.date || state.currentDate >= activeUserWcMatch.date)
  );

  const groupLetters = Array.from(new Set(wc.teams.map((t) => t.group))).sort();
  const koStages = Array.from(new Set(wc.knockoutMatches.map((m) => m.stage)));
  const filteredFixtures =
    groupFilter === 'ALL'
      ? wc.groupMatches
      : wc.groupMatches.filter((m) => m.group === groupFilter);

  const handleLaunchUserWcMatch = () => {
    if (!activeUserWcMatch) return;
    onPlayWorldCupMatch({
      id: activeUserWcMatch.id,
      competitionId: `wc_${wc.year}`,
      competitionName: `FIFA World Cup ${wc.year} (${activeUserWcMatch.stage})`,
      competitionType: 'World Cup',
      date: activeUserWcMatch.date || state.currentDate,
      homeClubId: activeUserWcMatch.homeId,
      awayClubId: activeUserWcMatch.awayId,
      homeName: activeUserWcMatch.homeName,
      awayName: activeUserWcMatch.awayName,
      isKnockout: activeUserWcMatch.stage !== 'Group',
      played: false,
    });
  };

  const handleAdvanceAndFocusNext = () => {
    const nextYear = activeWc.year + 4;
    onAdvanceNextEdition();
    setSelectedYear(nextYear);
    setTab('groups');
  };

  return (
    <div className="space-y-6">
      {/* Edition Switcher: Active + Next World Cup Editions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {upcomingEditions.map((ed) => {
          const isSelected = selectedYear === ed.year;
          const isCurrent = ed.year === activeWc.year;
          return (
            <button
              key={ed.year}
              type="button"
              onClick={() => {
                setSelectedYear(ed.year);
                setGroupFilter('ALL');
              }}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-emerald-950/35 border-emerald-500/60'
                  : 'bg-[#101829] border-white/8 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">World Cup {ed.year}</span>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide ${
                    isCurrent
                      ? 'text-emerald-400'
                      : 'text-sky-400'
                  }`}
                >
                  {isCurrent ? activeWc.phase : 'Upcoming'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">{ed.host}</p>
              <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {ed.dateWindow}
              </p>
            </button>
          );
        })}
      </div>

      {/* Hero Banner */}
      <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#101829]">
        <img
          src={wcHero}
          alt="FIFA World Cup Trophy"
          referrerPolicy="no-referrer"
          className="w-full h-48 object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080E1A] via-[#080E1A]/85 to-transparent" />
        <div className="absolute inset-0 p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-400">
              {wc.format} Format · Host: {wc.hostCountry} · {isPreview ? 'Upcoming Edition Preview' : `Phase: ${wc.phase}`}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              FIFA World Cup {wc.year}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {isPreview
                ? `Projected draw and scheduled fixtures for ${wc.year} (${wc.hostCountry}). Finish ${activeWc.year} to advance here.`
                : userInWC
                  ? `${userCountry?.flag} ${userCountry?.name} are competing in the tournament.`
                  : `${userCountry?.name || 'Your nation'} status: tracking global competition.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isPreview && activeUserWcMatch && state.player.nationalTeamStatus.currentLevel === 'Senior' && (
              <button
                type="button"
                disabled={!userWcMatchUnlocked}
                title={
                  userWcMatchUnlocked
                    ? undefined
                    : `Scheduled for ${activeUserWcMatch.date} — advance the calendar to play.`
                }
                onClick={handleLaunchUserWcMatch}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
              >
                {userWcMatchUnlocked ? <PlayCircle className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                {userWcMatchUnlocked
                  ? `Play ${activeUserWcMatch.homeName} vs ${activeUserWcMatch.awayName}`
                  : `Match unlocks ${activeUserWcMatch.date}`}
              </button>
            )}
            {!isPreview && wc.phase === 'GroupStage' && (
              <button
                type="button"
                disabled={!wcStageGate.allowed}
                title={
                  wcStageGate.allowed
                    ? undefined
                    : `Cannot simulate yet — group stage concludes on ${wcStageGate.unlockDate}.`
                }
                onClick={onSimulateGroupStage}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
              >
                {wcStageGate.allowed ? <FastForward className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                {wcStageGate.allowed
                  ? `Simulate Group Stage & Draw ${wc.format === '32-Team' ? 'R16' : 'R32'}`
                  : `Locked until ${wcStageGate.unlockDate}`}
              </button>
            )}
            {!isPreview && wc.phase === 'Knockout' && (
              <button
                type="button"
                disabled={!wcStageGate.allowed}
                title={
                  wcStageGate.allowed
                    ? undefined
                    : `Cannot simulate yet — next knockout round date is ${wcStageGate.unlockDate}.`
                }
                onClick={onAdvanceKnockout}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
              >
                {wcStageGate.allowed ? <FastForward className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                {wcStageGate.allowed
                  ? 'Simulate Next Knockout Round'
                  : `Locked until ${wcStageGate.unlockDate}`}
              </button>
            )}
            {!isPreview && wc.phase === 'Completed' && wc.championName && (
              <>
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold">
                  <Trophy className="w-4 h-4" />
                  Champions: {wc.championName}
                </div>
                <button
                  type="button"
                  onClick={handleAdvanceAndFocusNext}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <FastForward className="w-4 h-4" />
                  Advance to World Cup {activeWc.year + 4}
                </button>
              </>
            )}
            {isPreview && (
              <button
                type="button"
                onClick={() => setSelectedYear(activeWc.year)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-white text-xs font-semibold cursor-pointer"
              >
                Return to Active {activeWc.year} Edition
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#101829] border border-white/10 w-fit">
        {[
          { id: 'groups', label: `Groups (${groupLetters.length})` },
          { id: 'fixtures', label: `Fixtures (${wc.groupMatches.length})` },
          { id: 'knockout', label: 'Knockout Bracket' },
          { id: 'qualification', label: 'Regional Qualification' },
          { id: 'awards', label: 'Awards & History' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              tab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'groups' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {groupLetters.map((g) => {
            const gTeams = sortGroupTeams(wc.teams.filter((t) => t.group === g));
            return (
              <div key={g} className="bg-[#101829] border border-white/8 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white">Group {g}</h3>
                  <span className="text-[11px] text-slate-400">
                    {wc.format === '32-Team' ? 'Top 2 advance' : 'Top 2 + 8 Best 3rd'}
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/8">
                      <th className="text-left pb-1.5 font-medium">Team</th>
                      <th className="text-right pb-1.5 font-medium">P</th>
                      <th className="text-right pb-1.5 font-medium">GD</th>
                      <th className="text-right pb-1.5 font-medium">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gTeams.map((tm, idx) => (
                      <tr
                        key={tm.countryId}
                        className={`border-b border-white/5 last:border-0 ${
                          tm.countryId === userCountry?.id ? 'text-emerald-300 font-semibold' : 'text-slate-200'
                        }`}
                      >
                        <td className="py-2 pr-2 truncate max-w-[140px]">
                          <span className={`inline-block w-3 text-[10px] mr-1 ${idx < 2 || tm.qualifiedKnockout ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {idx + 1}
                          </span>
                          {tm.flag} {tm.name}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums">{tm.played}</td>
                        <td className="py-2 text-right font-mono tabular-nums">{tm.gd > 0 ? `+${tm.gd}` : tm.gd}</td>
                        <td className="py-2 text-right font-mono tabular-nums font-bold">{tm.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'fixtures' && (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">
              World Cup {wc.year} Group Fixtures ({wc.hostCountry})
            </h3>
            <select
              aria-label="Filter World Cup group fixtures"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-white"
            >
              <option value="ALL">All Groups</option>
              {groupLetters.map((g) => (
                <option key={g} value={g}>Group {g}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredFixtures.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-lg bg-[#080E1A] border border-white/6 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Group {m.group}</span>
                  <span className="font-mono tabular-nums">{m.date || `${wc.year}-06`}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate flex-1 text-slate-100">{m.homeFlag} {m.homeName}</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-400 px-1.5">
                    {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'vs'}
                  </span>
                  <span className="truncate flex-1 text-right text-slate-100">{m.awayName} {m.awayFlag}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'knockout' && (
        <div className="space-y-5">
          {wc.knockoutMatches.length === 0 ? (
            <div className="bg-[#101829] border border-white/8 rounded-xl p-6 text-sm text-slate-400">
              {isPreview
                ? `Knockout bracket for World Cup ${wc.year} unlocks once that edition reaches the knockout stage.`
                : `Complete or simulate the Group Stage to seed the ${wc.format === '32-Team' ? 'Round of 16' : 'Round of 32'} knockout bracket.`}
            </div>
          ) : (
            koStages.map((stage) => {
              const matches = wc.knockoutMatches.filter((m) => m.stage === stage);
              return (
                <div key={stage} className="bg-[#101829] border border-white/8 rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-emerald-400 mb-3">
                    {stage === 'R32'
                      ? 'Round of 32'
                      : stage === 'R16'
                        ? 'Round of 16'
                        : stage === 'QF'
                          ? 'Quarter-Finals'
                          : stage === 'SF'
                            ? 'Semi-Finals'
                            : stage === 'ThirdPlace'
                              ? 'Third-Place Playoff'
                              : 'World Cup Final'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {matches.map((m) => (
                      <div key={m.id} className="p-3 rounded-lg bg-[#080E1A] border border-white/6 text-xs space-y-1.5">
                        {m.date && (
                          <p className="text-[10px] font-mono tabular-nums text-slate-500">{m.date}</p>
                        )}
                        <div className="flex items-center justify-between">
                          <span className={m.winnerId === m.homeId ? 'font-bold text-emerald-300' : 'text-slate-200'}>
                            {m.homeFlag} {m.homeName}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-white">
                            {m.played ? m.homeGoals : '-'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className={m.winnerId === m.awayId ? 'font-bold text-emerald-300' : 'text-slate-200'}>
                            {m.awayFlag} {m.awayName}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-white">
                            {m.played ? m.awayGoals : '-'}
                          </span>
                        </div>
                        {m.played && m.homePens !== undefined && (
                          <p className="text-[11px] text-emerald-400 tabular-nums">
                            Pens: {m.homePens}-{m.awayPens}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'qualification' && (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as Confederation[]).map((conf) => (
              <button
                key={conf}
                type="button"
                onClick={() => setConfFilter(conf)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  confFilter === conf ? 'bg-emerald-600 text-white' : 'bg-[#080E1A] text-slate-300'
                }`}
              >
                {conf}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-white/8">
                  <th className="text-left py-2">Nation</th>
                  <th className="text-right py-2">Played</th>
                  <th className="text-right py-2">GD</th>
                  <th className="text-right py-2">Points</th>
                  <th className="text-right py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {(wc.qualificationStandings[confFilter] || []).map((row) => (
                  <tr key={row.countryId} className="border-b border-white/5 last:border-0">
                    <td className="py-2.5 text-slate-100">{row.flag} {row.name}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">{row.played}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">{row.gd}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-white">{row.points}</td>
                    <td className={`py-2.5 text-right font-medium ${row.qualified ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {row.qualified ? 'Qualified' : 'Eliminated'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'awards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">{wc.year} Tournament Awards</h3>
            {!isPreview && wc.awards ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between p-3 rounded-lg bg-[#080E1A]">
                  <span className="text-slate-400">Golden Ball</span>
                  <span className="font-semibold text-emerald-400">{wc.awards.goldenBall}</span>
                </div>
                <div className="flex justify-between p-3 rounded-lg bg-[#080E1A]">
                  <span className="text-slate-400">Golden Boot</span>
                  <span className="font-semibold text-white">{wc.awards.goldenBoot}</span>
                </div>
                <div className="flex justify-between p-3 rounded-lg bg-[#080E1A]">
                  <span className="text-slate-400">Golden Glove</span>
                  <span className="font-semibold text-white">{wc.awards.goldenGlove}</span>
                </div>
                <div className="flex justify-between p-3 rounded-lg bg-[#080E1A]">
                  <span className="text-slate-400">Best Young Player</span>
                  <span className="font-semibold text-white">{wc.awards.bestYoungPlayer}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Complete the tournament final to crown the World Cup award winners.</p>
            )}
          </div>

          <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Past Tournament Archive</h3>
            {state.worldCupHistory.length === 0 ? (
              <p className="text-xs text-slate-400">Completed editions from your career timeline will appear here.</p>
            ) : (
              state.worldCupHistory.map((h) => (
                <div key={h.year} className="p-3 rounded-lg bg-[#080E1A] text-xs flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">{h.year} · {h.champion}</p>
                    <p className="text-slate-500 mt-0.5">Runner-up: {h.runnerUp}</p>
                  </div>
                  <span className="text-slate-400">{h.goldenBall}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
