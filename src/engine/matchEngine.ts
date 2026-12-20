import {
  ActiveKeyMoment,
  AIPlayer,
  Club,
  DecisionMemoryState,
  Fixture,
  KeyMomentChoice,
  KeyMomentFrequency,
  MatchEvent,
  MatchPlayMode,
  MatchSpeed,
  MatchSummary,
  MatchTeamStats,
  MatchUserPerformance,
  Position,
  SignatureMoveProgress,
  UserPlayer,
} from '../types/game';
import { createRng, pick } from '../data/worldDatabase';
import { createInitialDecisionMemory, generateDynamicMatchKeyMoment } from './decisionEngine';
import { getSignatureMoveModifier } from './signatureMovesEngine';

export interface LineupPlayer {
  id: string;
  name: string;
  position: Position;
  ovr: number;
  isUser: boolean;
}

export interface LiveMatchSession {
  fixture: Fixture;
  userTeamSide: 'home' | 'away';
  mode: MatchPlayMode;
  speed: MatchSpeed;
  keyMomentFrequency: KeyMomentFrequency;
  paused: boolean;
  phase: 'pre-match' | 'first-half' | 'halftime' | 'second-half' | 'extra-time-1' | 'extra-time-2' | 'penalties' | 'fulltime';
  minute: number;
  homeGoals: number;
  awayGoals: number;
  homePenalties: number;
  awayPenalties: number;
  wentToExtraTime: boolean;
  wentToPenalties: boolean;
  homeStats: MatchTeamStats;
  awayStats: MatchTeamStats;
  homeLineup: LineupPlayer[];
  awayLineup: LineupPlayer[];
  homeStrength: number;
  awayStrength: number;
  teamTacticalStyle: Club['manager']['tacticalStyle'];
  events: MatchEvent[];
  userPerf: MatchUserPerformance;
  pendingKeyMoment: ActiveKeyMoment | null;
  lastKeyMomentMinute: number;
  possessionSide: 'home' | 'away';
  recentActionIds: string[];
  signatureMoveMatchUses: Record<string, number>;
  seed: number;
  stepCounter: number;
}

function emptyTeamStats(): MatchTeamStats {
  return {
    possession: 50,
    shots: 0,
    shotsOnTarget: 0,
    passesCompleted: 0,
    passesAttempted: 0,
    tackles: 0,
    interceptions: 0,
    saves: 0,
    fouls: 0,
    corners: 0,
    yellowCards: 0,
    redCards: 0,
  };
}

export function buildTeamLineup(
  club: Club | undefined,
  aiPlayers: AIPlayer[],
  userPlayer?: UserPlayer,
  userStarts?: boolean,
  isYouthMatch = false
): { starters: LineupPlayer[]; bench: LineupPlayer[]; strength: number } {
  const clubPlayers = club
    ? aiPlayers.filter((p) => p.clubId === club.id && p.injuredDays === 0)
    : [];

  const sorted = [...clubPlayers].sort((a, b) => {
    if (isYouthMatch) {
      const aYouth = a.squadTier === 'Youth' || a.squadTier === 'Reserve' ? 1 : 0;
      const bYouth = b.squadTier === 'Youth' || b.squadTier === 'Reserve' ? 1 : 0;
      if (aYouth !== bYouth) return bYouth - aYouth;
    }
    return b.ovr - a.ovr;
  });
  const starters: LineupPlayer[] = [];
  const bench: LineupPlayer[] = [];

  const gk = sorted.find((p) => p.position === 'GK');
  if (gk) starters.push({ id: gk.id, name: gk.name, position: gk.position, ovr: gk.ovr, isUser: false });

  for (const p of sorted) {
    if (starters.some((s) => s.id === p.id)) continue;
    if (starters.length < 11) {
      starters.push({ id: p.id, name: p.name, position: p.position, ovr: p.ovr, isUser: false });
    } else if (bench.length < 7) {
      bench.push({ id: p.id, name: p.name, position: p.position, ovr: p.ovr, isUser: false });
    }
  }

  const fallbackPos: Position[] = ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'LW', 'RW', 'ST'];
  while (starters.length < 11) {
    const idx = starters.length;
    starters.push({
      id: `syn_${club?.id || 'team'}_${idx}`,
      name: `${club?.shortName || 'Squad'} Player ${idx + 1}`,
      position: fallbackPos[idx % fallbackPos.length],
      ovr: club ? Math.max(45, club.reputation - 8) : 65,
      isUser: false,
    });
  }

  if (userPlayer) {
    const uEntry: LineupPlayer = {
      id: userPlayer.id,
      name: `${userPlayer.firstName} ${userPlayer.surname}`,
      position: userPlayer.primaryPosition,
      ovr: userPlayer.ovr,
      isUser: true,
    };
    if (userStarts) {
      const replaceIdx = starters.findIndex((s) => s.position === userPlayer.primaryPosition);
      if (replaceIdx >= 0) starters[replaceIdx] = uEntry;
      else starters[starters.length - 1] = uEntry;
    } else {
      bench.unshift(uEntry);
    }
  }

  const strength = Math.round(starters.reduce((sum, s) => sum + s.ovr, 0) / starters.length);
  return { starters, bench, strength };
}

