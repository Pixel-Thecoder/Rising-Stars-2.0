import React, { useEffect, useState } from 'react';
import {
  DecisionMemoryEntry,
  Fixture,
  GameState,
  KeyMomentChoice,
  KeyMomentFrequency,
  MatchPlayMode,
  MatchSpeed,
  MatchSummary,
} from '../types/game';
import {
  advanceMatchTick,
  createLiveMatchSession,
  extractMatchSummary,
  formatMatchClock,
  LiveMatchSession,
  resolveKeyMomentChoice,
  runInstantMatch,
} from '../engine/matchEngine';
import { formatAttributeLabel } from '../engine/signatureMovesEngine';
import { ClubCrest } from './PlayerPortrait';
import { Play, Pause, FastForward, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';

interface MatchdayViewProps {
  state: GameState;
  overrideFixture?: Fixture | null;
  onChangeMode: (mode: MatchPlayMode) => void;
  onChangeSpeed: (speed: MatchSpeed) => void;
  onChangeFrequency: (freq: KeyMomentFrequency) => void;
  onRecordMatchDecision: (entry: Omit<DecisionMemoryEntry, 'id'>) => void;
  onCompleteMatch: (summary: MatchSummary) => void;
}

const SPEED_DELAY_MS: Record<MatchSpeed, number> = {
  Slow: 1550,
  Normal: 850,
  Fast: 320,
  Instant: 50,
};

export const MatchdayView: React.FC<MatchdayViewProps> = ({
  state,
  overrideFixture,
  onChangeMode,
  onChangeSpeed,
  onChangeFrequency,
  onRecordMatchDecision,
  onCompleteMatch,
}) => {
  const fixture = overrideFixture || state.upcomingFixtures[0];
  const [session, setSession] = useState<LiveMatchSession | null>(null);
  const [running, setRunning] = useState(false);
  const [stagedChoiceId, setStagedChoiceId] = useState<string | null>(null);
  const [isResolvingChoice, setIsResolvingChoice] = useState(false);
  const [naturalPauseMs, setNaturalPauseMs] = useState(0);

  // Reset session when fixture changes
  useEffect(() => {
    setSession(null);
    setRunning(false);
    setStagedChoiceId(null);
    setIsResolvingChoice(false);
    setNaturalPauseMs(0);
  }, [fixture?.id]);

  // Controlled live tick loop — never advances when paused or awaiting a player decision
  useEffect(() => {
    if (!running || !session) return;
    if (session.paused || session.pendingKeyMoment || session.phase === 'fulltime' || session.phase === 'halftime') {
      setRunning(false);
      return;
    }

    const baseDelay = SPEED_DELAY_MS[session.speed] ?? 850;
    const delay = Math.max(baseDelay, naturalPauseMs);

    const timer = window.setTimeout(() => {
      setNaturalPauseMs(0);
      setSession((prev) => {
        if (!prev || prev.paused || prev.pendingKeyMoment) return prev;
        return advanceMatchTick({ ...prev }, state.player, state.signatureMoves, state.decisionMemory);
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [running, session, state.player, state.signatureMoves, state.decisionMemory, naturalPauseMs]);

  if (!fixture) {
    return (
      <div className="bg-[#101829] border border-white/8 rounded-xl p-8 text-center">
        <h2 className="text-lg font-semibold text-white">No Upcoming Match Scheduled</h2>
        <p className="text-sm text-slate-400 mt-1">Advance the calendar to reach your next club or international fixture.</p>
      </div>
    );
  }

  const homeClub = state.clubs.find((c) => c.id === fixture.homeClubId);
  const awayClub = state.clubs.find((c) => c.id === fixture.awayClubId);
  const isIntlFixture =
    fixture.competitionType === 'International' || fixture.competitionType === 'World Cup';
  const userCountryId = isIntlFixture
    ? state.countries.find((c) => c.name === state.player.nationality)?.id
    : undefined;
  const userSide: 'home' | 'away' =
    isIntlFixture && userCountryId
      ? fixture.awayClubId === userCountryId
        ? 'away'
        : 'home'
      : fixture.awayClubId === state.player.clubId
        ? 'away'
        : 'home';

  const startMatch = () => {
    setStagedChoiceId(null);
    setIsResolvingChoice(false);
    const fresh = createLiveMatchSession(
      fixture,
      homeClub,
      awayClub,
      state.aiPlayers,
      state.player,
      userSide,
      state.settings.matchMode,
      Date.now(),
      state.settings.simSpeed,
      state.settings.keyMomentFrequency
    );

    if (state.settings.simSpeed === 'Instant') {
      const done = runInstantMatch(fresh, state.player);
      setSession(done);
      setRunning(false);
      return;
    }

    const kicked = advanceMatchTick(fresh, state.player, state.signatureMoves, state.decisionMemory);
    setSession(kicked);
    setRunning(!kicked.pendingKeyMoment);
  };

  const simInstantToEnd = () => {
    if (session?.pendingKeyMoment) return; // Never let background sim override an active decision
    setStagedChoiceId(null);
    if (!session) {
      const fresh = createLiveMatchSession(
        fixture,
        homeClub,
        awayClub,
        state.aiPlayers,
        state.player,
        userSide,
        state.settings.matchMode,
        Date.now(),
        'Instant',
        state.settings.keyMomentFrequency
      );
      setSession(runInstantMatch(fresh, state.player));
      setRunning(false);
      return;
    }
    setSession(runInstantMatch(session, state.player));
    setRunning(false);
  };

  const handleSpeedChange = (nextSpeed: MatchSpeed) => {
    onChangeSpeed(nextSpeed);
    if (!session) return;
    if (session.pendingKeyMoment) return;
    if (nextSpeed === 'Instant') {
      setSession(runInstantMatch(session, state.player));
      setRunning(false);
      return;
    }
    setSession((prev) => (prev ? { ...prev, speed: nextSpeed } : prev));
  };

  const handleTogglePause = () => {
    if (!session || session.pendingKeyMoment || session.phase === 'fulltime' || session.phase === 'halftime') return;
    const nextPaused = !session.paused;
    setSession((prev) => (prev ? { ...prev, paused: nextPaused } : prev));
    setRunning(!nextPaused);
  };

  const handleConfirmDecision = () => {
    if (!session || !session.pendingKeyMoment || !stagedChoiceId || isResolvingChoice) return;
    const choice = session.pendingKeyMoment.choices.find((c) => c.id === stagedChoiceId);
    if (!choice) return;

    setIsResolvingChoice(true);
    const moment = session.pendingKeyMoment;
    const prevEventsLen = session.events.length;
    const updated = resolveKeyMomentChoice({ ...session }, choice, state.player, state.signatureMoves);
    const newEvent = updated.events.slice(prevEventsLen)[0];

    onRecordMatchDecision({
      date: fixture.date,
      season: state.season,
      context: 'Match',
      situation: `${moment.minute}' (${moment.pitchZone}): ${moment.title}`,
      choiceLabel: choice.label,
      toneOrStyle: choice.toneOrStyle || 'Balanced',
      outcome: newEvent ? newEvent.type.toUpperCase() : 'Resolved',
      impactSummary: newEvent?.text || choice.description,
      signatureMoveId: choice.signatureMoveId,
      matchId: fixture.id,
    });

    setSession(updated);
    setStagedChoiceId(null);
    setIsResolvingChoice(false);
    // Natural pause so the user can read the consequence of their decision before play moves on
    setNaturalPauseMs(updated.speed === 'Slow' ? 1400 : updated.speed === 'Fast' ? 400 : 950);
    setRunning(!updated.paused && updated.phase !== 'fulltime' && updated.phase !== 'halftime');
  };

  const handleContinueSecondHalf = () => {
    if (!session) return;
    const next = advanceMatchTick({ ...session, paused: false }, state.player, state.signatureMoves, state.decisionMemory);
    setSession(next);
    setRunning(!next.pendingKeyMoment);
  };

  if (!session) {
    return (
      <div className="space-y-6">
        <div className="bg-[#101829] border border-white/8 rounded-xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/8">
            <div>
              <p className="text-xs font-medium text-emerald-400">Pre-Match Briefing · {fixture.competitionName}</p>
              <h2 className="text-xl font-bold text-white mt-0.5">
                {fixture.homeName} vs {fixture.awayName}
              </h2>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {fixture.date} · {homeClub?.stadium || 'Stadium'} · {fixture.isKnockout ? 'Knockout Tie (ET & Pens)' : 'League Fixture'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Match Control Mode */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10">
                {(['Auto', 'Hybrid', 'Manual'] as MatchPlayMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeMode(m)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      state.settings.matchMode === m ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Match Simulation Speed */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10" role="group" aria-label="Simulation speed">
                {(['Slow', 'Normal', 'Fast', 'Instant'] as MatchSpeed[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    data-speed-option={sp}
                    onClick={() => onChangeSpeed(sp)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      state.settings.simSpeed === sp ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Key-Moment Frequency Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-[#080E1A] border border-white/8 rounded-lg px-4 py-2.5">
            <span className="text-slate-300">
              Key-Moment Frequency: <strong className="text-white">{state.settings.keyMomentFrequency}</strong> · Pacing:{' '}
              <strong className="text-emerald-400">{state.settings.simSpeed}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              {(['Minimal', 'Selective', 'Frequent'] as KeyMomentFrequency[]).map((fq) => (
                <button
                  key={fq}
                  type="button"
                  onClick={() => onChangeFrequency(fq)}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                    state.settings.keyMomentFrequency === fq
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {fq}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-4 items-center">
            <div className="flex items-center gap-3">
              <ClubCrest
                shortName={homeClub?.shortName || fixture.homeName.slice(0, 3).toUpperCase()}
                primaryColor={homeClub?.primaryColor || '#1D4ED8'}
                secondaryColor={homeClub?.secondaryColor || '#FFFFFF'}
                size="lg"
              />
              <div>
                <p className="text-base font-bold text-white">{fixture.homeName}</p>
                <p className="text-xs text-slate-400">
                  {homeClub?.manager.formation || '4-3-3'} · {homeClub?.manager.tacticalStyle || 'Balanced'}
                </p>
              </div>
            </div>

            <div className="text-center">
              <p className="text-xs text-slate-400">Your Readiness</p>
              <p className="text-lg font-semibold text-emerald-400 tabular-nums mt-0.5">
                Energy {state.player.energy}% · Form {state.player.form}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {state.player.injury
                  ? `Injured (${state.player.injury.daysRemaining}d remaining)`
                  : `Coach Trust ${Math.round(state.player.coachTrust)}/100 · Decisions wait for confirmation`}
              </p>
            </div>

            <div className="flex items-center justify-start md:justify-end gap-3">
              <div className="md:text-right">
                <p className="text-base font-bold text-white">{fixture.awayName}</p>
                <p className="text-xs text-slate-400">
                  {awayClub?.manager.formation || '4-2-3-1'} · {awayClub?.manager.tacticalStyle || 'Counter-Attack'}
                </p>
              </div>
              <ClubCrest
                shortName={awayClub?.shortName || fixture.awayName.slice(0, 3).toUpperCase()}
                primaryColor={awayClub?.primaryColor || '#DC2626'}
                secondaryColor={awayClub?.secondaryColor || '#FFFFFF'}
                size="lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-white/8">
            <button
              type="button"
              data-instant-sim="true"
              onClick={simInstantToEnd}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <FastForward className="w-4 h-4 text-slate-400" />
              Instant Result
            </button>
            <button
              type="button"
              data-kickoff="true"
              onClick={startMatch}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              {state.settings.simSpeed === 'Instant' ? 'Simulate Instant Match' : `Kick Off (${state.settings.simSpeed})`}
            </button>
          </div>
        </div>

        {state.recentMatches.length > 0 && (
          <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Recent Match Reports</h3>
            <div className="space-y-2">
              {state.recentMatches.slice(0, 4).map((rm) => (
                <div key={rm.fixtureId} className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#080E1A] border border-white/6 text-xs">
                  <span className="text-slate-400 tabular-nums">{rm.date}</span>
                  <span className="font-medium text-white truncate">
                    {rm.homeName} {rm.homeGoals} - {rm.awayGoals} {rm.awayName}
                  </span>
                  <span className="text-emerald-400 tabular-nums shrink-0">
                    {rm.userPerformance ? `Rating ${rm.userPerformance.rating.toFixed(1)}` : 'Unused'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const lastEvent = session.events[session.events.length - 1];
  const ballX = lastEvent?.team === 'home' ? 68 : 32;
  const stagedChoice = session.pendingKeyMoment?.choices.find((c) => c.id === stagedChoiceId) || null;
  const decisionLocked = Boolean(session.pendingKeyMoment);

  return (
    <div className="space-y-5">
      {/* Live Scoreboard & Speed / Pause Controls */}
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <span className="text-xs text-slate-400">{fixture.competitionName}</span>
          <span className="font-mono tabular-nums text-sm font-bold text-emerald-400">
            {session.phase === 'halftime'
              ? 'HT'
              : session.phase === 'fulltime'
                ? session.wentToPenalties
                  ? 'FT (Pens)'
                  : session.wentToExtraTime
                    ? 'AET'
                    : 'FT'
                : (() => {
                    const clk = formatMatchClock(session.minute, session.addedTime);
                    const target = session.stoppageTarget && session.stoppageTarget > 0 ? ` (+${session.stoppageTarget})` : '';
                    const phasePrefix =
                      session.phase === 'extra-time-1'
                        ? 'ET 1H · '
                        : session.phase === 'extra-time-2'
                          ? 'ET 2H · '
                          : '';
                    if (session.pendingKeyMoment) return `${phasePrefix}${clk}${target} · Decision Required`;
                    if (session.paused) return `${phasePrefix}${clk}${target} · Paused`;
                    return `${phasePrefix}${clk}${target} · ${session.speed}`;
                  })()}
          </span>
          <span className="text-xs text-slate-400">
            Your Rating:{' '}
            <strong className="font-mono tabular-nums text-white">{session.userPerf.rating.toFixed(1)}</strong>
          </span>
        </div>

        <div className="grid grid-cols-3 items-center gap-4 text-center py-2">
          <div className="flex items-center justify-end gap-3">
            <span className="text-sm sm:text-lg font-bold text-white truncate">{fixture.homeName}</span>
            <ClubCrest
              shortName={homeClub?.shortName || 'HOM'}
              primaryColor={homeClub?.primaryColor || '#1D4ED8'}
              secondaryColor={homeClub?.secondaryColor || '#FFFFFF'}
              size="sm"
            />
          </div>

          <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white">
            {session.homeGoals} - {session.awayGoals}
            {session.wentToPenalties && (
              <span className="block text-xs text-emerald-400 font-normal mt-1">
                ({session.homePenalties} - {session.awayPenalties} pens · AET)
              </span>
            )}
            {session.wentToExtraTime && !session.wentToPenalties && (
              <span className="block text-xs text-sky-400 font-normal mt-1">
                After Extra Time
              </span>
            )}
          </div>

          <div className="flex items-center justify-start gap-3">
            <ClubCrest
              shortName={awayClub?.shortName || 'AWY'}
              primaryColor={awayClub?.primaryColor || '#DC2626'}
              secondaryColor={awayClub?.secondaryColor || '#FFFFFF'}
              size="sm"
            />
            <span className="text-sm sm:text-lg font-bold text-white truncate">{fixture.awayName}</span>
          </div>
        </div>

        {/* SVG Tactical Pitch Strip */}
        <div className="mt-4 rounded-lg overflow-hidden border border-white/10 bg-[#0B3B24]">
          <svg viewBox="0 0 400 100" className="w-full h-24" aria-hidden="true">
            <rect x="4" y="4" width="392" height="92" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <line x1="200" y1="4" x2="200" y2="96" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <circle cx="200" cy="50" r="18" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <rect x="4" y="24" width="38" height="52" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <rect x="358" y="24" width="38" height="52" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <circle
              cx={(ballX / 100) * 380 + 10}
              cy={50}
              r="5.5"
              fill="#FFFFFF"
              stroke="#080E1A"
              strokeWidth="1.5"
              style={{ transition: session.speed === 'Slow' ? 'cx 750ms ease' : 'cx 350ms ease' }}
            />
          </svg>
        </div>

        {/* Live Match Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <div className="text-xs text-slate-300 tabular-nums">
            {session.userPerf.started ? 'Started' : session.userPerf.subbedInMinute ? `Subbed on ${session.userPerf.subbedInMinute}'` : 'On Bench'} ·{' '}
            {session.userPerf.goals}G · {session.userPerf.assists}A · {session.userPerf.minutesPlayed}&apos; played
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {session.phase !== 'fulltime' && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080E1A] border border-white/10" role="group" aria-label="Live match speed">
                {(['Slow', 'Normal', 'Fast', 'Instant'] as MatchSpeed[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    disabled={decisionLocked}
                    onClick={() => handleSpeedChange(sp)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                      session.speed === sp ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            )}

            {session.phase === 'halftime' && (
              <button
                type="button"
                onClick={handleContinueSecondHalf}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Start Second Half
              </button>
            )}

            {session.phase !== 'fulltime' && session.phase !== 'halftime' && (
              <button
                type="button"
                data-pause-toggle="true"
                disabled={decisionLocked}
                onClick={handleTogglePause}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-xs font-medium text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                {running && !session.paused ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {running && !session.paused ? 'Pause' : 'Resume'}
              </button>
            )}

            {session.phase !== 'fulltime' && (
              <button
                type="button"
                data-sim-end="true"
                disabled={decisionLocked}
                onClick={simInstantToEnd}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                <FastForward className="w-3.5 h-3.5" />
                Instant Finish
              </button>
            )}

            {session.phase === 'fulltime' && (
              <button
                type="button"
                data-finish-match="true"
                onClick={() => onCompleteMatch(extractMatchSummary(session))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirm Full-Time Report
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Controlled Staged Interactive Key Moment Panel (Zero auto-select, requires Confirm) */}
      {session.pendingKeyMoment && (
        <div className="bg-[#131F35] border border-emerald-500/45 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-400">
              {session.pendingKeyMoment.turnPrompt}
            </span>
            <span className="text-xs font-mono text-slate-300 tabular-nums">
              {session.pendingKeyMoment.minute}&apos; · {session.pendingKeyMoment.scoreline}
            </span>
          </div>

          <div>
            <p className="text-xs text-slate-400">
              Zone: <strong className="text-slate-200">{session.pendingKeyMoment.pitchZone}</strong> · Pressure:{' '}
              <strong className="text-slate-200">{session.pendingKeyMoment.pressureLevel}</strong> · Space:{' '}
              <strong className="text-slate-200">{session.pendingKeyMoment.availableSpace}</strong>
            </p>
            <h3 className="text-lg font-bold text-white mt-1">{session.pendingKeyMoment.title}</h3>
            <p className="text-sm text-slate-300 mt-1">{session.pendingKeyMoment.situation}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {session.pendingKeyMoment.choices.map((ch) => {
              const isSelected = stagedChoiceId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-choice-id={ch.id}
                  disabled={isResolvingChoice}
                  onClick={() => setStagedChoiceId(ch.id)}
                  className={`p-3.5 rounded-lg text-left cursor-pointer transition-colors border ${
                    isSelected
                      ? 'bg-emerald-950/60 border-emerald-400 text-white'
                      : 'bg-[#080E1A] hover:bg-[#101829] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white flex items-center gap-1.5">
                      {ch.signatureMoveId && <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      {ch.label}
                    </p>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {ch.riskLevel ? `${ch.riskLevel} Risk` : ch.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{ch.description}</p>
                </button>
              );
            })}
          </div>

          {/* Explicit Confirmation & Reconsider Bar */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              {stagedChoice ? (
                <span>
                  Selected: <strong className="text-emerald-300">{stagedChoice.label}</strong> (Tests {formatAttributeLabel(stagedChoice.primaryAttr)})
                </span>
              ) : (
                <span>Select one option above, then confirm when ready. Simulation waits for your confirmation.</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {stagedChoice && (
                <button
                  type="button"
                  data-reconsider-decision="true"
                  disabled={isResolvingChoice}
                  onClick={() => setStagedChoiceId(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-300 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reconsider
                </button>
              )}
              <button
                type="button"
                data-confirm-decision="true"
                disabled={!stagedChoice || isResolvingChoice}
                onClick={handleConfirmDecision}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Commentary + Live Team Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#101829] border border-white/8 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Live Match Commentary</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {[...session.events].reverse().map((ev, idx) => {
              const badge =
                ev.type === 'red'
                  ? { label: ev.tag === 'Second Yellow' ? '2ND YEL' : 'RED', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' }
                  : ev.tag === 'Penalty' || ev.type === 'penalty_awarded'
                    ? { label: 'PEN', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' }
                    : ev.tag === 'Free Kick' || ev.type === 'free_kick'
                      ? { label: 'FREE KICK', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' }
                      : ev.type === 'stoppage_time'
                        ? { label: 'ADDED TIME', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' }
                        : ev.type === 'extratime'
                          ? { label: 'EXTRA TIME', cls: 'bg-purple-500/20 text-purple-300 border-purple-500/40' }
                          : ev.type === 'yellow'
                            ? { label: 'YELLOW', cls: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/35' }
                            : null;
              return (
                <div
                  key={`${ev.minute}_${ev.addedTime || 0}_${idx}`}
                  className={`p-2.5 rounded-lg text-xs flex items-start gap-2.5 ${
                    ev.type === 'goal'
                      ? 'bg-emerald-950/50 border border-emerald-500/30 text-emerald-100'
                      : ev.type === 'red'
                        ? 'bg-rose-950/45 border border-rose-500/35 text-rose-100'
                        : ev.type === 'penalty_awarded'
                          ? 'bg-amber-950/40 border border-amber-500/30 text-amber-100'
                          : ev.type === 'free_kick'
                            ? 'bg-sky-950/35 border border-sky-500/25 text-sky-100'
                            : ev.type === 'stoppage_time' || ev.type === 'extratime'
                              ? 'bg-indigo-950/35 border border-indigo-500/25 text-indigo-100'
                              : ev.isUserInvolved
                                ? 'bg-[#162238] border border-white/10 text-slate-100'
                                : 'bg-[#080E1A] border border-white/5 text-slate-300'
                  }`}
                >
                  <span className="font-mono tabular-nums font-semibold text-emerald-400 shrink-0 w-12">
                    {formatMatchClock(ev.minute, ev.addedTime)}
                  </span>
                  <div className="flex-1 min-w-0">
                    {badge && (
                      <span className={`inline-block mr-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    )}
                    <span>{ev.text}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Match Statistics</h3>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Possession %', h: `${session.homeStats.possession}%`, a: `${session.awayStats.possession}%` },
              { label: 'Shots', h: session.homeStats.shots, a: session.awayStats.shots },
              { label: 'On Target', h: session.homeStats.shotsOnTarget, a: session.awayStats.shotsOnTarget },
              { label: 'Passes', h: session.homeStats.passesCompleted, a: session.awayStats.passesCompleted },
              { label: 'Tackles', h: session.homeStats.tackles, a: session.awayStats.tackles },
              { label: 'Interceptions', h: session.homeStats.interceptions, a: session.awayStats.interceptions },
              { label: 'Saves', h: session.homeStats.saves, a: session.awayStats.saves },
              { label: 'Fouls', h: session.homeStats.fouls, a: session.awayStats.fouls },
              { label: 'Yellow Cards', h: session.homeStats.yellowCards, a: session.awayStats.yellowCards },
              { label: 'Red Cards', h: session.homeStats.redCards, a: session.awayStats.redCards, isRed: true },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-1.5 border-b border-white/6 last:border-0">
                <span className={`font-mono tabular-nums font-semibold w-12 ${row.isRed && Number(row.h) > 0 ? 'text-rose-400' : 'text-white'}`}>{row.h}</span>
                <span className="text-slate-400 text-center flex-1">{row.label}</span>
                <span className={`font-mono tabular-nums font-semibold w-12 text-right ${row.isRed && Number(row.a) > 0 ? 'text-rose-400' : 'text-white'}`}>{row.a}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
