import React, { useState } from 'react';
import { Confederation, Fixture, GameState } from '../types/game';
import wcHero from '../assets/images/worldcup_trophy_hero_1797514441001.jpg';
import { sortGroupTeams } from '../engine/worldCupEngine';
import { Trophy, PlayCircle, FastForward } from 'lucide-react';

interface WorldCupViewProps {
  state: GameState;
  onSimulateGroupStage: () => void;
  onAdvanceKnockout: () => void;
  onPlayWorldCupMatch: (fixture: Fixture) => void;
}

export const WorldCupView: React.FC<WorldCupViewProps> = ({
  state,
  onSimulateGroupStage,
  onAdvanceKnockout,
  onPlayWorldCupMatch,
}) => {
  const [tab, setTab] = useState<'groups' | 'knockout' | 'qualification' | 'awards'>('groups');
  const [confFilter, setConfFilter] = useState<Confederation>('UEFA');
  const wc = state.worldCup;

  const userCountry = state.countries.find((c) => c.name === state.player.nationality);
  const userInWC = userCountry ? wc.teams.some((t) => t.countryId === userCountry.id) : false;

  const nextUserWcGroupMatch = userCountry
    ? wc.groupMatches.find((m) => !m.played && (m.homeId === userCountry.id || m.awayId === userCountry.id))
    : undefined;

  const nextUserWcKoMatch = userCountry
    ? wc.knockoutMatches.find((m) => !m.played && (m.homeId === userCountry.id || m.awayId === userCountry.id))
    : undefined;

  const activeUserWcMatch = nextUserWcGroupMatch || nextUserWcKoMatch;

  const groupLetters = Array.from(new Set(wc.teams.map((t) => t.group))).sort();
  const koStages = Array.from(new Set(wc.knockoutMatches.map((m) => m.stage)));

  const handleLaunchUserWcMatch = () => {
    if (!activeUserWcMatch) return;
    onPlayWorldCupMatch({
      id: activeUserWcMatch.id,
      competitionId: `wc_${wc.year}`,
      competitionName: `FIFA World Cup ${wc.year} (${activeUserWcMatch.stage})`,
      competitionType: 'World Cup',
      date: state.currentDate,
      homeClubId: activeUserWcMatch.homeId,
      awayClubId: activeUserWcMatch.awayId,
      homeName: activeUserWcMatch.homeName,
      awayName: activeUserWcMatch.awayName,
      isKnockout: activeUserWcMatch.stage !== 'Group',
      played: false,
    });
  };

  return (
    <div className="space-y-6">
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
              {wc.format} Format · Host: {wc.hostCountry} · Phase: {wc.phase}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              FIFA World Cup {wc.year}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {userInWC
                ? `${userCountry?.flag} ${userCountry?.name} are competing in the tournament.`
                : `${userCountry?.name || 'Your nation'} status: tracking global competition.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeUserWcMatch && state.player.nationalTeamStatus.currentLevel === 'Senior' && (
              <button
                type="button"
                onClick={handleLaunchUserWcMatch}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <PlayCircle className="w-4 h-4" />
                Play {activeUserWcMatch.homeName} vs {activeUserWcMatch.awayName}
              </button>
            )}
            {wc.phase === 'GroupStage' && (
              <button
                type="button"
                onClick={onSimulateGroupStage}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                Simulate Group Stage & Draw R32
              </button>
            )}
            {wc.phase === 'Knockout' && (
              <button
                type="button"
                onClick={onAdvanceKnockout}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                Simulate Next Knockout Round
              </button>
            )}
            {wc.phase === 'Completed' && wc.championName && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold">
                <Trophy className="w-4 h-4" />
                Champions: {wc.championName}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#101829] border border-white/10 w-fit">
        {[
          { id: 'groups', label: `Groups (${groupLetters.length})` },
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

      {tab === 'knockout' && (
        <div className="space-y-5">
          {wc.knockoutMatches.length === 0 ? (
            <div className="bg-[#101829] border border-white/8 rounded-xl p-6 text-sm text-slate-400">
              Complete or simulate the Group Stage to seed the Round of 32 knockout bracket.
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
            {wc.awards ? (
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
                <div key={h.year} className="p-3 rounded-lg bg-[#080E1A] text-xs flex justify-between">
                  <span className="font-semibold text-white">{h.year} · {h.champion}</span>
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