export function determineUserSelection(player: UserPlayer, club: Club): { starts: boolean; onBench: boolean } {
  if (player.injury) return { starts: false, onBench: false };
  const readiness = player.energy * 0.4 + player.fitness * 0.4 + player.matchSharpness * 0.2;
  if (readiness < 35) return { starts: false, onBench: true };

  if (player.squadTier !== 'First Team' && player.squadTier !== 'Reserve') {
    const startScore = player.coachTrust * 0.7 + player.form * 0.3;
    return { starts: startScore >= 42, onBench: true };
  }

  const startThreshold = Math.max(44, club.reputation - player.ovr + 52);
  if (player.coachTrust >= startThreshold || player.squadRole === 'Star Player' || player.squadRole === 'Important Player' || player.squadRole === 'Captain') {
    return { starts: true, onBench: true };
  }
  return { starts: false, onBench: true };
}

export function createLiveMatchSession(
  fixture: Fixture,
  homeClub: Club | undefined,
  awayClub: Club | undefined,
  aiPlayers: AIPlayer[],
  userPlayer: UserPlayer,
  userSide: 'home' | 'away',
  mode: MatchPlayMode,
  seed = Date.now(),
  speed: MatchSpeed = 'Normal',
  keyMomentFrequency: KeyMomentFrequency = 'Selective'
): LiveMatchSession {
  const userClub = userSide === 'home' ? homeClub : awayClub;
  const selection = userClub ? determineUserSelection(userPlayer, userClub) : { starts: true, onBench: true };
  const isYouthFixture = fixture.competitionType === 'Youth League';
  const homeBuilt = buildTeamLineup(homeClub, aiPlayers, userSide === 'home' ? userPlayer : undefined, userSide === 'home' ? selection.starts : undefined, isYouthFixture);
  const awayBuilt = buildTeamLineup(awayClub, aiPlayers, userSide === 'away' ? userPlayer : undefined, userSide === 'away' ? selection.starts : undefined, isYouthFixture);

  return {
    fixture,
    userTeamSide: userSide,
    mode,
    speed,
    keyMomentFrequency,
    paused: false,
    phase: 'pre-match',
    minute: 0,
    homeGoals: 0,
    awayGoals: 0,
    homePenalties: 0,
    awayPenalties: 0,
    wentToExtraTime: false,
    wentToPenalties: false,
    homeStats: emptyTeamStats(),
    awayStats: emptyTeamStats(),
    homeLineup: homeBuilt.starters,
    awayLineup: awayBuilt.starters,
    homeStrength: homeBuilt.strength + 2,
    awayStrength: awayBuilt.strength,
    teamTacticalStyle: userClub?.manager.tacticalStyle || 'Balanced',
    events: [
      {
        minute: 0,
        team: 'home',
        type: 'kickoff',
        text: `Matchday at ${homeClub?.stadium || 'the stadium'}: ${fixture.homeName} vs ${fixture.awayName} (${fixture.competitionName}).`,
      },
    ],
    userPerf: {
      started: selection.starts,
      minutesPlayed: 0,
      goals: 0,
      assists: 0,
      shots: 0,
      shotsOnTarget: 0,
      passesCompleted: 0,
      passesAttempted: 0,
      keyPasses: 0,
      dribblesCompleted: 0,
      tackles: 0,
      interceptions: 0,
      saves: 0,
      yellowCard: false,
      redCard: false,
      rating: 6.5,
      potm: false,
      userKeyMomentsTotal: 0,
      signatureMoveAttemptedIds: [],
      signatureMoveSucceededIds: [],
    },
    pendingKeyMoment: null,
    lastKeyMomentMinute: -12,
    possessionSide: 'home',
    recentActionIds: [],
    signatureMoveMatchUses: {},
    seed,
    stepCounter: 1,
  };
}

function pickLineupActor(lineup: LineupPlayer[], preferredPositions: Position[], rng: () => number): LineupPlayer {
  const matching = lineup.filter((p) => preferredPositions.includes(p.position));
  if (matching.length > 0) return pick(matching, rng);
  const nonGk = lineup.filter((p) => p.position !== 'GK');
  return nonGk.length > 0 ? pick(nonGk, rng) : lineup[0];
}

function pickGoalkeeper(lineup: LineupPlayer[]): LineupPlayer {
  return lineup.find((p) => p.position === 'GK') || lineup[0];
}

function isUserOnPitch(session: LiveMatchSession): boolean {
  if (session.userPerf.redCard) return false;
  if (session.userPerf.subbedOutMinute !== undefined && session.minute >= session.userPerf.subbedOutMinute) return false;
  if (session.userPerf.started) return true;
  return session.userPerf.subbedInMinute !== undefined && session.minute >= session.userPerf.subbedInMinute;
}

