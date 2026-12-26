import React from 'react';
import { ActivePage, GameState } from '../types/game';
import { PlayerPortrait, ClubCrest } from './PlayerPortrait';
import { ArrowRight, PlayCircle, Mic, Dumbbell, CheckCircle2, Lock } from 'lucide-react';
import { computePlayingIdentity } from '../engine/signatureMovesEngine';
import { getLeagueStrengthInfo } from '../engine/leagueRankingEngine';

interface HomeDashboardProps {
  state: GameState;
  onNavigate: (page: ActivePage) => void;
  onPlayMatch: () => void;
  onAcceptInterview: (id: string) => void;
  onDeclineInterview: (id: string) => void;
}

const MeterRow: React.FC<{ label: string; value: number; tone?: 'emerald' | 'amber' | 'sky' | 'rose' }> = ({
  label,
  value,
  tone = 'emerald',
}) => {
  const barCls =
    tone === 'amber'
      ? 'bg-amber-500'
      : tone === 'sky'
        ? 'bg-sky-500'
        : tone === 'rose'
          ? 'bg-rose-500'
          : 'bg-emerald-500';
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono tabular-nums text-slate-200 font-medium">{Math.round(value)}/100</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
        <div className={`h-full rounded-full ${barCls}`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
};

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  state,
  onNavigate,
  onPlayMatch,
  onAcceptInterview,
  onDeclineInterview,
}) => {
  const p = state.player;
  const club = state.clubs.find((c) => c.id === p.clubId);
  const league = state.leagues.find((l) => l.id === club?.leagueId);
  const leagueStrength = getLeagueStrengthInfo(state.leagueRankings, league?.id);
  const identity = computePlayingIdentity(p, state.signatureMoves, state.decisionMemory);
  const nextFixture = state.upcomingFixtures[0];
  const isNextIntlLocked = Boolean(
    nextFixture &&
      (nextFixture.competitionType === 'International' || nextFixture.competitionType === 'World Cup') &&
      nextFixture.date &&
      nextFixture.date > state.currentDate
  );
  const lastMatch = state.recentMatches[0];
  const pendingInterview = state.interviews.find((i) => i.status === 'Pending');
  const activeObjectives = state.objectives.filter((o) => !o.completed).slice(0, 3);
  const latestNews = state.news.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Pending Interview Request Notification */}
      {pendingInterview && (
        <div className="bg-[#121D31] border border-emerald-500/35 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-400">Media Request · {pendingInterview.type}</p>
              <p className="text-sm font-medium text-white mt-0.5">{pendingInterview.intro}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {pendingInterview.outlet} · {pendingInterview.triggerReason}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAcceptInterview(pendingInterview.id)}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Accept Interview
            </button>
            <button
              type="button"
              onClick={() => onDeclineInterview(pendingInterview.id)}
              className="px-3.5 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-slate-300 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Hero Player Overview + Next Fixture */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#101829] border border-white/8 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <PlayerPortrait
                appearance={p.appearance}
                primaryColor={club?.primaryColor}
                secondaryColor={club?.secondaryColor}
                shirtNumber={p.shirtNumber}
                size="lg"
              />
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold text-white">
                    {p.firstName} {p.surname}
                  </h2>
                  <span className="text-xs font-medium text-emerald-400">
                    {p.primaryPosition} · #{p.shirtNumber}
                  </span>
                </div>
                <p className="text-sm text-slate-300 mt-0.5">
                  {club?.name || 'Free Agent'} ({p.squadTier}) · {league?.name || 'Academy'}
                  {leagueStrength ? ` · Rank #${leagueStrength.rank} (${leagueStrength.strengthScore.toFixed(1)}/100)` : ''}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Age {p.age} · {p.nationality} · {p.squadRole} · Identity:{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('signature-profile')}
                    className="text-emerald-400 hover:underline cursor-pointer"
                  >
                    {identity.title}
                  </button>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-5 sm:text-right">
              <div>
                <p className="text-xs text-slate-400">Overall</p>
                <p className="text-3xl font-bold text-emerald-400 tabular-nums">{p.ovr}</p>
              </div>
              <div className="border-l border-white/10 pl-5">
                <p className="text-xs text-slate-400">Potential</p>
                <p className="text-2xl font-bold text-white tabular-nums">{p.potentialMin}–{p.potentialMax}</p>
              </div>
            </div>
          </div>

          {/* Core Status Meters */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 pt-4 border-t border-white/8">
            <MeterRow label="Coach Trust" value={p.coachTrust} tone="emerald" />
            <MeterRow label="Team Trust" value={p.teamTrust} tone="sky" />
            <MeterRow label="Form" value={p.form} tone="emerald" />
            <MeterRow label="Energy" value={p.energy} tone={p.energy < 40 ? 'rose' : 'emerald'} />
            <MeterRow label="Fitness" value={p.fitness} tone="sky" />
            <MeterRow label="Fatigue" value={p.fatigue} tone={p.fatigue > 70 ? 'amber' : 'sky'} />
          </div>
        </div>

        {/* Upcoming Fixture Card */}
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-400 mb-1">Upcoming Fixture</p>
            {nextFixture ? (
              <>
                <p className="text-sm font-semibold text-white">{nextFixture.competitionName}</p>
                <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                  {nextFixture.date}
                  {isNextIntlLocked && (
                    <span className="ml-1.5 text-amber-300 font-medium">· Unlocks {nextFixture.date}</span>
                  )}
                </p>

                <div className="my-5 flex items-center justify-between gap-3 py-3 border-y border-white/8">
                  <div className="flex items-center gap-2 min-w-0">
                    <ClubCrest
                      shortName={nextFixture.homeName.slice(0, 3).toUpperCase()}
                      primaryColor={state.clubs.find((c) => c.id === nextFixture.homeClubId)?.primaryColor || '#1D4ED8'}
                      secondaryColor="#FFFFFF"
                      size="sm"
                    />
                    <span className="text-sm font-medium text-white truncate">{nextFixture.homeName}</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400 shrink-0">vs</span>
                  <div className="flex items-center gap-2 min-w-0 justify-end">
                    <span className="text-sm font-medium text-white truncate text-right">{nextFixture.awayName}</span>
                    <ClubCrest
                      shortName={nextFixture.awayName.slice(0, 3).toUpperCase()}
                      primaryColor={state.clubs.find((c) => c.id === nextFixture.awayClubId)?.primaryColor || '#DC2626'}
                      secondaryColor="#FFFFFF"
                      size="sm"
                    />
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-400 mt-4">Off-season training period. Advance days to enter the new campaign.</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onPlayMatch}
              disabled={!nextFixture || isNextIntlLocked}
              title={
                isNextIntlLocked
                  ? `Scheduled for ${nextFixture?.date} — advance calendar to unlock.`
                  : undefined
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
            >
              {isNextIntlLocked ? <Lock className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
              {isNextIntlLocked ? `Locked until ${nextFixture?.date}` : 'Enter Matchday'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('training')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-slate-200 text-xs font-medium cursor-pointer"
            >
              <Dumbbell className="w-3.5 h-3.5 text-emerald-400" />
              Training Ground
            </button>
          </div>
        </div>
      </div>

      {/* Season Stats + Objectives + Recent Performance */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Season Output</h3>
            <button
              type="button"
              onClick={() => onNavigate('statistics')}
              className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
            >
              Full Stats <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-[#080E1A] border border-white/6">
              <p className="text-xs text-slate-400">Appearances</p>
              <p className="text-xl font-bold text-white tabular-nums mt-0.5">{p.stats.currentSeasonClub.appearances}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#080E1A] border border-white/6">
              <p className="text-xs text-slate-400">Goals</p>
              <p className="text-xl font-bold text-emerald-400 tabular-nums mt-0.5">{p.stats.currentSeasonClub.goals}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#080E1A] border border-white/6">
              <p className="text-xs text-slate-400">Assists</p>
              <p className="text-xl font-bold text-white tabular-nums mt-0.5">{p.stats.currentSeasonClub.assists}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#080E1A] border border-white/6">
              <p className="text-xs text-slate-400">Avg Rating</p>
              <p className="text-xl font-bold text-white tabular-nums mt-0.5">
                {p.stats.currentSeasonClub.appearances > 0
                  ? (p.stats.currentSeasonClub.ratingSum / p.stats.currentSeasonClub.appearances).toFixed(2)
                  : '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Active Objectives</h3>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
            >
              All Tasks <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-3">
            {activeObjectives.map((obj) => (
              <div key={obj.id} className="pb-2.5 border-b border-white/6 last:border-0 last:pb-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-200 truncate">{obj.title}</span>
                  <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                    {obj.progress}/{obj.target}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{obj.horizon} · {obj.rewardText}</p>
              </div>
            ))}
            {activeObjectives.length === 0 && (
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> All current objectives completed!
              </p>
            )}
          </div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Recent Performance</h3>
            <button
              type="button"
              onClick={() => onNavigate('career-history')}
              className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
            >
              Timeline <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {lastMatch ? (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#080E1A] border border-white/6">
                <p className="text-xs text-slate-400">{lastMatch.competitionName} · {lastMatch.date}</p>
                <p className="text-sm font-semibold text-white mt-1 tabular-nums">
                  {lastMatch.homeName} {lastMatch.homeGoals} - {lastMatch.awayGoals} {lastMatch.awayName}
                </p>
                {lastMatch.userPerformance && (
                  <p className="text-xs text-emerald-400 mt-1 tabular-nums">
                    Rating {lastMatch.userPerformance.rating.toFixed(1)} · {lastMatch.userPerformance.goals}G {lastMatch.userPerformance.assists}A · {lastMatch.userPerformance.minutesPlayed}&apos;
                  </p>
                )}
              </div>
              {state.timeline[0] && (
                <div>
                  <p className="text-xs text-slate-400">Latest Milestone</p>
                  <p className="text-xs font-medium text-slate-200 mt-0.5">{state.timeline[0].title}</p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400 leading-relaxed">
              No matches played yet this campaign. Complete a training session or enter Matchday for your debut.
            </p>
          )}
        </div>
      </div>

      {/* Latest News */}
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Latest Football News</h3>
          <button
            type="button"
            onClick={() => onNavigate('news')}
            className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
          >
            Newsroom <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {latestNews.map((item) => (
            <div key={item.id} className="p-3.5 rounded-lg bg-[#080E1A] border border-white/6">
              <p className="text-xs text-slate-400 tabular-nums">{item.category} · {item.date}</p>
              <p className="text-sm font-medium text-white mt-1">{item.headline}</p>
              <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
