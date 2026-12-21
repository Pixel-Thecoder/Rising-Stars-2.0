import {
  AIPlayer,
  Club,
  Competition,
  Fixture,
  League,
  StandingRow,
  UserPlayer,
} from '../types/game';
import { createRng, pick } from '../data/worldDatabase';

export interface LeagueLeaderEntry {
  id: string;
  name: string;
  clubId: string;
  clubShortName: string;
  value: number;
  appearances: number;
  isUser: boolean;
}

export function getAILeagueSeasonStats(ai: AIPlayer): {
  appearances: number;
  goals: number;
  assists: number;
} {
  return {
    appearances: Math.max(0, ai.seasonStats.appearances - (ai.seasonStats.cupAppearances || 0)),
    goals: Math.max(0, ai.seasonStats.goals - (ai.seasonStats.cupGoals || 0)),
    assists: Math.max(0, ai.seasonStats.assists - (ai.seasonStats.cupAssists || 0)),
  };
}

export function getUserLeagueSeasonStats(userPlayer: UserPlayer): {
  appearances: number;
  goals: number;
  assists: number;
} {
  const club = userPlayer.stats.currentSeasonClub;
  const cup = userPlayer.stats.currentSeasonCup;
  return {
    appearances: Math.max(0, club.appearances - (cup?.appearances || 0)),
    goals: Math.max(0, club.goals - (cup?.goals || 0)),
    assists: Math.max(0, club.assists - (cup?.assists || 0)),
  };
}

export function computeLeagueLeaders(
  league: League,
  clubsById: Map<string, Club>,
  aiPlayers: AIPlayer[],
  userPlayer?: UserPlayer,
  options?: {
    userYouthLeagueId?: string;
    userYouthClubId?: string;
    limit?: number;
  }
): {
  topScorers: LeagueLeaderEntry[];
  topAssisters: LeagueLeaderEntry[];
  userScorerRank: number | null;
  userAssistRank: number | null;
  userScorerEntry: LeagueLeaderEntry | null;
  userAssistEntry: LeagueLeaderEntry | null;
} {
  const limit = options?.limit ?? 10;
  const leaguePlayers = aiPlayers.filter((p) => clubsById.get(p.clubId)?.leagueId === league.id);

  const scorerEntries: LeagueLeaderEntry[] = leaguePlayers.map((p) => {
    const lgStats = getAILeagueSeasonStats(p);
    return {
      id: p.id,
      name: p.name,
      clubId: p.clubId,
      clubShortName: clubsById.get(p.clubId)?.shortName || 'CLB',
      value: lgStats.goals,
      appearances: lgStats.appearances,
      isUser: false,
    };
  });

  const assistEntries: LeagueLeaderEntry[] = leaguePlayers.map((p) => {
    const lgStats = getAILeagueSeasonStats(p);
    return {
      id: p.id,
      name: p.name,
      clubId: p.clubId,
      clubShortName: clubsById.get(p.clubId)?.shortName || 'CLB',
      value: lgStats.assists,
      appearances: lgStats.appearances,
      isUser: false,
    };
  });

  let userScorerEntry: LeagueLeaderEntry | null = null;
  let userAssistEntry: LeagueLeaderEntry | null = null;

  if (userPlayer) {
    const userClub = clubsById.get(userPlayer.clubId);
    const isYouthTier = userPlayer.squadTier !== 'First Team' && userPlayer.squadTier !== 'Reserve';
    const hasYouthLeague = Boolean(options?.userYouthLeagueId);
    const userMatchesThisLeague =
      isYouthTier && hasYouthLeague
        ? league.id === options!.userYouthLeagueId
        : Boolean(userClub && !league.isYouth && userClub.leagueId === league.id);

    if (userMatchesThisLeague) {
      const stats = getUserLeagueSeasonStats(userPlayer);
      const clubShort =
        isYouthTier && hasYouthLeague
          ? `${userClub?.shortName || 'CLB'} ${userPlayer.squadTier}`
          : userClub?.shortName || 'CLB';
      const entryClubId =
        isYouthTier && hasYouthLeague && options?.userYouthClubId ? options.userYouthClubId : userPlayer.clubId;
      userScorerEntry = {
        id: userPlayer.id,
        name: `${userPlayer.firstName} ${userPlayer.surname}`,
        clubId: entryClubId,
        clubShortName: clubShort,
        value: stats.goals,
        appearances: stats.appearances,
        isUser: true,
      };
      userAssistEntry = {
        id: userPlayer.id,
        name: `${userPlayer.firstName} ${userPlayer.surname}`,
        clubId: entryClubId,
        clubShortName: clubShort,
        value: stats.assists,
        appearances: stats.appearances,
        isUser: true,
      };
      scorerEntries.push(userScorerEntry);
      assistEntries.push(userAssistEntry);
    }
  }

  const sortEntries = (list: LeagueLeaderEntry[]) =>
    list.sort((a, b) => {
      if (b.value !== a.value) return b.value - a.value;
      if (a.value > 0 && a.appearances !== b.appearances) return a.appearances - b.appearances;
      if (a.value === 0 && b.appearances !== a.appearances) return b.appearances - a.appearances;
      if (a.isUser !== b.isUser) return a.isUser ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  sortEntries(scorerEntries);
  sortEntries(assistEntries);

  const userScorerIdx = scorerEntries.findIndex((e) => e.isUser);
  const userAssistIdx = assistEntries.findIndex((e) => e.isUser);

  return {
    topScorers: scorerEntries.slice(0, limit),
    topAssisters: assistEntries.slice(0, limit),
    userScorerRank: userScorerIdx >= 0 ? userScorerIdx + 1 : null,
    userAssistRank: userAssistIdx >= 0 ? userAssistIdx + 1 : null,
    userScorerEntry,
    userAssistEntry,
  };
}

export function sortLeagueStandings(standings: StandingRow[]): StandingRow[] {
  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.clubId.localeCompare(b.clubId);
  });
}