function inferOutcomeType(choice: KeyMomentChoice): NonNullable<KeyMomentChoice['outcomeType']> {
  if (choice.outcomeType) return choice.outcomeType;
  if (choice.category === 'Goalkeeper') return 'save_dive';
  if (choice.category === 'Defensive') {
    if (choice.id.includes('tackle')) return 'tackle';
    if (choice.id.includes('clear')) return 'clear';
    if (choice.id.includes('track')) return 'jockey';
    return 'intercept';
  }
  if (choice.category === 'Midfield') {
    if (choice.id.includes('retain')) return 'pass_safe';
    if (choice.id.includes('run')) return 'dribble';
    return 'through_ball';
  }
  if (choice.id.includes('shoot')) return 'shoot';
  if (choice.id.includes('dribble')) return 'dribble';
  if (choice.id.includes('cross')) return 'cross';
  return 'through_ball';
}

export function resolveKeyMomentChoice(
  session: LiveMatchSession,
  choice: KeyMomentChoice,
  user: UserPlayer,
  sigMoves: SignatureMoveProgress[] = []
): LiveMatchSession {
  const rng = createRng(session.seed + session.stepCounter++ * 7919);
  const uTeam = session.userTeamSide;
  const oppTeam: 'home' | 'away' = uTeam === 'home' ? 'away' : 'home';
  const teamStats = uTeam === 'home' ? session.homeStats : session.awayStats;
  const oppStats = uTeam === 'home' ? session.awayStats : session.homeStats;
  const teamLineup = uTeam === 'home' ? session.homeLineup : session.awayLineup;
  const oppLineup = uTeam === 'home' ? session.awayLineup : session.homeLineup;
  const oppStrength = uTeam === 'home' ? session.awayStrength : session.homeStrength;

  const allAttrs: Record<string, number> = {
    ...user.attributes.technical,
    ...user.attributes.physical,
    ...user.attributes.mental,
    ...user.attributes.goalkeeper,
  };
  const attrVal = allAttrs[choice.primaryAttr] ?? user.ovr;
  const fatiguePenalty = Math.max(0, (user.fatigue - 55) * 0.25);
  const formMod = (user.form - 60) * 0.12 + (user.confidence - 60) * 0.08;
  const chemistryMod = (user.teamTrust - 50) * 0.1;

  // Signature Move mastery bonus & overuse penalty within same match
  let sigBonus = 0;
  if (choice.signatureMoveId) {
    const prog = sigMoves.find((m) => m.moveId === choice.signatureMoveId);
    const usesInMatch = session.signatureMoveMatchUses[choice.signatureMoveId] || 0;
    sigBonus = getSignatureMoveModifier(prog?.level || 'Discovered', usesInMatch);
    session.signatureMoveMatchUses[choice.signatureMoveId] = usesInMatch + 1;
    session.userPerf.signatureMoveAttemptedIds = [
      ...(session.userPerf.signatureMoveAttemptedIds || []),
      choice.signatureMoveId,
    ];
  }

  const successThreshold = Math.max(
    34,
    Math.min(94, 58 + (attrVal - oppStrength) * 0.55 + choice.difficultyMod + sigBonus - fatiguePenalty + formMod + chemistryMod)
  );
  const roll = rng() * 100;
  const succeeded = roll < successThreshold;

  if (choice.signatureMoveId && succeeded) {
    session.userPerf.signatureMoveSucceededIds = [
      ...(session.userPerf.signatureMoveSucceededIds || []),
      choice.signatureMoveId,
    ];
  }

  const userName = `${user.firstName} ${user.surname}`;
  const teammate = pickLineupActor(teamLineup.filter((p) => !p.isUser), ['ST', 'CF', 'LW', 'RW', 'CAM', 'CM'], rng);
  const oppKeeper = pickGoalkeeper(oppLineup);
  const outcomeType = inferOutcomeType(choice);

  session.userPerf.userKeyMomentsTotal += 1;
  session.recentActionIds = [...session.recentActionIds, choice.id].slice(-10);

  if (outcomeType === 'shoot') {
    session.userPerf.shots += 1;
    teamStats.shots += 1;
    if (succeeded && roll < successThreshold * (choice.signatureMoveId ? 0.72 : 0.65)) {
      session.userPerf.shotsOnTarget += 1;
      teamStats.shotsOnTarget += 1;
      session.userPerf.goals += 1;
      if (uTeam === 'home') session.homeGoals += 1;
      else session.awayGoals += 1;
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 1.05).toFixed(1)));
      const isHeader = choice.primaryAttr === 'heading';
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: 'goal',
        actorId: user.id,
        actorName: userName,
        assistId: teammate.id,
        assistName: teammate.name,
        isUserInvolved: true,
        text: choice.signatureMoveName
          ? `GOAL! ${userName} unleashes ${choice.signatureMoveName} past ${oppKeeper.name} off ${teammate.name}'s service!`
          : isHeader
            ? `GOAL! Towering header by ${userName} off ${teammate.name}'s delivery beats ${oppKeeper.name}!`
            : `GOAL! ${teammate.name} finds ${userName} — clinical strike past ${oppKeeper.name}!`,
      });
    } else if (succeeded) {
      session.userPerf.shotsOnTarget += 1;
      teamStats.shotsOnTarget += 1;
      oppStats.saves += 1;
      teamStats.corners += 1;
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.25).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: 'save',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: `${userName} attempts ${choice.action.toLowerCase()}, forcing a sharp save from ${oppKeeper.name} for a corner!`,
      });
    } else {
      session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.14).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: 'miss',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: `${userName} tries ${choice.action.toLowerCase()} under tight pressure and drags the effort wide.`,
      });
    }
  } else if (outcomeType === 'through_ball' || outcomeType === 'cross') {
    session.userPerf.passesAttempted += 1;
    teamStats.passesAttempted += 1;
    if (succeeded) {
      session.userPerf.passesCompleted += 1;
      session.userPerf.keyPasses += 1;
      teamStats.passesCompleted += 1;
      teamStats.shots += 1;
      if (rng() < (choice.signatureMoveId ? 0.62 : 0.54)) {
        teamStats.shotsOnTarget += 1;
        session.userPerf.assists += 1;
        if (uTeam === 'home') session.homeGoals += 1;
        else session.awayGoals += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.85).toFixed(1)));
        session.events.push({
          minute: session.minute,
          team: uTeam,
          type: 'goal',
          actorId: teammate.id,
          actorName: teammate.name,
          assistId: user.id,
          assistName: userName,
          isUserInvolved: true,
          text: choice.signatureMoveName
            ? `GOAL! Sublime ${choice.signatureMoveName} from ${userName} splits the defense for ${teammate.name} to score!`
            : `GOAL! Crisp ${choice.action.toLowerCase()} by ${userName} sets up ${teammate.name} for the finish!`,
        });
      } else {
        teamStats.shotsOnTarget += 1;
        oppStats.saves += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.3).toFixed(1)));
        session.events.push({
          minute: session.minute,
          team: uTeam,
          type: 'chance',
          actorId: user.id,
          actorName: userName,
          isUserInvolved: true,
          text: `${userName} finds ${teammate.name} with ${choice.action.toLowerCase()}, whose effort is denied by ${oppKeeper.name}!`,
        });
      }
    } else {
      session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.14).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: 'interception',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: `${userName}'s ${choice.action.toLowerCase()} is anticipated and cut out by the opposition defense.`,
      });
    }
  } else if (outcomeType === 'dribble') {
    if (succeeded) {
      session.userPerf.dribblesCompleted = (session.userPerf.dribblesCompleted || 0) + 1;
      session.userPerf.keyPasses += 1;
      session.userPerf.passesAttempted += 1;
      session.userPerf.passesCompleted += 1;
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.38).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: 'chance',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: choice.signatureMoveName
          ? `${userName} executes ${choice.signatureMoveName} brilliantly to beat the press and open the final third!`
          : `${userName} glides past the marker with clean control and advances the attack into danger!`,
      });
    } else {
      session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.16).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: oppTeam,
        type: 'tackle',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: `${userName} tries ${choice.action.toLowerCase()} in traffic but loses possession to a clean tackle.`,
      });
    }
  } else if (outcomeType === 'pass_safe' || outcomeType === 'hold' || outcomeType === 'win_foul') {
    session.userPerf.passesAttempted += 1;
    teamStats.passesAttempted += 1;
    if (succeeded) {
      session.userPerf.passesCompleted += 1;
      teamStats.passesCompleted += 1;
      if (outcomeType === 'win_foul') oppStats.fouls += 1;
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.22).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: outcomeType === 'win_foul' ? 'foul' : 'pass',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: outcomeType === 'win_foul'
          ? `Smart body positioning by ${userName} draws a foul and relieves opposition pressure.`
          : `${userName} keeps calm under pressure with ${choice.action.toLowerCase()}, retaining possession cleanly.`,
      });
    } else {
      session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.14).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: oppTeam,
        type: 'interception',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: `${userName}'s attempted reset pass falls short and invites pressure back toward goal.`,
      });
    }
  } else if (outcomeType === 'tackle' || outcomeType === 'intercept' || outcomeType === 'jockey' || outcomeType === 'clear') {
    if (succeeded) {
      if (outcomeType === 'tackle') {
        session.userPerf.tackles += 1;
        teamStats.tackles += 1;
      } else {
        session.userPerf.interceptions += 1;
        teamStats.interceptions += 1;
      }
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.36).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: outcomeType === 'tackle' ? 'tackle' : 'interception',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: choice.signatureMoveName
          ? `Crucial ${choice.signatureMoveName} by ${userName} wins possession back cleanly!`
          : `Vital defensive work by ${userName} (${choice.action.toLowerCase()}) halts the threat!`,
      });
    } else {
      oppStats.shots += 1;
      if (rng() < 0.28) {
        oppStats.shotsOnTarget += 1;
        if (uTeam === 'home') session.awayGoals += 1;
        else session.homeGoals += 1;
        const oppScorer = pickLineupActor(oppLineup, ['ST', 'CF', 'LW', 'RW'], rng);
        const oppAssister = pickLineupActor(oppLineup, ['CAM', 'CM', 'LW', 'RW'], rng);
        session.userPerf.rating = Math.max(4.0, Number((session.userPerf.rating - 0.45).toFixed(1)));
        session.events.push({
          minute: session.minute,
          team: oppTeam,
          type: 'goal',
          actorId: oppScorer.id,
          actorName: oppScorer.name,
          assistId: oppAssister.id,
          assistName: oppAssister.name,
          isUserInvolved: true,
          text: `GOAL! ${oppScorer.name} beats ${userName}'s intervention off ${oppAssister.name}'s pass and finishes low!`,
        });
      } else {
        teamStats.fouls += 1;
        session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.16).toFixed(1)));
        session.events.push({
          minute: session.minute,
          team: oppTeam,
          type: 'foul',
          actorId: user.id,
          actorName: userName,
          isUserInvolved: true,
          text: `${userName} mistimes the ${choice.action.toLowerCase()} and concedes a free kick in a dangerous area.`,
        });
      }
    }
  } else {
    // Goalkeeper actions
    oppStats.shots += 1;
    oppStats.shotsOnTarget += 1;
    if (succeeded) {
      session.userPerf.saves += 1;
      teamStats.saves += 1;
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.5).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: uTeam,
        type: 'save',
        actorId: user.id,
        actorName: userName,
        isUserInvolved: true,
        text: choice.signatureMoveName
          ? `SUPERB SAVE! ${userName} uses ${choice.signatureMoveName} to deny a certain goal!`
          : `SUPERB SAVE! ${userName} pulls off a decisive ${choice.action.toLowerCase()}!`,
      });
    } else {
      if (uTeam === 'home') session.awayGoals += 1;
      else session.homeGoals += 1;
      const oppScorer = pickLineupActor(oppLineup, ['ST', 'CF', 'LW', 'RW'], rng);
      session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.35).toFixed(1)));
      session.events.push({
        minute: session.minute,
        team: oppTeam,
        type: 'goal',
        actorId: oppScorer.id,
        actorName: oppScorer.name,
        isUserInvolved: true,
        text: `GOAL! ${oppScorer.name} catches ${userName} off balance with a clinical strike inside the post.`,
      });
    }
  }

  session.pendingKeyMoment = null;
  session.lastKeyMomentMinute = session.minute;
  return { ...session };
}

