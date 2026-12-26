import React, { useState } from 'react';
import { ActivePage, Fixture, GameState } from '../types/game';
import { PlayCircle, FastForward, Calendar, Trophy, Lock } from 'lucide-react';
import { getLeagueStrengthInfo } from '../engine/leagueRankingEngine';
import { findYouthLeagueAndClub } from '../engine/careerEngine';
import { canSimulateCupRound, computeLeagueLeaders } from '../engine/competitionEngine';
import { getUpcomingWorldCupEditions, sortGroupTeams } from '../engine/worldCupEngine';
import {
  canPlayIntlTournamentMatch,
  canSimulateIntlTournamentStage,
  getNextUserIntlMatch,
} from '../engine/internationalTournamentsEngine';

export const CompetitionsView: React.FC<{
  state: GameState;
  onPlayCupMatch?: (fixture: Fixture) => void;
  onSimulateCupRound?: (compId: string) => void;
  onNavigate?: (page: ActivePage) => void;
}> = ({ state, onPlayCupMatch, onSimulateCupRound, onNavigate }) => {
  const userClub = state.clubs.find((c) => c.id === state.player.clubId)!;
  const isYouthTier = state.player.squadTier !== 'First Team' && state.player.squadTier !== 'Reserve';
  const youthMatch = isYouthTier
    ? findYouthLeagueAndClub(state.leagues, userClub, state.clubs, state.player.squadTier)
    : { youthLeague: undefined, youthClubId: userClub.id };
  const youthLeague = youthMatch.youthLeague;
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(youthLeague?.id || userClub.leagueId);
  const [tab, setTab] = useState<'table' | 'cups' | 'intl' | 'leaders'>('table');
  const [cupFilter, setCupFilter] = useState<'featured' | 'cont_ucl' | 'cont_uel' | 'cont_uecl' | 'domestic' | 'youth' | 'all'>('featured');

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

  const filteredCompetitions = state.competitions.filter((comp) => {
    if (cupFilter === 'all') return true;
    if (cupFilter === 'featured') {
      return comp.type === 'Continental' || comp.type === 'Youth Continental';
    }
    if (cupFilter === 'cont_ucl' || cupFilter === 'cont_uel' || cupFilter === 'cont_uecl') {
      return comp.id === cupFilter;
    }
    if (cupFilter === 'domestic') {
      return comp.type === 'Domestic Cup' || comp.type === 'Super Cup';
    }
    return comp.type === 'Youth Cup' || comp.type === 'Youth Continental';
  });

  const upcomingWc = getUpcomingWorldCupEditions(state.worldCup.year, 3);

  return (
    <div className="space-y-5">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10 w-fit">
            {[
              { id: 'table', label: 'League Standings' },
              { id: 'cups', label: 'UCL, Europa & Cups' },
              { id: 'intl', label: 'World Cup & Nations League' },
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
          {youthLeague && tab === 'table' && (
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

        {(tab === 'table' || tab === 'leaders') && (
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
        )}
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
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'featured', label: 'All Continental' },
              { id: 'cont_ucl', label: 'Champions League' },
              { id: 'cont_uel', label: 'Europa League' },
              { id: 'cont_uecl', label: 'Conference League' },
              { id: 'domestic', label: 'Domestic Cups' },
              { id: 'youth', label: 'Youth Cups' },
              { id: 'all', label: 'All' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCupFilter(f.id as typeof cupFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${
                  cupFilter === f.id
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-[#101829] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {filteredCompetitions.map((comp) => {
              const activeRound = comp.rounds[comp.currentRoundIndex];
              const winner = comp.winnerClubId ? clubsById.get(comp.winnerClubId) : undefined;
              const isContinental = comp.type === 'Continental' || comp.type === 'Youth Continental';
              const hasUnplayed = Boolean(activeRound?.ties.some((t) => !t.played));
              const roundGate = canSimulateCupRound(comp, state.currentDate);
              return (
                <div key={comp.id} className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">{comp.name}</h3>
                      <p className="text-xs text-slate-400">
                        {comp.type} · {activeRound?.name || 'Complete'} · {state.season}/{String(state.season + 1).slice(-2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {winner ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                          <Trophy className="w-3.5 h-3.5" />
                          {winner.name}
                        </span>
                      ) : (
                        hasUnplayed && onSimulateCupRound && (
                          <button
                            type="button"
                            disabled={!roundGate.allowed}
                            title={
                              roundGate.allowed
                                ? undefined
                                : `Cannot simulate yet — round date is ${roundGate.unlockDate}.`
                            }
                            onClick={() => onSimulateCupRound(comp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 disabled:bg-slate-800/80 disabled:border-white/10 disabled:text-slate-400 disabled:cursor-not-allowed text-[11px] font-semibold cursor-pointer"
                          >
                            {roundGate.allowed ? <FastForward className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            {roundGate.allowed ? 'Simulate Round' : `Locked until ${roundGate.unlockDate}`}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {(activeRound?.ties || []).map((tie) => {
                      const home = clubsById.get(tie.homeClubId);
                      const away = clubsById.get(tie.awayClubId);
                      const userInTie = tie.homeClubId === userClub.id || tie.awayClubId === userClub.id;
                      return (
                        <div
                          key={tie.id}
                          className={`p-2 rounded bg-[#080E1A] border text-xs ${
                            userInTie ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-white/5'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`truncate flex-1 ${tie.winnerClubId === tie.homeClubId ? 'text-emerald-300 font-semibold' : 'text-slate-200'}`}>
                              {home?.name || tie.homeClubId}
                            </span>
                            <span className="font-mono tabular-nums px-2 text-emerald-400 shrink-0">
                              {tie.played ? `${tie.homeGoals} - ${tie.awayGoals}` : 'vs'}
                            </span>
                            <span className={`truncate flex-1 text-right ${tie.winnerClubId === tie.awayClubId ? 'text-emerald-300 font-semibold' : 'text-slate-200'}`}>
                              {away?.name || tie.awayClubId}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                            <span className="font-mono tabular-nums">{tie.date}</span>
                            {tie.played && tie.penaltyScore && (
                              <span className="text-emerald-400">Pens {tie.penaltyScore}</span>
                            )}
                            {!tie.played && userInTie && onPlayCupMatch && (() => {
                              const tieUnlocked = state.currentDate >= tie.date;
                              return (
                                <button
                                  type="button"
                                  disabled={!tieUnlocked}
                                  title={tieUnlocked ? undefined : `Scheduled for ${tie.date} — advance the calendar to play.`}
                                  onClick={() =>
                                    onPlayCupMatch({
                                      id: tie.id,
                                      competitionId: comp.id,
                                      competitionName: `${comp.name} (${activeRound?.name || 'Knockout'})`,
                                      competitionType: isContinental ? 'Continental' : 'Domestic Cup',
                                      date: tie.date,
                                      homeClubId: tie.homeClubId,
                                      awayClubId: tie.awayClubId,
                                      homeName: home?.name || 'Home',
                                      awayName: away?.name || 'Away',
                                      isKnockout: true,
                                      played: false,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white font-semibold cursor-pointer"
                                >
                                  {tieUnlocked ? <PlayCircle className="w-3 h-3" /> : <Lock className="w-2.5 h-2.5" />}
                                  {tieUnlocked ? 'Play' : `Unlocks ${tie.date}`}
                                </button>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'intl' && (
        <div className="space-y-5">
          {/* Upcoming World Cup Cycle */}
          <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">FIFA World Cup Upcoming Editions</h3>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('world-cup')}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Open World Cup Hub →
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {upcomingWc.map((ed) => (
                <div key={ed.year} className="p-3.5 rounded-lg bg-[#080E1A] border border-white/8">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">World Cup {ed.year}</span>
                    <span className="text-[10px] font-semibold text-emerald-400">
                      {ed.year === state.worldCup.year ? state.worldCup.phase : 'Scheduled'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{ed.host}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {ed.dateWindow}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Nations League & Regional International Cups */}
          <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Nations League & Continental Championships</h3>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('national-team')}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Open National Team Hub →
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {(state.internationalTournaments || []).map((t) => (
                <div key={t.id} className="p-4 rounded-lg bg-[#080E1A] border border-white/8 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{t.name}</span>
                    <span className="text-[11px] font-mono tabular-nums text-emerald-400">{t.editionLabel}</span>
                  </div>
                  <p className="text-xs text-slate-300">{t.hostCountry} · {t.confederation}</p>
                  <p className="text-[11px] text-slate-500">{t.dateWindow} · {t.phase}</p>
                  {t.championName && (
                    <p className="text-xs font-semibold text-amber-300 pt-1">
                      Champions: {t.championName}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'leaders' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-white">Golden Boot Race ({league.name})</h3>
              <span className="text-[11px] text-slate-400">League only · UEFA &amp; cup goals excluded</span>
            </div>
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
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-white">Assist Leaders ({league.name})</h3>
              <span className="text-[11px] text-slate-400">League only</span>
            </div>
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
  onSimulateIntlGroup?: (tournamentId: string) => void;
  onAdvanceIntlKnockout?: (tournamentId: string) => void;
  onAdvanceNextIntlEdition?: (tournamentId: string) => void;
}> = ({
  state,
  onPlayInternationalMatch,
  onSimulateIntlGroup,
  onAdvanceIntlKnockout,
  onAdvanceNextIntlEdition,
}) => {
  const p = state.player;
  const country = state.countries.find((c) => c.name === p.nationality) || state.countries[0];
  const rivalNation = state.countries.find((c) => c.id !== country.id && Math.abs(c.fifaRanking - country.fifaRanking) <= 12) || state.countries[1];
  const tournaments = state.internationalTournaments || [];
  const defaultTournament =
    tournaments.find((t) => t.kind === 'Nations League' && country.confederation === 'UEFA') ||
    tournaments.find((t) => t.confederation === country.confederation) ||
    tournaments[0];
  const [selectedId, setSelectedId] = useState<string>(defaultTournament?.id || 'intl_uefa_nations_league');
  const [subTab, setSubTab] = useState<'groups' | 'fixtures' | 'knockout' | 'history'>('groups');
  const activeTournament = tournaments.find((t) => t.id === selectedId) || defaultTournament;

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

  const groupLetters = activeTournament
    ? Array.from(new Set(activeTournament.teams.map((t) => t.group))).sort()
    : [];
  const nextUserMatch = activeTournament
    ? getNextUserIntlMatch(activeTournament, country.id)
    : undefined;
  const userMatchGate = canPlayIntlTournamentMatch(nextUserMatch, state.currentDate);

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

        <div className="flex flex-wrap gap-2">
          {nextUserMatch && activeTournament && (
            <button
              type="button"
              disabled={!userMatchGate.allowed}
              title={
                userMatchGate.allowed
                  ? undefined
                  : `Scheduled for ${userMatchGate.unlockDate} — advance the calendar to unlock this international fixture.`
              }
              onClick={() =>
                onPlayInternationalMatch({
                  id: nextUserMatch.id,
                  competitionId: activeTournament.id,
                  competitionName: `${activeTournament.name} ${activeTournament.editionLabel}`,
                  competitionType: 'International',
                  date: nextUserMatch.date || state.currentDate,
                  homeClubId: nextUserMatch.homeId,
                  awayClubId: nextUserMatch.awayId,
                  homeName: nextUserMatch.homeName,
                  awayName: nextUserMatch.awayName,
                  isKnockout: nextUserMatch.stage !== 'Group',
                  played: false,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              {userMatchGate.allowed ? <PlayCircle className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
              {!userMatchGate.allowed
                ? `Match unlocks ${userMatchGate.unlockDate}`
                : p.nationalTeamStatus.currentLevel === 'Senior'
                  ? `Play ${activeTournament.kind} Next Fixture`
                  : `Join & Play ${activeTournament.kind}`}
            </button>
          )}
          <button
            type="button"
            disabled={!p.nationalTeamStatus.calledUp}
            onClick={handlePlayFriendly}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <PlayCircle className="w-4 h-4" />
            {p.nationalTeamStatus.calledUp ? 'Play Friendly' : 'Not Yet Selected'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="p-4 rounded-xl bg-[#101829] border border-white/8"><span className="text-slate-400">Senior Caps</span><p className="text-xl font-bold text-white tabular-nums mt-1">{p.stats.seniorInternational.appearances}</p></div>
        <div className="p-4 rounded-xl bg-[#101829] border border-white/8"><span className="text-slate-400">International Goals</span><p className="text-xl font-bold text-emerald-400 tabular-nums mt-1">{p.stats.seniorInternational.goals}</p></div>
        <div className="p-4 rounded-xl bg-[#101829] border border-white/8"><span className="text-slate-400">Assists</span><p className="text-xl font-bold text-white tabular-nums mt-1">{p.stats.seniorInternational.assists}</p></div>
        <div className="p-4 rounded-xl bg-[#101829] border border-white/8"><span className="text-slate-400">Youth Caps (U15-U23)</span><p className="text-xl font-bold text-white tabular-nums mt-1">{p.stats.youthInternational.appearances}</p></div>
      </div>

      {activeTournament && (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">
                {activeTournament.name} {activeTournament.editionLabel}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {activeTournament.confederation} · {activeTournament.hostCountry} · {activeTournament.dateWindow} · Phase: {activeTournament.phase}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select international tournament"
                value={activeTournament.id}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setSubTab('groups');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-white"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.editionLabel})
                  </option>
                ))}
              </select>
              {nextUserMatch && (
                <button
                  type="button"
                  disabled={!userMatchGate.allowed}
                  title={
                    userMatchGate.allowed
                      ? undefined
                      : `Scheduled for ${userMatchGate.unlockDate} — advance the calendar to unlock this fixture.`
                  }
                  onClick={() =>
                    onPlayInternationalMatch({
                      id: nextUserMatch.id,
                      competitionId: activeTournament.id,
                      competitionName: `${activeTournament.name} ${activeTournament.editionLabel}`,
                      competitionType: 'International',
                      date: nextUserMatch.date || state.currentDate,
                      homeClubId: nextUserMatch.homeId,
                      awayClubId: nextUserMatch.awayId,
                      homeName: nextUserMatch.homeName,
                      awayName: nextUserMatch.awayName,
                      isKnockout: nextUserMatch.stage !== 'Group',
                      played: false,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                >
                  {userMatchGate.allowed ? <PlayCircle className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                  {userMatchGate.allowed ? 'Play Next Fixture' : `Unlocks ${userMatchGate.unlockDate}`}
                </button>
              )}
              {activeTournament.phase === 'GroupStage' && onSimulateIntlGroup && (() => {
                const gate = canSimulateIntlTournamentStage(activeTournament, state.currentDate);
                return (
                  <button
                    type="button"
                    disabled={!gate.allowed}
                    title={gate.allowed ? undefined : `Cannot simulate yet — group stage concludes on ${gate.unlockDate}.`}
                    onClick={() => onSimulateIntlGroup(activeTournament.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                  >
                    {gate.allowed ? <FastForward className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                    {gate.allowed ? 'Sim Group Stage' : `Locked until ${gate.unlockDate}`}
                  </button>
                );
              })()}
              {activeTournament.phase === 'Knockout' && onAdvanceIntlKnockout && (() => {
                const gate = canSimulateIntlTournamentStage(activeTournament, state.currentDate);
                return (
                  <button
                    type="button"
                    disabled={!gate.allowed}
                    title={gate.allowed ? undefined : `Cannot simulate yet — next knockout round date is ${gate.unlockDate}.`}
                    onClick={() => onAdvanceIntlKnockout(activeTournament.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                  >
                    {gate.allowed ? <FastForward className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                    {gate.allowed ? 'Sim Next Round' : `Locked until ${gate.unlockDate}`}
                  </button>
                );
              })()}
              {activeTournament.phase === 'Completed' && onAdvanceNextIntlEdition && (
                <button
                  type="button"
                  onClick={() => onAdvanceNextIntlEdition(activeTournament.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  Next Edition ({activeTournament.year + activeTournament.cycleYears})
                </button>
              )}
            </div>
          </div>

          {activeTournament.championName && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-semibold">
              <Trophy className="w-3.5 h-3.5" />
              {activeTournament.editionLabel} Champions: {activeTournament.championName}
              {activeTournament.runnerUpName ? ` (Runner-up: ${activeTournament.runnerUpName})` : ''}
            </div>
          )}

          <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10 w-fit">
            {[
              { id: 'groups', label: 'Groups' },
              { id: 'fixtures', label: `Fixtures (${activeTournament.groupMatches.length})` },
              { id: 'knockout', label: 'Knockout Finals' },
              { id: 'history', label: 'History' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  subTab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {subTab === 'groups' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {groupLetters.map((g, gIdx) => {
                const gTeams = sortGroupTeams(activeTournament.teams.filter((tm) => tm.group === g));
                const gTitle = activeTournament.kind === 'Nations League' ? `League A · Group A${gIdx + 1}` : `Group ${g}`;
                return (
                  <div key={g} className="p-4 rounded-lg bg-[#080E1A] border border-white/8">
                    <h4 className="text-xs font-semibold text-white mb-2.5">{gTitle}</h4>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-slate-400 border-b border-white/8">
                          <th className="text-left pb-1.5 font-medium">Nation</th>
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
                              tm.countryId === country.id ? 'text-emerald-300 font-semibold' : 'text-slate-200'
                            }`}
                          >
                            <td className="py-1.5 pr-2">
                              <span className={`inline-block w-3 text-[10px] mr-1 ${idx === 0 || (activeTournament.kind !== 'Nations League' && idx < 2) ? 'text-emerald-400' : 'text-slate-500'}`}>
                                {idx + 1}
                              </span>
                              {tm.flag} {tm.name}
                            </td>
                            <td className="py-1.5 text-right font-mono tabular-nums">{tm.played}</td>
                            <td className="py-1.5 text-right font-mono tabular-nums">{tm.gd > 0 ? `+${tm.gd}` : tm.gd}</td>
                            <td className="py-1.5 text-right font-mono tabular-nums font-bold">{tm.points}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          )}

          {subTab === 'fixtures' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto pr-1">
              {activeTournament.groupMatches.map((m) => {
                const isUserMatch = m.homeId === country.id || m.awayId === country.id;
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-lg bg-[#080E1A] border text-xs space-y-1.5 ${
                      isUserMatch ? 'border-emerald-500/35' : 'border-white/6'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Group {m.group}{isUserMatch ? ' · Your Nation' : ''}</span>
                      <span className="font-mono tabular-nums">{m.date}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate flex-1 text-slate-100">{m.homeFlag} {m.homeName}</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-400 px-1.5">
                        {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'vs'}
                      </span>
                      <span className="truncate flex-1 text-right text-slate-100">{m.awayName} {m.awayFlag}</span>
                    </div>
                    {!m.played && isUserMatch && (() => {
                      const matchGate = canPlayIntlTournamentMatch(m, state.currentDate);
                      return (
                        <button
                          type="button"
                          disabled={!matchGate.allowed}
                          title={
                            matchGate.allowed
                              ? undefined
                              : `Scheduled for ${matchGate.unlockDate} — advance the calendar to play.`
                          }
                          onClick={() =>
                            onPlayInternationalMatch({
                              id: m.id,
                              competitionId: activeTournament.id,
                              competitionName: `${activeTournament.name} ${activeTournament.editionLabel}`,
                              competitionType: 'International',
                              date: m.date || state.currentDate,
                              homeClubId: m.homeId,
                              awayClubId: m.awayId,
                              homeName: m.homeName,
                              awayName: m.awayName,
                              isKnockout: false,
                              played: false,
                            })
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 mt-1 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {matchGate.allowed ? <PlayCircle className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                          {!matchGate.allowed
                            ? `Locked until ${matchGate.unlockDate}`
                            : p.nationalTeamStatus.currentLevel === 'Senior'
                              ? 'Play Match'
                              : 'Join & Play Match'}
                        </button>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}

          {subTab === 'knockout' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeTournament.knockoutMatches.length === 0 ? (
                <p className="text-xs text-slate-400">Complete or simulate the group stage to draw the knockout finals.</p>
              ) : (
                activeTournament.knockoutMatches.map((m) => {
                  const isUserMatch = m.homeId === country.id || m.awayId === country.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg bg-[#080E1A] border text-xs space-y-1.5 ${
                        isUserMatch ? 'border-emerald-500/35' : 'border-white/6'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span className="font-semibold text-emerald-400">
                          {m.stage === 'R16' ? 'Round of 16' : m.stage === 'QF' ? 'Quarter-Final' : m.stage === 'SF' ? 'Semi-Final' : 'Final'}
                          {isUserMatch ? ' · Your Nation' : ''}
                        </span>
                        <span className="font-mono tabular-nums">{m.date}</span>
                      </div>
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
                      {m.played && (m.wentToExtraTime || m.homePens !== undefined) && (
                        <p className="text-[11px] text-emerald-400 tabular-nums">
                          {m.homePens !== undefined ? `AET · Pens: ${m.homePens}-${m.awayPens}` : 'After Extra Time'}
                        </p>
                      )}
                      {!m.played && isUserMatch && (() => {
                        const matchGate = canPlayIntlTournamentMatch(m, state.currentDate);
                        return (
                          <button
                            type="button"
                            disabled={!matchGate.allowed}
                            title={
                              matchGate.allowed
                                ? undefined
                                : `Scheduled for ${matchGate.unlockDate} — advance the calendar to play.`
                            }
                            onClick={() =>
                              onPlayInternationalMatch({
                                id: m.id,
                                competitionId: activeTournament.id,
                                competitionName: `${activeTournament.name} ${activeTournament.editionLabel} (${m.stage})`,
                                competitionType: 'International',
                                date: m.date || state.currentDate,
                                homeClubId: m.homeId,
                                awayClubId: m.awayId,
                                homeName: m.homeName,
                                awayName: m.awayName,
                                isKnockout: true,
                                played: false,
                              })
                            }
                            className="w-full inline-flex items-center justify-center gap-1.5 mt-1 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-[11px] font-semibold cursor-pointer"
                          >
                            {matchGate.allowed ? <PlayCircle className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
                            {!matchGate.allowed
                              ? `Locked until ${matchGate.unlockDate}`
                              : p.nationalTeamStatus.currentLevel === 'Senior'
                                ? 'Play Knockout Tie (ET & Pens)'
                                : 'Join & Play Knockout Tie'}
                          </button>
                        );
                      })()}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {subTab === 'history' && (
            <div className="space-y-2 text-xs">
              {activeTournament.history.length === 0 ? (
                <p className="text-slate-400">Completed editions of {activeTournament.name} will be archived here.</p>
              ) : (
                activeTournament.history.map((h) => (
                  <div key={h.editionLabel} className="p-3 rounded-lg bg-[#080E1A] flex items-center justify-between">
                    <span className="font-semibold text-white">{h.editionLabel} · {h.champion}</span>
                    <span className="text-slate-400">Runner-up: {h.runnerUp}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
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
