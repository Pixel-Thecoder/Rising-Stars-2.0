import {
  Confederation,
  Country,
  WorldCupMatch,
  WorldCupTeamEntry,
  WorldCupTournament,
} from '../types/game';
import { createRng, pick } from '../data/worldDatabase';

const GROUP_LETTERS_48 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const GROUP_LETTERS_32 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

const WORLD_CUP_HOSTS: Record<number, string> = {
  2026: 'USA / Mexico / Canada',
  2030: 'Spain / Portugal / Morocco',
  2034: 'Saudi Arabia',
  2038: 'Australia / New Zealand',
  2042: 'England / Ireland',
  2046: 'Brazil / Argentina',
};

const ROTATING_HOSTS = [
  'Spain / Portugal / Morocco',
  'Saudi Arabia',
  'Australia / New Zealand',
  'England / Ireland',
  'Brazil / Argentina',
  'Japan / South Korea',
];

export function getWorldCupHost(year: number): string {
  if (WORLD_CUP_HOSTS[year]) return WORLD_CUP_HOSTS[year];
  const idx = Math.abs(Math.floor((year - 2030) / 4)) % ROTATING_HOSTS.length;
  return ROTATING_HOSTS[idx];
}

export function getUpcomingWorldCupEditions(
  fromYear: number,
  count = 3
): { year: number; host: string; dateWindow: string; formatNote: string }[] {
  const firstYear = fromYear % 4 === 2 ? fromYear : fromYear + ((6 - (fromYear % 4)) % 4);
  const list: { year: number; host: string; dateWindow: string; formatNote: string }[] = [];
  for (let i = 0; i < count; i++) {
    const year = firstYear + i * 4;
    list.push({
      year,
      host: getWorldCupHost(year),
      dateWindow: `Jun 11 – Jul 19, ${year}`,
      formatNote: year === 2030 ? '48-Team Centenary Edition' : '48-Team Final Tournament',
    });
  }
  return list;
}

export function getWorldCupMatchDate(
  year: number,
  stage: WorldCupMatch['stage'],
  matchIndex = 0
): string {
  // Base June 11 for Group stage, progressing realistically to July 19 Final
  const stageOffsets: Record<WorldCupMatch['stage'], number> = {
    Group: 0,
    R32: 17,
    R16: 23,
    QF: 28,
    SF: 33,
    ThirdPlace: 37,
    Final: 38,
  };
  const base = new Date(Date.UTC(year, 5, 11)); // June 11
  const spread =
    stage === 'Group'
      ? (matchIndex % 3) * 5 + Math.floor(matchIndex / 12) % 4
      : stage === 'R32'
        ? Math.floor(matchIndex / 4)
        : stage === 'R16'
          ? Math.floor(matchIndex / 2)
          : stage === 'QF'
            ? Math.floor(matchIndex / 2)
            : stage === 'SF'
              ? matchIndex
              : 0;
  base.setUTCDate(base.getUTCDate() + stageOffsets[stage] + spread);
  return base.toISOString().slice(0, 10);
}

export function getWorldCupRunnerUpName(wc: WorldCupTournament): string {
  const finalMatch = wc.knockoutMatches.find((m) => m.stage === 'Final' && m.played);
  if (!finalMatch) return 'Finalist';
  return finalMatch.winnerId === finalMatch.homeId ? finalMatch.awayName : finalMatch.homeName;
}

export function getWorldCupStageUnlockDate(wc: WorldCupTournament): string | null {
  if (wc.phase === 'GroupStage') {
    const dates = wc.groupMatches
      .filter((m) => !m.played && Boolean(m.date))
      .map((m) => m.date!)
      .sort();
    return dates.length > 0 ? dates[dates.length - 1] : `${wc.year}-06-28`;
  }
  if (wc.phase === 'Knockout') {
    const stageOrder: WorldCupMatch['stage'][] = ['R32', 'R16', 'QF', 'SF', 'Final'];
    for (const st of stageOrder) {
      const unplayed = wc.knockoutMatches.filter((m) => m.stage === st && !m.played);
      if (unplayed.length > 0) {
        const dates = unplayed.map((m) => m.date).filter((d): d is string => Boolean(d)).sort();
        return dates.length > 0 ? dates[dates.length - 1] : getWorldCupMatchDate(wc.year, st, 0);
      }
    }
  }
  return null;
}

export function canSimulateWorldCupStage(
  wc: WorldCupTournament,
  currentDate: string
): { allowed: boolean; unlockDate: string | null } {
  const unlockDate = getWorldCupStageUnlockDate(wc);
  if (!unlockDate) return { allowed: false, unlockDate: null };
  return { allowed: currentDate >= unlockDate, unlockDate };
}