export function advanceMatchTick(
  session: LiveMatchSession,
  user: UserPlayer,
  sigMoves: SignatureMoveProgress[] = [],
  decisionMemory: DecisionMemoryState = createInitialDecisionMemory()
): LiveMatchSession {
  if (session.paused || session.pendingKeyMoment || session.phase === 'fulltime') return session;

  const rng = createRng(session.seed + session.stepCounter++ * 3571);

  if (session.phase === 'pre-match') {
    session.phase = 'first-half';
    session.minute = 1;
  } else if (session.phase === 'halftime') {
    session.phase = 'second-half';
    session.minute = 46;
    session.events.push({ minute: 46, team: 'home', type: 'kickoff', text: 'Second half is underway!' });
  } else {
    session.minute += 3;
  }

  if (session.phase === 'first-half' && session.minute > 45) {
    session.minute = 45;
    session.phase = 'halftime';
    session.events.push({
      minute: 45,
      team: 'home',
      type: 'halftime',
      text: `Half-Time: ${session.fixture.homeName} ${session.homeGoals} - ${session.awayGoals} ${session.fixture.awayName}.`,
    });
    return { ...session };
  }

  if (session.phase === 'second-half' && session.minute > 90) {
    if (session.fixture.isKnockout && session.homeGoals === session.awayGoals) {
      session.phase = 'extra-time-1';
      session.wentToExtraTime = true;
      session.minute = 91;
      session.events.push({
        minute: 91,
        team: 'home',
        type: 'extratime',
        text: 'Level after 90 minutes! Knockout tie heads into Extra Time.',
      });
    } else {
      session.minute = 90;
      finalizeMatchSession(session);
      return { ...session };
    }
  }

  if (session.phase === 'extra-time-1' && session.minute > 105) {
    session.phase = 'extra-time-2';
    session.minute = 106;
    session.events.push({ minute: 106, team: 'home', type: 'extratime', text: 'Second period of Extra Time begins.' });
  }

  if (session.phase === 'extra-time-2' && session.minute > 120) {
    if (session.homeGoals === session.awayGoals) {
      session.phase = 'penalties';
      session.wentToPenalties = true;
      resolvePenaltyShootout(session, rng);
      finalizeMatchSession(session);
      return { ...session };
    } else {
      session.minute = 120;
      finalizeMatchSession(session);
      return { ...session };
    }
  }

  if (session.minute >= 63 && session.minute <= 76 && !session.userPerf.started && session.userPerf.subbedInMinute === undefined && !user.injury) {
    if (user.coachTrust >= 35 && rng() < 0.72) {
      session.userPerf.subbedInMinute = session.minute;
      const uName = `${user.firstName} ${user.surname}`;
      session.events.push({
        minute: session.minute,
        team: session.userTeamSide,
        type: 'sub',
        actorId: user.id,
        actorName: uName,
        isUserInvolved: true,
        text: `Substitution: ${uName} comes off the bench for fresh legs!`,
      });
    }
  } else if (session.minute >= 74 && session.userPerf.started && session.userPerf.subbedOutMinute === undefined && (user.fatigue > 78 || session.userPerf.rating < 5.7) && rng() < 0.35) {
    session.userPerf.subbedOutMinute = session.minute;
    const uName = `${user.firstName} ${user.surname}`;
    session.events.push({
      minute: session.minute,
      team: session.userTeamSide,
      type: 'sub',
      actorId: user.id,
      actorName: uName,
      isUserInvolved: true,
      text: `Substitution: ${uName} makes way after a tiring shift.`,
    });
  }

  const userActive = isUserOnPitch(session);
  if (userActive) {
    session.userPerf.minutesPlayed += 3;
  }

  const totalStr = session.homeStrength + session.awayStrength;
  const homePossShare = 50 + (session.homeStrength - session.awayStrength) * 0.65;
  session.homeStats.possession = Math.max(30, Math.min(70, Math.round(homePossShare)));
  session.awayStats.possession = 100 - session.homeStats.possession;

  const homePassInc = Math.round(8 + (session.homeStats.possession / 100) * 14);
  const awayPassInc = Math.round(8 + (session.awayStats.possession / 100) * 14);
  session.homeStats.passesAttempted += homePassInc;
  session.homeStats.passesCompleted += Math.round(homePassInc * 0.82);
  session.awayStats.passesAttempted += awayPassInc;
  session.awayStats.passesCompleted += Math.round(awayPassInc * 0.8);

  if (userActive) {
    session.userPerf.passesAttempted += 2;
    if (rng() < 0.82) session.userPerf.passesCompleted += 2;
    else session.userPerf.passesCompleted += 1;
  }

  // Selective, controlled Key Moment gating respecting mode, speed, and keyMomentFrequency
  const interactiveAllowed = session.mode !== 'Auto' && session.speed !== 'Instant';
  const freqConfig =
    session.keyMomentFrequency === 'Minimal'
      ? { minGap: 24, maxTotal: 2, baseChance: 0.2 }
      : session.keyMomentFrequency === 'Frequent'
        ? { minGap: 10, maxTotal: 6, baseChance: 0.36 }
        : { minGap: 16, maxTotal: 4, baseChance: 0.25 };

  const modeBonus = session.mode === 'Manual' ? 0.09 : 0;
  if (
    interactiveAllowed &&
    userActive &&
    session.minute - session.lastKeyMomentMinute >= freqConfig.minGap &&
    session.userPerf.userKeyMomentsTotal < (session.mode === 'Manual' ? freqConfig.maxTotal + 1 : freqConfig.maxTotal) &&
    rng() < freqConfig.baseChance + modeBonus
  ) {
    const teamLineup = session.userTeamSide === 'home' ? session.homeLineup : session.awayLineup;
    const teammates = teamLineup.filter((p) => !p.isUser && p.position !== 'GK');
    const primaryMate = pickLineupActor(teammates.length > 0 ? teammates : teamLineup, ['ST', 'CF', 'CAM', 'LW', 'RW', 'CM'], rng);
    const remainingMates = teammates.filter((p) => p.id !== primaryMate.id);
    const secondaryMate = pickLineupActor(remainingMates.length > 0 ? remainingMates : teamLineup, ['RW', 'LW', 'CM', 'ST'], rng);

    const scoreline = `${session.fixture.homeName} ${session.homeGoals} - ${session.awayGoals} ${session.fixture.awayName}`;
    session.pendingKeyMoment = generateDynamicMatchKeyMoment(
      user,
      sigMoves,
      decisionMemory,
      {
        minute: session.minute,
        userGoalsFor: session.userTeamSide === 'home' ? session.homeGoals : session.awayGoals,
        userGoalsAgainst: session.userTeamSide === 'home' ? session.awayGoals : session.homeGoals,
        isImportantMatch:
          session.fixture.isKnockout ||
          Boolean(session.fixture.isDerby) ||
          session.fixture.competitionType === 'World Cup' ||
          session.fixture.competitionType === 'Continental',
        possessionShare: session.userTeamSide === 'home' ? session.homeStats.possession : session.awayStats.possession,
        oppStrength: session.userTeamSide === 'home' ? session.awayStrength : session.homeStrength,
        teamTacticalStyle: session.teamTacticalStyle,
        teammateName: primaryMate.name,
        secondaryTeammateName: secondaryMate.name,
        recentActionIds: session.recentActionIds,
      },
      scoreline,
      rng
    );
    return { ...session };
  }

  // Autonomous event sequence (runs independently regardless of interactive key moments)
  const strengthDiff = session.homeStrength - session.awayStrength;
  const homeAttackProb = Math.max(0.36, Math.min(0.64, 0.5 + strengthDiff / 90));
  const attackingSide: 'home' | 'away' = rng() < homeAttackProb ? 'home' : 'away';
  const defendingSide: 'home' | 'away' = attackingSide === 'home' ? 'away' : 'home';
  const attLineup = attackingSide === 'home' ? session.homeLineup : session.awayLineup;
  const defLineup = defendingSide === 'home' ? session.homeLineup : session.awayLineup;
  const attStats = attackingSide === 'home' ? session.homeStats : session.awayStats;
  const defStats = defendingSide === 'home' ? session.homeStats : session.awayStats;
  const attStrength = attackingSide === 'home' ? session.homeStrength : session.awayStrength;
  const defStrength = defendingSide === 'home' ? session.homeStrength : session.awayStrength;

  const eventRoll = rng();
  if (eventRoll < 0.48) {
    const creator = pickLineupActor(attLineup, ['CAM', 'CM', 'LW', 'RW', 'LM', 'RM', 'LB', 'RB', 'CB'], rng);
    const finisherPool: Position[] =
      rng() < 0.2
        ? ['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM']
        : ['ST', 'CF', 'LW', 'RW', 'CAM', 'CM'];
    const finisher = pickLineupActor(attLineup.filter((p) => p.id !== creator.id), finisherPool, rng);
    const keeper = pickGoalkeeper(defLineup);

    attStats.shots += 1;
    const strengthEdge = Math.max(-18, Math.min(18, attStrength - defStrength));
    const onTargetChance = Math.max(0.34, Math.min(0.58, 0.45 + strengthEdge * 0.005));
    const goalChance = Math.max(0.16, Math.min(0.28, 0.21 + strengthEdge * 0.003));
    const onTargetRoll = rng();

    if (onTargetRoll < goalChance) {
      attStats.shotsOnTarget += 1;
      if (attackingSide === 'home') session.homeGoals += 1;
      else session.awayGoals += 1;

      if (finisher.isUser) {
        session.userPerf.shots += 1;
        session.userPerf.shotsOnTarget += 1;
        session.userPerf.goals += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 1.0).toFixed(1)));
      } else if (creator.isUser) {
        session.userPerf.keyPasses += 1;
        session.userPerf.assists += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.8).toFixed(1)));
      } else if (keeper.isUser) {
        session.userPerf.rating = Math.max(4.5, Number((session.userPerf.rating - 0.25).toFixed(1)));
      }

      session.events.push({
        minute: session.minute,
        team: attackingSide,
        type: 'goal',
        actorId: finisher.id,
        actorName: finisher.name,
        assistId: creator.id,
        assistName: creator.name,
        isUserInvolved: finisher.isUser || creator.isUser || keeper.isUser,
        text: `GOAL! Crisp build-up ends with ${creator.name} sliding a pass to ${finisher.name}, who drills it past ${keeper.name}!`,
      });
    } else if (onTargetRoll < onTargetChance) {
      attStats.shotsOnTarget += 1;
      defStats.saves += 1;
      if (rng() < 0.5) attStats.corners += 1;
      if (finisher.isUser) {
        session.userPerf.shots += 1;
        session.userPerf.shotsOnTarget += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.2).toFixed(1)));
      }
      if (keeper.isUser) {
        session.userPerf.saves += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.35).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        team: attackingSide,
        type: 'save',
        actorId: finisher.id,
        actorName: finisher.name,
        isUserInvolved: finisher.isUser || keeper.isUser,
        text: `${creator.name} tees up ${finisher.name}, whose firm strike is beaten away by ${keeper.name}!`,
      });
    } else {
      if (finisher.isUser) {
        session.userPerf.shots += 1;
      }
      session.events.push({
        minute: session.minute,
        team: attackingSide,
        type: 'miss',
        actorId: finisher.id,
        actorName: finisher.name,
        isUserInvolved: finisher.isUser,
        text: `${finisher.name} finds space after ${creator.name}'s cutback but flashes the effort over the crossbar.`,
      });
    }
  } else if (eventRoll < 0.68) {
    const defender = pickLineupActor(defLineup, ['CB', 'LB', 'RB', 'CDM', 'CM'], rng);
    if (rng() < 0.55) {
      defStats.tackles += 1;
      if (defender.isUser) {
        session.userPerf.tackles += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.18).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        team: defendingSide,
        type: 'tackle',
        actorId: defender.id,
        actorName: defender.name,
        isUserInvolved: defender.isUser,
        text: `Well-timed tackle by ${defender.name} halts the ${attackingSide === 'home' ? session.fixture.homeName : session.fixture.awayName} counter.`,
      });
    } else {
      defStats.interceptions += 1;
      if (defender.isUser) {
        session.userPerf.interceptions += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.18).toFixed(1)));
      }
    }
  } else if (eventRoll < 0.78) {
    const offender = pickLineupActor(defLineup, ['CB', 'CDM', 'LB', 'RB', 'CM'], rng);
    defStats.fouls += 1;
    if (rng() < 0.22) {
      defStats.yellowCards += 1;
      if (offender.isUser) {
        session.userPerf.yellowCard = true;
        session.userPerf.rating = Math.max(4.0, Number((session.userPerf.rating - 0.3).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        team: defendingSide,
        type: 'yellow',
        actorId: offender.id,
        actorName: offender.name,
        isUserInvolved: offender.isUser,
        text: `Yellow card shown to ${offender.name} for a late challenge in midfield.`,
      });
    }
  }

  return { ...session };
}

