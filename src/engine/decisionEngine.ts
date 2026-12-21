import {
  ActiveKeyMoment,
  Club,
  DecisionMemoryEntry,
  DecisionMemoryState,
  KeyMomentChoice,
  MatchSummary,
  Position,
  SignatureMoveProgress,
  UserPlayer,
} from '../types/game';
import { getContextualSignatureMovesForSituation } from './signatureMovesEngine';

export function createInitialDecisionMemory(): DecisionMemoryState {
  return {
    entries: [],
    tendencies: {
      riskAppetite: 50,
      creativity: 50,
      reliability: 55,
      professionalism: 60,
      composureUnderPressure: 55,
      teamOrientation: 55,
    },
    recentMatchActionIds: [],
    lastTurnaroundNotes: [],
  };
}

export function recordDecision(
  memory: DecisionMemoryState,
  entry: Omit<DecisionMemoryEntry, 'id'>
): DecisionMemoryState {
  const fullEntry: DecisionMemoryEntry = {
    ...entry,
    id: `dec_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
  };
  const nextEntries = [fullEntry, ...memory.entries].slice(0, 120);
  const t = { ...memory.tendencies };
  const clamp = (v: number) => Math.max(10, Math.min(98, Math.round(v)));

  switch (entry.toneOrStyle) {
    case 'Safe':
      t.reliability = clamp(t.reliability + 2);
      t.riskAppetite = clamp(t.riskAppetite - 2);
      t.composureUnderPressure = clamp(t.composureUnderPressure + 1);
      break;
    case 'Creative':
      t.creativity = clamp(t.creativity + 3);
      t.riskAppetite = clamp(t.riskAppetite + 2);
      break;
    case 'Ambitious':
      t.riskAppetite = clamp(t.riskAppetite + 3);
      t.composureUnderPressure = clamp(t.composureUnderPressure + 1);
      break;
    case 'Team-first':
      t.teamOrientation = clamp(t.teamOrientation + 3);
      t.reliability = clamp(t.reliability + 1);
      break;
    case 'Professional':
      t.professionalism = clamp(t.professionalism + 3);
      t.reliability = clamp(t.reliability + 1);
      break;
    case 'Aggressive':
      t.riskAppetite = clamp(t.riskAppetite + 2);
      t.reliability = clamp(t.reliability - 1);
      break;
    default:
      t.reliability = clamp(t.reliability + 1);
      t.composureUnderPressure = clamp(t.composureUnderPressure + 1);
      break;
  }

  return {
    ...memory,
    entries: nextEntries,
    tendencies: t,
  };
}

export interface DynamicMatchContext {
  minute: number;
  userGoalsFor: number;
  userGoalsAgainst: number;
  isImportantMatch: boolean;
  possessionShare: number;
  oppStrength: number;
  teamTacticalStyle: Club['manager']['tacticalStyle'];
  teammateName: string;
  secondaryTeammateName: string;
  recentActionIds: string[];
}

function getAttr(user: UserPlayer, key: string): number {
  const merged: Record<string, number> = {
    ...user.attributes.technical,
    ...user.attributes.physical,
    ...user.attributes.mental,
    ...user.attributes.goalkeeper,
  };
  return merged[key] ?? user.ovr;
}

export function generateDynamicMatchKeyMoment(
  user: UserPlayer,
  sigMoves: SignatureMoveProgress[],
  memory: DecisionMemoryState,
  ctx: DynamicMatchContext,
  scoreline: string,
  rng: () => number
): ActiveKeyMoment {
  const pos: Position = user.primaryPosition;
  const isGK = pos === 'GK';
  const isBackLine = ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos);
  const isFullBack = ['LB', 'RB', 'LWB', 'RWB'].includes(pos);
  const isDefender = isBackLine || pos === 'CDM';
  const isPureForward = ['ST', 'CF', 'LW', 'RW'].includes(pos);
  const isCAM = pos === 'CAM';
  const isAttacker = isPureForward || isCAM;
  const lead = ctx.userGoalsFor - ctx.userGoalsAgainst;
  const userName = `${user.firstName} ${user.surname}`;

  // 1. Determine authentic situation type from match clock, score, position & pressure
  let situationType: ActiveKeyMoment['situationType'] = 'midfield_progression';
  if (isGK) {
    situationType = 'goalkeeper_threat';
  } else if (ctx.minute >= 76 && lead >= 1 && lead <= 2) {
    situationType = rng() < 0.72 ? 'protect_late_lead' : 'defend_counter';
  } else if (isFullBack) {
    const r = rng();
    if (r < 0.28) situationType = 'defend_counter';
    else if (r < 0.42) situationType = 'surrounded_pressure';
    else if (r < 0.56) situationType = 'midfield_progression';
    else if (r < 0.72) situationType = 'set_piece';
    else if (r < 0.88) situationType = 'attack_space';
    else situationType = 'inside_box';
  } else if (isDefender) {
    const r = rng();
    if (r < 0.30) situationType = 'defend_counter';
    else if (r < 0.45) situationType = 'surrounded_pressure';
    else if (r < 0.59) situationType = 'midfield_progression';
    else if (r < 0.79) situationType = 'set_piece';
    else if (r < 0.91) situationType = 'attack_space';
    else situationType = 'inside_box';
  } else if (isCAM) {
    // Playmaker-hybrid distribution: prioritizes creating chances & threading passes while still joining the box
    const r = rng();
    if (r < 0.20) situationType = 'inside_box';
    else if (r < 0.54) situationType = 'attack_space';
    else if (r < 0.76) situationType = 'midfield_progression';
    else if (r < 0.88) situationType = 'surrounded_pressure';
    else situationType = 'set_piece';
  } else if (isPureForward) {
    const r = rng();
    if (r < 0.38) situationType = 'inside_box';
    else if (r < 0.68) situationType = 'attack_space';
    else if (r < 0.85) situationType = 'surrounded_pressure';
    else situationType = 'set_piece';
  } else {
    // CM, LM, RM
    const r = rng();
    if (r < 0.30) situationType = 'attack_space';
    else if (r < 0.52) situationType = 'surrounded_pressure';
    else if (r < 0.74) situationType = 'midfield_progression';
    else if (r < 0.86) situationType = 'defend_counter';
    else situationType = 'inside_box';
  }

  let pitchZone = 'Central Midfield';
  let pressureLevel: ActiveKeyMoment['pressureLevel'] = 'Moderate';
  let availableSpace: ActiveKeyMoment['availableSpace'] = 'Balanced';
  let phase: ActiveKeyMoment['phase'] = 'Midfield';
  let title = 'Tactical Decision';
  let situation = '';
  let candidatePool: KeyMomentChoice[] = [];

  if (situationType === 'goalkeeper_threat') {
    phase = 'Goalkeeper';
    pitchZone = 'Own Penalty Area';
    pressureLevel = 'High';
    availableSpace = 'Tight';
    title = 'Crucial Defensive Moment';
    situation = `Opposition striker breaks clear into the box with ${ctx.teamTacticalStyle === 'High Press' ? 'your high line caught upfield' : 'two defenders scrambling back'}.`;
    candidatePool = [
      {
        id: 'dyn_gk_angle',
        label: 'Hold stance & close the near-post angle',
        category: 'Goalkeeper',
        action: 'Positional stop',
        description: 'Stay upright cleanly and force the striker to shoot across a narrow target.',
        primaryAttr: 'positioning',
        difficultyMod: 4,
        riskLevel: 'Low',
        toneOrStyle: 'Safe',
        outcomeType: 'save_hold',
      },
      {
        id: 'dyn_gk_rush',
        label: 'Sprint off line to smother the touch',
        category: 'Goalkeeper',
        action: '1v1 rush challenge',
        description: 'Aggressive burst out to block the ball before a clean strike.',
        primaryAttr: 'oneOnOne',
        difficultyMod: -2,
        riskLevel: 'High',
        toneOrStyle: 'Aggressive',
        outcomeType: 'save_rush',
      },
      {
        id: 'dyn_gk_dive',
        label: 'React to far-corner strike with full stretch',
        category: 'Goalkeeper',
        action: 'Reflex parry',
        description: 'Read the hip angle and spring toward the far post.',
        primaryAttr: 'reflexes',
        difficultyMod: 1,
        riskLevel: 'Medium',
        toneOrStyle: 'Balanced',
        outcomeType: 'save_dive',
      },
      {
        id: 'dyn_gk_claim',
        label: 'Step out and punch/claim incoming lofted cross',
        category: 'Goalkeeper',
        action: 'Aerial claim',
        description: 'Command your six-yard box cleanly before attackers arrive.',
        primaryAttr: 'aerialAbility',
        difficultyMod: 2,
        riskLevel: 'Medium',
        toneOrStyle: 'Professional',
        outcomeType: 'save_hold',
      },
    ];
  } else if (situationType === 'inside_box') {
    phase = 'Attacking';
    pitchZone = 'Opposition Penalty Box';
    pressureLevel = 'High';
    availableSpace = 'Tight';
    const boxRoll = rng();
    if (isDefender) {
      title = isFullBack ? 'Overlapping Surge Into the Box' : 'Box Arrival Chance';
      situation = isFullBack
        ? `You bombed forward down the flank and burst into the area! ${ctx.teammateName} floats a cross toward the back post with the defender flat-footed.`
        : `You stayed up after a set-piece sequence and now find yourself unmarked near the penalty spot as ${ctx.teammateName} whips a ball into the mixer!`;
      candidatePool = [
        {
          id: 'dyn_box_def_header',
          label: isFullBack ? 'Leap at the back post for a glancing header' : 'Attack the delivery with a towering header',
          category: 'Attacking',
          action: isFullBack ? 'Back-post header' : 'Power header',
          description: 'Rise early over your marker and steer the header back across goal.',
          primaryAttr: 'heading',
          difficultyMod: 3,
          riskLevel: 'Medium',
          toneOrStyle: 'Ambitious',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_drib_shoot',
          label: 'Trap it, dribble past the marker & fire on goal',
          category: 'Attacking',
          action: 'Solo dribble & shoot',
          description: 'Drop a shoulder to wrong-foot the defender and bury a sharp finish.',
          primaryAttr: 'dribbling',
          difficultyMod: 1,
          riskLevel: 'High',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_def_volley',
          label: 'Meet it on the half-volley toward the far corner',
          category: 'Attacking',
          action: 'Acrobatic volley finish',
          description: 'Catch the bouncing ball sweetly before the keeper sets his feet.',
          primaryAttr: 'volleys',
          difficultyMod: 0,
          riskLevel: 'High',
          toneOrStyle: 'Aggressive',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_square',
          label: `Nod/square it across goal for ${ctx.secondaryTeammateName}`,
          category: 'Attacking',
          action: 'Unselfish layoff',
          description: 'Draw the keeper and tee up a simple tap-in.',
          primaryAttr: 'shortPassing',
          difficultyMod: 5,
          riskLevel: 'Low',
          toneOrStyle: 'Team-first',
          outcomeType: 'through_ball',
        },
      ];
    } else if (boxRoll < 0.34) {
      title = 'Aerial Cross in the Box';
      situation = `${ctx.teammateName} digs out an inviting whipped cross toward the six-yard box while you peel off your marker's shoulder.`;
      candidatePool = [
        {
          id: 'dyn_box_header',
          label: 'Throw yourself into a diving header',
          category: 'Attacking',
          action: 'Diving header',
          description: 'Connect powerfully low past the goalkeeper’s fingertips.',
          primaryAttr: 'heading',
          difficultyMod: 2,
          riskLevel: 'Medium',
          toneOrStyle: 'Aggressive',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_volley',
          label: 'Attempt an acrobatic scissor volley',
          category: 'Attacking',
          action: 'Acrobatic volley',
          description: 'Spin mid-air and lash the cross cleanly toward the top corner.',
          primaryAttr: 'volleys',
          difficultyMod: -1,
          riskLevel: 'High',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_drib_shoot',
          label: 'Chest it down, dribble around the defender & shoot',
          category: 'Attacking',
          action: 'Solo dribble & shoot',
          description: 'Take a composed touch past the rushing challenge and slot home.',
          primaryAttr: 'dribbling',
          difficultyMod: 1,
          riskLevel: 'High',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_shield',
          label: `Head it back across for ${ctx.secondaryTeammateName}`,
          category: 'Attacking',
          action: 'Header knock-down',
          description: 'Keep the attack alive with a cushioned aerial pass.',
          primaryAttr: 'heading',
          difficultyMod: 4,
          riskLevel: 'Low',
          toneOrStyle: 'Team-first',
          outcomeType: 'through_ball',
        },
      ];
    } else if (boxRoll < 0.66) {
      title = 'One-on-One With the Keeper';
      situation = `A sharp through ball splits the center-backs and puts you clear against the rushing goalkeeper with a defender sprinting on your heels!`;
      candidatePool = [
        {
          id: 'dyn_box_chip',
          label: 'Lift a cheeky chip over the rushing keeper',
          category: 'Attacking',
          action: 'Chip finish',
          description: 'Scoop the ball gently over his outstretched arms into the open net.',
          primaryAttr: 'composure',
          difficultyMod: 0,
          riskLevel: 'High',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_drib_shoot',
          label: 'Round the keeper on the dribble & roll it home',
          category: 'Attacking',
          action: 'Round-the-keeper dribble & finish',
          description: 'Shimmy past the diving keeper and finish calmly from an angle.',
          primaryAttr: 'dribbling',
          difficultyMod: 1,
          riskLevel: 'High',
          toneOrStyle: 'Ambitious',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_outside',
          label: 'Bend an outside-of-the-boot finish across goal',
          category: 'Attacking',
          action: 'Outside-foot finish',
          description: 'Wrap sharp trivela spin around the keeper’s near shoulder.',
          primaryAttr: 'curve',
          difficultyMod: 0,
          riskLevel: 'Medium',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_square',
          label: `Square across goal for ${ctx.secondaryTeammateName}`,
          category: 'Attacking',
          action: 'Unselfish square pass',
          description: 'Draw the keeper and roll a simple tap-in across the six-yard line.',
          primaryAttr: 'shortPassing',
          difficultyMod: 5,
          riskLevel: 'Low',
          toneOrStyle: 'Team-first',
          outcomeType: 'through_ball',
        },
      ];
    } else {
      title = 'Penalty Area Opportunity';
      situation = `${ctx.teammateName} zips a low pass to your feet 12 yards from goal. Two center-backs are closing in while ${ctx.secondaryTeammateName} makes a back-post run.`;
      candidatePool = [
        {
          id: 'dyn_box_shoot',
          label: 'Strike early toward the far corner',
          category: 'Attacking',
          action: 'Box finish',
          description: 'Hit it quickly before the center-back closes the shooting lane.',
          primaryAttr: 'finishing',
          difficultyMod: -1,
          riskLevel: 'Medium',
          toneOrStyle: 'Ambitious',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_drib_shoot',
          label: 'Chop past a marker & curl into the top corner',
          category: 'Attacking',
          action: 'Solo dribble & curl',
          description: 'Shift the ball past the sliding block and bend a clinical shot.',
          primaryAttr: 'dribbling',
          difficultyMod: 1,
          riskLevel: 'High',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_box_angle',
          label: 'Take a sharp touch across to open the angle',
          category: 'Attacking',
          action: 'Angle-creating touch',
          description: 'Shift the ball half a yard past the marker to earn a cleaner strike.',
          primaryAttr: 'ballControl',
          difficultyMod: 1,
          riskLevel: 'Medium',
          toneOrStyle: 'Creative',
          outcomeType: 'dribble',
        },
        {
          id: 'dyn_box_shield',
          label: 'Shield the ball & lay back to the edge of the box',
          category: 'Attacking',
          action: 'Holdup layoff',
          description: 'Use body strength to protect possession when no clear shot exists.',
          primaryAttr: 'strength',
          difficultyMod: 5,
          riskLevel: 'Low',
          toneOrStyle: 'Safe',
          outcomeType: 'pass_safe',
        },
      ];
    }
  } else if (situationType === 'attack_space') {
    phase = 'Attacking';
    pitchZone = isFullBack ? 'Wide Flank (Open Channel)' : 'Final Third (Open Pocket)';
    pressureLevel = 'Moderate';
    availableSpace = 'Wide Open';
    title = isFullBack
      ? 'Open Highway Down the Wing'
      : isDefender
        ? 'Stepping Out From Defense'
        : 'Breaking Ahead Into Space';
    situation = isFullBack
      ? `The winger tucks inside and leaves acres of space ahead on your flank. ${ctx.teammateName} attacks the six-yard box while the opposing full-back retreats nervously.`
      : isDefender
        ? `You intercept cleanly and the midfield parts right in front of you! ${ctx.teammateName} drags defenders away, opening a rare lane to carry the ball forward.`
        : `Space opens ahead in transition. ${ctx.teammateName} is sprinting off the shoulder of the full-back while the opposition backline retreats.`;
    const useShotPower = getAttr(user, 'shotPower') > getAttr(user, 'longShots');
    candidatePool = [
      {
        id: 'dyn_att_drib_shoot',
        label: isFullBack
          ? 'Burst inside past your marker & unleash a curled shot'
          : isDefender
            ? 'Dribble forward through the gap & fire a low drive'
            : 'Slalom past the retreating backline & shoot',
        category: 'Attacking',
        action: isDefender ? 'Defender solo dribble & shoot' : 'Solo dribble & shoot',
        description: 'Commit the defender with pace and control before pulling the trigger yourself.',
        primaryAttr: 'dribbling',
        difficultyMod: isDefender ? 2 : 1,
        riskLevel: 'High',
        toneOrStyle: 'Creative',
        outcomeType: 'shoot',
      },
      {
        id: 'dyn_att_carry',
        label: isDefender
          ? 'Carry the ball aggressively into the final third'
          : 'Carry the ball rapidly into open grass',
        category: 'Attacking',
        action: 'Progressive drive',
        description: 'Accelerate toward the box to commit the last defender and open a shooting chance.',
        primaryAttr: 'acceleration',
        difficultyMod: 3,
        riskLevel: 'Low',
        toneOrStyle: 'Balanced',
        outcomeType: 'dribble',
      },
      {
        id: 'dyn_att_through',
        label: `Thread a killer through ball to ${ctx.teammateName}`,
        category: 'Attacking',
        action: 'Incisive through ball',
        description: 'Weight the pass into the channel behind the back four.',
        primaryAttr: 'vision',
        difficultyMod: 1,
        riskLevel: 'High',
        toneOrStyle: 'Creative',
        outcomeType: 'through_ball',
      },
      {
        id: 'dyn_att_switch',
        label: `Whip an early cross / switch toward ${ctx.secondaryTeammateName}`,
        category: 'Attacking',
        action: 'Early switch/cross',
        description: 'Attack the weak-side full-back before defenders recover shape.',
        primaryAttr: 'crossing',
        difficultyMod: 2,
        riskLevel: 'Medium',
        toneOrStyle: 'Team-first',
        outcomeType: 'cross',
      },
      {
        id: 'dyn_att_longshot',
        label: isDefender
          ? 'Drive forward & smash a thunderbolt from 24 yards'
          : 'Bend a dipping strike from outside the box',
        category: 'Attacking',
        action: isDefender ? 'Forward surge rocket' : 'Curled long-range shot',
        description: 'Test the goalkeeper from range while defenders back off.',
        primaryAttr: useShotPower ? 'shotPower' : 'longShots',
        difficultyMod: isAttacker ? 0 : 1,
        riskLevel: 'High',
        toneOrStyle: 'Ambitious',
        outcomeType: 'shoot',
      },
    ];
  } else if (situationType === 'surrounded_pressure') {
    phase = 'Midfield';
    pitchZone = 'Crowded Central Pocket';
    pressureLevel = 'High';
    availableSpace = 'Tight';
    title = 'Surrounded Under Heavy Press';
    situation = `Three opponents squeeze the passing lanes around ${userName}. Holding possession without turning it over into a counter is vital.`;
    candidatePool = [
      {
        id: 'dyn_pres_protect',
        label: 'Shield possession & absorb contact',
        category: 'Midfield',
        action: 'Calm ball retention',
        description: 'Spin away from pressure cleanly and keep control.',
        primaryAttr: 'composure',
        difficultyMod: 5,
        riskLevel: 'Low',
        toneOrStyle: 'Safe',
        outcomeType: 'pass_safe',
      },
      {
        id: 'dyn_pres_reset',
        label: 'Play a safe backward reset pass',
        category: 'Midfield',
        action: 'Tempo reset pass',
        description: 'Calm the buildup and shift play back toward your center-backs.',
        primaryAttr: 'shortPassing',
        difficultyMod: 7,
        riskLevel: 'Low',
        toneOrStyle: 'Safe',
        outcomeType: 'pass_safe',
      },
      {
        id: 'dyn_pres_escape',
        label: 'Attempt a tight-space spin dribble',
        category: 'Attacking',
        action: 'Tight-space escape',
        description: 'Risk breaking out between two markers to open the midfield.',
        primaryAttr: 'agility',
        difficultyMod: -2,
        riskLevel: 'High',
        toneOrStyle: 'Creative',
        outcomeType: 'dribble',
      },
      {
        id: 'dyn_pres_foul',
        label: 'Invite contact to win a crucial free kick',
        category: 'Midfield',
        action: 'Win free kick',
        description: 'Tuck the ball across the lunging midfielder to earn relief.',
        primaryAttr: 'balance',
        difficultyMod: 3,
        riskLevel: 'Low',
        toneOrStyle: 'Professional',
        outcomeType: 'win_foul',
      },
    ];
  } else if (situationType === 'defend_counter') {
    phase = 'Defensive';
    pitchZone = 'Defensive Third';
    pressureLevel = 'High';
    availableSpace = 'Wide Open';
    title = 'Defending a Rapid Counterattack';
    situation = 'Possession broke down upfield and the opponent springs forward at pace with overlapping runners.';
    candidatePool = [
      {
        id: 'dyn_def_track',
        label: 'Track the diagonal runner inside the channel',
        category: 'Defensive',
        action: 'Track deep runner',
        description: 'Sprint goal-side to deny the killer pass into the box.',
        primaryAttr: 'sprintSpeed',
        difficultyMod: 4,
        riskLevel: 'Low',
        toneOrStyle: 'Team-first',
        outcomeType: 'jockey',
      },
      {
        id: 'dyn_def_lane',
        label: 'Block the central passing lane & delay',
        category: 'Defensive',
        action: 'Screen passing lane',
        description: 'Read the ball carrier’s options and buy teammates time to recover.',
        primaryAttr: 'interceptions',
        difficultyMod: 4,
        riskLevel: 'Low',
        toneOrStyle: 'Safe',
        outcomeType: 'intercept',
      },
      {
        id: 'dyn_def_tackle',
        label: 'Step in cleanly for a decisive tackle',
        category: 'Defensive',
        action: 'Stepping tackle',
        description: 'Commit at the right moment as the winger takes a heavy touch.',
        primaryAttr: 'tackling',
        difficultyMod: -1,
        riskLevel: 'High',
        toneOrStyle: 'Aggressive',
        outcomeType: 'tackle',
      },
      {
        id: 'dyn_def_shape',
        label: 'Hold defensive line & force attacker wide',
        category: 'Defensive',
        action: 'Compact positional jockey',
        description: 'Protect central space rather than lunging prematurely.',
        primaryAttr: 'defensivePositioning',
        difficultyMod: 6,
        riskLevel: 'Low',
        toneOrStyle: 'Professional',
        outcomeType: 'jockey',
      },
    ];
  } else if (situationType === 'protect_late_lead') {
    phase = isDefender ? 'Defensive' : 'Midfield';
    pitchZone = 'Midfield / Flank Channels';
    pressureLevel = 'Moderate';
    availableSpace = 'Balanced';
    title = `Game Management (${ctx.minute}' · Protecting ${ctx.userGoalsFor}-${ctx.userGoalsAgainst} Lead)`;
    situation = `${ctx.isImportantMatch ? 'Crucial late minutes in a high-stakes match.' : 'Final minutes of regulation.'} Opponents are pushing numbers forward leaving pockets behind.`;
    candidatePool = [
      {
        id: 'dyn_late_keep',
        label: 'Keep possession cleanly & wind down the clock',
        category: 'Midfield',
        action: 'Clock-management retention',
        description: 'Draw the press into the wide channel and safeguard the ball.',
        primaryAttr: 'composure',
        difficultyMod: 6,
        riskLevel: 'Low',
        toneOrStyle: 'Safe',
        outcomeType: 'pass_safe',
      },
      {
        id: 'dyn_late_shape',
        label: 'Tuck inside & reinforce defensive structure',
        category: 'Defensive',
        action: 'Compact late block',
        description: 'Close gaps between midfield and defense to stop late shots.',
        primaryAttr: 'concentration',
        difficultyMod: 5,
        riskLevel: 'Low',
        toneOrStyle: 'Team-first',
        outcomeType: 'jockey',
      },
      {
        id: 'dyn_late_counter',
        label: `Spring rapid counter into space behind for ${ctx.teammateName}`,
        category: 'Attacking',
        action: 'Sealing counterattack',
        description: 'Punish their high defensive line to kill the match off.',
        primaryAttr: 'vision',
        difficultyMod: -1,
        riskLevel: 'High',
        toneOrStyle: 'Ambitious',
        outcomeType: 'through_ball',
      },
    ];
  } else if (situationType === 'set_piece') {
    phase = 'SetPiece';
    const isPenaltyMoment = rng() < 0.22;
    const isAttackingSetPiece = !isDefender || rng() < 0.72;
    if (isPenaltyMoment) {
      pitchZone = 'Opposition Penalty Spot';
      pressureLevel = 'High';
      availableSpace = 'Wide Open';
      title = 'Penalty Kick Awarded!';
      situation = `${ctx.teammateName} is clipped inside the area and the referee points straight to the spot! Twelve yards out, all eyes are on you.`;
      candidatePool = [
        {
          id: 'dyn_pen_low',
          label: 'Slide it low into the bottom corner',
          category: 'Attacking',
          action: 'Placed penalty',
          description: 'Stay composed, send the keeper the wrong way, and tuck it inside the post.',
          primaryAttr: 'penalties',
          difficultyMod: 16,
          riskLevel: 'Low',
          toneOrStyle: 'Professional',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_pen_top',
          label: 'Hammer an unstoppable strike top-bins',
          category: 'Attacking',
          action: 'Power penalty',
          description: 'Unleash fierce power high into the roof of the net.',
          primaryAttr: 'shotPower',
          difficultyMod: 12,
          riskLevel: 'Medium',
          toneOrStyle: 'Aggressive',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_pen_panenka',
          label: 'Cheeky Panenka chip down the middle',
          category: 'Attacking',
          action: 'Panenka penalty',
          description: 'Wait for the keeper to dive and dink it softly down the center.',
          primaryAttr: 'composure',
          difficultyMod: 5,
          riskLevel: 'High',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
      ];
    } else if (!isAttackingSetPiece) {
      pitchZone = 'Own Box (Corner Defense)';
      pressureLevel = 'Moderate';
      availableSpace = 'Balanced';
      title = 'Defensive Set-Piece Assignment';
      situation = 'Opponents crowd the six-yard box ahead of an inswinging corner delivery.';
      candidatePool = [
        {
          id: 'dyn_sp_zonal',
          label: 'Attack the near-post flight in the air',
          category: 'Defensive',
          action: 'Aerial clearance',
          description: 'Rise above traffic to head the delivery clear.',
          primaryAttr: 'heading',
          difficultyMod: 3,
          riskLevel: 'Medium',
          toneOrStyle: 'Balanced',
          outcomeType: 'clear',
        },
        {
          id: 'dyn_sp_mark',
          label: 'Tightly track top aerial threat',
          category: 'Defensive',
          action: 'Goal-side marking',
          description: 'Block their run cleanly without conceding a penalty.',
          primaryAttr: 'marking',
          difficultyMod: 5,
          riskLevel: 'Low',
          toneOrStyle: 'Professional',
          outcomeType: 'jockey',
        },
        {
          id: 'dyn_sp_counter_outlet',
          label: `Clear early into space for ${ctx.teammateName}`,
          category: 'Midfield',
          action: 'Counter outlet clearance',
          description: 'Turn defense into attack immediately after winning first contact.',
          primaryAttr: 'longPassing',
          difficultyMod: 2,
          riskLevel: 'Medium',
          toneOrStyle: 'Team-first',
          outcomeType: 'through_ball',
        },
      ];
    } else if (isDefender) {
      pitchZone = isFullBack ? 'Far Post (Attacking Set Piece)' : 'Opposition Six-Yard Box (Attacking Corner)';
      pressureLevel = 'High';
      availableSpace = 'Tight';
      title = isFullBack ? 'Full-Back Set-Piece Attack' : 'Attacking Corner Opportunity';
      situation = isFullBack
        ? `You drift toward the back post on an attacking set piece. ${ctx.teammateName} clips a tantalizing cross right into your stride!`
        : `You push up from defense for an inswinging corner delivery. ${ctx.teammateName} swings the ball toward your run at the back post!`;
      candidatePool = [
        {
          id: 'dyn_sp_def_header',
          label: isFullBack ? 'Dart inside & snap a glancing header on goal' : 'Attack the cross with a powerful header on goal',
          category: 'Attacking',
          action: isFullBack ? 'Back-post header' : 'Corner header',
          description: 'Leap above your marker and direct the header toward the far corner.',
          primaryAttr: 'heading',
          difficultyMod: 4,
          riskLevel: 'Medium',
          toneOrStyle: 'Ambitious',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_sp_def_drib_shoot',
          label: 'Take the knockdown, dribble past one & shoot',
          category: 'Attacking',
          action: 'Solo dribble & shoot',
          description: 'Control the loose ball inside the box, skip past a lunge, and lash it home.',
          primaryAttr: 'dribbling',
          difficultyMod: 1,
          riskLevel: 'High',
          toneOrStyle: 'Creative',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_sp_def_volley',
          label: 'Strike the loose rebound on the volley',
          category: 'Attacking',
          action: 'Acrobatic box volley',
          description: 'Fire cleanly through the crowded box before the keeper resets.',
          primaryAttr: 'volleys',
          difficultyMod: 1,
          riskLevel: 'High',
          toneOrStyle: 'Aggressive',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_sp_def_flick',
          label: `Flick the header across goal for ${ctx.teammateName}`,
          category: 'Attacking',
          action: 'Header knock-down',
          description: 'Guide the ball into the path of an arriving teammate for a tap-in.',
          primaryAttr: 'heading',
          difficultyMod: 5,
          riskLevel: 'Low',
          toneOrStyle: 'Team-first',
          outcomeType: 'through_ball',
        },
      ];
    } else {
      pitchZone = 'Edge of Opposition Box';
      pressureLevel = 'Moderate';
      availableSpace = 'Balanced';
      title = 'Dangerous Attacking Set Piece';
      situation = `Free-kick won 22 yards from goal; ${ctx.teammateName} waits beside the ball.`;
      candidatePool = [
        {
          id: 'dyn_sp_shoot',
          label: 'Curl direct effort over the defensive wall',
          category: 'Attacking',
          action: 'Direct free kick',
          description: 'Aim toward the keeper’s top corner.',
          primaryAttr: 'freeKicks',
          difficultyMod: 1,
          riskLevel: 'High',
          toneOrStyle: 'Ambitious',
          outcomeType: 'shoot',
        },
        {
          id: 'dyn_sp_deliver',
          label: `Whip delivery onto ${ctx.teammateName}'s run`,
          category: 'Attacking',
          action: 'Set-piece delivery',
          description: 'Drop the ball between keeper and backline.',
          primaryAttr: 'crossing',
          difficultyMod: 3,
          riskLevel: 'Medium',
          toneOrStyle: 'Team-first',
          outcomeType: 'cross',
        },
        {
          id: 'dyn_sp_short',
          label: 'Play short to work a cleaner shooting angle',
          category: 'Midfield',
          action: 'Short set-piece routine',
          description: 'Draw defenders out and reset tempo.',
          primaryAttr: 'shortPassing',
          difficultyMod: 6,
          riskLevel: 'Low',
          toneOrStyle: 'Safe',
          outcomeType: 'pass_safe',
        },
      ];
    }
  } else {
    // midfield_progression
    phase = 'Midfield';
    pitchZone = isFullBack ? 'Wide Buildup Zone' : isDefender ? 'Deep Buildup Pocket' : 'Midfield Half-Space';
    pressureLevel = 'Moderate';
    availableSpace = 'Balanced';
    title = isDefender ? 'Stepping Forward With the Ball' : 'Shaping the Buildup';
    situation = isDefender
      ? `The forwards press high and leave a tempting corridor downfield. ${ctx.teammateName} offers short while space beckons for a bold carry from the back.`
      : `${ctx.teamTacticalStyle} shape opens options in central midfield. ${ctx.teammateName} checks short while ${ctx.secondaryTeammateName} darts wide.`;
    candidatePool = [
      ...(isDefender
        ? [
            {
              id: 'dyn_mid_def_surge',
              label: isFullBack
                ? 'Overlap at pace, cut inside & look to shoot'
                : 'Charge forward from defense on a solo dribble',
              category: 'Attacking' as const,
              action: 'Defender surging carry',
              description: 'Break the press by driving straight into open space toward goal.',
              primaryAttr: 'dribbling',
              difficultyMod: 2,
              riskLevel: 'High' as const,
              toneOrStyle: 'Ambitious' as const,
              outcomeType: 'dribble' as const,
            },
          ]
        : [
            {
              id: 'dyn_mid_drive',
              label: 'Carry the ball forward to draw a marker',
              category: 'Midfield' as const,
              action: 'Midfield ball carry',
              description: 'Commit the opposing pivot before releasing or shooting.',
              primaryAttr: 'dribbling',
              difficultyMod: 1,
              riskLevel: 'Medium' as const,
              toneOrStyle: 'Ambitious' as const,
              outcomeType: 'dribble' as const,
            },
          ]),
      {
        id: 'dyn_mid_split',
        label: `Break the midfield line with a forward pass to ${ctx.teammateName}`,
        category: 'Midfield',
        action: 'Line-breaking pass',
        description: 'Punch the ball firmly between two pressing midfielders.',
        primaryAttr: 'shortPassing',
        difficultyMod: 2,
        riskLevel: 'Medium',
        toneOrStyle: 'Creative',
        outcomeType: 'through_ball',
      },
      {
        id: 'dyn_mid_switch',
        label: `Switch diagonally to ${ctx.secondaryTeammateName} on the far touchline`,
        category: 'Midfield',
        action: 'Diagonal switch',
        description: 'Stretch the opposition block from touchline to touchline.',
        primaryAttr: 'longPassing',
        difficultyMod: 2,
        riskLevel: 'Medium',
        toneOrStyle: 'Team-first',
        outcomeType: 'cross',
      },
      {
        id: 'dyn_mid_recycle',
        label: 'Circulate safely & keep team rhythm',
        category: 'Midfield',
        action: 'Controlled tempo pass',
        description: 'Avoid forcing a low-percentage pass; keep the ball moving.',
        primaryAttr: 'decisions',
        difficultyMod: 7,
        riskLevel: 'Low',
        toneOrStyle: 'Safe',
        outcomeType: 'pass_safe',
      },
    ];
  }

  // 2. Surface up to 1–2 unlocked, situationally-appropriate Signature Moves as optional choices
  const contextualSigMoves = getContextualSignatureMovesForSituation(user, sigMoves, situationType);
  for (const { def, progress } of contextualSigMoves.slice(0, 2)) {
    const category: KeyMomentChoice['category'] =
      def.category === 'Goalkeeping'
        ? 'Goalkeeper'
        : def.category === 'Defending'
          ? 'Defensive'
          : def.category === 'Passing & Playmaking' && situationType === 'midfield_progression'
            ? 'Midfield'
            : 'Attacking';
    const outcomeType: KeyMomentChoice['outcomeType'] =
      def.category === 'Shooting'
        ? 'shoot'
        : def.category === 'Dribbling'
          ? 'dribble'
          : def.category === 'Passing & Playmaking'
            ? 'through_ball'
            : def.category === 'Defending'
              ? def.statActionKey === 'tackles'
                ? 'tackle'
                : 'intercept'
              : def.category === 'Goalkeeping'
                ? 'save_dive'
                : 'dribble';

    candidatePool.unshift({
      id: `sig_${def.id}`,
      label: `Signature: ${def.name} (${progress.level})`,
      category,
      action: def.name,
      description: def.description,
      primaryAttr: def.primaryAttr,
      difficultyMod: def.difficultyMod,
      riskLevel: def.difficultyMod <= 0 ? 'High' : 'Medium',
      toneOrStyle: def.category === 'Defending' ? 'Professional' : 'Creative',
      signatureMoveId: def.id,
      signatureMoveName: def.name,
      outcomeType,
    });
  }

  // 3. Avoid repeating identical recent choices (filter recent action IDs when alternatives exist)
  const recentSet = new Set(ctx.recentActionIds.slice(-4));
  const freshChoices = candidatePool.filter((c) => !recentSet.has(c.id));
  const baseChoices = freshChoices.length >= 3 ? freshChoices : candidatePool;

  // Order subtly factoring personality / memory tendencies without hiding genuine tactical options
  const ordered = [...baseChoices].sort((a, b) => {
    if (a.signatureMoveId && !b.signatureMoveId) return -1;
    if (!a.signatureMoveId && b.signatureMoveId) return 1;
    if (memory.tendencies.riskAppetite >= 62 && a.riskLevel === 'High') return -1;
    if (memory.tendencies.reliability >= 65 && a.riskLevel === 'Low') return -1;
    return 0;
  });

  return {
    minute: ctx.minute,
    phase,
    situationType,
    pitchZone,
    pressureLevel,
    availableSpace,
    title,
    situation,
    turnPrompt: `Your Turn (${userName}, ${pos}) — Select an action and confirm before play resumes.`,
    scoreline,
    choices: ordered.slice(0, 4),
  };
}

