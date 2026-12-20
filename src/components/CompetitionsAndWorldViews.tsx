import React, { useState } from 'react';
import { Fixture, GameState } from '../types/game';
import { PlayCircle } from 'lucide-react';
import { getLeagueStrengthInfo } from '../engine/leagueRankingEngine';
import { findYouthLeagueAndClub } from '../engine/careerEngine';
import { computeLeagueLeaders } from '../engine/competitionEngine';

export const CompetitionsView: React.FC<{ state: GameState }> = ({ state }) => {
  const userClub = state.clubs.find((c) => c.id === state.player.clubId)!;
  const isYouthTier = state.player.squadTier !== 'First Team' && state.player.squadTier !== 'Reserve';
  const youthMatch = isYouthTier
    ? findYouthLeagueAndClub(state.leagues, userClub, state.clubs, state.player.squadTier)
    : { youthLeague: undefined, youthClubId: userClub.id };
  const youthLeague = youthMatch.youthLeague;
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(youthLeague?.id || userClub.leagueId);
  const [tab, setTab] = useState<'table' | 'cups' | 'leaders'>('table');

  const league = state.leagues.find((l) => l.id === selectedLeagueId) || state.leagues[0];
  const leagueInfo = getLeagueStrengthInfo(state.leagueRankings, league?.id);
  const clubsById = new Map(state.clubs.map((c) => [c.id, c]));
  const activeYouthClubId = youthLeague ? youthMatch.youthClubId : undefined;

  const {
    topScorers,
    topAssisters,
    userScorerRank,
    userAssistRank,
    userScorerEntry,
    userAssistEntry,
  } = computeLeagueLeaders(league, clubsById, state.aiPlayers, state.player, {
    userYouthLeagueId: youthLeague?.id,
    userYouthClubId: activeYouthClubId,
    limit: 10,
  });

  return (
    <div className="space-y-5">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10 w-fit">
            {[
              { id: 'table', label: 'League Standings' },
              { id: 'cups', label: 'Domestic & Continental Cups' },
              { id: 'leaders', label: 'Top Scorers & Assists' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                  tab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {youthLeague && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10 w-fit">
              <button
                type="button"
                onClick={() => setSelectedLeagueId(youthLeague.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                  league.id === youthLeague.id ? 'bg-sky-600 text-white' : 'text-slate-300'
                }`}
              >
                Your Youth Squad ({state.player.squadTier})
              </button>
              <button
                type="button"
                onClick={() => setSelectedLeagueId(userClub.leagueId)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                  league.id === userClub.leagueId ? 'bg-sky-600 text-white' : 'text-slate-300'
                }`}
              >
                {userClub.shortName} Senior Table
              </button>
            </div>
          )}
        </div>

        <select
          aria-label="Select league"
          value={league.id}
          onChange={(e) => setSelectedLeagueId(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-white"
        >
          {state.leagues.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({state.countries.find((c) => c.id === l.countryId)?.code})
            </option>
          ))}
        </select>
      </div>

      {tab === 'table' && (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-white">
              {league.name}
              {leagueInfo && (
                <span className="ml-2 text-xs font-normal text-emerald-400 tabular-nums">
                  Strength {leagueInfo.strengthScore.toFixed(1)}/100 · World Rank #{leagueInfo.rank}
                </span>
              )}
            </h3>
            <span className="text-xs text-slate-400 tabular-nums">
              Matchday {league.currentMatchday} / {league.totalMatchdays}
            </span>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-white/8">
                <th className="text-left py-2 w-8">#</th>
                <th className="text-left py-2">Club</th>
                <th className="text-right py-2">P</th>
                <th className="text-right py-2">W</th>
                <th className="text-right py-2">D</th>
                <th className="text-right py-2">L</th>
                <th className="text-right py-2">GF</th>
                <th className="text-right py-2">GA</th>
                <th className="text-right py-2">GD</th>
                <th className="text-right py-2">Pts</th>
              </tr>
            </thead>
            <tbody>
              {league.standings.map((row, idx) => {
                const c = clubsById.get(row.clubId);
                const isUserYouthSlot = Boolean(league.isYouth && activeYouthClubId && row.clubId === activeYouthClubId);
                const isUserClub = row.clubId === userClub.id || isUserYouthSlot;
                const displayName = isUserYouthSlot
                  ? `${userClub.name} ${state.player.squadTier}`
                  : c?.name || row.clubId;
                return (
                  <tr
                    key={row.clubId}
                    className={`border-b border-white/5 last:border-0 ${isUserClub ? 'bg-emerald-950/30 text-emerald-300 font-semibold' : 'text-slate-200'}`}
                  >
                    <td className="py-2 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                    <td className="py-2">{displayName}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.played}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.won}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.drawn}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.lost}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.gf}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.ga}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                    <td className="py-2 text-right font-mono tabular-nums font-bold">{row.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'cups' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.competitions.map((comp) => {
            const activeRound = comp.rounds[comp.currentRoundIndex];
            const winner = comp.winnerClubId ? clubsById.get(comp.winnerClubId) : undefined;
            return (
              <div key={comp.id} className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{comp.name}</h3>
                    <p className="text-xs text-slate-400">
                      {comp.type} · {activeRound?.name || 'Complete'}
                    </p>
                  </div>
                  {winner && (
                    <span className="text-xs font-semibold text-emerald-400">Winner: {winner.name}</span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {(activeRound?.ties || []).slice(0, 6).map((tie) => (
                    <div key={tie.id} className="flex items-center justify-between text-xs p-2 rounded bg-[#080E1A] border border-white/5">
                      <span className="truncate flex-1">{clubsById.get(tie.homeClubId)?.name}</span>
                      <span className="font-mono tabular-nums px-2 text-emerald-400">
                        {tie.played ? `${tie.homeGoals} - ${tie.awayGoals}` : 'vs'}
                      </span>
                      <span className="truncate flex-1 text-right">{clubsById.get(tie.awayClubId)?.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'leaders' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Golden Boot Race ({league.name})</h3>
            <div className="space-y-1 text-xs">
              {topScorers.map((pl, idx) => (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between py-1.5 px-2 rounded border-b border-white/6 last:border-0 ${
                    pl.isUser ? 'bg-emerald-950/40 text-emerald-300 font-semibold' : 'text-slate-200'
                  }`}
                >
                  <span className="truncate pr-2">
                    {idx + 1}. {pl.name} {pl.isUser && <span className="text-emerald-400">(You)</span>}{' '}
                    <span className={pl.isUser ? 'text-emerald-400/75' : 'text-slate-500'}>({pl.clubShortName})</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-400 shrink-0">{pl.value}</span>
                </div>
              ))}
              {userScorerEntry && userScorerRank !== null && userScorerRank > topScorers.length && (
                <div className="flex items-center justify-between py-1.5 px-2 mt-2 rounded bg-emerald-950/30 border border-emerald-500/20 text-emerald-300 font-semibold">
                  <span className="truncate pr-2">
                    {userScorerRank}. {userScorerEntry.name} <span className="text-emerald-400">(You)</span>{' '}
                    <span className="text-emerald-400/75">({userScorerEntry.clubShortName})</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-400 shrink-0">{userScorerEntry.value}</span>
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Assist Leaders ({league.name})</h3>
            <div className="space-y-1 text-xs">
              {topAssisters.map((pl, idx) => (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between py-1.5 px-2 rounded border-b border-white/6 last:border-0 ${
                    pl.isUser ? 'bg-emerald-950/40 text-emerald-300 font-semibold' : 'text-slate-200'
                  }`}
                >
                  <span className="truncate pr-2">
                    {idx + 1}. {pl.name} {pl.isUser && <span className="text-emerald-400">(You)</span>}{' '}
                    <span className={pl.isUser ? 'text-emerald-400/75' : 'text-slate-500'}>({pl.clubShortName})</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-white shrink-0">{pl.value}</span>
                </div>
              ))}
              {userAssistEntry && userAssistRank !== null && userAssistRank > topAssisters.length && (
                <div className="flex items-center justify-between py-1.5 px-2 mt-2 rounded bg-emerald-950/30 border border-emerald-500/20 text-emerald-300 font-semibold">
                  <span className="truncate pr-2">
                    {userAssistRank}. {userAssistEntry.name} <span className="text-emerald-400">(You)</span>{' '}
                    <span className="text-emerald-400/75">({userAssistEntry.clubShortName})</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-white shrink-0">{userAssistEntry.value}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const NationalTeamView: React.FC<{
  state: GameState;
  onPlayInternationalMatch: (fixture: Fixture) => void;
}> = ({ state, onPlayInternationalMatch }) => {
  const p = state.player;
  const country = state.countries.find((c) => c.name === p.nationality) || state.countries[0];
  const rivalNation = state.countries.find((c) => c.id !== country.id && Math.abs(c.fifaRanking - country.fifaRanking) <= 12) || state.countries[1];

  const handlePlayFriendly = () => {
    const levelLabel = p.nationalTeamStatus.currentLevel === 'None' ? 'U19' : p.nationalTeamStatus.currentLevel;
    onPlayInternationalMatch({
      id: `intl_${Date.now()}`,
      competitionId: 'intl_series',
      competitionName: levelLabel === 'Senior' ? 'International Qualifier' : `${levelLabel} Youth International Cup`,
      competitionType: 'International',
      date: state.currentDate,
      homeClubId: country.id,
      awayClubId: rivalNation.id,
      homeName: `${country.name} ${levelLabel === 'Senior' ? '' : levelLabel}`.trim(),
      awayName: `${rivalNation.name} ${levelLabel === 'Senior' ? '' : levelLabel}`.trim(),
      isKnockout: false,
      played: false,
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-400">
            {country.flag} {country.name} · FIFA Rank #{country.fifaRanking} · {country.confederation}
          </p>
          <h2 className="text-2xl font-bold text-white mt-0.5">
            National Team Status: {p.nationalTeamStatus.currentLevel === 'None' ? 'Awaiting First Call-Up' : `${p.nationalTeamStatus.currentLevel} Squad`}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Selection depends on current ability ({p.ovr}), club form ({p.form}), fitness, and international reputation.
          </p>
        </div>

        <button
          type="button"
          disabled={!p.nationalTeamStatus.calledUp}
          onClick={handlePlayFriendly}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          <PlayCircle className="w-4 h-4" />
          {p.nationalTeamStatus.calledUp ? 'Play International Match' : 'Not Yet Selected'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Senior International Record</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#080E1A]"><span className="text-slate-400">Senior Caps</span><p className="text-xl font-bold text-white tabular-nums mt-1">{p.stats.seniorInternational.appearances}</p></div>
            <div className="p-3 rounded-lg bg-[#080E1A]"><span className="text-slate-400">International Goals</span><p className="text-xl font-bold text-emerald-400 tabular-nums mt-1">{p.stats.seniorInternational.goals}</p></div>
            <div className="p-3 rounded-lg bg-[#080E1A]"><span className="text-slate-400">Assists</span><p className="text-xl font-bold text-white tabular-nums mt-1">{p.stats.seniorInternational.assists}</p></div>
            <div className="p-3 rounded-lg bg-[#080E1A]"><span className="text-slate-400">Youth Caps (U15-U23)</span><p className="text-xl font-bold text-white tabular-nums mt-1">{p.stats.youthInternational.appearances}</p></div>
          </div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Eligible Tournaments ({country.confederation})</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li className="p-2.5 rounded bg-[#080E1A]">FIFA World Cup & Regional Qualification</li>
            <li className="p-2.5 rounded bg-[#080E1A]">
              {country.confederation === 'UEFA'
                ? 'UEFA European Championship & Nations League'
                : country.confederation === 'CONMEBOL'
                  ? 'Copa América'
                  : country.confederation === 'AFC'
                    ? 'AFC Asian Cup'
                    : country.confederation === 'CAF'
                      ? 'Africa Cup of Nations'
                      : country.confederation === 'CONCACAF'
                        ? 'CONCACAF Gold Cup'
                        : 'OFC Nations Cup'}
            </li>
            <li className="p-2.5 rounded bg-[#080E1A]">FIFA U20 & U17 World Cups · Continental Youth Championships</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export const WorldFootballView: React.FC<{ state: GameState }> = ({ state }) => {
  const [countryFilter, setCountryFilter] = useState<string>('eng');
  const [search, setSearch] = useState('');

  const filteredClubs = state.clubs.filter((c) => {
    const matchesCountry = countryFilter === 'ALL' || c.countryId === countryFilter;
    const matchesSearch = search.trim() === '' || c.name.toLowerCase().includes(search.toLowerCase());
    return matchesCountry && matchesSearch;
  });

  const topCountries = [...state.countries].sort((a, b) => a.fifaRanking - b.fifaRanking).slice(0, 12);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#101829] border border-white/8 rounded-xl p-4">
          <p className="text-xs text-slate-400">Active Global Leagues</p>
          <p className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">{state.leagues.length}</p>
        </div>
        <div className="bg-[#101829] border border-white/8 rounded-xl p-4">
          <p className="text-xs text-slate-400">Global Clubs Simulated</p>
          <p className="text-2xl font-bold text-white tabular-nums mt-1">{state.clubs.length}</p>
        </div>
        <div className="bg-[#101829] border border-white/8 rounded-xl p-4">
          <p className="text-xs text-slate-400">Active AI Players</p>
          <p className="text-2xl font-bold text-white tabular-nums mt-1">{state.aiPlayers.length.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">Global Club Directory</h3>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter clubs by nation"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-white"
              >
                <option value="ALL">All Nations</option>
                {state.countries.slice(0, 21).map((c) => (
                  <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
                ))}
              </select>
              <input
                aria-label="Search clubs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search club..."
                className="px-3 py-1.5 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-white/8">
                  <th className="text-left py-2">Club</th>
                  <th className="text-left py-2">League</th>
                  <th className="text-right py-2">League Str</th>
                  <th className="text-left py-2 pl-3">Manager</th>
                  <th className="text-right py-2">Rep</th>
                </tr>
              </thead>
              <tbody>
                {filteredClubs.slice(0, 60).map((c) => {
                  const lgInfo = getLeagueStrengthInfo(state.leagueRankings, c.leagueId);
                  return (
                    <tr key={c.id} className="border-b border-white/5 last:border-0 text-slate-200">
                      <td className="py-2 font-medium">{c.name}</td>
                      <td className="py-2 text-slate-400">{state.leagues.find((l) => l.id === c.leagueId)?.name}</td>
                      <td className="py-2 text-right font-mono tabular-nums text-sky-400">
                        {lgInfo ? lgInfo.strengthScore.toFixed(1) : '—'}
                      </td>
                      <td className="py-2 text-slate-400 pl-3">{c.manager.name}</td>
                      <td className="py-2 text-right font-mono tabular-nums font-semibold text-emerald-400">{c.reputation}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">World FIFA Rankings</h3>
            <div className="space-y-2 text-xs">
              {topCountries.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-1 border-b border-white/5 last:border-0">
                  <span className="text-slate-200">
                    <span className="font-mono text-slate-400 mr-2">#{c.fifaRanking}</span>
                    {c.flag} {c.name}
                  </span>
                  <span className="font-mono tabular-nums text-slate-400">{c.rankingPoints}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Recent Individual Awards</h3>
            {state.awardsHistory.length === 0 ? (
              <p className="text-xs text-slate-400">Ballon d&apos;Or, Golden Boy, and Golden Shoe winners are crowned each June.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {state.awardsHistory.slice(0, 6).map((aw, i) => (
                  <div key={`${aw.season}_${aw.awardName}_${i}`} className="p-2.5 rounded bg-[#080E1A]">
                    <p className="font-semibold text-emerald-400">{aw.season} · {aw.awardName}</p>
                    <p className="text-white mt-0.5">{aw.winnerName} ({aw.clubOrNation})</p>
                    <p className="text-slate-400">{aw.statsLine}</p>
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