export function createInitialWorldCup(
  countries: Country[],
  year = 2026,
  format: '48-Team' | '32-Team' = '48-Team',
  seed?: number
): WorldCupTournament {
  const rng = createRng(seed ?? year * 10000 + 611);
  const sortedByRank = [...countries].sort((a, b) => a.fifaRanking - b.fifaRanking);

  // Build regional qualification standings snapshot
  const confList: Confederation[] = ['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'];
  const qualSlots: Record<Confederation, number> =
    format === '48-Team'
      ? { UEFA: 16, CONMEBOL: 6, CONCACAF: 6, CAF: 9, AFC: 8, OFC: 3 }
      : { UEFA: 13, CONMEBOL: 5, CONCACAF: 4, CAF: 5, AFC: 4, OFC: 1 };

  const qualificationStandings = {} as WorldCupTournament['qualificationStandings'];
  const qualifiedCountries: Country[] = [];

  for (const conf of confList) {
    const confTeams = sortedByRank.filter((c) => c.confederation === conf);
    const takeCount = Math.min(confTeams.length, qualSlots[conf]);
    const rows = confTeams.map((c, idx) => ({
      countryId: c.id,
      name: c.name,
      flag: c.flag,
      played: 8,
      points: Math.max(4, 22 - idx * 2 + Math.floor(rng() * 3)),
      gd: Math.max(-8, 16 - idx * 2),
      qualified: idx < takeCount,
    }));
    qualificationStandings[conf] = rows;
    qualifiedCountries.push(...confTeams.slice(0, takeCount));
  }

  // Ensure exact 48 or 32 teams
  const targetCount = format === '48-Team' ? 48 : 32;
  for (const c of sortedByRank) {
    if (qualifiedCountries.length >= targetCount) break;
    if (!qualifiedCountries.some((q) => q.id === c.id)) {
      qualifiedCountries.push(c);
    }
  }
  const finalCountries = qualifiedCountries.slice(0, targetCount).sort((a, b) => a.fifaRanking - b.fifaRanking);

  const groupLetters = format === '48-Team' ? GROUP_LETTERS_48 : GROUP_LETTERS_32;
  const numGroups = groupLetters.length; // 12 or 8

  const teams: WorldCupTeamEntry[] = finalCountries.map((c, idx) => {
    const pot = (Math.floor(idx / numGroups) + 1) as 1 | 2 | 3 | 4;
    const groupIdx = idx % numGroups;
    return {
      countryId: c.id,
      name: c.name,
      code: c.code,
      flag: c.flag,
      confederation: c.confederation,
      pot: Math.min(4, pot) as 1 | 2 | 3 | 4,
      group: groupLetters[groupIdx],
      rating: Math.max(66, Math.min(92, Math.round(93 - c.fifaRanking * 0.35))),
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
    };
  });

  // Generate round-robin group matches (6 per group)
  const groupMatches: WorldCupMatch[] = [];
  let mNum = 1;
  for (const g of groupLetters) {
    const gTeams = teams.filter((t) => t.group === g);
    const pairs = [
      [0, 1], [2, 3],
      [0, 2], [1, 3],
      [0, 3], [1, 2],
    ];
    for (const [i, j] of pairs) {
      if (!gTeams[i] || !gTeams[j]) continue;
      groupMatches.push({
        id: `wc_${year}_g${g}_${mNum}`,
        stage: 'Group',
        group: g,
        date: getWorldCupMatchDate(year, 'Group', mNum - 1),
        matchNumber: mNum++,
        homeId: gTeams[i].countryId,
        awayId: gTeams[j].countryId,
        homeName: gTeams[i].name,
        awayName: gTeams[j].name,
        homeFlag: gTeams[i].flag,
        awayFlag: gTeams[j].flag,
        played: false,
      });
    }
  }

  return {
    year,
    format,
    hostCountry: getWorldCupHost(year),
    phase: 'GroupStage',
    teams,
    groupMatches,
    knockoutMatches: [],
    qualificationStandings,
  };
}

export function sortGroupTeams(teams: WorldCupTeamEntry[]): WorldCupTeamEntry[] {
  return [...teams].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.rating - a.rating;
  });
}

