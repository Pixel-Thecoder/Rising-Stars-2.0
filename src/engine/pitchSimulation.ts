import { MatchEvent, Position, UserPlayer } from '../types/game';
import { LineupPlayer, LiveMatchSession } from './matchEngine';

export interface PitchPlayerSpot {
  id: string;
  name: string;
  shortLabel: string;
  position: Position;
  side: 'home' | 'away';
  isUser: boolean;
  isActiveActor: boolean;
  isAssistActor: boolean;
  isKeeper: boolean;
  isSentOff: boolean;
  x: number; // 0..100 (Home attacks -> right 100, Away attacks <- left 0)
  y: number; // 0..100 (Top 0 to Bottom 100)
}

export type PitchEventKind =
  | 'kickoff'
  | 'build_up'
  | 'pass'
  | 'dribble'
  | 'shot'
  | 'save'
  | 'goal'
  | 'free_kick'
  | 'penalty'
  | 'tackle'
  | 'card';

export interface PitchBallTrail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'pass' | 'shot' | 'goal' | 'set_piece';
}

export interface PitchBallState {
  x: number;
  y: number;
  carrierName: string;
  zoneLabel: string;
  eventKind: PitchEventKind;
  trail?: PitchBallTrail;
}

export interface PitchKitPalette {
  homeFill: string;
  homeStroke: string;
  awayFill: string;
  awayStroke: string;
}

export interface LivePitchFrame {
  spots: PitchPlayerSpot[];
  ball: PitchBallState;
  palette: PitchKitPalette;
}

interface HexRgb {
  r: number;
  g: number;
  b: number;
}