export function applyMatchResultToStandings(
  league: League,
  homeClubId: string,
  awayClubId: string,
  homeGoals: number,
  awayGoals: number
): void {
  const homeRow = league.standings.find((s) => s.clubId === homeClubId);
  const awayRow = league.standings.find((s) => s.clubId === awayClubId);
  if (!homeRow || !awayRow) return;

  homeRow.played += 1;
  awayRow.played += 1;
  homeRow.gf += homeGoals;
  homeRow.ga += awayGoals;
  awayRow.gf += awayGoals;
  awayRow.ga += homeGoals;
  homeRow.gd = homeRow.gf - homeRow.ga;
  awayRow.gd = awayRow.gf - awayRow.ga;

  if (homeGoals > awayGoals) {
    homeRow.won += 1;
    homeRow.points += 3;
    awayRow.lost += 1;
    homeRow.form = [...homeRow.form.slice(-4), 'W'];
    awayRow.form = [...awayRow.form.slice(-4), 'L'];
  } else if (awayGoals > homeGoals) {
    awayRow.won += 1;
    awayRow.points += 3;
    homeRow.lost += 1;
    homeRow.form = [...homeRow.form.slice(-4), 'L'];
    awayRow.form = [...awayRow.form.slice(-4), 'W'];
  } else {
    homeRow.drawn += 1;
    awayRow.drawn += 1;
    homeRow.points += 1;
    awayRow.points += 1;
    homeRow.form = [...homeRow.form.slice(-4), 'D'];
    awayRow.form = [...awayRow.form.slice(-4), 'D'];
  }

  league.standings = sortLeagueStandings(league.standings);
}