function simulateSingleWorldCupMatch(
  match: WorldCupMatch,
  teamsById: Map<string, WorldCupTeamEntry>,
  isKnockout: boolean,
  rng: () => number,
  userCountryId?: string,
  userName?: string
): void {
  const home = teamsById.get(match.homeId);
  const away = teamsById.get(match.awayId);
  const hRating = home?.rating ?? 76;
  const aRating = away?.rating ?? 76;

  const diff = (hRating - aRating) / 18;
  const hLam = Math.max(0.45, Math.min(3.0, 1.3 + diff * 0.7));
  const aLam = Math.max(0.4, Math.min(2.8, 1.15 - diff * 0.65));

  const sample = (lam: number) => {
    const l = Math.exp(-lam);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= rng();
    } while (p > l && k < 6);
    return k - 1;
  };

  const hg = sample(hLam);
  const ag = sample(aLam);
  match.homeGoals = hg;
  match.awayGoals = ag;
  match.played = true;

  const scorers: { name: string; minute: number; team: 'home' | 'away' }[] = [];
  for (let i = 0; i < hg; i++) {
    const name = match.homeId === userCountryId && userName && rng() < 0.35 ? userName : `${match.homeName.slice(0, 3).toUpperCase()} Forward`;
    scorers.push({ name, minute: 8 + Math.floor(rng() * 80), team: 'home' });
  }
  for (let i = 0; i < ag; i++) {
    const name = match.awayId === userCountryId && userName && rng() < 0.35 ? userName : `${match.awayName.slice(0, 3).toUpperCase()} Striker`;
    scorers.push({ name, minute: 8 + Math.floor(rng() * 80), team: 'away' });
  }
  match.scorers = scorers.sort((a, b) => a.minute - b.minute);

  if (!isKnockout && home && away) {
    home.played += 1;
    away.played += 1;
    home.gf += hg;
    home.ga += ag;
    away.gf += ag;
    away.ga += hg;
    home.gd = home.gf - home.ga;
    away.gd = away.gf - away.ga;
    if (hg > ag) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (ag > hg) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }
  } else if (isKnockout) {
    if (hg > ag) {
      match.winnerId = match.homeId;
    } else if (ag > hg) {
      match.winnerId = match.awayId;
    } else {
      const hp = 4 + (rng() < 0.5 ? 1 : 0);
      const ap = hp === 5 ? 4 : 5;
      match.homePens = hp;
      match.awayPens = ap;
      match.winnerId = hp > ap ? match.homeId : match.awayId;
    }
  }
}

export function simulateWorldCupGroupStage(
  wc: WorldCupTournament,
  seed = Date.now(),
  userCountryId?: string,
  userName?: string
): WorldCupTournament {
  const rng = createRng(seed);
  const teamsById = new Map(wc.teams.map((t) => [t.countryId, t]));

  for (const m of wc.groupMatches) {
    if (!m.played) {
      simulateSingleWorldCupMatch(m, teamsById, false, rng, userCountryId, userName);
    }
  }

  // Determine qualifiers:
  // 48-team: Top 2 from each of 12 groups (24) + 8 best 3rd-placed teams = 32 teams -> Round of 32
  // 32-team: Top 2 from each of 8 groups (16) -> Round of 16
  const groupLetters = wc.format === '48-Team' ? GROUP_LETTERS_48 : GROUP_LETTERS_32;
  const topTwo: WorldCupTeamEntry[] = [];
  const thirdPlaced: WorldCupTeamEntry[] = [];

  for (const g of groupLetters) {
    const sorted = sortGroupTeams(wc.teams.filter((t) => t.group === g));
    if (sorted[0]) {
      sorted[0].qualifiedKnockout = true;
      topTwo.push(sorted[0]);
    }
    if (sorted[1]) {
      sorted[1].qualifiedKnockout = true;
      topTwo.push(sorted[1]);
    }
    if (sorted[2]) thirdPlaced.push(sorted[2]);
  }

  let knockoutQualifiers = [...topTwo];
  if (wc.format === '48-Team') {
    const bestThirds = sortGroupTeams(thirdPlaced).slice(0, 8);
    for (const t of bestThirds) {
      t.qualifiedKnockout = true;
    }
    knockoutQualifiers = [...topTwo, ...bestThirds];
  }

  // Seed Round of 32 (or R16)
  const firstStage: WorldCupMatch['stage'] = wc.format === '48-Team' ? 'R32' : 'R16';
  const sortedQuals = sortGroupTeams(knockoutQualifiers);
  const knockoutMatches: WorldCupMatch[] = [];
  const half = sortedQuals.length / 2;

  for (let i = 0; i < half; i++) {
    const t1 = sortedQuals[i];
    const t2 = sortedQuals[sortedQuals.length - 1 - i];
    knockoutMatches.push({
      id: `wc_${wc.year}_${firstStage}_${i + 1}`,
      stage: firstStage,
      date: getWorldCupMatchDate(wc.year, firstStage, i),
      matchNumber: i + 1,
      homeId: t1.countryId,
      awayId: t2.countryId,
      homeName: t1.name,
      awayName: t2.name,
      homeFlag: t1.flag,
      awayFlag: t2.flag,
      played: false,
    });
  }

  wc.phase = 'Knockout';
  wc.knockoutMatches = knockoutMatches;
  return { ...wc };
}