export function runInstantMatch(session: LiveMatchSession, user: UserPlayer): LiveMatchSession {
  let current: LiveMatchSession = {
    ...session,
    paused: false,
    speed: 'Instant',
    pendingKeyMoment: null,
  };
  let guard = 0;
  while (current.phase !== 'fulltime' && guard < 150) {
    current = advanceMatchTick(current, user);
    guard++;
  }
  return current;
}

function resolvePenaltyShootout(session: LiveMatchSession, rng: () => number): void {
  let hP = 0;
  let aP = 0;
  for (let round = 0; round < 5; round++) {
    if (rng() < 0.76) hP++;
    if (rng() < 0.74) aP++;
  }
  while (hP === aP) {
    if (rng() < 0.75) hP++;
    if (rng() < 0.75) aP++;
  }
  session.homePenalties = hP;
  session.awayPenalties = aP;
  const winnerName = hP > aP ? session.fixture.homeName : session.fixture.awayName;
  session.events.push({
    minute: 120,
    team: hP > aP ? 'home' : 'away',
    type: 'fulltime',
    text: `Penalty Shootout: ${winnerName} triumph ${hP}-${aP} on penalties!`,
  });
}

function finalizeMatchSession(session: LiveMatchSession): void {
  session.phase = 'fulltime';
  session.homeStats.passesCompleted = Math.min(
    session.homeStats.passesAttempted,
    Math.max(120, Math.round(session.homeStats.passesAttempted * 0.81))
  );
  session.awayStats.passesCompleted = Math.min(
    session.awayStats.passesAttempted,
    Math.max(110, Math.round(session.awayStats.passesAttempted * 0.79))
  );
  if (session.userPerf.rating >= 8.2 || session.userPerf.goals >= 2) {
    session.userPerf.potm = true;
  }
  session.events.push({
    minute: session.minute,
    team: session.homeGoals >= session.awayGoals ? 'home' : 'away',
    type: 'fulltime',
    text: `Full-Time: ${session.fixture.homeName} ${session.homeGoals} - ${session.awayGoals} ${session.fixture.awayName}.`,
  });
}

