import {
  AIPlayer,
  Club,
  Competition,
  Country,
  League,
  LeagueRankingEntry,
  LeagueStrengthBreakdown,
} from '../types/game';

function clampScore(v: number): number {
  return Math.max(8, Math.min(99.5, Number(v.toFixed(1))));
}

function normalizePlayerAbility(ovr: number): number {
  return Math.max(10, Math.min(100, (ovr - 34) * 1.62));
}

export function calculateLeagueStrengthBreakdown(
  league: League,
  country: Country | undefined,
  leagueClubs: Club[],
  playersByClub: Map<string, AIPlayer[]>,
  continentalBonusByClub: Map<string, number>
): LeagueStrengthBreakdown {
  if (leagueClubs.length === 0) {
    const base = Math.max(18, league.reputation);
    return {
      avgPlayerAbility: base,
      startingXIQuality: base,
      squadDepth: Math.max(12, base - 6),
      topClubStrength: base,
      competitiveBalance: 55,
      clubFinances: Math.max(15, base - 10),
      youthDevelopment: country ? country.youthRating * 0.85 : 50,
      continentalResults: Math.max(10, base - 8),
      recentPerformance: base,
      managerAndFacilities: base,
    };
  }

  let totalPlayerOvrSum = 0;
  let totalPlayerCount = 0;
  let xiAvgSum = 0;
  let depthAvgSum = 0;
  let financeSum = 0;
  let youthSum = 0;
  let facSum = 0;
  let contBonusSum = 0;
  const clubStrengths: number[] = [];

  for (const club of leagueClubs) {
    const squad = [...(playersByClub.get(club.id) || [])].sort((a, b) => b.ovr - a.ovr);
    for (const p of squad) {
      totalPlayerOvrSum += p.ovr;
      totalPlayerCount++;
    }
    const xi = squad.slice(0, 11);
    const xiAvg = xi.length > 0 ? xi.reduce((s, p) => s + p.ovr, 0) / xi.length : club.reputation;
    xiAvgSum += xiAvg;

    const bench = squad.slice(11, 18);
    const depthAvg = bench.length > 0 ? bench.reduce((s, p) => s + p.ovr, 0) / bench.length : Math.max(40, xiAvg - 8);
    depthAvgSum += depthAvg;

    const clubPower = xiAvg * 0.65 + club.reputation * 0.35;
    clubStrengths.push(clubPower);

    // Log-normalized finances + transfer budget scale
    const finScore = Math.max(15, Math.min(99, (Math.log10(Math.max(50000, club.finances + 100000)) - 4.7) * 23));
    financeSum += finScore;

    youthSum += Math.min(98, club.academyRating * 4.4 + (country ? country.youthRating * 0.12 : 6));
    facSum += Math.min(99, (club.facilities + club.coachingQuality) * 2.45);
    contBonusSum += continentalBonusByClub.get(club.id) || 0;
  }

  const n = leagueClubs.length;
  const rawAvgOvr = totalPlayerCount > 0 ? totalPlayerOvrSum / totalPlayerCount : league.reputation;
  const avgPlayerAbility = normalizePlayerAbility(rawAvgOvr);
  const startingXIQuality = normalizePlayerAbility(xiAvgSum / n);
  const squadDepth = normalizePlayerAbility(depthAvgSum / n);

  const sortedClubStr = [...clubStrengths].sort((a, b) => b - a);
  const topClubsSlice = sortedClubStr.slice(0, Math.min(3, n));
  const topClubStrength = normalizePlayerAbility(
    topClubsSlice.reduce((s, v) => s + v, 0) / topClubsSlice.length
  );

  // Competitive balance: measure spread among clubs
  const meanStr = clubStrengths.reduce((s, v) => s + v, 0) / n;
  const variance = clubStrengths.reduce((s, v) => s + Math.pow(v - meanStr, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  const competitiveBalance = Math.max(30, Math.min(95, 86 - stdDev * 1.9));

  // Recent standings performance factor (rewards active, competitive seasons & high goal rates)
  let playedCount = 0;
  let pointsSpread = 0;
  if (league.standings.length > 0) {
    const pts = league.standings.map((r) => r.points);
    const maxPts = Math.max(...pts);
    const minPts = Math.min(...pts);
    playedCount = league.standings.reduce((s, r) => s + r.played, 0) / league.standings.length;
    pointsSpread = maxPts > 0 ? Math.max(0, 18 - (maxPts - minPts) * 0.25) : 6;
  }
  const recentPerformance = Math.max(
    18,
    Math.min(98, league.reputation * 0.78 + Math.min(12, playedCount * 0.35) + pointsSpread)
  );

  const continentalResults = Math.max(
    12,
    Math.min(99, league.reputation * 0.74 + Math.min(26, contBonusSum * 1.8))
  );

  return {
    avgPlayerAbility: clampScore(avgPlayerAbility),
    startingXIQuality: clampScore(startingXIQuality),
    squadDepth: clampScore(squadDepth),
    topClubStrength: clampScore(topClubStrength),
    competitiveBalance: clampScore(competitiveBalance),
    clubFinances: clampScore(financeSum / n),
    youthDevelopment: clampScore(youthSum / n),
    continentalResults: clampScore(continentalResults),
    recentPerformance: clampScore(recentPerformance),
    managerAndFacilities: clampScore(facSum / n),
  };
}

export function computeLeagueStrengthScore(breakdown: LeagueStrengthBreakdown, isYouth: boolean): number {
  const weighted =
    breakdown.startingXIQuality * 0.18 +
    breakdown.avgPlayerAbility * 0.15 +
    breakdown.topClubStrength * 0.15 +
    breakdown.continentalResults * 0.14 +
    breakdown.clubFinances * 0.10 +
    breakdown.managerAndFacilities * 0.08 +
    breakdown.squadDepth * 0.07 +
    breakdown.recentPerformance * 0.06 +
    breakdown.youthDevelopment * 0.04 +
    breakdown.competitiveBalance * 0.03;

  const adjusted = isYouth ? weighted * 0.52 : weighted;
  return Math.max(10, Math.min(99.5, Number(adjusted.toFixed(1))));
}

export function computeAllLeagueRankings(
  leagues: League[],
  countries: Country[],
  clubs: Club[],
  aiPlayers: AIPlayer[],
  competitions: Competition[],
  previousRankings: LeagueRankingEntry[] = []
): LeagueRankingEntry[] {
  const countriesById = new Map(countries.map((c) => [c.id, c]));
  const clubsByLeague = new Map<string, Club[]>();
  for (const club of clubs) {
    const arr = clubsByLeague.get(club.leagueId);
    if (arr) arr.push(club);
    else clubsByLeague.set(club.leagueId, [club]);
  }

  const playersByClub = new Map<string, AIPlayer[]>();
  for (const p of aiPlayers) {
    const arr = playersByClub.get(p.clubId);
    if (arr) arr.push(p);
    else playersByClub.set(p.clubId, [p]);
  }

  // Track continental tournament performance per club
  const continentalBonusByClub = new Map<string, number>();
  for (const comp of competitions) {
    if (comp.type !== 'Continental' && comp.type !== 'Youth Continental') continue;
    comp.rounds.forEach((round, roundIdx) => {
      for (const tie of round.ties) {
        if (!tie.played) continue;
        if (tie.winnerClubId) {
          continentalBonusByClub.set(
            tie.winnerClubId,
            (continentalBonusByClub.get(tie.winnerClubId) || 0) + (roundIdx + 1) * 1.4
          );
        }
      }
    });
    if (comp.winnerClubId) {
      continentalBonusByClub.set(
        comp.winnerClubId,
        (continentalBonusByClub.get(comp.winnerClubId) || 0) + 6
      );
    }
  }

  const prevById = new Map(previousRankings.map((r) => [r.leagueId, r]));

  const unsorted: LeagueRankingEntry[] = leagues.map((league) => {
    const country = countriesById.get(league.countryId);
    const leagueClubs = clubsByLeague.get(league.id) || [];
    const breakdown = calculateLeagueStrengthBreakdown(
      league,
      country,
      leagueClubs,
      playersByClub,
      continentalBonusByClub
    );
    const strengthScore = computeLeagueStrengthScore(breakdown, league.isYouth);
    const prev = prevById.get(league.id);

    return {
      leagueId: league.id,
      leagueName: league.name,
      countryId: league.countryId,
      countryName: country?.name || 'International',
      countryFlag: country?.flag || '🌍',
      confederation: country?.confederation || 'UEFA',
      tier: league.tier,
      isYouth: league.isYouth,
      rank: 0,
      previousRank: prev?.rank || 0,
      movement: 0,
      strengthScore,
      previousScore: prev?.strengthScore ?? strengthScore,
      breakdown,
    };
  });

  unsorted.sort((a, b) => {
    if (a.isYouth !== b.isYouth) return a.isYouth ? 1 : -1;
    if (b.strengthScore !== a.strengthScore) return b.strengthScore - a.strengthScore;
    return a.tier - b.tier;
  });

  return unsorted.map((entry, idx) => {
    const rank = idx + 1;
    const prevRank = entry.previousRank > 0 ? entry.previousRank : rank;
    return {
      ...entry,
      rank,
      previousRank: prevRank,
      movement: prevRank - rank,
    };
  });
}

export function getLeagueStrengthInfo(
  rankings: LeagueRankingEntry[] | undefined,
  leagueId: string | undefined
): { rank: number; strengthScore: number; movement: number; previousRank: number } | null {
  if (!rankings || !leagueId) return null;
  const found = rankings.find((r) => r.leagueId === leagueId);
  if (!found) return null;
  return {
    rank: found.rank,
    strengthScore: found.strengthScore,
    movement: found.movement,
    previousRank: found.previousRank,
  };
}