export function simulateBackgroundFixture(
  fixture: Fixture,
  homeClub: Club,
  awayClub: Club,
  aiPlayersByClub: Map<string, AIPlayer[]>,
  rng: () => number
): { homeGoals: number; awayGoals: number } {
  const diff = (homeClub.reputation + 2 - awayClub.reputation) / 24;
  const homeExpected = Math.max(0.45, Math.min(3.1, 1.35 + diff * 0.75));
  const awayExpected = Math.max(0.4, Math.min(2.8, 1.15 - diff * 0.65));

  const sampleGoals = (lambda: number) => {
    const l = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= rng();
    } while (p > l && k < 7);
    return k - 1;
  };

  const homeGoals = sampleGoals(homeExpected);
  const awayGoals = sampleGoals(awayExpected);

  const isLeagueFixture =
    fixture.competitionType === 'League' || fixture.competitionType === 'Youth League';

  const pickWeightedAI = (pool: AIPlayer[], getWeight: (p: AIPlayer) => number): AIPlayer => {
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
  };

  const getAIScorerWeight = (ai: AIPlayer, preferDefenders: boolean): number => {
    const formBoost = 1 + (ai.form - 60) * 0.008;
    const skillFactor = Math.pow(Math.max(1, ai.ovr - 40) / 24, preferDefenders ? 1.6 : 2.15);
    if (preferDefenders) {
      const defW: Record<string, number> = {
        CB: 2.3,
        LB: 1.9,
        RB: 1.9,
        LWB: 2.0,
        RWB: 2.0,
        CDM: 1.5,
        CM: 1.2,
      };
      return (defW[ai.position] ?? 0.3) * skillFactor * formBoost;
    }
    const attW: Record<string, number> = {
      ST: 4.8,
      CF: 3.8,
      LW: 2.7,
      RW: 2.7,
      CAM: 1.65,
      LM: 1.25,
      RM: 1.25,
      CM: 0.75,
      CDM: 0.35,
      LB: 0.35,
      RB: 0.35,
      LWB: 0.55,
      RWB: 0.55,
      CB: 0.25,
      GK: 0.01,
    };
    return (attW[ai.position] ?? 0.6) * skillFactor * formBoost;
  };

  const getAIAssisterWeight = (ai: AIPlayer): number => {
    const formBoost = 1 + (ai.form - 60) * 0.008;
    const skillFactor = Math.pow(Math.max(1, ai.ovr - 40) / 24, 2.0);
    const creW: Record<string, number> = {
      CAM: 4.2,
      LW: 2.8,
      RW: 2.8,
      CM: 2.7,
      LM: 2.3,
      RM: 2.3,
      LWB: 1.7,
      RWB: 1.7,
      CF: 1.5,
      LB: 1.35,
      RB: 1.35,
      CDM: 1.0,
      ST: 0.85,
      CB: 0.25,
      GK: 0.02,
    };
    return (creW[ai.position] ?? 0.8) * skillFactor * formBoost;
  };

  // Attribute goals, assists, appearances, clean sheets to strongest starting XI AI squad players
  const creditSquad = (clubId: string, goalsScored: number, goalsConceded: number) => {
    const squad = aiPlayersByClub.get(clubId) || [];
    if (squad.length === 0) return;

    const available = squad.filter((p) => p.injuredDays === 0);
    const pool = available.length >= 11 ? available : squad;
    const gk =
      [...pool].filter((p) => p.position === 'GK').sort((a, b) => b.ovr - a.ovr)[0] ||
      squad.find((p) => p.position === 'GK');
    const outfieldPool = pool.filter((p) => p.position !== 'GK');
    const outfieldSorted = (
      outfieldPool.length >= (gk ? 10 : 11)
        ? outfieldPool
        : pool.filter((p) => p.id !== gk?.id)
    ).sort((a, b) => b.ovr - a.ovr);
    const matchXI: AIPlayer[] = [
      ...(gk ? [gk] : []),
      ...outfieldSorted.slice(0, gk ? 10 : 11),
    ];

    for (const starter of matchXI) {
      starter.seasonStats.appearances += 1;
      starter.careerStats.appearances += 1;
      if (!isLeagueFixture) {
        starter.seasonStats.cupAppearances = (starter.seasonStats.cupAppearances || 0) + 1;
      }
    }
    if (gk && goalsConceded === 0) {
      gk.seasonStats.cleanSheets += 1;
    }

    const outfieldXI = matchXI.filter((p) => p.position !== 'GK');
    const activeOutfield = outfieldXI.length > 0 ? outfieldXI : matchXI;
    for (let g = 0; g < goalsScored; g++) {
      const preferDefenders = rng() < 0.14;
      const scorer = pickWeightedAI(activeOutfield, (p) => getAIScorerWeight(p, preferDefenders));
      scorer.seasonStats.goals += 1;
      scorer.careerStats.goals += 1;
      if (!isLeagueFixture) {
        scorer.seasonStats.cupGoals = (scorer.seasonStats.cupGoals || 0) + 1;
      }
      if (rng() < 0.82) {
        const assisterPool = activeOutfield.filter((p) => p.id !== scorer.id);
        const assister =
          assisterPool.length > 0
            ? pickWeightedAI(assisterPool, getAIAssisterWeight)
            : scorer;
        if (assister.id !== scorer.id) {
          assister.seasonStats.assists += 1;
          assister.careerStats.assists += 1;
          if (!isLeagueFixture) {
            assister.seasonStats.cupAssists = (assister.seasonStats.cupAssists || 0) + 1;
          }
        }
      }
    }
  };

  creditSquad(homeClub.id, homeGoals, awayGoals);
  creditSquad(awayClub.id, awayGoals, homeGoals);

  fixture.played = true;
  return { homeGoals, awayGoals };
}

