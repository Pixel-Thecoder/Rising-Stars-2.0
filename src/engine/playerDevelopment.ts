import {
  DifficultyLevel,
  PersonalityType,
  PlayerAttributes,
  Position,
  SquadRole,
  SquadTier,
  StartingPathway,
  StatsBucket,
  TrainingFocus,
  UserPlayer,
} from '../types/game';

export function emptyStatsBucket(): StatsBucket {
  return {
    appearances: 0,
    starts: 0,
    subAppearances: 0,
    minutes: 0,
    goals: 0,
    assists: 0,
    cleanSheets: 0,
    saves: 0,
    yellowCards: 0,
    redCards: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesCompleted: 0,
    passesAttempted: 0,
    tacklesWon: 0,
    interceptions: 0,
    keyPasses: 0,
    ratingSum: 0,
    potmAwards: 0,
  };
}

export function clampAttr(val: number, min = 1, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function calculateOverallRating(attrs: PlayerAttributes, pos: Position): number {
  const { technical: t, physical: p, mental: m, goalkeeper: g } = attrs;
  if (pos === 'GK') {
    const score =
      g.reflexes * 0.22 +
      g.handling * 0.16 +
      g.diving * 0.18 +
      g.positioning * 0.16 +
      g.oneOnOne * 0.1 +
      g.aerialAbility * 0.06 +
      g.distribution * 0.05 +
      m.concentration * 0.04 +
      m.composure * 0.03;
    return clampAttr(score);
  }
  if (pos === 'CB') {
    const score =
      t.tackling * 0.16 +
      t.marking * 0.15 +
      t.defensivePositioning * 0.14 +
      t.interceptions * 0.12 +
      t.heading * 0.09 +
      t.shortPassing * 0.07 +
      p.strength * 0.09 +
      p.jumping * 0.06 +
      p.sprintSpeed * 0.04 +
      m.positioning * 0.04 +
      m.decisions * 0.04;
    return clampAttr(score);
  }
  if (pos === 'LB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB') {
    const score =
      t.tackling * 0.12 +
      t.marking * 0.1 +
      t.crossing * 0.13 +
      t.shortPassing * 0.1 +
      t.dribbling * 0.09 +
      t.interceptions * 0.09 +
      p.stamina * 0.1 +
      p.sprintSpeed * 0.11 +
      p.acceleration * 0.08 +
      m.workRate * 0.04 +
      m.positioning * 0.04;
    return clampAttr(score);
  }
  if (pos === 'CDM') {
    const score =
      t.tackling * 0.14 +
      t.interceptions * 0.14 +
      t.shortPassing * 0.14 +
      t.longPassing * 0.1 +
      t.defensivePositioning * 0.12 +
      t.ballControl * 0.08 +
      p.stamina * 0.09 +
      p.strength * 0.06 +
      m.decisions * 0.07 +
      m.anticipation * 0.06;
    return clampAttr(score);
  }
  if (pos === 'CM') {
    const score =
      t.shortPassing * 0.17 +
      t.longPassing * 0.12 +
      t.vision * 0.13 +
      t.ballControl * 0.12 +
      t.dribbling * 0.09 +
      t.firstTouch * 0.08 +
      t.tackling * 0.06 +
      p.stamina * 0.09 +
      m.decisions * 0.08 +
      m.teamwork * 0.06;
    return clampAttr(score);
  }
  if (pos === 'CAM') {
    const score =
      t.vision * 0.17 +
      t.shortPassing * 0.15 +
      t.dribbling * 0.14 +
      t.ballControl * 0.13 +
      t.finishing * 0.1 +
      t.longShots * 0.08 +
      t.firstTouch * 0.08 +
      p.agility * 0.06 +
      m.composure * 0.05 +
      m.decisions * 0.04;
    return clampAttr(score);
  }
  if (pos === 'LM' || pos === 'RM' || pos === 'LW' || pos === 'RW') {
    const score =
      t.dribbling * 0.16 +
      t.crossing * 0.13 +
      t.finishing * 0.11 +
      t.ballControl * 0.11 +
      t.shortPassing * 0.09 +
      t.firstTouch * 0.07 +
      p.acceleration * 0.11 +
      p.sprintSpeed * 0.11 +
      p.agility * 0.06 +
      m.offTheBall * 0.05;
    return clampAttr(score);
  }
  // ST / CF
  const score =
    t.finishing * 0.21 +
    t.shotPower * 0.1 +
    t.firstTouch * 0.1 +
    t.ballControl * 0.1 +
    t.dribbling * 0.1 +
    t.heading * 0.07 +
    t.shortPassing * 0.06 +
    p.acceleration * 0.08 +
    p.sprintSpeed * 0.07 +
    m.offTheBall * 0.06 +
    m.composure * 0.05;
  return clampAttr(score);
}

export function getPathwayProfile(pathway: StartingPathway, age: number): {
  baseAttr: number;
  potMin: number;
  potMax: number;
  repLocal: number;
  repNat: number;
  coachTrust: number;
  wage: number;
  devSpeed: number;
} {
  const ageBoost = Math.max(0, age - 15) * 2.5;
  switch (pathway) {
    case 'Established Youth International':
      return {
        baseAttr: Math.round(58 + ageBoost),
        potMin: 83,
        potMax: 94,
        repLocal: 42,
        repNat: 28,
        coachTrust: 58,
        wage: 850,
        devSpeed: 1.15,
      };
    case 'Undiscovered Wonderkid':
      return {
        baseAttr: Math.round(54 + ageBoost),
        potMin: 84,
        potMax: 96,
        repLocal: 16,
        repNat: 6,
        coachTrust: 46,
        wage: 320,
        devSpeed: 1.25,
      };
    case 'Academy Prospect':
      return {
        baseAttr: Math.round(52 + ageBoost),
        potMin: 76,
        potMax: 89,
        repLocal: 24,
        repNat: 10,
        coachTrust: 50,
        wage: 400,
        devSpeed: 1.1,
      };
    case 'Local Talent':
      return {
        baseAttr: Math.round(50 + ageBoost),
        potMin: 72,
        potMax: 85,
        repLocal: 22,
        repNat: 5,
        coachTrust: 48,
        wage: 280,
        devSpeed: 1.0,
      };
    case 'Released Academy Player':
      return {
        baseAttr: Math.round(51 + ageBoost),
        potMin: 71,
        potMax: 86,
        repLocal: 18,
        repNat: 7,
        coachTrust: 38,
        wage: 240,
        devSpeed: 1.08,
      };
    case 'Semi-Professional Prospect':
      return {
        baseAttr: Math.round(49 + ageBoost),
        potMin: 68,
        potMax: 83,
        repLocal: 15,
        repNat: 3,
        coachTrust: 52,
        wage: 180,
        devSpeed: 0.98,
      };
  }
}

export function createInitialAttributes(
  primary: Position,
  secondary: Position | undefined,
  pathway: StartingPathway,
  age: number,
  personality: PersonalityType,
  rng?: () => number
): PlayerAttributes {
  const prof = getPathwayProfile(pathway, age);
  const b = prof.baseAttr;
  const jitter = () => (rng ? Math.floor(rng() * 9) - 4 : 0);

  const isGK = primary === 'GK';
  const isDef = ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(primary);
  const isWing = ['LW', 'RW', 'LM', 'RM', 'LWB', 'RWB'].includes(primary);
  const isMid = ['CDM', 'CM', 'CAM'].includes(primary);
  const isFwd = ['ST', 'CF', 'LW', 'RW'].includes(primary);

  const secFwd = secondary && ['ST', 'CF', 'LW', 'RW'].includes(secondary) ? 4 : 0;
  const secDef = secondary && ['CB', 'LB', 'RB', 'CDM'].includes(secondary) ? 4 : 0;
  const secMid = secondary && ['CM', 'CAM', 'CDM'].includes(secondary) ? 4 : 0;

  const detBonus = personality === 'Determined' || personality === 'Competitive' ? 6 : 0;
  const teamBonus = personality === 'Team-oriented' ? 6 : 0;
  const compBonus = personality === 'Confident' || personality === 'Disciplined' ? 5 : 0;
  const creativeBonus = personality === 'Creative' ? 6 : 0;

  return {
    technical: {
      finishing: clampAttr(b + (isFwd ? 8 : isMid ? 0 : -14) + secFwd + jitter()),
      longShots: clampAttr(b + (isMid || isFwd ? 4 : -10) + jitter()),
      shotPower: clampAttr(b + (isFwd ? 6 : -4) + jitter()),
      volleys: clampAttr(b + (isFwd ? 5 : -10) + jitter()),
      heading: clampAttr(b + (primary === 'CB' || primary === 'ST' ? 8 : -5) + jitter()),
      shortPassing: clampAttr(b + (isMid ? 9 : isGK ? -18 : 2) + secMid + jitter()),
      longPassing: clampAttr(b + (isMid ? 6 : isDef ? 2 : -6) + jitter()),
      vision: clampAttr(b + (primary === 'CAM' || primary === 'CM' ? 9 : -3) + creativeBonus + jitter()),
      crossing: clampAttr(b + (isWing ? 10 : -8) + jitter()),
      curve: clampAttr(b + (isWing || primary === 'CAM' ? 6 : -4) + creativeBonus + jitter()),
      dribbling: clampAttr(b + (isWing || primary === 'CAM' || isFwd ? 8 : isGK ? -24 : -4) + creativeBonus + jitter()),
      ballControl: clampAttr(b + (isMid || isFwd || isWing ? 8 : isGK ? -20 : 0) + jitter()),
      firstTouch: clampAttr(b + (isGK ? -18 : 5) + jitter()),
      technique: clampAttr(b + (isGK ? -18 : 4) + creativeBonus + jitter()),
      tackling: clampAttr(b + (isDef || primary === 'CDM' ? 10 : -16) + secDef + jitter()),
      marking: clampAttr(b + (isDef || primary === 'CDM' ? 9 : -18) + secDef + jitter()),
      interceptions: clampAttr(b + (isDef || primary === 'CDM' ? 9 : -12) + secDef + jitter()),
      defensivePositioning: clampAttr(b + (isDef || primary === 'CDM' ? 9 : -15) + secDef + jitter()),
      freeKicks: clampAttr(b - 4 + creativeBonus + jitter()),
      penalties: clampAttr(b + (isFwd ? 4 : -4) + jitter()),
    },
    physical: {
      acceleration: clampAttr(b + (isWing || isFwd ? 8 : isGK ? -10 : 2) + jitter()),
      sprintSpeed: clampAttr(b + (isWing || isFwd ? 8 : isGK ? -12 : 2) + jitter()),
      agility: clampAttr(b + (isWing || primary === 'CAM' || isGK ? 6 : 0) + jitter()),
      balance: clampAttr(b + 3 + jitter()),
      strength: clampAttr(b + (primary === 'CB' || primary === 'ST' ? 6 : -3) - (age <= 16 ? 5 : 0) + jitter()),
      stamina: clampAttr(b + (isMid || isWing ? 7 : 2) + jitter()),
      jumping: clampAttr(b + (primary === 'CB' || primary === 'GK' || primary === 'ST' ? 6 : -2) + jitter()),
      naturalFitness: clampAttr(b + 7 + jitter()),
      recovery: clampAttr(b + 6 + jitter()),
      mobility: clampAttr(b + 4 + jitter()),
    },
    mental: {
      decisions: clampAttr(b + 2 + jitter()),
      composure: clampAttr(b + compBonus + jitter()),
      concentration: clampAttr(b + 2 + jitter()),
      positioning: clampAttr(b + (isFwd || isDef ? 4 : 2) + jitter()),
      anticipation: clampAttr(b + 3 + jitter()),
      aggression: clampAttr(b + (isDef ? 4 : -2) + jitter()),
      bravery: clampAttr(b + 2 + jitter()),
      determination: clampAttr(b + 5 + detBonus + jitter()),
      leadership: clampAttr(b - 6 + (personality === 'Team-oriented' ? 5 : 0) + jitter()),
      teamwork: clampAttr(b + 3 + teamBonus + jitter()),
      workRate: clampAttr(b + 4 + detBonus + jitter()),
      offTheBall: clampAttr(b + (isFwd || isWing ? 7 : -4) + jitter()),
      consistency: clampAttr(b + 1 + compBonus + jitter()),
      bigMatchTemperament: clampAttr(b + compBonus + jitter()),
    },
    goalkeeper: {
      reflexes: clampAttr(isGK ? b + 10 + jitter() : 14),
      handling: clampAttr(isGK ? b + 8 + jitter() : 14),
      diving: clampAttr(isGK ? b + 9 + jitter() : 14),
      positioning: clampAttr(isGK ? b + 7 + jitter() : 15),
      oneOnOne: clampAttr(isGK ? b + 7 + jitter() : 13),
      aerialAbility: clampAttr(isGK ? b + 6 + jitter() : 14),
      communication: clampAttr(isGK ? b + 5 + jitter() : 18),
      distribution: clampAttr(isGK ? b + 5 + jitter() : 16),
      kicking: clampAttr(isGK ? b + 5 + jitter() : 22),
      throwing: clampAttr(isGK ? b + 6 + jitter() : 20),
    },
  };
}

export function getTrainingAttributeTargets(focus: TrainingFocus, position: Position): {
  category: 'technical' | 'physical' | 'mental' | 'goalkeeper';
  keys: string[];
}[] {
  switch (focus) {
    case 'Finishing':
      return [{ category: 'technical', keys: ['finishing', 'shotPower', 'volleys'] }];
    case 'Passing':
      return [{ category: 'technical', keys: ['shortPassing', 'longPassing', 'vision'] }];
    case 'Dribbling':
      return [{ category: 'technical', keys: ['dribbling', 'ballControl', 'firstTouch'] }];
    case 'Crossing':
      return [{ category: 'technical', keys: ['crossing', 'curve', 'shortPassing'] }];
    case 'Ball Control':
      return [{ category: 'technical', keys: ['ballControl', 'firstTouch', 'technique'] }];
    case 'Tackling':
      return [{ category: 'technical', keys: ['tackling', 'marking', 'interceptions'] }];
    case 'Heading':
      return [{ category: 'technical', keys: ['heading'] }, { category: 'physical', keys: ['jumping', 'strength'] }];
    case 'Speed':
      return [{ category: 'physical', keys: ['acceleration', 'sprintSpeed', 'mobility'] }];
    case 'Strength':
      return [{ category: 'physical', keys: ['strength', 'balance', 'stamina'] }];
    case 'Stamina':
      return [{ category: 'physical', keys: ['stamina', 'naturalFitness', 'recovery'] }];
    case 'Agility':
      return [{ category: 'physical', keys: ['agility', 'balance', 'mobility'] }];
    case 'Decisions':
      return [{ category: 'mental', keys: ['decisions', 'anticipation'] }];
    case 'Composure':
      return [{ category: 'mental', keys: ['composure', 'concentration', 'bigMatchTemperament'] }];
    case 'Vision':
      return [{ category: 'technical', keys: ['vision', 'shortPassing'] }, { category: 'mental', keys: ['anticipation'] }];
    case 'Positioning':
      return [{ category: 'mental', keys: ['positioning', 'offTheBall', 'concentration'] }];
    case 'Striker Movement':
      return [{ category: 'mental', keys: ['offTheBall', 'composure'] }, { category: 'technical', keys: ['finishing', 'firstTouch'] }];
    case 'Winger Attacking':
      return [{ category: 'technical', keys: ['dribbling', 'crossing'] }, { category: 'physical', keys: ['acceleration', 'agility'] }];
    case 'Midfielder Playmaking':
      return [{ category: 'technical', keys: ['shortPassing', 'vision', 'ballControl'] }, { category: 'mental', keys: ['decisions'] }];
    case 'Defender Positioning':
      return [{ category: 'technical', keys: ['defensivePositioning', 'tackling', 'marking'] }, { category: 'mental', keys: ['concentration'] }];
    case 'Goalkeeper Training':
      return [{ category: 'goalkeeper', keys: ['reflexes', 'handling', 'diving', 'positioning', 'oneOnOne'] }];
    case 'Recovery':
      return [{ category: 'physical', keys: ['recovery', 'naturalFitness'] }];
    default:
      return position === 'GK'
        ? [{ category: 'goalkeeper', keys: ['reflexes', 'handling', 'diving'] }]
        : [{ category: 'technical', keys: ['ballControl', 'shortPassing'] }];
  }
}

export interface TrainingResult {
  attributeGains: { name: string; delta: number }[];
  energyDelta: number;
  fatigueDelta: number;
  sharpnessDelta: number;
  coachTrustDelta: number;
  feedback: string;
}

export function applyTrainingSession(
  player: UserPlayer,
  focus: TrainingFocus,
  intensity: 'Light' | 'Normal' | 'Intense',
  coachingQuality: number,
  difficulty: DifficultyLevel,
  rng: () => number
): TrainingResult {
  if (player.injury) {
    // Rehab session
    player.injury.rehabProgress = Math.min(100, player.injury.rehabProgress + 12);
    player.energy = Math.min(100, player.energy + 6);
    player.fatigue = Math.max(0, player.fatigue - 8);
    player.fitness = Math.min(95, player.fitness + 2);
    return {
      attributeGains: [],
      energyDelta: 6,
      fatigueDelta: -8,
      sharpnessDelta: -1,
      coachTrustDelta: 0.4,
      feedback: `Completed physiotherapy and light rehabilitation for ${player.injury.name}.`,
    };
  }

  if (focus === 'Recovery') {
    player.energy = Math.min(100, player.energy + 22);
    player.fatigue = Math.max(0, player.fatigue - 20);
    player.fitness = Math.min(100, player.fitness + 4);
    player.injuryRisk = Math.max(2, player.injuryRisk - 8);
    return {
      attributeGains: [],
      energyDelta: 22,
      fatigueDelta: -20,
      sharpnessDelta: -1,
      coachTrustDelta: 0,
      feedback: 'Active recovery session restored energy and lowered muscle fatigue.',
    };
  }

  const intensityMult = intensity === 'Intense' ? 1.45 : intensity === 'Normal' ? 1.0 : 0.65;
  const energyCost = intensity === 'Intense' ? 18 : intensity === 'Normal' ? 11 : 6;
  const fatigueGain = intensity === 'Intense' ? 16 : intensity === 'Normal' ? 9 : 4;
  const diffMult = difficulty === 'Casual' ? 1.25 : difficulty === 'Normal' ? 1.05 : difficulty === 'Professional' ? 0.92 : 0.85;
  const ageFactor = player.age <= 18 ? 1.3 : player.age <= 22 ? 1.15 : player.age <= 27 ? 0.9 : 0.55;
  const coachFactor = 0.75 + coachingQuality / 40;
  const headroom = Math.max(0.15, (player.truePotential - player.ovr + 6) / 25);

  const targets = getTrainingAttributeTargets(focus, player.primaryPosition);
  const gains: { name: string; delta: number }[] = [];

  for (const group of targets) {
    const bucket = player.attributes[group.category] as unknown as Record<string, number>;
    for (const key of group.keys) {
      const current = bucket[key] ?? 50;
      if (current >= 98) continue;
      const prob = Math.min(0.88, 0.35 * intensityMult * diffMult * ageFactor * coachFactor * player.developmentSpeed * headroom);
      if (rng() < prob) {
        const amount = intensity === 'Intense' && rng() < 0.35 && current < 75 ? 2 : 1;
        bucket[key] = clampAttr(current + amount);
        const formattedName = key
          .replace(/([A-Z])/g, ' $1')
          .trim()
          .replace(/^./, (c) => c.toUpperCase());
        gains.push({ name: formattedName, delta: amount });
      }
    }
  }

  player.energy = Math.max(5, player.energy - energyCost);
  player.fatigue = Math.min(100, player.fatigue + fatigueGain);
  player.matchSharpness = Math.min(100, player.matchSharpness + (intensity === 'Intense' ? 6 : 4));
  player.fitness = Math.min(100, player.fitness + (intensity === 'Light' ? 1 : 2));
  player.injuryRisk = Math.min(85, Math.max(3, Math.round(player.fatigue * 0.55 + (intensity === 'Intense' ? 8 : 0))));
  player.ovr = calculateOverallRating(player.attributes, player.primaryPosition);
  player.coachTrust = Math.min(100, Number((player.coachTrust + (intensity === 'Intense' ? 1.1 : 0.6)).toFixed(1)));
  player.experience.tactical = Math.min(100, player.experience.tactical + 0.4);

  const feedback =
    gains.length > 0
      ? `Sharp ${focus.toLowerCase()} drills paid off: ${gains.map((g) => `+${g.delta} ${g.name}`).join(', ')}.`
      : `Solid ${focus.toLowerCase()} work in training; match sharpness improved.`;

  return {
    attributeGains: gains,
    energyDelta: -energyCost,
    fatigueDelta: fatigueGain,
    sharpnessDelta: intensity === 'Intense' ? 6 : 4,
    coachTrustDelta: intensity === 'Intense' ? 1.1 : 0.6,
    feedback,
  };
}

export function applySeasonalAgingAndDevelopment(player: UserPlayer, rng: () => number): string[] {
  const notes: string[] = [];
  player.age += 1;

  if (player.age <= 24) {
    // Natural physical maturation
    const p = player.attributes.physical;
    if (player.age <= 19) {
      p.strength = clampAttr(p.strength + (rng() < 0.7 ? 2 : 1));
      p.stamina = clampAttr(p.stamina + 1);
      p.acceleration = clampAttr(p.acceleration + (rng() < 0.5 ? 1 : 0));
      notes.push('Natural physical maturation boosted strength and stamina.');
    }
  } else if (player.age >= 30) {
    // Gradual physical decline, different attributes decline at different rates
    const p = player.attributes.physical;
    const speedDrop = player.age >= 33 ? 3 : 1;
    const accelDrop = player.age >= 33 ? 3 : 2;
    const stamDrop = player.age >= 34 ? 2 : 1;
    p.sprintSpeed = clampAttr(p.sprintSpeed - speedDrop, 25, 99);
    p.acceleration = clampAttr(p.acceleration - accelDrop, 25, 99);
    p.agility = clampAttr(p.agility - (player.age >= 32 ? 2 : 1), 25, 99);
    p.stamina = clampAttr(p.stamina - stamDrop, 30, 99);
    // Mental attributes can hold or even tick up slightly through experience
    if (player.age <= 34) {
      player.attributes.mental.decisions = clampAttr(player.attributes.mental.decisions + 1);
      player.attributes.mental.leadership = clampAttr(player.attributes.mental.leadership + 1);
    }
    notes.push('Veteran physical conditioning declined slightly while tactical decisions remained sharp.');
  }

  player.ovr = calculateOverallRating(player.attributes, player.primaryPosition);
  return notes;
}

export function determineSquadPromotion(
  player: UserPlayer,
  clubReputation: number,
  managerYouthTrust: number
): { newTier?: SquadTier; newRole?: SquadRole; promoted: boolean } {
  const tierOrder: SquadTier[] = ['U15', 'U16', 'U17', 'U18', 'U19', 'U20', 'U21', 'Reserve', 'First Team'];
  const currentIdx = tierOrder.indexOf(player.squadTier);
  const expectedFirstTeamOvr = Math.max(54, clubReputation - 14 - Math.round((managerYouthTrust - 50) / 10));

  let targetTier: SquadTier = player.squadTier;
  if (player.age >= 21 && currentIdx < tierOrder.indexOf('Reserve')) {
    targetTier = 'Reserve';
  }
  if (player.age >= 16 && player.ovr >= expectedFirstTeamOvr && player.coachTrust >= 58) {
    targetTier = 'First Team';
  } else if (player.age >= 16 && player.ovr >= expectedFirstTeamOvr - 6 && player.coachTrust >= 50 && currentIdx < tierOrder.indexOf('Reserve')) {
    targetTier = 'Reserve';
  } else if (player.age >= 17 && currentIdx < tierOrder.indexOf('U18')) {
    targetTier = 'U18';
  } else if (player.age >= 18 && currentIdx < tierOrder.indexOf('U19')) {
    targetTier = 'U19';
  } else if (player.age >= 19 && currentIdx < tierOrder.indexOf('U21')) {
    targetTier = 'U21';
  }

  const promoted = tierOrder.indexOf(targetTier) > currentIdx;
  if (promoted) {
    player.squadTier = targetTier;
  }

  // Update squad role
  let newRole: SquadRole = player.squadRole;
  if (player.squadTier !== 'First Team' && player.squadTier !== 'Reserve') {
    newRole = player.coachTrust >= 55 ? 'Youth Regular' : 'Academy Prospect';
  } else if (player.squadTier === 'Reserve') {
    newRole = player.coachTrust >= 60 ? 'Fringe Player' : 'Youth Regular';
  } else {
    if (player.responsibilities.captain) newRole = 'Captain';
    else if (player.ovr >= clubReputation + 2 && player.coachTrust >= 80) newRole = 'Star Player';
    else if (player.ovr >= clubReputation - 3 && player.coachTrust >= 72) newRole = 'Important Player';
    else if (player.coachTrust >= 62) newRole = 'First-Team Regular';
    else if (player.coachTrust >= 48) newRole = 'Rotation Player';
    else newRole = 'Substitute';
  }
  player.squadRole = newRole;

  return { newTier: targetTier, newRole, promoted };
}