function parseHexColor(hex: string | undefined): HexRgb | null {
  if (!hex) return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function colorDistance(a: string, b: string): number {
  const ca = parseHexColor(a);
  const cb = parseHexColor(b);
  if (!ca || !cb) return 999;
  const dr = ca.r - cb.r;
  const dg = ca.g - cb.g;
  const db = ca.b - cb.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function relativeLuminance(hex: string): number {
  const c = parseHexColor(hex);
  if (!c) return 0.5;
  return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
}

export function resolvePitchKitPalette(
  homePrimary?: string,
  homeSecondary?: string,
  awayPrimary?: string,
  awaySecondary?: string
): PitchKitPalette {
  const homeFill = homePrimary || '#2563EB';
  const homeStroke =
    homeSecondary && colorDistance(homeFill, homeSecondary) > 90
      ? homeSecondary
      : relativeLuminance(homeFill) > 0.68
        ? '#0F172A'
        : '#F8FAFC';

  let awayFill = awayPrimary || '#DC2626';
  // Ensure away kit never clashes with home kit or dark pitch turf (#0D4429)
  if (colorDistance(homeFill, awayFill) < 115) {
    if (awaySecondary && colorDistance(homeFill, awaySecondary) >= 115 && colorDistance('#0E4429', awaySecondary) >= 85) {
      awayFill = awaySecondary;
    } else {
      const candidates = ['#F59E0B', '#E11D48', '#38BDF8', '#F8FAFC', '#A855F7'];
      awayFill = candidates.find((c) => colorDistance(homeFill, c) >= 140) || '#F59E0B';
    }
  }
  if (colorDistance('#0E4429', awayFill) < 75) {
    awayFill = colorDistance(homeFill, '#F59E0B') >= 120 ? '#F59E0B' : '#F8FAFC';
  }

  const awayStroke =
    awaySecondary && colorDistance(awayFill, awaySecondary) > 90
      ? awaySecondary
      : relativeLuminance(awayFill) > 0.68
        ? '#0F172A'
        : '#F8FAFC';

  return { homeFill, homeStroke, awayFill, awayStroke };
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function baseAttackCoord(pos: Position): { x: number; y: number } {
  switch (pos) {
    case 'GK':
      return { x: 6.5, y: 50 };
    case 'LB':
      return { x: 24, y: 17 };
    case 'LWB':
      return { x: 32, y: 15 };
    case 'CB':
      return { x: 21, y: 50 };
    case 'RB':
      return { x: 24, y: 83 };
    case 'RWB':
      return { x: 32, y: 85 };
    case 'CDM':
      return { x: 36, y: 50 };
    case 'LM':
      return { x: 48, y: 18 };
    case 'CM':
      return { x: 46, y: 50 };
    case 'RM':
      return { x: 48, y: 82 };
    case 'CAM':
      return { x: 60, y: 50 };
    case 'LW':
      return { x: 68, y: 20 };
    case 'RW':
      return { x: 68, y: 80 };
    case 'CF':
      return { x: 74, y: 50 };
    case 'ST':
      return { x: 78, y: 50 };
    default:
      return { x: 50, y: 50 };
  }
}

function shortSurname(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '';
  const raw = parts[parts.length - 1];
  return raw.length > 9 ? `${raw.slice(0, 8)}.` : raw;
}

function layoutSideBaseSlots(
  lineup: LineupPlayer[],
  side: 'home' | 'away'
): Array<{ player: LineupPlayer; baseX: number; baseY: number }> {
  const countsByPos = new Map<Position, number>();
  for (const pl of lineup) {
    countsByPos.set(pl.position, (countsByPos.get(pl.position) || 0) + 1);
  }
  const seenByPos = new Map<Position, number>();

  return lineup.map((pl) => {
    const totalSame = countsByPos.get(pl.position) || 1;
    const idxSame = seenByPos.get(pl.position) || 0;
    seenByPos.set(pl.position, idxSame + 1);

    const anchor = baseAttackCoord(pl.position);
    let y = anchor.y;
    let x = anchor.x;

    if (totalSame > 1) {
      // Spread duplicate roles cleanly across lanes so players never stack on the same dot
      const spread = pl.position === 'CB' ? 20 : pl.position === 'ST' || pl.position === 'CF' ? 18 : 22;
      const centered = idxSame - (totalSame - 1) / 2;
      y = clamp(anchor.y + centered * spread, 12, 88);
      if (pl.position === 'CM' || pl.position === 'CDM') {
        x = clamp(anchor.x + (idxSame % 2 === 0 ? -2 : 2), 10, 88);
      }
    }

    // Mirror Away side so Home plays left-to-right and Away plays right-to-left
    const finalX = side === 'home' ? x : 100 - x;
    const finalY = side === 'home' ? y : 100 - y;
    return { player: pl, baseX: finalX, baseY: finalY };
  });
}

function classifyZoneLabel(x: number, y: number, sideWithBall: 'home' | 'away', homeName: string, awayName: string): string {
  const attackingX = sideWithBall === 'home' ? x : 100 - x;
  const teamShort = sideWithBall === 'home' ? homeName : awayName;
  const flank = y < 28 ? 'Left Flank' : y > 72 ? 'Right Flank' : 'Central';
  if (attackingX >= 84) return `${teamShort} · Penalty Box`;
  if (attackingX >= 64) return `${teamShort} · Final Third (${flank})`;
  if (attackingX >= 38) return `Midfield · ${flank}`;
  return `${teamShort} · Defensive Build-Up`;
}

function inferEventKind(lastEvent: MatchEvent | undefined, hasPendingMoment: boolean): PitchEventKind {
  if (hasPendingMoment) return 'dribble';
  if (!lastEvent) return 'kickoff';
  if (lastEvent.type === 'goal') return 'goal';
  if (lastEvent.type === 'penalty_awarded' || lastEvent.tag === 'Penalty') return 'penalty';
  if (lastEvent.type === 'free_kick' || lastEvent.tag === 'Free Kick') return 'free_kick';
  if (lastEvent.type === 'save') return 'save';
  if (lastEvent.type === 'yellow' || lastEvent.type === 'red') return 'card';
  if (lastEvent.type === 'chance') {
    const txt = lastEvent.text.toLowerCase();
    if (txt.includes('shoot') || txt.includes('strike') || txt.includes('volley') || txt.includes('header') || txt.includes('woodwork')) {
      return 'shot';
    }
    if (txt.includes('pass') || txt.includes('through') || txt.includes('cross')) return 'pass';
    return 'dribble';
  }
  if (lastEvent.type === 'sub' || lastEvent.type === 'stoppage_time' || lastEvent.type === 'extratime') {
    return 'build_up';
  }
  return 'tackle';
}

export function computeLivePitchFrame(
  session: LiveMatchSession,
  _userPlayer: UserPlayer,
  colors: {
    homePrimary?: string;
    homeSecondary?: string;
    awayPrimary?: string;
    awaySecondary?: string;
  },
  animPhase = 0
): LivePitchFrame {
  const palette = resolvePitchKitPalette(
    colors.homePrimary,
    colors.homeSecondary,
    colors.awayPrimary,
    colors.awaySecondary
  );

  const sentOffSet = new Set(session.sentOffActorIds || []);
  const homeSlots = layoutSideBaseSlots(session.homeLineup, 'home');
  const awaySlots = layoutSideBaseSlots(session.awayLineup, 'away');
  const allSlots = [
    ...homeSlots.map((s) => ({ ...s, side: 'home' as const })),
    ...awaySlots.map((s) => ({ ...s, side: 'away' as const })),
  ];

  const lastEvent = session.events[session.events.length - 1];
  const recentPassEvent = [...session.events].reverse().find((e) => e.actorId);
  const userSpotId = allSlots.find((s) => s.player.isUser)?.player.id;
  const activeActorId = session.pendingKeyMoment
    ? userSpotId
    : lastEvent?.actorId || recentPassEvent?.actorId;
  const assistActorId = session.pendingKeyMoment ? undefined : lastEvent?.assistId;

  const possessionSide: 'home' | 'away' =
    lastEvent?.team && (lastEvent.type === 'goal' || lastEvent.type === 'chance' || lastEvent.type === 'free_kick' || lastEvent.type === 'penalty_awarded')
      ? lastEvent.team
      : session.possessionSide;

  const eventKind = inferEventKind(lastEvent, Boolean(session.pendingKeyMoment));
  const atkDir = possessionSide === 'home' ? 1 : -1;

  // Determine tactical ball target & optional action vector
  let ballX = 50;
  let ballY = 50;
  let trail: PitchBallTrail | undefined;
  let carrierName = possessionSide === 'home' ? session.fixture.homeName : session.fixture.awayName;

  if (session.phase === 'pre-match' || session.phase === 'halftime') {
    ballX = 50;
    ballY = 50;
  } else if (session.pendingKeyMoment) {
    const moment = session.pendingKeyMoment;
    const uDir = session.userTeamSide === 'home' ? 1 : -1;
    const uSlot = allSlots.find((s) => s.player.isUser);
    const baseLaneY = uSlot ? uSlot.baseY : 50;
    const zoneKey = (moment.pitchZone || '').toLowerCase();
    const sitType = moment.situationType;

    if (zoneKey.includes('own') || zoneKey.includes('defensive') || zoneKey === 'defensive_box' || sitType === 'defend_counter' || sitType === 'goalkeeper_threat') {
      ballX = session.userTeamSide === 'home' ? 18 : 82;
      ballY = clamp(baseLaneY * 0.6 + 20, 26, 74);
    } else if (
      zoneKey === 'inside_box' ||
      zoneKey.includes('penalty box') ||
      zoneKey.includes('penalty spot') ||
      zoneKey.includes('six-yard') ||
      sitType === 'inside_box'
    ) {
      ballX = session.userTeamSide === 'home' ? 88 : 12;
      ballY = zoneKey.includes('penalty spot')
        ? 50
        : clamp(44 + Math.sin(animPhase * 0.7) * 6, 36, 64);
    } else if (zoneKey === 'set_piece' || zoneKey.includes('set piece') || sitType === 'set_piece') {
      ballX = session.userTeamSide === 'home' ? 81 : 19;
      ballY = baseLaneY < 50 ? 28 : 72;
      trail = {
        x1: ballX,
        y1: ballY,
        x2: session.userTeamSide === 'home' ? 94 : 6,
        y2: 49,
        kind: 'set_piece',
      };
    } else if (
      zoneKey === 'attack_space' ||
      zoneKey === 'final_third' ||
      zoneKey.includes('final third') ||
      zoneKey.includes('edge of') ||
      zoneKey.includes('wide flank') ||
      sitType === 'attack_space'
    ) {
      ballX = session.userTeamSide === 'home' ? 75 : 25;
      ballY = clamp(baseLaneY * 0.7 + 15, 22, 78);
    } else {
      ballX = 50 + uDir * 9;
      ballY = clamp(baseLaneY * 0.6 + 20, 25, 75);
    }
    carrierName = uSlot?.player.name || carrierName;
  } else {
    const actorSlot = allSlots.find((s) => s.player.id === activeActorId);
    const assistSlot = assistActorId ? allSlots.find((s) => s.player.id === assistActorId) : undefined;
    if (actorSlot) carrierName = actorSlot.player.name;

    const jitterX = Math.sin(animPhase * 1.15 + session.stepCounter * 0.8) * 3.8;
    const jitterY = Math.cos(animPhase * 0.95 + session.stepCounter * 0.6) * 5.2;

    if (eventKind === 'goal') {
      const targetGoalX = possessionSide === 'home' ? 98.5 : 1.5;
      const goalY = 48.5 + (stableHash(`${lastEvent?.minute}_${lastEvent?.actorId}`) - 0.5) * 4;
      ballX = targetGoalX;
      ballY = goalY;
      const originX = possessionSide === 'home' ? 84 : 16;
      const originY = actorSlot ? clamp(actorSlot.baseY * 0.55 + 22, 34, 66) : 50;
      trail = { x1: originX, y1: originY, x2: targetGoalX, y2: goalY, kind: 'goal' };
    } else if (eventKind === 'penalty') {
      ballX = possessionSide === 'home' ? 89 : 11;
      ballY = 50;
      trail = { x1: ballX, y1: 50, x2: possessionSide === 'home' ? 98 : 2, y2: 50, kind: 'set_piece' };
    } else if (eventKind === 'free_kick') {
      ballX = possessionSide === 'home' ? 78 : 22;
      ballY = actorSlot ? clamp(actorSlot.baseY * 0.6 + 20, 24, 76) : 42;
      trail = { x1: ballX, y1: ballY, x2: possessionSide === 'home' ? 97 : 3, y2: 49, kind: 'set_piece' };
    } else if (eventKind === 'save') {
      const actorIsGk = actorSlot?.player.position === 'GK';
      const targetDefendingSide: 'home' | 'away' = actorIsGk && actorSlot
        ? actorSlot.side
        : possessionSide === 'home'
          ? 'away'
          : 'home';
      const keeperX = targetDefendingSide === 'home' ? 4.5 : 95.5;
      const shotX = targetDefendingSide === 'home' ? 19 : 81;
      const shotY = actorSlot && !actorIsGk ? clamp(actorSlot.baseY * 0.6 + 20, 32, 68) : 50;
      ballX = keeperX;
      ballY = clamp(47 + jitterY * 0.4, 43, 57);
      trail = { x1: shotX, y1: shotY, x2: keeperX, y2: ballY, kind: 'shot' };
    } else if (eventKind === 'shot') {
      const shotFromX = possessionSide === 'home' ? 82 : 18;
      const shotFromY = actorSlot ? clamp(actorSlot.baseY * 0.6 + 20, 30, 70) : 50;
      ballX = possessionSide === 'home' ? 93 : 7;
      ballY = clamp(48 + jitterY * 0.5, 42, 58);
      trail = { x1: shotFromX, y1: shotFromY, x2: ballX, y2: ballY, kind: 'shot' };
    } else {
      // Open play / pass / tackle / dribble flows naturally across thirds
      const teamMomentum = session.possessionSide === 'home' ? 14 : -14;
      const actorBias = actorSlot ? (actorSlot.baseX - 50) * 0.45 : 0;
      ballX = clamp(50 + teamMomentum + actorBias + jitterX, 14, 86);
      ballY = clamp((actorSlot ? actorSlot.baseY : 50) + jitterY, 16, 84);
      if (assistSlot && actorSlot) {
        trail = {
          x1: clamp(assistSlot.baseX + teamMomentum * 0.5, 10, 90),
          y1: clamp(assistSlot.baseY, 12, 88),
          x2: ballX,
          y2: ballY,
          kind: 'pass',
        };
      }
    }
  }

  // Shift all 22 players dynamically in tactical blocks around the ball & phase
  const isNeutralPhase = session.phase === 'pre-match' || session.phase === 'halftime';
  const shiftFromBall = (ballX - 50) * 0.36;
  const ballLanePull = (ballY - 50) * 0.24;

  const rawSpots: PitchPlayerSpot[] = allSlots.map(({ player, baseX, baseY, side }) => {
    const isKeeper = player.position === 'GK';
    const isSentOff = sentOffSet.has(player.id);
    const isActiveActor = Boolean(activeActorId && player.id === activeActorId);
    const isAssistActor = Boolean(assistActorId && player.id === assistActorId);
    const hasPossession = side === possessionSide;
    const h = stableHash(player.id);

    if (isSentOff) {
      return {
        id: player.id,
        name: player.name,
        shortLabel: shortSurname(player.name),
        position: player.position,
        side,
        isUser: player.isUser,
        isActiveActor: false,
        isAssistActor: false,
        isKeeper,
        isSentOff: true,
        x: side === 'home' ? 44 : 56,
        y: 3.5,
      };
    }

    if (isNeutralPhase) {
      return {
        id: player.id,
        name: player.name,
        shortLabel: shortSurname(player.name),
        position: player.position,
        side,
        isUser: player.isUser,
        isActiveActor,
        isAssistActor,
        isKeeper,
        isSentOff: false,
        x: clamp(baseX, 4, 96),
        y: clamp(baseY, 8, 92),
      };
    }

    let px = baseX;
    let py = baseY;

    if (isKeeper) {
      // GK steps slightly toward edge of 6-yard / penalty area when team pushes up
      const homeKeeper = side === 'home';
      const sweeperPush = hasPossession ? 3.5 : 0.8;
      px = homeKeeper ? 4.5 + sweeperPush : 95.5 - sweeperPush;
      py = clamp(50 + (ballY - 50) * 0.16, 41, 59);
    } else {
      const sideAtkDir = side === 'home' ? 1 : -1;
      const possessionPush = hasPossession ? 9.5 * sideAtkDir : -7.5 * sideAtkDir;
      const widthFactor = hasPossession ? 1.08 : 0.86;
      const centeredY = 50 + (baseY - 50) * widthFactor;

      // Subtle continuous off-ball runs
      const phaseOffset = h * Math.PI * 2;
      const runAmplitudeX = player.position === 'CB' ? 2.4 : 4.2;
      const runAmplitudeY = 3.2;
      const organicX = Math.sin(animPhase * 1.1 + phaseOffset) * runAmplitudeX;
      const organicY = Math.cos(animPhase * 0.85 + phaseOffset * 1.3) * runAmplitudeY;

      px = baseX + shiftFromBall + possessionPush + organicX;
      py = centeredY + ballLanePull + organicY;

      // Key moment or event placement: put user / active ball carrier directly in the pocket
      if (session.pendingKeyMoment && player.isUser) {
        px = ballX - (session.userTeamSide === 'home' ? 1.6 : -1.6);
        py = ballY;
      } else if (isActiveActor && eventKind !== 'goal' && eventKind !== 'save') {
        px = ballX - atkDir * 1.5;
        py = ballY;
      } else if (isActiveActor && eventKind === 'goal') {
        px = possessionSide === 'home' ? 88 : 12;
        py = clamp(ballY + (h - 0.5) * 8, 34, 66);
      } else if (eventKind === 'penalty') {
        // Crowd teammates & defenders neatly along edge of the penalty arc (x=79 or 21)
        const boxLineX = possessionSide === 'home' ? 80 : 20;
        if (isActiveActor) {
          px = possessionSide === 'home' ? 86.5 : 13.5;
          py = 50;
        } else {
          px = clamp(boxLineX - atkDir * (2 + h * 7), 16, 84);
          py = clamp(24 + h * 52, 20, 80);
        }
      }
    }

    return {
      id: player.id,
      name: player.name,
      shortLabel: shortSurname(player.name),
      position: player.position,
      side,
      isUser: player.isUser,
      isActiveActor,
      isAssistActor,
      isKeeper,
      isSentOff: false,
      x: clamp(px, 4, 96),
      y: clamp(py, 7, 93),
    };
  });

  // Three-pass visual-space separation so all active spots (including around GKs) keep clean breathing room
  const activeIndices = rawSpots
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => !s.isSentOff);
  const X_UNITS = 11.0;
  const Y_UNITS = 2.25;
  for (let pass = 0; pass < 3; pass++) {
    for (let a = 0; a < activeIndices.length; a++) {
      for (let b = a + 1; b < activeIndices.length; b++) {
        const spA = rawSpots[activeIndices[a].i];
        const spB = rawSpots[activeIndices[b].i];
        const vx = (spB.x - spA.x) * X_UNITS;
        const vy = (spB.y - spA.y) * Y_UNITS;
        const vDist = Math.hypot(vx, vy);
        const minVisual = spA.isUser || spB.isUser ? 31 : 24;
        if (vDist < minVisual) {
          const angle = ((a * 7 + b * 13) % 8) * (Math.PI / 4);
          const nx = vDist > 1.2 ? vx / vDist : Math.cos(angle);
          const ny = vDist > 1.2 ? vy / vDist : Math.sin(angle);
          const deltaV = minVisual - vDist;
          const stepX = (nx * deltaV) / X_UNITS;
          const stepY = (ny * deltaV) / Y_UNITS;
          const aPinned = spA.isKeeper || spA.isUser || (spA.isActiveActor && !spB.isUser);
          const bPinned = spB.isKeeper || spB.isUser || (spB.isActiveActor && !spA.isUser);
          if (aPinned && !bPinned) {
            spB.x = clamp(spB.x + stepX, 6, 94);
            spB.y = clamp(spB.y + stepY, 10, 90);
          } else if (bPinned && !aPinned) {
            spA.x = clamp(spA.x - stepX, 6, 94);
            spA.y = clamp(spA.y - stepY, 10, 90);
          } else if (!aPinned || !bPinned) {
            spA.x = clamp(spA.x - stepX * 0.5, 6, 94);
            spA.y = clamp(spA.y - stepY * 0.5, 10, 90);
            spB.x = clamp(spB.x + stepX * 0.5, 6, 94);
            spB.y = clamp(spB.y + stepY * 0.5, 10, 90);
          }
        }
      }
    }
  }

  const zoneLabel = isNeutralPhase
    ? session.phase === 'halftime'
      ? 'Half-Time Break'
      : 'Kick-Off Ready'
    : classifyZoneLabel(ballX, ballY, possessionSide, session.fixture.homeName, session.fixture.awayName);

  return {
    spots: rawSpots,
    ball: {
      x: clamp(ballX, 1.5, 98.5),
      y: clamp(ballY, 5, 95),
      carrierName,
      zoneLabel,
      eventKind,
      trail,
    },
    palette,
  };
}