export function simulateAllWorldFixturesUpToDate(
  leagues: League[],
  clubsById: Map<string, Club>,
  aiPlayers: AIPlayer[],
  userClubId: string,
  targetDate: string,
  seed: number,
  skipFixtureId?: string
): void {
  const rng = createRng(seed);
  const aiByClub = new Map<string, AIPlayer[]>();
  for (const p of aiPlayers) {
    const arr = aiByClub.get(p.clubId);
    if (arr) arr.push(p);
    else aiByClub.set(p.clubId, [p]);
  }

  for (const league of leagues) {
    for (const fix of league.fixtures) {
      if (fix.played || fix.date > targetDate) continue;
      // Preserve only the specific upcoming match currently scheduled for the user to play on Matchday
      if (skipFixtureId && fix.id === skipFixtureId) {
        continue;
      }
      const h = clubsById.get(fix.homeClubId);
      const a = clubsById.get(fix.awayClubId);
      if (!h || !a) continue;
      const { homeGoals, awayGoals } = simulateBackgroundFixture(fix, h, a, aiByClub, rng);
      applyMatchResultToStandings(league, h.id, a.id, homeGoals, awayGoals);
      fix.result = {
        fixtureId: fix.id,
        competitionName: league.name,
        competitionType: fix.competitionType,
        date: fix.date,
        homeId: h.id,
        awayId: a.id,
        homeName: h.name,
        awayName: a.name,
        homeGoals,
        awayGoals,
        wentToExtraTime: false,
        wentToPenalties: false,
        winnerId: homeGoals > awayGoals ? h.id : awayGoals > homeGoals ? a.id : undefined,
        homeStats: { possession: 50, shots: 10, shotsOnTarget: 4, passesCompleted: 340, passesAttempted: 420, tackles: 14, interceptions: 10, saves: 3, fouls: 10, corners: 4, yellowCards: 1, redCards: 0 },
        awayStats: { possession: 50, shots: 9, shotsOnTarget: 3, passesCompleted: 320, passesAttempted: 400, tackles: 13, interceptions: 9, saves: 3, fouls: 11, corners: 3, yellowCards: 2, redCards: 0 },
        events: [],
      };
    }

    const playedCount = league.fixtures.filter((f) => f.played).length;
    const perMatchday = Math.max(1, Math.floor(league.clubIds.length / 2));
    league.currentMatchday = Math.min(league.totalMatchdays, Math.floor(playedCount / perMatchday) + 1);
  }
}

export function getActiveRoundUnlockDate(comp: Competition): string | null {
  const round = comp.rounds[comp.currentRoundIndex];
  if (!round) return null;
  const unplayedDates = round.ties
    .filter((t) => !t.played && Boolean(t.date))
    .map((t) => t.date)
    .sort();
  return unplayedDates.length > 0 ? unplayedDates[unplayedDates.length - 1] : null;
}

