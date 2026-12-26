import {
  Confederation,
  Country,
  InternationalTournament,
  InternationalTournamentKind,
  WorldCupMatch,
  WorldCupTeamEntry,
} from '../types/game';
import { createRng } from '../data/worldDatabase';
import { sortGroupTeams } from './worldCupEngine';

interface TournamentTemplate {
  id: string;
  name: string;
  kind: InternationalTournamentKind;
  confederation: Confederation;
  baseYear: number; // e.g., 2026 or 2028
  cycleYears: number;
  teamCount: number;
  hosts: Record<number, string>;
  fallbackHosts: string[];
  seasonSpanLabel: boolean;
  startMonth: number; // 0-indexed UTC
  startDay: number;
  matchSpreadDays: number;
  windowFormatter: (year: number) => string;
}

const TEMPLATES: TournamentTemplate[] = [
  {
    id: 'intl_uefa_nations_league',
    name: 'UEFA Nations League',
    kind: 'Nations League',
    confederation: 'UEFA',
    baseYear: 2026,
    cycleYears: 2,
    teamCount: 16,
    hosts: {
      2026: 'UEFA League A Hosts',
      2028: 'UEFA League A Hosts',
      2030: 'UEFA League A Hosts',
    },
    fallbackHosts: ['UEFA League A Hosts'],
    seasonSpanLabel: true,
    startMonth: 8, // Sep
    startDay: 4,
    matchSpreadDays: 28,
    windowFormatter: (y) => `Sep ${y} – Jun ${y + 1}`,
  },
  {
    id: 'intl_uefa_euro',
    name: 'UEFA European Championship',
    kind: 'EURO',
    confederation: 'UEFA',
    baseYear: 2028,
    cycleYears: 4,
    teamCount: 16,
    hosts: {
      2028: 'UK & Ireland',
      2032: 'Italy & Turkey',
      2036: 'Germany / Benelux',
    },
    fallbackHosts: ['Europe (Rotating)', 'Spain / France', 'Nordics'],
    seasonSpanLabel: false,
    startMonth: 5, // Jun
    startDay: 9,
    matchSpreadDays: 4,
    windowFormatter: (y) => `Jun 9 – Jul 9, ${y}`,
  },
  {
    id: 'intl_copa_america',
    name: 'Copa América',
    kind: 'Copa America',
    confederation: 'CONMEBOL',
    baseYear: 2028,
    cycleYears: 4,
    teamCount: 8,
    hosts: {
      2028: 'Ecuador / Colombia',
      2032: 'Argentina / Uruguay',
      2036: 'Brazil',
    },
    fallbackHosts: ['South America (Rotating)', 'Chile / Peru', 'Brazil'],
    seasonSpanLabel: false,
    startMonth: 5, // Jun
    startDay: 14,
    matchSpreadDays: 4,
    windowFormatter: (y) => `Jun 14 – Jul 14, ${y}`,
  },
  {
    id: 'intl_afcon',
    name: 'Africa Cup of Nations',
    kind: 'AFCON',
    confederation: 'CAF',
    baseYear: 2027,
    cycleYears: 2,
    teamCount: 8,
    hosts: {
      2027: 'Kenya / Tanzania / Uganda',
      2029: 'Morocco / Senegal',
      2031: 'Egypt',
    },
    fallbackHosts: ['Nigeria / Ghana', 'Algeria / Tunisia', 'Morocco'],
    seasonSpanLabel: false,
    startMonth: 0, // Jan
    startDay: 12,
    matchSpreadDays: 4,
    windowFormatter: (y) => `Jan 12 – Feb 11, ${y}`,
  },
  {
    id: 'intl_asian_cup',
    name: 'AFC Asian Cup',
    kind: 'Asian Cup',
    confederation: 'AFC',
    baseYear: 2027,
    cycleYears: 4,
    teamCount: 16,
    hosts: {
      2027: 'Saudi Arabia',
      2031: 'Australia / South Korea',
      2035: 'Japan',
    },
    fallbackHosts: ['Qatar', 'Japan', 'Australia'],
    seasonSpanLabel: false,
    startMonth: 0, // Jan
    startDay: 7,
    matchSpreadDays: 4,
    windowFormatter: (y) => `Jan 7 – Feb 6, ${y}`,
  },
  {
    id: 'intl_gold_cup',
    name: 'CONCACAF Gold Cup',
    kind: 'Gold Cup',
    confederation: 'CONCACAF',
    baseYear: 2027,
    cycleYears: 2,
    teamCount: 8,
    hosts: {
      2027: 'United States / Canada',
      2029: 'Mexico / United States',
      2031: 'United States',
    },
    fallbackHosts: ['United States / Mexico', 'Canada / Costa Rica'],
    seasonSpanLabel: false,
    startMonth: 6, // Jul
    startDay: 2,
    matchSpreadDays: 3,
    windowFormatter: (y) => `Jul 2 – Jul 27, ${y}`,
  },
  {
    id: 'intl_ofc_nations',
    name: 'OFC Nations Cup',
    kind: 'OFC Nations Cup',
    confederation: 'OFC',
    baseYear: 2028,
    cycleYears: 4,
    teamCount: 4,
    hosts: {
      2028: 'New Zealand',
      2032: 'Australia / New Zealand',
    },
    fallbackHosts: ['New Zealand', 'Fiji / Tahiti'],
    seasonSpanLabel: false,
    startMonth: 5, // Jun
    startDay: 15,
    matchSpreadDays: 3,
    windowFormatter: (y) => `Jun 15 – Jun 30, ${y}`,
  },
];

