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
  addedTime?: number;
  stoppageTarget?: number;
  stoppageAnnounced?: boolean;
  halfStoppages?: number;
  yellowedActorIds?: string[];
  sentOffActorIds?: string[];
}

export function formatMatchClock(minute: number, addedTime?: number): string {
  return addedTime && addedTime > 0 ? `${minute}+${addedTime}'` : `${minute}'`;
}

function computeStoppageMinutes(
  phase: LiveMatchSession['phase'],
  halfStoppages: number,
  rng: () => number
): number {
  const extra = Math.floor(halfStoppages / 2);
  if (phase === 'first-half') return Math.max(1, Math.min(5, 1 + extra + Math.floor(rng() * 2)));
  if (phase === 'second-half') return Math.max(2, Math.min(7, 2 + extra + Math.floor(rng() * 3)));
  return Math.max(1, Math.min(3, 1 + Math.floor(rng() * 2)));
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

  const outfieldSorted = sorted.filter((p) => p.position !== 'GK');
  const backupGks = sorted.filter((p) => p.position === 'GK' && p.id !== gk?.id);

  for (const p of outfieldSorted) {
    if (starters.length < 11) {
      starters.push({ id: p.id, name: p.name, position: p.position, ovr: p.ovr, isUser: false });
    } else if (bench.length < 7) {
      bench.push({ id: p.id, name: p.name, position: p.position, ovr: p.ovr, isUser: false });
    }
  }
  for (const bgk of backupGks) {
    if (starters.length < 11) {
      starters.push({ id: bgk.id, name: bgk.name, position: bgk.position, ovr: bgk.ovr, isUser: false });
    } else if (bench.length < 7) {
      bench.push({ id: bgk.id, name: bgk.name, position: bgk.position, ovr: bgk.ovr, isUser: false });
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
    addedTime: 0,
    stoppageTarget: 0,
    stoppageAnnounced: false,
    halfStoppages: 0,
    yellowedActorIds: [],
    sentOffActorIds: [],
  };
}

function pickLineupActor(lineup: LineupPlayer[], preferredPositions: Position[], rng: () => number): LineupPlayer {
  const matching = lineup.filter((p) => preferredPositions.includes(p.position));
  if (matching.length > 0) return pick(matching, rng);
  const nonGk = lineup.filter((p) => p.position !== 'GK');
  return nonGk.length > 0 ? pick(nonGk, rng) : lineup[0];
}

function pickWeightedLineupActor(
  lineup: LineupPlayer[],
  getWeight: (p: LineupPlayer) => number,
  rng: () => number
): LineupPlayer {
  const pool = lineup.length > 0 ? lineup : [];
  if (pool.length === 0) {
    return { id: 'syn_fallback', name: 'Teammate', position: 'ST', ovr: 68, isUser: false };
  }
  let total = 0;
  const weights = pool.map((p) => {
    const w = Math.max(0.01, getWeight(p));
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function getLineupCreatorWeight(p: LineupPlayer): number {
  if (p.position === 'GK') return 0.04;
  const posW: Record<Position, number> = {
    GK: 0.04,
    CB: 0.25,
    LB: 1.35,
    RB: 1.35,
    LWB: 1.7,
    RWB: 1.7,
    CDM: 1.0,
    CM: 2.7,
    CAM: 4.1,
    LM: 2.3,
    RM: 2.3,
    LW: 2.6,
    RW: 2.6,
    CF: 1.5,
    ST: 0.85,
  };
  const skillFactor = Math.pow(Math.max(1, p.ovr - 40) / 24, 1.9);
  return (posW[p.position] ?? 1.0) * skillFactor;
}

function getLineupFinisherWeight(p: LineupPlayer, preferDefenders = false): number {
  if (p.position === 'GK') return 0.02;
  if (preferDefenders) {
    const defW: Record<Position, number> = {
      GK: 0.02,
      CB: 2.4,
      LB: 2.0,
      RB: 2.0,
      LWB: 2.1,
      RWB: 2.1,
      CDM: 1.6,
      CM: 1.3,
      CAM: 0.8,
      LM: 0.7,
      RM: 0.7,
      LW: 0.4,
      RW: 0.4,
      CF: 0.3,
      ST: 0.3,
    };
    const skillFactor = Math.pow(Math.max(1, p.ovr - 40) / 25, 1.5);
    return (defW[p.position] ?? 1.0) * skillFactor;
  }
  const attW: Record<Position, number> = {
    GK: 0.02,
    CB: 0.22,
    LB: 0.35,
    RB: 0.35,
    LWB: 0.55,
    RWB: 0.55,
    CDM: 0.35,
    CM: 0.75,
    CAM: 1.55,
    LM: 1.25,
    RM: 1.25,
    LW: 2.65,
    RW: 2.65,
    CF: 3.6,
    ST: 4.6,
  };
  const skillFactor = Math.pow(Math.max(1, p.ovr - 40) / 24, 2.05);
  return (attW[p.position] ?? 1.0) * skillFactor;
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

function isBackLinePosition(pos: Position): boolean {
  return pos === 'CB' || pos === 'LB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB';
}

function isFullBackPosition(pos: Position): boolean {
  return pos === 'LB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB';
}

function buildCreativeGoalCommentary(
  finisher: LineupPlayer,
  creator: LineupPlayer,
  keeper: LineupPlayer,
  rng: () => number
): { text: string; isSolo: boolean } {
  const pos = finisher.position;
  const r = rng();

  if (pos === 'CB') {
    if (r < 0.36) {
      return {
        isSolo: false,
        text: `GOAL! Towering header! Center-back ${finisher.name} rises above everyone off ${creator.name}'s corner and powers it past ${keeper.name}!`,
      };
    }
    if (r < 0.56) {
      return {
        isSolo: false,
        text: `GOAL! Diving header from ${finisher.name}! Meeting ${creator.name}'s whipped free kick at full stretch, the defender stuns ${keeper.name}!`,
      };
    }
    if (r < 0.78) {
      return {
        isSolo: true,
        text: `WHAT A SOLO GOAL! Center-back ${finisher.name} strides out of defense, dribbles past two tacklers, and drills a low finish past ${keeper.name}!`,
      };
    }
    return {
      isSolo: true,
      text: `UNBELIEVABLE! ${finisher.name} charges forward from deep and unleashes a thunderbolt from 25 yards beyond a helpless ${keeper.name}!`,
    };
  }

  if (isFullBackPosition(pos)) {
    if (r < 0.30) {
      return {
        isSolo: false,
        text: `GOAL! Back-post header! Full-back ${finisher.name} ghosts into the box to nod ${creator.name}'s cross down past ${keeper.name}!`,
      };
    }
    if (r < 0.56) {
      return {
        isSolo: true,
        text: `WHAT A RUN! ${finisher.name} burns down the flank, cuts inside past his marker on the dribble, and curls a stunner past ${keeper.name}!`,
      };
    }
    if (r < 0.78) {
      return {
        isSolo: false,
        text: `GOAL! Overlapping run by ${finisher.name}! Latching onto ${creator.name}'s slide-rule pass, the full-back smashes it off the underside of the bar!`,
      };
    }
    return {
      isSolo: true,
      text: `GOAL! ${finisher.name} dances forward off the touchline, beats two defenders, and arrows a ferocious drive into the far corner!`,
    };
  }

  if (r < 0.14) {
    return {
      isSolo: false,
      text: `GOAL! Delicate chip! ${creator.name} slips ${finisher.name} through and he scoops a gorgeous dink over the rushing ${keeper.name}!`,
    };
  }
  if (r < 0.27) {
    return {
      isSolo: false,
      text: `GOAL! Sensational volley! ${finisher.name} meets ${creator.name}'s lofted cross mid-air and rockets it past ${keeper.name}!`,
    };
  }
  if (r < 0.39) {
    return {
      isSolo: false,
      text: `GOAL! Towering header! ${finisher.name} drifts between the center-backs and glances ${creator.name}'s pinpoint delivery inside the post!`,
    };
  }
  if (r < 0.52) {
    return {
      isSolo: true,
      text: `SOLO MAGIC! ${finisher.name} weaves through three defenders on a dazzling dribble and slots coolly past ${keeper.name}!`,
    };
  }
  if (r < 0.64) {
    return {
      isSolo: false,
      text: `GOAL! Outside-of-the-boot trivela! ${finisher.name} latches onto ${creator.name}'s layoff and bends it around ${keeper.name}'s dive!`,
    };
  }
  if (r < 0.76) {
    return {
      isSolo: true,
      text: `GOAL! SCREAMER! ${finisher.name} shifts the ball onto his stronger foot 26 yards out and unleashes a curling rocket into the top corner!`,
    };
  }
  if (r < 0.87) {
    return {
      isSolo: false,
      text: `GOAL! Acrobatic finish! ${finisher.name} adjusts to ${creator.name}'s deflected ball and whips a scissor-kick past ${keeper.name}!`,
    };
  }
  return {
    isSolo: false,
    text: `GOAL! Slick one-touch move ends with ${creator.name} rolling it across for ${finisher.name}, who sweeps it cleanly past ${keeper.name}!`,
  };
}

function buildCreativeSaveCommentary(
  finisher: LineupPlayer,
  creator: LineupPlayer,
  keeper: LineupPlayer,
  rng: () => number
): string {
  const options = isBackLinePosition(finisher.position)
    ? [
        `Powerful header by ${finisher.name} off ${creator.name}'s corner is tipped over by ${keeper.name}!`,
        `Bold forward run! ${finisher.name} dribbles past his man and fires low, forcing a sharp parry from ${keeper.name}!`,
        `${finisher.name} steps out from defense and lets fly from distance — ${keeper.name} pushes it behind!`,
      ]
    : [
        `${creator.name} tees up ${finisher.name}, whose curling strike is clawed away at full stretch by ${keeper.name}!`,
        `${finisher.name} tries a cheeky chip over ${keeper.name}, who backpedals furiously to tip it over!`,
        `Crisp volley from ${finisher.name} after ${creator.name}'s cross draws a brilliant reflex stop from ${keeper.name}!`,
        `${finisher.name} weaves past a marker and strikes low toward the corner, but ${keeper.name} gets strong fingertips to it!`,
      ];
  return pick(options, rng);
}

function buildCreativeMissCommentary(
  finisher: LineupPlayer,
  creator: LineupPlayer,
  rng: () => number
): string {
  const options = isBackLinePosition(finisher.position)
    ? [
        `${finisher.name} rises highest to meet ${creator.name}'s cross, but the header whistles inches over the bar!`,
        `Adventurous surge from ${finisher.name}! He dribbles clear into shooting range before slicing the shot narrowly wide.`,
        `${finisher.name} tries his luck with a thunderous drive from the back, rattling high past the stanchion.`,
      ]
    : [
        `${finisher.name} attempts an acrobatic volley off ${creator.name}'s delivery and sends it just over!`,
        `${finisher.name} beats two markers on the dribble but drags the final shot narrowly past the far post.`,
        `Close! ${finisher.name} tries to curl one inside the top corner off ${creator.name}'s pass and skims the crossbar.`,
      ];
  return pick(options, rng);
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
  const outcomeType = inferOutcomeType(choice);
  const nonUserMates = teamLineup.filter((p) => !p.isUser && p.position !== 'GK');
  const teammate =
    outcomeType === 'through_ball' || outcomeType === 'cross'
      ? pickWeightedLineupActor(
          nonUserMates.length > 0 ? nonUserMates : teamLineup.filter((p) => !p.isUser),
          (p) => getLineupFinisherWeight(p, false),
          rng
        )
      : pickWeightedLineupActor(
          nonUserMates.length > 0 ? nonUserMates : teamLineup.filter((p) => !p.isUser),
          getLineupCreatorWeight,
          rng
        );
  const oppKeeper = pickGoalkeeper(oppLineup);

  session.userPerf.userKeyMomentsTotal += 1;
  session.recentActionIds = [...session.recentActionIds, choice.id].slice(-10);

  if (outcomeType === 'shoot') {
    session.userPerf.shots += 1;
    teamStats.shots += 1;
    const isPenalty = choice.id.startsWith('dyn_pen_');
    const isHeader = choice.primaryAttr === 'heading';
    const isDribbleShoot =
      choice.id.includes('drib_shoot') ||
      choice.action.toLowerCase().includes('dribble') ||
      choice.label.toLowerCase().includes('dribble');
    const isFreeKick = choice.id === 'dyn_sp_shoot';
    const isChip = choice.id.includes('chip') || choice.action.toLowerCase().includes('chip');
    const isVolley = choice.primaryAttr === 'volleys' || choice.action.toLowerCase().includes('volley');
    const isOutside = choice.id.includes('outside') || choice.action.toLowerCase().includes('outside');
    const isSoloGoal = isDribbleShoot || isFreeKick || isPenalty;
    const added = session.addedTime && session.addedTime > 0 ? session.addedTime : undefined;
    const evTag = isPenalty ? 'Penalty' as const : isFreeKick ? 'Free Kick' as const : undefined;

    if (isPenalty) {
      session.halfStoppages = (session.halfStoppages || 0) + 1;
      session.events.push({
        minute: session.minute,
        addedTime: added,
        team: uTeam,
        type: 'penalty_awarded',
        actorId: user.id,
        actorName: userName,
        tag: 'Penalty',
        isUserInvolved: true,
        text: `PENALTY! ${userName} steps up to the spot from 12 yards facing ${oppKeeper.name}.`,
      });
    }

    const goalRollCap = isPenalty
      ? (choice.id === 'dyn_pen_panenka' ? 0.86 : 0.94)
      : choice.signatureMoveId
        ? 0.72
        : 0.65;

    if (succeeded && roll < successThreshold * goalRollCap) {
      session.userPerf.shotsOnTarget += 1;
      teamStats.shotsOnTarget += 1;
      session.userPerf.goals += 1;
      session.halfStoppages = (session.halfStoppages || 0) + 1;
      if (isDribbleShoot) {
        session.userPerf.dribblesCompleted = (session.userPerf.dribblesCompleted || 0) + 1;
      }
      if (uTeam === 'home') session.homeGoals += 1;
      else session.awayGoals += 1;
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 1.05).toFixed(1)));

      const goalText = isPenalty
        ? choice.id === 'dyn_pen_panenka'
          ? `GOAL! AUDACIOUS PANENKA! ${userName} delicately chips it down the center as ${oppKeeper.name} dives early!`
          : choice.id === 'dyn_pen_top'
            ? `GOAL! UNSTOPPABLE! ${userName} blasts the penalty straight into the top corner past ${oppKeeper.name}!`
            : `GOAL! Cool as ice! ${userName} sends ${oppKeeper.name} the wrong way and tucks the penalty inside the bottom corner!`
        : choice.signatureMoveName
          ? `GOAL! ${userName} unleashes ${choice.signatureMoveName} past ${oppKeeper.name} off ${teammate.name}'s service!`
          : isHeader
            ? isFullBackPosition(user.primaryPosition)
              ? `GOAL! Back-post header! Full-back ${userName} surges into the area and nods ${teammate.name}'s cross past ${oppKeeper.name}!`
              : `GOAL! Towering header by ${userName} off ${teammate.name}'s delivery beats ${oppKeeper.name}!`
            : isDribbleShoot
              ? isBackLinePosition(user.primaryPosition)
                ? `WHAT A SOLO GOAL! Defender ${userName} dribbles forward past the press and buries a clinical finish beyond ${oppKeeper.name}!`
                : `SOLO BEAUTY! ${userName} dribbles past his marker, opens the angle, and curls home past ${oppKeeper.name}!`
              : isChip
                ? `GOAL! Audacious chip! ${userName} scoops the ball delicately over the rushing ${oppKeeper.name}!`
                : isVolley
                  ? `GOAL! Sensational volley! ${userName} meets the ball sweetly mid-air and smashes it past ${oppKeeper.name}!`
                  : isOutside
                    ? `GOAL! Outside-of-the-boot magic! ${userName} wraps wild trivela curl beyond ${oppKeeper.name}!`
                    : isFreeKick
                      ? `GOAL! FREE KICK! Whipped straight over the wall! ${userName} bends a magnificent strike into the top corner!`
                      : `GOAL! ${teammate.name} finds ${userName} — clinical strike past ${oppKeeper.name}!`;

      session.events.push({
        minute: session.minute,
        addedTime: added,
        team: uTeam,
        type: 'goal',
        actorId: user.id,
        actorName: userName,
        assistId: isSoloGoal ? undefined : teammate.id,
        assistName: isSoloGoal ? undefined : teammate.name,
        tag: evTag,
        isUserInvolved: true,
        text: goalText,
      });
    } else if (succeeded) {
      session.userPerf.shotsOnTarget += 1;
      teamStats.shotsOnTarget += 1;
      oppStats.saves += 1;
      teamStats.corners += 1;
      if (isDribbleShoot) {
        session.userPerf.dribblesCompleted = (session.userPerf.dribblesCompleted || 0) + 1;
      }
      session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + (isPenalty ? -0.35 : 0.25)).toFixed(1)));
      session.events.push({
        minute: session.minute,
        addedTime: added,
        team: uTeam,
        type: 'save',
        actorId: user.id,
        actorName: userName,
        tag: evTag,
        isUserInvolved: true,
        text: isPenalty
          ? `PENALTY SAVED! ${oppKeeper.name} guesses correctly and palms away ${userName}'s spot-kick!`
          : isDribbleShoot
            ? `${userName} dribbles brilliantly into space and fires on goal, forcing a flying save from ${oppKeeper.name}!`
            : isHeader
              ? `${userName} rises for a firm header, tipped behind superbly by ${oppKeeper.name} for a corner!`
              : isFreeKick
                ? `FREE KICK SAVED! ${userName} gets it over the wall, but ${oppKeeper.name} dives at full stretch to tip it away!`
                : `${userName} attempts ${choice.action.toLowerCase()}, forcing a sharp save from ${oppKeeper.name} for a corner!`,
      });
    } else {
      session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - (isPenalty ? 0.55 : 0.14)).toFixed(1)));
      session.events.push({
        minute: session.minute,
        addedTime: added,
        team: uTeam,
        type: 'miss',
        actorId: user.id,
        actorName: userName,
        tag: evTag,
        isUserInvolved: true,
        text: isPenalty
          ? `PENALTY MISSED! ${userName} drags the spot-kick wide past the upright — agonizing miss!`
          : isFreeKick
            ? `FREE KICK! ${userName} bends it inches over the crossbar — the keeper was beaten!`
            : isHeader
              ? `${userName} powers a header toward the far post, just whistling over the crossbar.`
              : `${userName} tries ${choice.action.toLowerCase()} under tight pressure and drags the effort wide.`,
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
      const npcFinishProb = Math.max(
        0.44,
        Math.min(0.76, 0.56 + (teammate.ovr - oppKeeper.ovr) * 0.008 + (choice.signatureMoveId ? 0.08 : 0))
      );
      if (rng() < npcFinishProb) {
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
            ? `GOAL! Sublime ${choice.signatureMoveName} from ${userName} splits the defense for ${teammate.name} to finish cleanly past ${oppKeeper.name}!`
            : `GOAL! Crisp ${choice.action.toLowerCase()} by ${userName} puts ${teammate.name} clear — lethal finish past ${oppKeeper.name}!`,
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

      // Forward-driving dribbles can naturally open a real shot or sensational solo goal!
      const isForwardSurge =
        choice.id === 'dyn_mid_def_surge' ||
        choice.id === 'dyn_att_carry' ||
        choice.id === 'dyn_box_angle' ||
        choice.id === 'dyn_mid_drive' ||
        choice.category === 'Attacking';
      const followUpShotRoll = rng();
      if (isForwardSurge && followUpShotRoll < (choice.id === 'dyn_mid_def_surge' ? 0.52 : 0.42)) {
        session.userPerf.shots += 1;
        teamStats.shots += 1;
        const finishingBoost = (allAttrs['finishing'] ?? user.ovr) * 0.004 + (allAttrs['shotPower'] ?? user.ovr) * 0.003;
        const soloGoalProb = Math.min(0.62, 0.34 + finishingBoost * 0.32 + (choice.signatureMoveId ? 0.08 : 0));
        if (rng() < soloGoalProb) {
          session.userPerf.shotsOnTarget += 1;
          teamStats.shotsOnTarget += 1;
          session.userPerf.goals += 1;
          if (uTeam === 'home') session.homeGoals += 1;
          else session.awayGoals += 1;
          session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 1.05).toFixed(1)));
          session.events.push({
            minute: session.minute,
            team: uTeam,
            type: 'goal',
            actorId: user.id,
            actorName: userName,
            isUserInvolved: true,
            text: isBackLinePosition(user.primaryPosition)
              ? `GOAL! UNBELIEVABLE SOLO RUN! ${userName} drives forward out of defense, skips past the challenge, and drills a sensational shot past ${oppKeeper.name}!`
              : choice.signatureMoveName
                ? `GOAL! ${userName} uses ${choice.signatureMoveName} to leave the defender stranded and curls it past ${oppKeeper.name}!`
                : `GOAL! ${userName} bursts past his marker on the dribble and slams a decisive finish beyond ${oppKeeper.name}!`,
          });
        } else {
          session.userPerf.shotsOnTarget += 1;
          teamStats.shotsOnTarget += 1;
          oppStats.saves += 1;
          teamStats.corners += 1;
          session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.45).toFixed(1)));
          session.events.push({
            minute: session.minute,
            team: uTeam,
            type: 'save',
            actorId: user.id,
            actorName: userName,
            isUserInvolved: true,
            text: `${userName} dribbles boldly forward and unleashes a fierce shot — ${oppKeeper.name} dives to tip it around the post!`,
          });
        }
      } else {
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
      }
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
        const oppScorer = pickWeightedLineupActor(oppLineup, (p) => getLineupFinisherWeight(p, false), rng);
        const oppAssister = pickWeightedLineupActor(
          oppLineup.filter((p) => p.id !== oppScorer.id),
          getLineupCreatorWeight,
          rng
        );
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
        const added = session.addedTime && session.addedTime > 0 ? session.addedTime : undefined;
        session.halfStoppages = (session.halfStoppages || 0) + 1;
        if (outcomeType === 'tackle' && session.userPerf.yellowCard && !session.userPerf.redCard && rng() < 0.14) {
          teamStats.redCards += 1;
          session.userPerf.redCard = true;
          session.sentOffActorIds = [...(session.sentOffActorIds || []), user.id];
          if (uTeam === 'home') session.homeStrength = Math.max(40, session.homeStrength - 5);
          else session.awayStrength = Math.max(40, session.awayStrength - 5);
          session.userPerf.rating = Math.max(3.0, Number((session.userPerf.rating - 1.2).toFixed(1)));
          session.events.push({
            minute: session.minute,
            addedTime: added,
            team: oppTeam,
            type: 'red',
            actorId: user.id,
            actorName: userName,
            tag: 'Second Yellow',
            isUserInvolved: true,
            text: `RED CARD! Second yellow shown to ${userName} after another reckless lunge — sent off!`,
          });
        } else {
          session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.16).toFixed(1)));
          session.events.push({
            minute: session.minute,
            addedTime: added,
            team: oppTeam,
            type: 'free_kick',
            actorId: user.id,
            actorName: userName,
            tag: 'Free Kick',
            isUserInvolved: true,
            text: `FREE KICK: ${userName} mistimes the ${choice.action.toLowerCase()} and concedes a free kick in a dangerous area.`,
          });
        }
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
      const oppScorer = pickWeightedLineupActor(oppLineup, (p) => getLineupFinisherWeight(p, false), rng);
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
    session.addedTime = 0;
    session.stoppageTarget = 0;
    session.stoppageAnnounced = false;
    session.halfStoppages = 0;
  } else if (session.phase === 'halftime') {
    session.phase = 'second-half';
    session.minute = 46;
    session.addedTime = 0;
    session.stoppageTarget = 0;
    session.stoppageAnnounced = false;
    session.halfStoppages = 0;
    session.events.push({ minute: 46, team: 'home', type: 'kickoff', text: 'Second half is underway!' });
  } else if (session.stoppageAnnounced) {
    session.addedTime = (session.addedTime || 0) + 1;
  } else {
    session.minute += 3;
  }

  // Bonus / Stoppage time handling for 1H (45'), 2H (90'), ET1 (105'), and ET2 (120')
  if (session.phase === 'first-half' && session.minute >= 45) {
    session.minute = 45;
    if (!session.stoppageAnnounced) {
      const target = computeStoppageMinutes('first-half', session.halfStoppages || 0, rng);
      session.stoppageTarget = target;
      session.stoppageAnnounced = true;
      session.addedTime = 1;
      session.events.push({
        minute: 45,
        addedTime: 0,
        team: 'home',
        type: 'stoppage_time',
        tag: 'Stoppage Time',
        text: `Fourth official indicates ${target} minute${target === 1 ? '' : 's'} of stoppage time.`,
      });
    } else if ((session.addedTime || 0) > (session.stoppageTarget || 0)) {
      session.phase = 'halftime';
      session.addedTime = 0;
      session.stoppageTarget = 0;
      session.stoppageAnnounced = false;
      session.events.push({
        minute: 45,
        team: 'home',
        type: 'halftime',
        text: `Half-Time: ${session.fixture.homeName} ${session.homeGoals} - ${session.awayGoals} ${session.fixture.awayName}.`,
      });
      return { ...session };
    }
  }

  if (session.phase === 'second-half' && session.minute >= 90) {
    session.minute = 90;
    if (!session.stoppageAnnounced) {
      const target = computeStoppageMinutes('second-half', session.halfStoppages || 0, rng);
      session.stoppageTarget = target;
      session.stoppageAnnounced = true;
      session.addedTime = 1;
      session.events.push({
        minute: 90,
        addedTime: 0,
        team: 'home',
        type: 'stoppage_time',
        tag: 'Stoppage Time',
        text: `Fourth official indicates ${target} minute${target === 1 ? '' : 's'} of stoppage time!`,
      });
    } else if ((session.addedTime || 0) > (session.stoppageTarget || 0)) {
      session.addedTime = 0;
      session.stoppageTarget = 0;
      session.stoppageAnnounced = false;
      session.halfStoppages = 0;
      if (session.fixture.isKnockout && session.homeGoals === session.awayGoals) {
        session.phase = 'extra-time-1';
        session.wentToExtraTime = true;
        session.minute = 91;
        session.events.push({
          minute: 91,
          team: 'home',
          type: 'extratime',
          tag: 'Extra Time',
          text: 'Level after 90 minutes! Knockout tie heads into Extra Time (30 more minutes).',
        });
      } else {
        finalizeMatchSession(session);
        return { ...session };
      }
    }
  }

  if (session.phase === 'extra-time-1' && session.minute >= 105) {
    session.minute = 105;
    if (!session.stoppageAnnounced) {
      const target = computeStoppageMinutes('extra-time-1', session.halfStoppages || 0, rng);
      session.stoppageTarget = target;
      session.stoppageAnnounced = true;
      session.addedTime = 1;
      session.events.push({
        minute: 105,
        addedTime: 0,
        team: 'home',
        type: 'stoppage_time',
        tag: 'Stoppage Time',
        text: `${target} minute${target === 1 ? '' : 's'} added at the end of Extra-Time first half.`,
      });
    } else if ((session.addedTime || 0) > (session.stoppageTarget || 0)) {
      session.phase = 'extra-time-2';
      session.minute = 106;
      session.addedTime = 0;
      session.stoppageTarget = 0;
      session.stoppageAnnounced = false;
      session.halfStoppages = 0;
      session.events.push({
        minute: 106,
        team: 'home',
        type: 'extratime',
        tag: 'Extra Time',
        text: 'Extra-Time Half-Time is over — final 15 minutes begin!',
      });
    }
  }

  if (session.phase === 'extra-time-2' && session.minute >= 120) {
    session.minute = 120;
    if (!session.stoppageAnnounced) {
      const target = computeStoppageMinutes('extra-time-2', session.halfStoppages || 0, rng);
      session.stoppageTarget = target;
      session.stoppageAnnounced = true;
      session.addedTime = 1;
      session.events.push({
        minute: 120,
        addedTime: 0,
        team: 'home',
        type: 'stoppage_time',
        tag: 'Stoppage Time',
        text: `${target} minute${target === 1 ? '' : 's'} of bonus time left before penalties!`,
      });
    } else if ((session.addedTime || 0) > (session.stoppageTarget || 0)) {
      session.addedTime = 0;
      session.stoppageTarget = 0;
      session.stoppageAnnounced = false;
      if (session.homeGoals === session.awayGoals) {
        session.phase = 'penalties';
        session.wentToPenalties = true;
        resolvePenaltyShootout(session, rng);
        finalizeMatchSession(session);
        return { ...session };
      } else {
        finalizeMatchSession(session);
        return { ...session };
      }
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
  if (userActive && !session.stoppageAnnounced) {
    const maxMin = session.wentToExtraTime ? 120 : 90;
    session.userPerf.minutesPlayed = Math.min(maxMin, session.userPerf.minutesPlayed + 3);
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
    const teammatePool = teammates.length > 0 ? teammates : teamLineup;
    const primaryMate = pickWeightedLineupActor(teammatePool, (p) => getLineupFinisherWeight(p, false), rng);
    const remainingMates = teammates.filter((p) => p.id !== primaryMate.id);
    const secondaryMate = pickWeightedLineupActor(
      remainingMates.length > 0 ? remainingMates : teammatePool,
      getLineupCreatorWeight,
      rng
    );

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

  const evAdded = session.addedTime && session.addedTime > 0 ? session.addedTime : undefined;
  const sentOffSet = new Set(session.sentOffActorIds || []);
  const activeAttLineup = attLineup.filter((p) => !sentOffSet.has(p.id));
  const activeDefLineup = defLineup.filter((p) => !sentOffSet.has(p.id));
  const safeAttLineup = activeAttLineup.length > 0 ? activeAttLineup : attLineup;
  const safeDefLineup = activeDefLineup.length > 0 ? activeDefLineup : defLineup;

  const eventRoll = rng();
  if (eventRoll < 0.016 && session.minute >= 8) {
    // Penalty kick sequence
    const fouledAttacker = pickWeightedLineupActor(safeAttLineup, (p) => getLineupFinisherWeight(p, false), rng);
    const offender = pickLineupActor(safeDefLineup, ['CB', 'LB', 'RB', 'CDM', 'GK'], rng);
    const taker = pickWeightedLineupActor(safeAttLineup, (p) => getLineupFinisherWeight(p, false), rng);
    const keeper = pickGoalkeeper(safeDefLineup);
    defStats.fouls += 1;
    attStats.shots += 1;
    session.halfStoppages = (session.halfStoppages || 0) + 1;

    session.events.push({
      minute: session.minute,
      addedTime: evAdded,
      team: attackingSide,
      type: 'penalty_awarded',
      actorId: fouledAttacker.id,
      actorName: fouledAttacker.name,
      tag: 'Penalty',
      isUserInvolved: fouledAttacker.isUser || offender.isUser || taker.isUser || keeper.isUser,
      text: `PENALTY! ${offender.name} clips ${fouledAttacker.name} inside the box — the referee points straight to the spot!`,
    });

    const penRoll = rng();
    if (penRoll < 0.76) {
      attStats.shotsOnTarget += 1;
      if (attackingSide === 'home') session.homeGoals += 1;
      else session.awayGoals += 1;
      if (taker.isUser) {
        session.userPerf.shots += 1;
        session.userPerf.shotsOnTarget += 1;
        session.userPerf.goals += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.95).toFixed(1)));
      }
      if (keeper.isUser) {
        session.userPerf.rating = Math.max(4.5, Number((session.userPerf.rating - 0.25).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
        team: attackingSide,
        type: 'goal',
        actorId: taker.id,
        actorName: taker.name,
        tag: 'Penalty',
        isUserInvolved: taker.isUser || keeper.isUser,
        text: `GOAL! (Pen) ${taker.name} sends ${keeper.name} the wrong way and buries the penalty kick!`,
      });
    } else if (penRoll < 0.91) {
      attStats.shotsOnTarget += 1;
      defStats.saves += 1;
      if (taker.isUser) {
        session.userPerf.shots += 1;
        session.userPerf.shotsOnTarget += 1;
        session.userPerf.rating = Math.max(4.2, Number((session.userPerf.rating - 0.35).toFixed(1)));
      }
      if (keeper.isUser) {
        session.userPerf.saves += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.9).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
        team: defendingSide,
        type: 'save',
        actorId: keeper.id,
        actorName: keeper.name,
        tag: 'Penalty',
        isUserInvolved: taker.isUser || keeper.isUser,
        text: `PENALTY SAVED! ${keeper.name} guesses brilliantly and denies ${taker.name} from the spot!`,
      });
    } else {
      if (taker.isUser) {
        session.userPerf.shots += 1;
        session.userPerf.rating = Math.max(4.0, Number((session.userPerf.rating - 0.5).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
        team: attackingSide,
        type: 'miss',
        actorId: taker.id,
        actorName: taker.name,
        tag: 'Penalty',
        isUserInvolved: taker.isUser,
        text: `PENALTY MISSED! ${taker.name} lashes the spot-kick over the crossbar!`,
      });
    }
  } else if (eventRoll < 0.39) {
    const creator = pickWeightedLineupActor(safeAttLineup, getLineupCreatorWeight, rng);
    const preferDefenders = rng() < 0.19;
    const finisherPool = safeAttLineup.filter((p) => p.id !== creator.id);
    const finisher = pickWeightedLineupActor(
      finisherPool.length > 0 ? finisherPool : safeAttLineup,
      (p) => getLineupFinisherWeight(p, preferDefenders),
      rng
    );
    const keeper = pickGoalkeeper(safeDefLineup);

    attStats.shots += 1;
    const strengthEdge = Math.max(-18, Math.min(18, attStrength - defStrength));
    const qualityEdge = (finisher.ovr * 0.65 + creator.ovr * 0.35 - keeper.ovr) * 0.002;
    const onTargetChance = Math.max(0.34, Math.min(0.58, 0.43 + strengthEdge * 0.005 + qualityEdge * 0.8));
    const goalChance = Math.max(0.13, Math.min(0.26, 0.175 + strengthEdge * 0.003 + qualityEdge));
    const onTargetRoll = rng();

    if (onTargetRoll < goalChance) {
      attStats.shotsOnTarget += 1;
      session.halfStoppages = (session.halfStoppages || 0) + 1;
      if (attackingSide === 'home') session.homeGoals += 1;
      else session.awayGoals += 1;

      const { text: goalText, isSolo } = buildCreativeGoalCommentary(finisher, creator, keeper, rng);

      if (finisher.isUser) {
        session.userPerf.shots += 1;
        session.userPerf.shotsOnTarget += 1;
        session.userPerf.goals += 1;
        if (isSolo) {
          session.userPerf.dribblesCompleted = (session.userPerf.dribblesCompleted || 0) + 1;
        }
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 1.0).toFixed(1)));
      } else if (creator.isUser && !isSolo) {
        session.userPerf.keyPasses += 1;
        session.userPerf.assists += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.8).toFixed(1)));
      } else if (keeper.isUser) {
        session.userPerf.rating = Math.max(4.5, Number((session.userPerf.rating - 0.25).toFixed(1)));
      }

      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
        team: attackingSide,
        type: 'goal',
        actorId: finisher.id,
        actorName: finisher.name,
        assistId: isSolo ? undefined : creator.id,
        assistName: isSolo ? undefined : creator.name,
        isUserInvolved: finisher.isUser || (creator.isUser && !isSolo) || keeper.isUser,
        text: goalText,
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
        addedTime: evAdded,
        team: attackingSide,
        type: 'save',
        actorId: finisher.id,
        actorName: finisher.name,
        isUserInvolved: finisher.isUser || keeper.isUser,
        text: buildCreativeSaveCommentary(finisher, creator, keeper, rng),
      });
    } else {
      if (finisher.isUser) {
        session.userPerf.shots += 1;
      }
      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
        team: attackingSide,
        type: 'miss',
        actorId: finisher.id,
        actorName: finisher.name,
        isUserInvolved: finisher.isUser,
        text: buildCreativeMissCommentary(finisher, creator, rng),
      });
    }
  } else if (eventRoll < 0.68) {
    const defender = pickLineupActor(safeDefLineup, ['CB', 'LB', 'RB', 'CDM', 'CM'], rng);
    if (rng() < 0.55) {
      defStats.tackles += 1;
      if (defender.isUser) {
        session.userPerf.tackles += 1;
        session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.18).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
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
  } else if (eventRoll < 0.85) {
    const offender = pickLineupActor(safeDefLineup, ['CB', 'CDM', 'LB', 'RB', 'CM'], rng);
    const fkTaker = pickLineupActor(safeAttLineup, ['CAM', 'CM', 'LW', 'RW', 'ST', 'LB', 'RB'], rng);
    const keeper = pickGoalkeeper(safeDefLineup);
    defStats.fouls += 1;
    const cardRoll = rng();
    const alreadyYellow = (session.yellowedActorIds || []).includes(offender.id);

    if (cardRoll < 0.065) {
      // Straight red card!
      defStats.redCards += 1;
      session.halfStoppages = (session.halfStoppages || 0) + 2;
      session.sentOffActorIds = [...(session.sentOffActorIds || []), offender.id];
      if (defendingSide === 'home') session.homeStrength = Math.max(40, session.homeStrength - 5);
      else session.awayStrength = Math.max(40, session.awayStrength - 5);
      if (offender.isUser) {
        session.userPerf.redCard = true;
        session.userPerf.rating = Math.max(3.0, Number((session.userPerf.rating - 1.5).toFixed(1)));
      }
      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
        team: defendingSide,
        type: 'red',
        actorId: offender.id,
        actorName: offender.name,
        isUserInvolved: offender.isUser,
        text: `RED CARD! ${offender.name} is sent off for a serious foul — ${defendingSide === 'home' ? session.fixture.homeName : session.fixture.awayName} are down to 10 men!`,
      });
    } else if (cardRoll < 0.30) {
      defStats.yellowCards += 1;
      session.halfStoppages = (session.halfStoppages || 0) + 1;
      if (alreadyYellow) {
        // Second yellow -> red card!
        defStats.redCards += 1;
        session.halfStoppages = (session.halfStoppages || 0) + 1;
        session.sentOffActorIds = [...(session.sentOffActorIds || []), offender.id];
        if (defendingSide === 'home') session.homeStrength = Math.max(40, session.homeStrength - 5);
        else session.awayStrength = Math.max(40, session.awayStrength - 5);
        if (offender.isUser) {
          session.userPerf.redCard = true;
          session.userPerf.rating = Math.max(3.2, Number((session.userPerf.rating - 1.2).toFixed(1)));
        }
        session.events.push({
          minute: session.minute,
          addedTime: evAdded,
          team: defendingSide,
          type: 'red',
          actorId: offender.id,
          actorName: offender.name,
          tag: 'Second Yellow',
          isUserInvolved: offender.isUser,
          text: `RED CARD (2nd Yellow)! ${offender.name} commits another bookable offense and is given his marching orders!`,
        });
      } else {
        session.yellowedActorIds = [...(session.yellowedActorIds || []), offender.id];
        if (offender.isUser) {
          session.userPerf.yellowCard = true;
          session.userPerf.rating = Math.max(4.0, Number((session.userPerf.rating - 0.3).toFixed(1)));
        }
        session.events.push({
          minute: session.minute,
          addedTime: evAdded,
          team: defendingSide,
          type: 'yellow',
          actorId: offender.id,
          actorName: offender.name,
          isUserInvolved: offender.isUser,
          text: `Yellow card shown to ${offender.name} for a late challenge in midfield.`,
        });
      }
    }

    // Free kick note & shot sequence in dangerous attacking range
    if (rng() < 0.50) {
      const yds = 19 + Math.floor(rng() * 10);
      session.events.push({
        minute: session.minute,
        addedTime: evAdded,
        team: attackingSide,
        type: 'free_kick',
        actorId: fkTaker.id,
        actorName: fkTaker.name,
        tag: 'Free Kick',
        isUserInvolved: fkTaker.isUser || offender.isUser || keeper.isUser,
        text: `FREE KICK! Dangerous spot ${yds} yards out after ${offender.name}'s foul — ${fkTaker.name} lines it up over the wall.`,
      });
      if (rng() < 0.52) {
        attStats.shots += 1;
        const fkRes = rng();
        if (fkRes < 0.22) {
          attStats.shotsOnTarget += 1;
          session.halfStoppages = (session.halfStoppages || 0) + 1;
          if (attackingSide === 'home') session.homeGoals += 1;
          else session.awayGoals += 1;
          if (fkTaker.isUser) {
            session.userPerf.shots += 1;
            session.userPerf.shotsOnTarget += 1;
            session.userPerf.goals += 1;
            session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 1.05).toFixed(1)));
          }
          session.events.push({
            minute: session.minute,
            addedTime: evAdded,
            team: attackingSide,
            type: 'goal',
            actorId: fkTaker.id,
            actorName: fkTaker.name,
            tag: 'Free Kick',
            isUserInvolved: fkTaker.isUser || keeper.isUser,
            text: `GOAL! SENSATIONAL FREE KICK! ${fkTaker.name} curls it up and over the wall past a stranded ${keeper.name}!`,
          });
        } else if (fkRes < 0.58) {
          attStats.shotsOnTarget += 1;
          defStats.saves += 1;
          if (fkTaker.isUser) {
            session.userPerf.shots += 1;
            session.userPerf.shotsOnTarget += 1;
            session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.22).toFixed(1)));
          }
          if (keeper.isUser) {
            session.userPerf.saves += 1;
            session.userPerf.rating = Math.min(10, Number((session.userPerf.rating + 0.45).toFixed(1)));
          }
          session.events.push({
            minute: session.minute,
            addedTime: evAdded,
            team: defendingSide,
            type: 'save',
            actorId: keeper.id,
            actorName: keeper.name,
            tag: 'Free Kick',
            isUserInvolved: fkTaker.isUser || keeper.isUser,
            text: `Superb stop! ${keeper.name} leaps across to parry ${fkTaker.name}'s curling free kick away.`,
          });
        }
      }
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
  while (current.phase !== 'fulltime' && guard < 240) {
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
    tag: 'Penalty',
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
  const aetSuffix = session.wentToExtraTime && !session.wentToPenalties ? ' (AET)' : '';
  session.events.push({
    minute: session.minute,
    team: session.homeGoals >= session.awayGoals ? 'home' : 'away',
    type: 'fulltime',
    tag: session.wentToExtraTime ? 'Extra Time' : undefined,
    text: `Full-Time${aetSuffix}: ${session.fixture.homeName} ${session.homeGoals} - ${session.awayGoals} ${session.fixture.awayName}.`,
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