export function canSimulateCupRound(
  comp: Competition,
  currentDate: string
): { allowed: boolean; unlockDate: string | null } {
  const unlockDate = getActiveRoundUnlockDate(comp);
  if (!unlockDate) return { allowed: false, unlockDate: null };
  return { allowed: currentDate >= unlockDate, unlockDate };
}

export function advanceCupRound(
  comp: Competition,
  clubsById: Map<string, Club>,
  aiPlayers: AIPlayer[],
  userClubId: string,
  currentDate: string,
  seed: number,
  forceSimulateRound = false
): string | null {
  const rng = createRng(seed);
  const round = comp.rounds[comp.currentRoundIndex];
  if (!round) return null;

  if (forceSimulateRound && !canSimulateCupRound(comp, currentDate).allowed) {
    return null;
  }

  const aiByClub = new Map<string, AIPlayer[]>();
  for (const p of aiPlayers) {
    const arr = aiByClub.get(p.clubId);
    if (arr) arr.push(p);
    else aiByClub.set(p.clubId, [p]);
  }

  const competitionType: Fixture['competitionType'] =
    comp.type === 'Continental' || comp.type === 'Youth Continental' ? 'Continental' : 'Domestic Cup';

  for (const tie of round.ties) {
    if (tie.played) continue;
    if (tie.date > currentDate) continue;
    // Let user play their own cup tie unless they explicitly simulate the full round
    if (!forceSimulateRound && (tie.homeClubId === userClubId || tie.awayClubId === userClubId)) continue;
    const h = clubsById.get(tie.homeClubId);
    const a = clubsById.get(tie.awayClubId);
    if (!h || !a) continue;

    const fakeFix: Fixture = {
      id: tie.id,
      competitionId: comp.id,
      competitionName: comp.name,
      competitionType,
      date: tie.date,
      homeClubId: h.id,
      awayClubId: a.id,
      homeName: h.name,
      awayName: a.name,
      isKnockout: true,
      played: false,
    };
    const { homeGoals, awayGoals } = simulateBackgroundFixture(fakeFix, h, a, aiByClub, rng);
    tie.homeGoals = homeGoals;
    tie.awayGoals = awayGoals;
    tie.played = true;
    if (homeGoals > awayGoals) {
      tie.winnerClubId = h.id;
      tie.decidedBy = 'Regular';
    } else if (awayGoals > homeGoals) {
      tie.winnerClubId = a.id;
      tie.decidedBy = 'Regular';
    } else {
      const hPen = 4 + (rng() < 0.5 ? 1 : 0);
      const aPen = hPen === 5 ? 4 : 5;
      tie.winnerClubId = hPen > aPen ? h.id : a.id;
      tie.decidedBy = 'Penalties';
      tie.penaltyScore = `${hPen}-${aPen}`;
    }
  }

  const allPlayed = round.ties.length > 0 && round.ties.every((t) => t.played);
  if (!allPlayed) return null;

  const winners = round.ties.map((t) => t.winnerClubId!).filter(Boolean);
  if (winners.length === 1) {
    comp.winnerClubId = winners[0];
    const champ = clubsById.get(winners[0]);
    if (champ) {
      champ.trophies.push(`${comp.name}`);
      return `${champ.name} win the ${comp.name}!`;
    }
    return null;
  }

  const nextIdx = comp.currentRoundIndex + 1;
  if (nextIdx < comp.rounds.length && comp.rounds[nextIdx].ties.length === 0) {
    const baseTime = new Date((round.ties[0]?.date || currentDate) + 'T00:00:00Z').getTime();
    const nextDate = new Date(baseTime + 35 * 86400000).toISOString().slice(0, 10);
    for (let i = 0; i < winners.length; i += 2) {
      if (!winners[i] || !winners[i + 1]) continue;
      comp.rounds[nextIdx].ties.push({
        id: `tie_${comp.id}_r${nextIdx}_${i / 2}`,
        homeClubId: winners[i],
        awayClubId: winners[i + 1],
        date: nextDate,
        played: false,
      });
    }
    comp.currentRoundIndex = nextIdx;
  }
  return null;
}