export function advanceWorldCupKnockoutRound(
  wc: WorldCupTournament,
  seed = Date.now(),
  userCountryId?: string,
  userName?: string
): WorldCupTournament {
  if (wc.phase !== 'Knockout') return wc;
  const rng = createRng(seed);
  const teamsById = new Map(wc.teams.map((t) => [t.countryId, t]));

  const stageOrder: WorldCupMatch['stage'][] =
    wc.format === '48-Team'
      ? ['R32', 'R16', 'QF', 'SF', 'Final']
      : ['R16', 'QF', 'SF', 'Final'];

  // Find earliest unplayed stage
  let activeStage: WorldCupMatch['stage'] | null = null;
  for (const st of stageOrder) {
    const matches = wc.knockoutMatches.filter((m) => m.stage === st);
    if (matches.length > 0 && matches.some((m) => !m.played)) {
      activeStage = st;
      break;
    }
  }

  if (!activeStage) return wc;

  const currentMatches = wc.knockoutMatches.filter((m) => m.stage === activeStage);
  for (const m of currentMatches) {
    if (!m.played) {
      simulateSingleWorldCupMatch(m, teamsById, true, rng, userCountryId, userName);
    }
  }

  // Also simulate ThirdPlace if Final is played or SF just finished
  const thirdPlaceMatch = wc.knockoutMatches.find((m) => m.stage === 'ThirdPlace');
  if (thirdPlaceMatch && !thirdPlaceMatch.played && activeStage === 'Final') {
    simulateSingleWorldCupMatch(thirdPlaceMatch, teamsById, true, rng, userCountryId, userName);
  }

  const nextStageIdx = stageOrder.indexOf(activeStage) + 1;
  if (nextStageIdx < stageOrder.length) {
    const nextStage = stageOrder[nextStageIdx];
    const winners = currentMatches.map((m) => teamsById.get(m.winnerId!)!).filter(Boolean);
    for (let i = 0; i < winners.length; i += 2) {
      if (!winners[i] || !winners[i + 1]) continue;
      wc.knockoutMatches.push({
        id: `wc_${wc.year}_${nextStage}_${i / 2 + 1}`,
        stage: nextStage,
        date: getWorldCupMatchDate(wc.year, nextStage, i / 2),
        matchNumber: i / 2 + 1,
        homeId: winners[i].countryId,
        awayId: winners[i + 1].countryId,
        homeName: winners[i].name,
        awayName: winners[i + 1].name,
        homeFlag: winners[i].flag,
        awayFlag: winners[i + 1].flag,
        played: false,
      });
    }
    if (activeStage === 'SF') {
      const losers = currentMatches
        .map((m) => {
          const loserId = m.winnerId === m.homeId ? m.awayId : m.homeId;
          return teamsById.get(loserId)!;
        })
        .filter(Boolean);
      if (losers.length === 2) {
        wc.knockoutMatches.push({
          id: `wc_${wc.year}_ThirdPlace_1`,
          stage: 'ThirdPlace',
          date: getWorldCupMatchDate(wc.year, 'ThirdPlace', 0),
          matchNumber: 1,
          homeId: losers[0].countryId,
          awayId: losers[1].countryId,
          homeName: losers[0].name,
          awayName: losers[1].name,
          homeFlag: losers[0].flag,
          awayFlag: losers[1].flag,
          played: false,
        });
      }
    }
  } else {
    // Final completed!
    const finalMatch = currentMatches[0];
    if (finalMatch?.winnerId) {
      const champ = teamsById.get(finalMatch.winnerId);
      wc.championId = finalMatch.winnerId;
      wc.championName = champ?.name || finalMatch.homeName;
      wc.phase = 'Completed';
      const userNationWon = userCountryId === wc.championId;
      wc.awards = {
        goldenBall: userNationWon && userName ? userName : `${wc.championName} Playmaker`,
        goldenBoot: userNationWon && userName ? `${userName} (6 goals)` : `${wc.championName} Striker (7 goals)`,
        goldenGlove: `${wc.championName} Goalkeeper`,
        bestYoungPlayer:
          userNationWon && userName
            ? userName
            : `Emerging Star (${wc.championName || pick(wc.teams, rng).name})`,
      };
    }
  }

  return { ...wc };
}
