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
import { computeLivePitchFrame } from '../engine/pitchSimulation';
import { ClubCrest } from './PlayerPortrait';
import { Play, Pause, FastForward, CheckCircle2, RotateCcw, Sparkles, Lock } from 'lucide-react';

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
  const [animPhase, setAnimPhase] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isNarrowViewport, setIsNarrowViewport] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mqNarrow = window.matchMedia('(max-width: 639px)');
    setReducedMotion(mqMotion.matches);
    setIsNarrowViewport(mqNarrow.matches);
    const onMotion = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    const onNarrow = (e: MediaQueryListEvent) => setIsNarrowViewport(e.matches);
    mqMotion.addEventListener?.('change', onMotion);
    mqNarrow.addEventListener?.('change', onNarrow);
    return () => {
      mqMotion.removeEventListener?.('change', onMotion);
      mqNarrow.removeEventListener?.('change', onNarrow);
    };
  }, []);

  // Reset session when fixture changes
  useEffect(() => {
    setSession(null);
    setRunning(false);
    setStagedChoiceId(null);
    setIsResolvingChoice(false);
    setNaturalPauseMs(0);
    setAnimPhase(0);
  }, [fixture?.id]);

  // Continuous live pitch movement ticker while play is active
  useEffect(() => {
    if (reducedMotion || !running || !session) return;
    if (session.paused || session.pendingKeyMoment || session.phase === 'fulltime' || session.phase === 'halftime') {
      return;
    }
    const pulseMs = session.speed === 'Fast' ? 220 : session.speed === 'Slow' ? 520 : 340;
    const id = window.setInterval(() => {
      setAnimPhase((p) => p + 0.42);
    }, pulseMs);
    return () => window.clearInterval(id);
  }, [reducedMotion, running, session?.paused, session?.pendingKeyMoment, session?.phase, session?.speed]);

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

  const isDateLockedIntl =
    isIntlFixture && Boolean(fixture.date) && fixture.date > state.currentDate;

  const startMatch = () => {
    if (isDateLockedIntl) return;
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
    if (isDateLockedIntl) return;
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

          {isDateLockedIntl && (
            <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs">
              <Lock className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Scheduled for <strong className="tabular-nums">{fixture.date}</strong> (current date{' '}
                <span className="tabular-nums">{state.currentDate}</span>). Advance the calendar from the top bar to reach this international fixture.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-white/8">
            <button
              type="button"
              data-instant-sim="true"
              disabled={isDateLockedIntl}
              onClick={simInstantToEnd}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <FastForward className="w-4 h-4 text-slate-400" />
              Instant Result
            </button>
            <button
              type="button"
              data-kickoff="true"
              disabled={isDateLockedIntl}
              onClick={startMatch}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 disabled:border disabled:border-white/10 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {isDateLockedIntl ? <Lock className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isDateLockedIntl
                ? `Locked until ${fixture.date}`
                : state.settings.simSpeed === 'Instant'
                  ? 'Simulate Instant Match'
                  : `Kick Off (${state.settings.simSpeed})`}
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

  const stagedChoice = session.pendingKeyMoment?.choices.find((c) => c.id === stagedChoiceId) || null;
  const decisionLocked = Boolean(session.pendingKeyMoment);

  const pitchFrame = computeLivePitchFrame(
    session,
    state.player,
    {
      homePrimary: homeClub?.primaryColor,
      homeSecondary: homeClub?.secondaryColor,
      awayPrimary: awayClub?.primaryColor,
      awaySecondary: awayClub?.secondaryColor,
    },
    animPhase
  );

  // Responsive compact SVG viewport: desktop uses wide landscape (~203px tall at 1092px width) so Scoreboard + Pitch + Key Moment fit cleanly above the fold
  const vbW = isNarrowViewport ? 760 : 1160;
  const vbH = isNarrowViewport ? 340 : 216;
  const padX = isNarrowViewport ? 16 : 26;
  const padY = isNarrowViewport ? 12 : 11;
  const turfW = vbW - padX * 2;
  const turfH = vbH - padY * 2;
  const centerX = vbW / 2;
  const centerY = vbH / 2;
  const boxW = isNarrowViewport ? 112 : 148;
  const boxH = Math.round(turfH * 0.58);
  const sixBoxW = isNarrowViewport ? 42 : 52;
  const sixBoxH = Math.round(turfH * 0.3);
  const goalW = isNarrowViewport ? 14 : 17;
  const goalH = Math.round(turfH * 0.24);
  const penSpotDist = isNarrowViewport ? 78 : 102;
  const arcR = isNarrowViewport ? 44 : 38;
  const centerR = isNarrowViewport ? 44 : 34;
  const tokenScale = isNarrowViewport ? 1.18 : 1;

  const toSvgX = (nx: number) => padX + (nx / 100) * turfW;
  const toSvgY = (ny: number) => padY + (ny / 100) * turfH;
  const ballSvgX = toSvgX(pitchFrame.ball.x);
  const ballSvgY = toSvgY(pitchFrame.ball.y);
  const moveTransition = reducedMotion
    ? 'none'
    : session.speed === 'Fast'
      ? 'transform 260ms linear'
      : session.speed === 'Slow'
        ? 'transform 560ms ease-out'
        : 'transform 380ms ease-out';

  return (
    <div className="space-y-3">
      {/* Live Scoreboard & Speed / Pause Controls */}
      <div className="bg-[#101829] border border-white/8 rounded-xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <span className="text-xs text-slate-400">{fixture.competitionName}</span>
          <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-emerald-400">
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
            Rating:{' '}
            <strong className="font-mono tabular-nums text-white">{session.userPerf.rating.toFixed(1)}</strong>
          </span>
        </div>

        <div className="grid grid-cols-3 items-center gap-3 text-center py-0.5">
          <div className="flex items-center justify-end gap-2.5">
            <span className="text-sm sm:text-base font-bold text-white truncate">{fixture.homeName}</span>
            <ClubCrest
              shortName={homeClub?.shortName || 'HOM'}
              primaryColor={homeClub?.primaryColor || '#1D4ED8'}
              secondaryColor={homeClub?.secondaryColor || '#FFFFFF'}
              size="sm"
            />
          </div>

          <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white leading-tight">
            {session.homeGoals} - {session.awayGoals}
            {session.wentToPenalties && (
              <span className="block text-[11px] text-emerald-400 font-normal mt-0.5">
                ({session.homePenalties} - {session.awayPenalties} pens · AET)
              </span>
            )}
            {session.wentToExtraTime && !session.wentToPenalties && (
              <span className="block text-[11px] text-sky-400 font-normal mt-0.5">
                After Extra Time
              </span>
            )}
          </div>

          <div className="flex items-center justify-start gap-2.5">
            <ClubCrest
              shortName={awayClub?.shortName || 'AWY'}
              primaryColor={awayClub?.primaryColor || '#DC2626'}
              secondaryColor={awayClub?.secondaryColor || '#FFFFFF'}
              size="sm"
            />
            <span className="text-sm sm:text-base font-bold text-white truncate">{fixture.awayName}</span>
          </div>
        </div>

        {/* Compact Full 22-Player Animated Tactical Pitch */}
        <div className="mt-2.5 rounded-lg overflow-hidden border border-white/12 bg-[#08150E] shadow-inner">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#0B1D14] border-b border-white/10 text-[11px]">
            <div className="flex items-center gap-1.5 text-slate-200 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0 border border-white/60"
                style={{ backgroundColor: pitchFrame.palette.homeFill }}
              />
              <span className="font-semibold truncate">{fixture.homeName}</span>
              <span className="text-slate-400">→</span>
            </div>

            <div className="text-emerald-300 font-medium truncate">
              {pitchFrame.ball.zoneLabel} · <span className="text-white">{pitchFrame.ball.carrierName}</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-200 min-w-0">
              <span className="text-slate-400">←</span>
              <span className="font-semibold truncate">{fixture.awayName}</span>
              <span
                className="w-2 h-2 rounded-full shrink-0 border border-white/60"
                style={{ backgroundColor: pitchFrame.palette.awayFill }}
              />
            </div>
          </div>

          <svg
            viewBox={`0 0 ${vbW} ${vbH}`}
            data-tactical-pitch="true"
            className="w-full h-auto max-h-[216px] block select-none"
            role="img"
            aria-label={`Live 2D pitch showing all 22 players and ball: ${pitchFrame.ball.zoneLabel}`}
          >
            <defs>
              <clipPath id="left-box-clip">
                <rect x={padX + boxW} y={centerY - boxH / 2} width={60} height={boxH} />
              </clipPath>
              <clipPath id="right-box-clip">
                <rect x={vbW - padX - boxW - 60} y={centerY - boxH / 2} width={60} height={boxH} />
              </clipPath>
            </defs>

            {/* Stadium apron */}
            <rect x="0" y="0" width={vbW} height={vbH} fill="#092919" />

            {/* Mowed grass bands across full pitch */}
            {Array.from({ length: 12 }).map((_, idx) => (
              <rect
                key={idx}
                x={padX + idx * (turfW / 12)}
                y={padY}
                width={turfW / 12}
                height={turfH}
                fill={idx % 2 === 0 ? '#0D4328' : '#104C2E'}
              />
            ))}

            {/* Goals (Left & Right nets) */}
            <rect
              x={padX - goalW}
              y={centerY - goalH / 2}
              width={goalW}
              height={goalH}
              fill="rgba(255,255,255,0.06)"
              stroke="rgba(255,255,255,0.48)"
              strokeWidth="1.5"
            />
            <rect
              x={vbW - padX}
              y={centerY - goalH / 2}
              width={goalW}
              height={goalH}
              fill="rgba(255,255,255,0.06)"
              stroke="rgba(255,255,255,0.48)"
              strokeWidth="1.5"
            />

            {/* Pitch Chalk Markings */}
            <rect x={padX} y={padY} width={turfW} height={turfH} fill="none" stroke="rgba(255,255,255,0.38)" strokeWidth="1.8" />
            <line x1={centerX} y1={padY} x2={centerX} y2={vbH - padY} stroke="rgba(255,255,255,0.32)" strokeWidth="1.6" />
            <circle cx={centerX} cy={centerY} r={centerR} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="1.6" />
            <circle cx={centerX} cy={centerY} r={3} fill="rgba(255,255,255,0.5)" />

            {/* Left Penalty & 6-Yard Boxes */}
            <rect x={padX} y={centerY - boxH / 2} width={boxW} height={boxH} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="1.6" />
            <rect x={padX} y={centerY - sixBoxH / 2} width={sixBoxW} height={sixBoxH} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
            <circle cx={padX + penSpotDist} cy={centerY} r={2.5} fill="rgba(255,255,255,0.55)" />
            <circle cx={padX + penSpotDist} cy={centerY} r={arcR} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" clipPath="url(#left-box-clip)" />

            {/* Right Penalty & 6-Yard Boxes */}
            <rect x={vbW - padX - boxW} y={centerY - boxH / 2} width={boxW} height={boxH} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="1.6" />
            <rect x={vbW - padX - sixBoxW} y={centerY - sixBoxH / 2} width={sixBoxW} height={sixBoxH} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
            <circle cx={vbW - padX - penSpotDist} cy={centerY} r={2.5} fill="rgba(255,255,255,0.55)" />
            <circle cx={vbW - padX - penSpotDist} cy={centerY} r={arcR} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" clipPath="url(#right-box-clip)" />

            {/* Corner Arcs */}
            <path d={`M ${padX} ${padY + 9} A 9 9 0 0 0 ${padX + 9} ${padY}`} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" />
            <path d={`M ${vbW - padX - 9} ${padY} A 9 9 0 0 0 ${vbW - padX} ${padY + 9}`} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" />
            <path d={`M ${padX + 9} ${vbH - padY} A 9 9 0 0 0 ${padX} ${vbH - padY - 9}`} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" />
            <path d={`M ${vbW - padX} ${vbH - padY - 9} A 9 9 0 0 0 ${vbW - padX - 9} ${vbH - padY}`} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" />

            {/* Active Ball Action Trail (pass / shot / goal / set piece) */}
            {pitchFrame.ball.trail && (
              <line
                x1={toSvgX(pitchFrame.ball.trail.x1)}
                y1={toSvgY(pitchFrame.ball.trail.y1)}
                x2={toSvgX(pitchFrame.ball.trail.x2)}
                y2={toSvgY(pitchFrame.ball.trail.y2)}
                stroke={
                  pitchFrame.ball.trail.kind === 'goal'
                    ? '#34D399'
                    : pitchFrame.ball.trail.kind === 'shot'
                      ? '#FBBF24'
                      : pitchFrame.ball.trail.kind === 'set_piece'
                        ? '#38BDF8'
                        : 'rgba(255,255,255,0.5)'
                }
                strokeWidth={pitchFrame.ball.trail.kind === 'goal' ? 2.6 : 1.8}
                strokeDasharray={pitchFrame.ball.trail.kind === 'goal' ? undefined : '5 4'}
                strokeLinecap="round"
              />
            )}

            {/* 22 Player Spots */}
            {pitchFrame.spots.map((spot) => {
              const sx = toSvgX(spot.x);
              const sy = toSvgY(spot.y);
              const fill = spot.isKeeper
                ? spot.side === 'home'
                  ? '#10B981'
                  : '#F59E0B'
                : spot.side === 'home'
                  ? pitchFrame.palette.homeFill
                  : pitchFrame.palette.awayFill;
              const stroke = spot.isUser
                ? '#FACC15'
                : spot.side === 'home'
                  ? pitchFrame.palette.homeStroke
                  : pitchFrame.palette.awayStroke;
              const radius = (spot.isUser ? 11.2 : spot.isActiveActor ? 10.2 : 9.2) * tokenScale;

              return (
                <g
                  key={spot.id}
                  data-pitch-spot={spot.isUser ? 'user' : spot.side}
                  opacity={spot.isSentOff ? 0.3 : 1}
                  style={{
                    transform: `translate(${sx}px, ${sy}px)`,
                    transition: moveTransition,
                  }}
                >
                  <title>{`${spot.name} (${spot.position})`}</title>

                  {/* Highlight ring for the user's player or active ball-carrier */}
                  {spot.isUser && !spot.isSentOff && (
                    <circle
                      cx={0}
                      cy={0}
                      r={16 * tokenScale}
                      fill="rgba(250, 204, 21, 0.14)"
                      stroke="#FACC15"
                      strokeWidth={1.6 * tokenScale}
                      strokeDasharray="3.5 2.5"
                    />
                  )}
                  {spot.isActiveActor && !spot.isUser && !spot.isSentOff && (
                    <circle
                      cx={0}
                      cy={0}
                      r={13.8 * tokenScale}
                      fill="none"
                      stroke="rgba(255,255,255,0.75)"
                      strokeWidth={1.3 * tokenScale}
                    />
                  )}

                  {/* Player token circle */}
                  <circle
                    cx={0}
                    cy={0}
                    r={radius}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={(spot.isUser ? 2.1 : 1.5) * tokenScale}
                  />

                  {/* Position code inside dot */}
                  <text
                    x={0}
                    y={2.7 * tokenScale}
                    textAnchor="middle"
                    fontSize={(spot.position.length > 2 ? 6.5 : 7.4) * tokenScale}
                    fontWeight={700}
                    fill="#FFFFFF"
                    stroke="#04120B"
                    strokeWidth={1.8 * tokenScale}
                    paintOrder="stroke"
                    style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                  >
                    {spot.isSentOff ? 'RC' : spot.position}
                  </text>

                  {/* Name callout under user, active actor, or assist actor */}
                  {(spot.isUser || spot.isActiveActor || spot.isAssistActor) && !spot.isSentOff && (
                    <text
                      x={0}
                      y={18.5 * tokenScale}
                      textAnchor="middle"
                      fontSize={8.5 * tokenScale}
                      fontWeight={spot.isUser ? 700 : 600}
                      fill={spot.isUser ? '#FDE047' : '#F8FAFC'}
                      stroke="#05160D"
                      strokeWidth={2.5 * tokenScale}
                      paintOrder="stroke"
                    >
                      {spot.isUser ? `${spot.shortLabel} (YOU)` : spot.shortLabel}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Moving Football */}
            <g
              data-pitch-ball="true"
              style={{
                transform: `translate(${ballSvgX}px, ${ballSvgY}px)`,
                transition: moveTransition,
              }}
            >
              <circle cx={0} cy={1.2 * tokenScale} r={6 * tokenScale} fill="rgba(0,0,0,0.45)" />
              <circle
                cx={0}
                cy={0}
                r={5.4 * tokenScale}
                fill="#FFFFFF"
                stroke="#0B1120"
                strokeWidth={1.4 * tokenScale}
              />
              <circle cx={0} cy={0} r={1.8 * tokenScale} fill="#0B1120" />
            </g>
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 bg-[#08120D] border-t border-white/8 text-[10px] text-slate-400">
            <span>
              <strong className="text-yellow-300">Gold Ring:</strong> You ({state.player.primaryPosition}) ·{' '}
              <strong className="text-slate-200">White Ring:</strong> Active on ball
            </span>
            <span className="font-mono tabular-nums">
              {pitchFrame.spots.filter((s) => s.side === 'home' && !s.isSentOff).length}v
              {pitchFrame.spots.filter((s) => s.side === 'away' && !s.isSentOff).length} on pitch
            </span>
          </div>
        </div>

        {/* Live Match Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 mt-2.5">
          <div className="text-xs text-slate-300 tabular-nums">
            {session.userPerf.started ? 'Started' : session.userPerf.subbedInMinute ? `Subbed on ${session.userPerf.subbedInMinute}'` : 'On Bench'} ·{' '}
            {session.userPerf.goals}G · {session.userPerf.assists}A · {session.userPerf.minutesPlayed}&apos; played
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {session.phase !== 'fulltime' && (
              <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#080E1A] border border-white/10" role="group" aria-label="Live match speed">
                {(['Slow', 'Normal', 'Fast', 'Instant'] as MatchSpeed[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    disabled={decisionLocked}
                    onClick={() => handleSpeedChange(sp)}
                    className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap ${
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
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080E1A] border border-white/10 text-xs font-medium text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-40 whitespace-nowrap"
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
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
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
        <div className="bg-[#131F35] border border-emerald-500/45 rounded-xl p-3.5 sm:p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-400">
              {session.pendingKeyMoment.turnPrompt}
            </span>
            <span className="text-xs font-mono text-slate-300 tabular-nums shrink-0">
              {session.pendingKeyMoment.minute}&apos; · {session.pendingKeyMoment.scoreline}
            </span>
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-bold text-white leading-snug">{session.pendingKeyMoment.title}</h3>
              <span className="text-[11px] text-slate-400">
                Zone: <strong className="text-slate-200">{session.pendingKeyMoment.pitchZone}</strong> · Pressure:{' '}
                <strong className="text-slate-200">{session.pendingKeyMoment.pressureLevel}</strong> · Space:{' '}
                <strong className="text-slate-200">{session.pendingKeyMoment.availableSpace}</strong>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 line-clamp-2">{session.pendingKeyMoment.situation}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {session.pendingKeyMoment.choices.map((ch) => {
              const isSelected = stagedChoiceId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-choice-id={ch.id}
                  disabled={isResolvingChoice}
                  onClick={() => setStagedChoiceId(ch.id)}
                  className={`px-3 py-2 rounded-lg text-left cursor-pointer transition-colors border ${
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
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{ch.description}</p>
                </button>
              );
            })}
          </div>

          {/* Explicit Confirmation & Reconsider Bar */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-xs text-slate-300">
              {stagedChoice ? (
                <span>
                  Selected: <strong className="text-emerald-300">{stagedChoice.label}</strong> (Tests {formatAttributeLabel(stagedChoice.primaryAttr)})
                </span>
              ) : (
                <span>Select an option above, then click Confirm Decision.</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {stagedChoice && (
                <button
                  type="button"
                  data-reconsider-decision="true"
                  disabled={isResolvingChoice}
                  onClick={() => setStagedChoiceId(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-300 cursor-pointer whitespace-nowrap"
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
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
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