export function runCompleteAutoMatch(
  fixture: Fixture,
  homeClub: Club | undefined,
  awayClub: Club | undefined,
  aiPlayers: AIPlayer[],
  userPlayer: UserPlayer,
  userSide: 'home' | 'away',
  seed = Date.now()
): MatchSummary {
  let session = createLiveMatchSession(fixture, homeClub, awayClub, aiPlayers, userPlayer, userSide, 'Auto', seed, 'Instant', 'Minimal');
  session = runInstantMatch(session, userPlayer);
  return extractMatchSummary(session);
}

export function extractMatchSummary(session: LiveMatchSession): MatchSummary {
  const winnerId =
    session.homeGoals > session.awayGoals
      ? session.fixture.homeClubId
      : session.awayGoals > session.homeGoals
        ? session.fixture.awayClubId
        : session.wentToPenalties
          ? session.homePenalties > session.awayPenalties
            ? session.fixture.homeClubId
            : session.fixture.awayClubId
          : undefined;

  return {
    fixtureId: session.fixture.id,
    competitionName: session.fixture.competitionName,
    competitionType: session.fixture.competitionType,
    date: session.fixture.date,
    homeId: session.fixture.homeClubId,
    awayId: session.fixture.awayClubId,
    homeName: session.fixture.homeName,
    awayName: session.fixture.awayName,
    homeGoals: session.homeGoals,
    awayGoals: session.awayGoals,
    wentToExtraTime: session.wentToExtraTime,
    wentToPenalties: session.wentToPenalties,
    homePenalties: session.wentToPenalties ? session.homePenalties : undefined,
    awayPenalties: session.wentToPenalties ? session.awayPenalties : undefined,
    winnerId,
    homeStats: session.homeStats,
    awayStats: session.awayStats,
    events: session.events,
    userPerformance: session.userPerf.minutesPlayed > 0 ? session.userPerf : undefined,
    isDerby: session.fixture.isDerby,
  };
}