function getTemplateYear(tpl: TournamentTemplate, fromYear: number): number {
  if (fromYear <= tpl.baseYear) return tpl.baseYear;
  const diff = fromYear - tpl.baseYear;
  const steps = Math.ceil(diff / tpl.cycleYears);
  return tpl.baseYear + steps * tpl.cycleYears;
}

function getTemplateHost(tpl: TournamentTemplate, year: number): string {
  if (tpl.hosts[year]) return tpl.hosts[year];
  const idx = Math.abs(Math.floor((year - tpl.baseYear) / tpl.cycleYears)) % tpl.fallbackHosts.length;
  return tpl.fallbackHosts[idx];
}

function buildGroupLetters(teamCount: number): string[] {
  const numGroups = Math.max(1, Math.floor(teamCount / 4));
  return Array.from({ length: numGroups }, (_, i) => String.fromCharCode(65 + i));
}

function addDaysUtc(year: number, month: number, day: number, offsetDays: number): string {
  const d = new Date(Date.UTC(year, month, day));
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function buildTournamentFromTemplate(
  tpl: TournamentTemplate,
  countries: Country[],
  year: number,
  seed: number,
  history: InternationalTournament['history'] = []
): InternationalTournament {
  const rng = createRng(seed);
  const confPool = [...countries]
    .filter((c) => c.confederation === tpl.confederation)
    .sort((a, b) => a.fifaRanking - b.fifaRanking);

  // Strictly only include member nations of this confederation (never invite foreign guest teams)
  const targetSize = Math.min(tpl.teamCount, Math.floor(confPool.length / 4) * 4);
  const selected: Country[] = confPool.slice(0, Math.max(4, targetSize));

  // Slight deterministic shuffle within tiers for fresh draws across editions
  const groupLetters = buildGroupLetters(selected.length);
  const numGroups = groupLetters.length;
  const teams: WorldCupTeamEntry[] = selected.map((c, idx) => {
    const pot = Math.min(4, Math.floor(idx / numGroups) + 1) as 1 | 2 | 3 | 4;
    const gIdx = (idx + (pot % 2 === 0 ? Math.floor(rng() * numGroups) : 0)) % numGroups;
    return {
      countryId: c.id,
      name: c.name,
      code: c.code,
      flag: c.flag,
      confederation: c.confederation,
      pot,
      group: groupLetters[(idx + (pot > 1 ? Math.floor(year / tpl.cycleYears) : 0)) % numGroups] || groupLetters[gIdx],
      rating: Math.max(66, Math.min(93, Math.round(93 - c.fifaRanking * 0.34))),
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

  // Ensure every group has exact balanced size (4 teams)
  teams.forEach((tm, idx) => {
    tm.group = groupLetters[idx % numGroups];
  });

  const groupMatches: WorldCupMatch[] = [];
  let matchNumber = 1;
  const pairs: [number, number][] = [
    [0, 1], [2, 3],
    [0, 2], [1, 3],
    [0, 3], [1, 2],
  ];

  for (const g of groupLetters) {
    const gTeams = teams.filter((t) => t.group === g);
    pairs.forEach(([i, j], pairIdx) => {
      if (!gTeams[i] || !gTeams[j]) return;
      const roundIdx = Math.floor(pairIdx / 2);
      const date = addDaysUtc(tpl.kind === 'Nations League' ? year : year, tpl.startMonth, tpl.startDay, roundIdx * tpl.matchSpreadDays + (pairIdx % 2));
      groupMatches.push({
        id: `${tpl.id}_${year}_g${g}_${matchNumber}`,
        stage: 'Group',
        group: tpl.kind === 'Nations League' ? `A${groupLetters.indexOf(g) + 1}` : g,
        date,
        matchNumber: matchNumber++,
        homeId: gTeams[i].countryId,
        awayId: gTeams[j].countryId,
        homeName: gTeams[i].name,
        awayName: gTeams[j].name,
        homeFlag: gTeams[i].flag,
        awayFlag: gTeams[j].flag,
        played: false,
      });
    });
  }

  return {
    id: tpl.id,
    name: tpl.name,
    kind: tpl.kind,
    confederation: tpl.confederation,
    year,
    editionLabel: tpl.seasonSpanLabel ? `${year}/${String(year + 1).slice(-2)}` : String(year),
    cycleYears: tpl.cycleYears,
    hostCountry: getTemplateHost(tpl, year),
    dateWindow: tpl.windowFormatter(year),
    phase: 'GroupStage',
    teams,
    groupMatches,
    knockoutMatches: [],
    history,
  };
}

export function createInternationalTournaments(
  countries: Country[],
  seasonYear = 2026,
  seed = 20260904
): InternationalTournament[] {
  return TEMPLATES.map((tpl, idx) =>
    buildTournamentFromTemplate(tpl, countries, getTemplateYear(tpl, seasonYear), seed + idx * 911)
  );
}

export function advanceToNextIntlEdition(
  tournament: InternationalTournament,
  countries: Country[],
  seed = Date.now()
): InternationalTournament {
  const tpl = TEMPLATES.find((t) => t.id === tournament.id);
  if (!tpl) return tournament;
  const nextHistory = [...tournament.history];
  if (tournament.championName) {
    nextHistory.unshift({
      year: tournament.year,
      editionLabel: tournament.editionLabel,
      champion: tournament.championName,
      runnerUp: tournament.runnerUpName || 'Finalist',
    });
  }
  const nextYear = tournament.year + tpl.cycleYears;
  return buildTournamentFromTemplate(tpl, countries, nextYear, seed + nextYear, nextHistory);
}

function simulateIntlMatch(
  match: WorldCupMatch,
  teamsById: Map<string, WorldCupTeamEntry>,
  isKnockout: boolean,
  rng: () => number,
  userCountryId?: string,
  userName?: string
): void {
  const hRating = teamsById.get(match.homeId)?.rating ?? 77;
  const aRating = teamsById.get(match.awayId)?.rating ?? 77;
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

  const home = teamsById.get(match.homeId);
  const away = teamsById.get(match.awayId);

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

export function simulateIntlTournamentGroupStage(
  tournament: InternationalTournament,
  seed = Date.now(),
  userCountryId?: string,
  userName?: string
): InternationalTournament {
  const rng = createRng(seed);
  const teamsById = new Map(tournament.teams.map((t) => [t.countryId, t]));

  for (const m of tournament.groupMatches) {
    if (!m.played) {
      simulateIntlMatch(m, teamsById, false, rng, userCountryId, userName);
    }
  }

  const groupLetters = Array.from(new Set(tournament.teams.map((t) => t.group))).sort();
  const qualifiers: WorldCupTeamEntry[] = [];
  for (const g of groupLetters) {
    const sorted = sortGroupTeams(tournament.teams.filter((t) => t.group === g));
    const take = tournament.kind === 'Nations League' ? 1 : 2;
    for (let i = 0; i < Math.min(take, sorted.length); i++) {
      sorted[i].qualifiedKnockout = true;
      qualifiers.push(sorted[i]);
    }
  }

  const sortedQuals = sortGroupTeams(qualifiers);
  const firstStage: WorldCupMatch['stage'] =
    sortedQuals.length >= 8 ? 'QF' : sortedQuals.length >= 4 ? 'SF' : 'Final';

  const koYear = tournament.kind === 'Nations League' ? tournament.year + 1 : tournament.year;
  const koMonth =
    tournament.kind === 'Nations League'
      ? 5
      : tournament.kind === 'AFCON' || tournament.kind === 'Asian Cup'
        ? 0
        : tournament.kind === 'Gold Cup'
          ? 6
          : 5;
  const koStartDay =
    tournament.kind === 'Nations League'
      ? 4
      : tournament.kind === 'AFCON' || tournament.kind === 'Asian Cup'
        ? 22
        : tournament.kind === 'Gold Cup'
          ? 14
          : 23;

  const knockoutMatches: WorldCupMatch[] = [];
  const half = Math.floor(sortedQuals.length / 2);
  for (let i = 0; i < half; i++) {
    const t1 = sortedQuals[i];
    const t2 = sortedQuals[sortedQuals.length - 1 - i];
    knockoutMatches.push({
      id: `${tournament.id}_${tournament.year}_${firstStage}_${i + 1}`,
      stage: firstStage,
      date: addDaysUtc(koYear, koMonth, koStartDay, i),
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

  return {
    ...tournament,
    phase: 'Knockout',
    knockoutMatches,
  };
}

export function advanceIntlTournamentKnockoutRound(
  tournament: InternationalTournament,
  seed = Date.now(),
  userCountryId?: string,
  userName?: string
): InternationalTournament {
  if (tournament.phase !== 'Knockout') return tournament;
  const rng = createRng(seed);
  const teamsById = new Map(tournament.teams.map((t) => [t.countryId, t]));
  const stageOrder: WorldCupMatch['stage'][] = ['QF', 'SF', 'Final'];

  let activeStage: WorldCupMatch['stage'] | null = null;
  for (const st of stageOrder) {
    const ms = tournament.knockoutMatches.filter((m) => m.stage === st);
    if (ms.length > 0 && ms.some((m) => !m.played)) {
      activeStage = st;
      break;
    }
  }
  if (!activeStage) return tournament;

  const currentMatches = tournament.knockoutMatches.filter((m) => m.stage === activeStage);
  for (const m of currentMatches) {
    if (!m.played) {
      simulateIntlMatch(m, teamsById, true, rng, userCountryId, userName);
    }
  }

  const nextIdx = stageOrder.indexOf(activeStage) + 1;
  const updatedKnockouts = [...tournament.knockoutMatches];

  if (nextIdx < stageOrder.length) {
    const nextStage = stageOrder[nextIdx];
    const winners = currentMatches.map((m) => teamsById.get(m.winnerId!)!).filter(Boolean);
    const refDate = currentMatches[0]?.date || `${tournament.year}-06-25`;
    const nextBase = new Date(refDate + 'T00:00:00Z');
    nextBase.setUTCDate(nextBase.getUTCDate() + 4);
    for (let i = 0; i < winners.length; i += 2) {
      if (!winners[i] || !winners[i + 1]) continue;
      updatedKnockouts.push({
        id: `${tournament.id}_${tournament.year}_${nextStage}_${i / 2 + 1}`,
        stage: nextStage,
        date: nextBase.toISOString().slice(0, 10),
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
    return {
      ...tournament,
      knockoutMatches: updatedKnockouts,
    };
  }

  const finalMatch = currentMatches[0];
  const champ = finalMatch?.winnerId ? teamsById.get(finalMatch.winnerId) : undefined;
  const runnerUpName = finalMatch
    ? finalMatch.winnerId === finalMatch.homeId
      ? finalMatch.awayName
      : finalMatch.homeName
    : 'Finalist';

  return {
    ...tournament,
    knockoutMatches: updatedKnockouts,
    phase: 'Completed',
    championId: finalMatch?.winnerId,
    championName: champ?.name || finalMatch?.homeName,
    runnerUpName,
  };
}

export function getNextUserIntlMatch(
  tournament: InternationalTournament,
  userCountryId: string | undefined
): WorldCupMatch | undefined {
  if (!userCountryId || tournament.phase === 'Completed') return undefined;
  const pool =
    tournament.phase === 'Knockout'
      ? tournament.knockoutMatches
      : tournament.groupMatches;
  const matches = pool
    .filter((m) => !m.played && (m.homeId === userCountryId || m.awayId === userCountryId))
    .sort((a, b) => (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31'));
  if (matches.length > 0) return matches[0];
  // Fallback if knockout array already holds user fixture while phase is transitioning
  return tournament.knockoutMatches
    .filter((m) => !m.played && (m.homeId === userCountryId || m.awayId === userCountryId))
    .sort((a, b) => (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31'))[0];
}

export function canPlayIntlTournamentMatch(
  match: Pick<WorldCupMatch, 'played' | 'date'> | undefined,
  currentDate: string
): { allowed: boolean; unlockDate: string | null } {
  if (!match || match.played) return { allowed: false, unlockDate: null };
  const unlockDate = match.date || null;
  if (!unlockDate) return { allowed: true, unlockDate: null };
  return { allowed: currentDate >= unlockDate, unlockDate };
}

export function getIntlTournamentStageUnlockDate(tournament: InternationalTournament): string | null {
  if (tournament.phase === 'GroupStage') {
    const dates = tournament.groupMatches
      .filter((m) => !m.played && Boolean(m.date))
      .map((m) => m.date!)
      .sort();
    return dates.length > 0 ? dates[dates.length - 1] : null;
  }
  if (tournament.phase === 'Knockout') {
    const stageOrder: WorldCupMatch['stage'][] = ['R16', 'QF', 'SF', 'Final'];
    for (const st of stageOrder) {
      const unplayed = tournament.knockoutMatches.filter((m) => m.stage === st && !m.played);
      if (unplayed.length > 0) {
        const dates = unplayed.map((m) => m.date).filter((d): d is string => Boolean(d)).sort();
        return dates.length > 0 ? dates[dates.length - 1] : null;
      }
    }
  }
  return null;
}

export function canSimulateIntlTournamentStage(
  tournament: InternationalTournament,
  currentDate: string
): { allowed: boolean; unlockDate: string | null } {
  const unlockDate = getIntlTournamentStageUnlockDate(tournament);
  if (!unlockDate) return { allowed: false, unlockDate: null };
  return { allowed: currentDate >= unlockDate, unlockDate };
}