export interface ContextualPromptChoice {
  id: string;
  label: string;
  detail: string;
  toneOrStyle: DecisionMemoryEntry['toneOrStyle'];
}

export function getContextualTrainingPrompt(player: UserPlayer): {
  prompt: string;
  choices: ContextualPromptChoice[];
} {
  if (player.injury) {
    return {
      prompt: `Medical Staff Update: Recovering from ${player.injury.name} (${player.injury.daysRemaining}d left). Choose how to approach today's rehab.`,
      choices: [
        { id: 'tr_rehab_patient', label: 'Follow strict physio recovery plan', detail: 'Prioritizes full healing and lowers setback risk.', toneOrStyle: 'Professional' },
        { id: 'tr_rehab_video', label: 'Combine light rehab with tactical video study', detail: 'Builds tactical sharpness while resting muscles.', toneOrStyle: 'Team-first' },
      ],
    };
  }
  if (player.fatigue >= 68) {
    return {
      prompt: `Fitness Coach Alert: Fatigue is elevated (${player.fatigue}/100). Manage workload before matchday.`,
      choices: [
        { id: 'tr_manage_light', label: 'Switch to low-impact technical & recovery work', detail: 'Protects matchday energy and lowers injury risk.', toneOrStyle: 'Safe' },
        { id: 'tr_push_through', label: 'Push through full squad intensity to impress manager', detail: 'Shows grit (+Coach Trust) at higher fatigue cost.', toneOrStyle: 'Ambitious' },
      ],
    };
  }
  if (player.coachTrust < 50) {
    return {
      prompt: 'Assistant Coach Observation: You are pushing for greater selection trust in the squad.',
      choices: [
        { id: 'tr_stay_late', label: 'Stay late for position-specific drills', detail: 'Boosts Coach Trust & relevant signature move groundwork.', toneOrStyle: 'Professional' },
        { id: 'tr_team_rondo', label: 'Join extra small-sided possession rounds', detail: 'Improves Team Trust & passing sharpness.', toneOrStyle: 'Team-first' },
      ],
    };
  }
  return {
    prompt: `Training Ground Focus: High readiness (${player.energy}% energy). Tailor today's coach response.`,
    choices: [
      { id: 'tr_sharpen_weakness', label: 'Ask coach to target a technical weakness', detail: 'Balanced improvement across fundamentals.', toneOrStyle: 'Professional' },
      { id: 'tr_flair_lab', label: 'Practice signature flair & high-tempo execution', detail: 'Accelerates progress toward signature abilities.', toneOrStyle: 'Creative' },
    ],
  };
}

export function getContextualManagerTopics(player: UserPlayer, club: Club): {
  topic: string;
  label: string;
  detail: string;
  toneOrStyle: DecisionMemoryEntry['toneOrStyle'];
}[] {
  const topics: {
    topic: string;
    label: string;
    detail: string;
    toneOrStyle: DecisionMemoryEntry['toneOrStyle'];
  }[] = [
    {
      topic: 'Training',
      label: 'Request personalized development feedback',
      detail: `Ask ${club.manager.name} what attributes to prioritize in ${club.manager.formation}.`,
      toneOrStyle: 'Professional',
    },
    {
      topic: 'Tactical Role',
      label: 'Clarify tactical expectations',
      detail: `Discuss how to execute ${club.manager.tacticalStyle} duties effectively.`,
      toneOrStyle: 'Team-first',
    },
  ];

  if (player.coachTrust < 55 || player.squadRole === 'Substitute' || player.squadRole === 'Fringe Player') {
    topics.push({
      topic: 'Playing Time',
      label: 'Make your case for more minutes',
      detail: 'Demonstrate readiness based on recent form and training effort.',
      toneOrStyle: 'Ambitious',
    });
  } else {
    topics.push({
      topic: 'Playing Time',
      label: 'Discuss leadership & squad responsibility',
      detail: 'Ask how you can carry more influence inside the matchday XI.',
      toneOrStyle: 'Team-first',
    });
  }

  if (player.age <= 22 && player.squadTier !== 'First Team') {
    topics.push({
      topic: 'Loan',
      label: 'Discuss senior loan pathway',
      detail: 'Explore temporary senior minutes if first-team space is blocked.',
      toneOrStyle: 'Balanced',
    });
  } else if (player.form < 56 && player.stats.currentSeasonClub.appearances > 0) {
    topics.push({
      topic: 'Criticism',
      label: 'Respond constructively to form dip',
      detail: 'Take ownership of recent performances and commit to bouncing back.',
      toneOrStyle: 'Professional',
    });
  }

  return topics;
}

export function buildMatchDecisionNote(
  memory: DecisionMemoryState,
  recentMatch: MatchSummary | undefined
): string | null {
  if (!recentMatch?.userPerformance) return null;
  const { riskAppetite, creativity, reliability } = memory.tendencies;
  if (creativity >= 68) return 'Coaches note your increasingly creative, line-breaking decision making.';
  if (reliability >= 68) return 'Teammates trust your composed, reliable ball security under pressure.';
  if (riskAppetite >= 68) return 'Pundits highlight your bold, high-risk attacking instincts.';
  return null;
}
