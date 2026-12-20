import {
  AIPlayer,
  Club,
  Competition,
  Country,
  CupRound,
  CupTie,
  Fixture,
  League,
  ManagerProfile,
  PersonalityType,
  Position,
  PreferredFoot,
  StandingRow,
} from '../types/game';
import { ALL_COUNTRIES, CUP_SEEDS, LEAGUE_SEEDS, LeagueSeed } from './countriesAndLeagues';
import { generateAISignatureMoves } from '../engine/signatureMovesEngine';

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

const PERSONALITIES: PersonalityType[] = [
  'Professional',
  'Ambitious',
  'Confident',
  'Quiet',
  'Determined',
  'Team-oriented',
  'Competitive',
  'Disciplined',
  'Creative',
];

const FORMATIONS: ManagerProfile['formation'][] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '4-1-4-1', '5-3-2'];
const TACTICAL_STYLES: ManagerProfile['tacticalStyle'][] = [
  'High Press',
  'Possession',
  'Counter-Attack',
  'Direct',
  'Balanced',
  'Wing Play',
];

const SQUAD_POSITIONS: Position[] = [
  'GK', 'GK',
  'CB', 'CB', 'CB', 'LB', 'RB',
  'CDM', 'CM', 'CM', 'CAM',
  'LW', 'RW', 'ST', 'ST',
];

const EXTRA_POSITIONS: Position[] = ['CB', 'LWB', 'RWB', 'CDM', 'CM', 'LM', 'RM', 'CF', 'ST'];

const PALETTE_PAIRS: [string, string][] = [
  ['#1D4ED8', '#FFFFFF'],
  ['#DC2626', '#FFFFFF'],
  ['#059669', '#FFFFFF'],
  ['#D97706', '#111827'],
  ['#7C3AED', '#FFFFFF'],
  ['#0F172A', '#38BDF8'],
  ['#BE123C', '#FDE047'],
  ['#0369A1', '#F8FAFC'],
];

export function generateAIPlayerName(country: Country, rng: () => number): string {
  const fn = pick(country.firstNames, rng);
  const sn = pick(country.surnames, rng);
  return `${fn} ${sn}`;
}

export function buildRoundRobinFixtures(
  clubIds: string[],
  league: League,
  seasonStartYear: number,
  clubsById: Map<string, Club>
): Fixture[] {
  const teams = [...clubIds];
  if (teams.length % 2 !== 0) {
    teams.push('BYE');
  }
  const n = teams.length;
  const rounds = n - 1;
  const fixtures: Fixture[] = [];
  const startDate = new Date(Date.UTC(seasonStartYear, 7, 15)); // Aug 15

  for (let round = 0; round < rounds; round++) {
    const matchDate = new Date(startDate.getTime() + round * 7 * 86400000);
    const dateStr = matchDate.toISOString().slice(0, 10);
    for (let i = 0; i < n / 2; i++) {
      const t1 = teams[i];
      const t2 = teams[n - 1 - i];
      if (t1 === 'BYE' || t2 === 'BYE') continue;
      const home = round % 2 === 0 ? t1 : t2;
      const away = round % 2 === 0 ? t2 : t1;
      const homeClub = clubsById.get(home);
      const awayClub = clubsById.get(away);
      if (!homeClub || !awayClub) continue;
      const isDerby = homeClub.rivalryIds.includes(awayClub.id);
      fixtures.push({
        id: `fix_${league.id}_m${round + 1}_${home}_${away}`,
        competitionId: league.id,
        competitionName: league.name,
        competitionType: league.isYouth ? 'Youth League' : 'League',
        date: dateStr,
        matchday: round + 1,
        homeClubId: home,
        awayClubId: away,
        homeName: homeClub.name,
        awayName: awayClub.name,
        isKnockout: false,
        isDerby,
        played: false,
      });
    }
    // Rotate teams except first
    const last = teams.pop()!;
    teams.splice(1, 0, last);
  }

  // Return leg (second half of season)
  const firstHalfCount = fixtures.length;
  for (let idx = 0; idx < firstHalfCount; idx++) {
    const f = fixtures[idx];
    const md = (f.matchday || 1) + rounds;
    const matchDate = new Date(startDate.getTime() + (md - 1) * 7 * 86400000);
    fixtures.push({
      id: `fix_${league.id}_m${md}_${f.awayClubId}_${f.homeClubId}`,
      competitionId: league.id,
      competitionName: league.name,
      competitionType: f.competitionType,
      date: matchDate.toISOString().slice(0, 10),
      matchday: md,
      homeClubId: f.awayClubId,
      awayClubId: f.homeClubId,
      homeName: f.awayName,
      awayName: f.homeName,
      isKnockout: false,
      isDerby: f.isDerby,
      played: false,
    });
  }

  return fixtures;
}

export function buildCupDraw(
  compSeed: (typeof CUP_SEEDS)[number],
  eligibleClubs: Club[],
  seasonYear: number,
  rng: () => number
): Competition {
  // Select up to 16 or 8 clubs for clean bracket
  const sorted = [...eligibleClubs].sort((a, b) => b.reputation - a.reputation);
  const bracketSize = sorted.length >= 16 ? 16 : sorted.length >= 8 ? 8 : 4;
  // Mix top clubs and lower-tier qualifiers (supports Russian Cup lower-division pathway & FA Cup giant-killings)
  const selected = sorted.slice(0, Math.ceil(bracketSize * 0.65));
  const rest = sorted.slice(Math.ceil(bracketSize * 0.65));
  while (selected.length < bracketSize && rest.length > 0) {
    const pickIdx = randInt(0, rest.length - 1, rng);
    selected.push(rest.splice(pickIdx, 1)[0]);
  }
  // Shuffle
  for (let i = selected.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }

  const roundNames =
    bracketSize === 16
      ? ['Round of 16', 'Quarter-Finals', 'Semi-Finals', 'Final']
      : bracketSize === 8
        ? ['Quarter-Finals', 'Semi-Finals', 'Final']
        : ['Semi-Finals', 'Final'];

  const firstRoundTies: CupTie[] = [];
  const startMonth = compSeed.type === 'Continental' ? 1 : 10;
  const startYear = compSeed.type === 'Continental' ? seasonYear + 1 : seasonYear;
  const baseDate = new Date(Date.UTC(startYear, startMonth, 12)).toISOString().slice(0, 10);

  for (let i = 0; i < selected.length; i += 2) {
    if (!selected[i] || !selected[i + 1]) continue;
    firstRoundTies.push({
      id: `tie_${compSeed.id}_r0_${i / 2}`,
      homeClubId: selected[i].id,
      awayClubId: selected[i + 1].id,
      date: baseDate,
      played: false,
    });
  }

  const rounds: CupRound[] = roundNames.map((name, idx) => ({
    name,
    ties: idx === 0 ? firstRoundTies : [],
  }));

  return {
    id: compSeed.id,
    name: compSeed.name,
    type: compSeed.type,
    countryId: compSeed.countryId,
    confederation: compSeed.confederation,
    isHistorical: compSeed.isHistorical,
    prizeMoney: compSeed.prizeMoney,
    reputation: compSeed.reputation,
    currentRoundIndex: 0,
    rounds,
  };
}

export interface GeneratedWorld {
  countries: Country[];
  leagues: League[];
  clubs: Club[];
  aiPlayers: AIPlayer[];
  competitions: Competition[];
}

export function generateFootballWorld(seasonStartYear: number, seed = 20260801): GeneratedWorld {
  const rng = createRng(seed);
  const countries: Country[] = ALL_COUNTRIES.map((c) => ({ ...c }));
  const countryById = new Map<string, Country>(countries.map((c) => [c.id, c]));

  const leagues: League[] = [];
  const clubs: Club[] = [];
  const aiPlayers: AIPlayer[] = [];
  const clubsById = new Map<string, Club>();

  let clubSeq = 1;
  let playerSeq = 1;

  for (const lSeed of LEAGUE_SEEDS) {
    const country = countryById.get(lSeed.countryId)!;
    const leagueClubs: Club[] = [];
    const usedNames = new Set<string>();

    // 1. Add real clubs defined in seed
    for (const rc of lSeed.realClubs) {
      if (leagueClubs.length >= lSeed.clubCount) break;
      usedNames.add(rc.name);
      const clubId = `club_${lSeed.id}_${clubSeq++}`;
      const manager: ManagerProfile = {
        id: `mgr_${clubId}`,
        name: generateAIPlayerName(country, rng),
        nationality: country.name,
        age: randInt(37, 64, rng),
        reputation: Math.min(98, rc.rep + randInt(-4, 4, rng)),
        formation: pick(FORMATIONS, rng),
        tacticalStyle: pick(TACTICAL_STYLES, rng),
        youthTrust: randInt(40, 88, rng),
        experience: randInt(35, 95, rng),
        yearsAtClub: randInt(1, 7, rng),
      };

      const club: Club = {
        id: clubId,
        name: rc.name,
        shortName: rc.shortName,
        countryId: lSeed.countryId,
        leagueId: lSeed.id,
        reputation: rc.rep,
        stadium: rc.stadium,
        capacity: rc.capacity,
        finances: Math.round(rc.rep * rc.rep * 22000),
        transferBudget: Math.round(rc.rep * rc.rep * 8500),
        wageBudget: Math.round(rc.rep * 22000),
        facilities: Math.min(20, Math.max(5, Math.round(rc.rep / 5))),
        academyRating: Math.min(20, Math.max(5, Math.round((rc.rep + country.youthRating * 0.25) / 6))),
        coachingQuality: Math.min(20, Math.max(5, Math.round(rc.rep / 5))),
        primaryColor: rc.primary,
        secondaryColor: rc.secondary,
        manager,
        rivalryIds: [],
        trophies: rc.rep >= 85 ? [`${lSeed.name} Champions`, 'Domestic Cup'] : [],
        squadIds: [],
      };
      leagueClubs.push(club);
    }

    // 2. Fill remaining clubs up to lSeed.clubCount
    let cityIdx = 0;
    while (leagueClubs.length < lSeed.clubCount) {
      const city = lSeed.cityPool[cityIdx % lSeed.cityPool.length];
      cityIdx++;
      const suffix = lSeed.suffixPool[0] === '' ? '' : ` ${pick(lSeed.suffixPool, rng)}`;
      let candidateName = suffix === ' Al-' ? `Al-${city}` : `${city}${suffix}`.trim();
      if (usedNames.has(candidateName)) {
        candidateName = `${city} Athletic`;
      }
      if (usedNames.has(candidateName)) {
        candidateName = `${city} Town ${leagueClubs.length + 1}`;
      }
      usedNames.add(candidateName);

      const clubId = `club_${lSeed.id}_${clubSeq++}`;
      const baseRep = Math.max(38, Math.min(92, lSeed.reputation - randInt(0, 12, rng)));
      const palette = pick(PALETTE_PAIRS, rng);
      const shortRaw = candidateName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'CLB';

      const manager: ManagerProfile = {
        id: `mgr_${clubId}`,
        name: generateAIPlayerName(country, rng),
        nationality: country.name,
        age: randInt(34, 65, rng),
        reputation: Math.max(30, baseRep + randInt(-6, 6, rng)),
        formation: pick(FORMATIONS, rng),
        tacticalStyle: pick(TACTICAL_STYLES, rng),
        youthTrust: randInt(45, 90, rng),
        experience: randInt(25, 85, rng),
        yearsAtClub: randInt(1, 5, rng),
      };

      const club: Club = {
        id: clubId,
        name: candidateName,
        shortName: shortRaw,
        countryId: lSeed.countryId,
        leagueId: lSeed.id,
        reputation: baseRep,
        stadium: `${city} Arena`,
        capacity: lSeed.isYouth ? 3500 : Math.max(4000, baseRep * 450),
        finances: Math.round(baseRep * baseRep * (lSeed.isYouth ? 4000 : 12000)),
        transferBudget: Math.round(baseRep * baseRep * (lSeed.isYouth ? 1000 : 4000)),
        wageBudget: Math.round(baseRep * 8000),
        facilities: Math.min(20, Math.max(4, Math.round(baseRep / 5))),
        academyRating: Math.min(20, Math.max(5, Math.round((baseRep + 15) / 5.5))),
        coachingQuality: Math.min(20, Math.max(4, Math.round(baseRep / 5))),
        primaryColor: palette[0],
        secondaryColor: palette[1],
        manager,
        rivalryIds: [],
        trophies: [],
        squadIds: [],
      };
      leagueClubs.push(club);
    }

    // Assign local rivalries inside the same league (top pairs)
    if (leagueClubs.length >= 2) {
      leagueClubs[0].rivalryIds.push(leagueClubs[1].id);
      leagueClubs[1].rivalryIds.push(leagueClubs[0].id);
    }
    if (leagueClubs.length >= 4) {
      leagueClubs[2].rivalryIds.push(leagueClubs[3].id);
      leagueClubs[3].rivalryIds.push(leagueClubs[2].id);
    }

    // Generate AI squad for each club
    const squadTarget = lSeed.tier === 1 && !lSeed.isYouth ? 18 : 15;
    for (const club of leagueClubs) {
      clubs.push(club);
      clubsById.set(club.id, club);

      const usedNumbers = new Set<number>();
      for (let p = 0; p < squadTarget; p++) {
        const pos = p < SQUAD_POSITIONS.length ? SQUAD_POSITIONS[p] : pick(EXTRA_POSITIONS, rng);
        const isYouthClub = lSeed.isYouth;
        const isAcademySlot = isYouthClub || p >= 13;
        const age = isYouthClub
          ? randInt(15, 20, rng)
          : isAcademySlot
            ? randInt(16, 20, rng)
            : randInt(19, 34, rng);

        const baseOvr = Math.max(42, Math.min(92, club.reputation - (isAcademySlot ? randInt(10, 22, rng) : randInt(-3, 9, rng))));
        const potential = Math.min(96, Math.max(baseOvr + 2, baseOvr + randInt(3, age <= 20 ? 20 : 6, rng)));

        // Nationality: mostly domestic, ~25% foreign for senior tier 1/2 clubs
        const playerCountry =
          !isYouthClub && lSeed.tier <= 2 && rng() < 0.25 ? pick(countries, rng) : country;

        let shirt = p + 1;
        while (usedNumbers.has(shirt)) shirt++;
        usedNumbers.add(shirt);

        const aiId = `ai_${playerSeq++}`;
        const aiPlayer: AIPlayer = {
          id: aiId,
          name: generateAIPlayerName(playerCountry, rng),
          nationality: playerCountry.name,
          age,
          position: pos,
          clubId: club.id,
          squadTier: isYouthClub ? 'Youth' : isAcademySlot ? 'Reserve' : 'First Team',
          ovr: baseOvr,
          potential,
          shirtNumber: shirt,
          preferredFoot: rng() < 0.72 ? 'Right' : rng() < 0.85 ? 'Left' : 'Both',
          personality: pick(PERSONALITIES, rng),
          marketValue: Math.round(Math.pow(Math.max(1, baseOvr - 45), 2.3) * 14000 * (age <= 23 ? 1.35 : 0.9)),
          weeklyWage: Math.max(250, Math.round(Math.pow(Math.max(1, baseOvr - 40), 2.1) * 45)),
          contractEndSeason: seasonStartYear + randInt(1, 4, rng),
          injuredDays: 0,
          form: randInt(58, 82, rng),
          seasonStats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, avgRating: 6.7 },
          careerStats: {
            appearances: age > 18 ? (age - 18) * randInt(14, 30, rng) : randInt(0, 12, rng),
            goals: pos === 'ST' || pos === 'CF' || pos === 'LW' || pos === 'RW' ? Math.max(0, (age - 18) * randInt(4, 13, rng)) : Math.max(0, (age - 18) * randInt(0, 4, rng)),
            assists: Math.max(0, (age - 18) * randInt(1, 6, rng)),
            trophies: club.reputation > 82 && age > 23 ? randInt(1, 4, rng) : 0,
          },
          signatureMoves: generateAISignatureMoves(pos, baseOvr, pick(PERSONALITIES, rng), rng),
        };
        aiPlayers.push(aiPlayer);
        club.squadIds.push(aiId);
      }
    }

    const standings: StandingRow[] = leagueClubs.map((c) => ({
      clubId: c.id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
      form: [],
    }));

    const leagueObj: League = {
      id: lSeed.id,
      name: lSeed.name,
      countryId: lSeed.countryId,
      tier: lSeed.tier,
      isYouth: lSeed.isYouth,
      youthLevel: lSeed.youthLevel,
      reputation: lSeed.reputation,
      clubIds: leagueClubs.map((c) => c.id),
      rules: lSeed.rules,
      standings,
      fixtures: [],
      currentMatchday: 1,
      totalMatchdays: (leagueClubs.length % 2 === 0 ? leagueClubs.length - 1 : leagueClubs.length) * 2,
    };

    leagueObj.fixtures = buildRoundRobinFixtures(leagueObj.clubIds, leagueObj, seasonStartYear, clubsById);
    leagues.push(leagueObj);
  }

  // Build Domestic Cups & Continental Competitions
  const competitions: Competition[] = [];
  for (const cupSeed of CUP_SEEDS) {
    let eligible: Club[] = [];
    if (cupSeed.countryId) {
      if (cupSeed.type === 'Youth Cup') {
        eligible = clubs.filter((c) => c.countryId === cupSeed.countryId && (c.leagueId.includes('u18') || c.leagueId.includes('u19') || c.leagueId.includes('juvenil') || c.leagueId.includes('primavera') || c.reputation >= 72));
      } else {
        eligible = clubs.filter((c) => c.countryId === cupSeed.countryId && !leagues.find((l) => l.id === c.leagueId)?.isYouth);
      }
    } else if (cupSeed.confederation) {
      const confCountries = new Set(countries.filter((c) => c.confederation === cupSeed.confederation).map((c) => c.id));
      eligible = clubs.filter((c) => confCountries.has(c.countryId) && !leagues.find((l) => l.id === c.leagueId)?.isYouth);
      if (cupSeed.id === 'cont_uel') {
        eligible = [...eligible].sort((a, b) => b.reputation - a.reputation).slice(12, 32);
      } else if (cupSeed.id === 'cont_uecl') {
        eligible = [...eligible].sort((a, b) => b.reputation - a.reputation).slice(28, 48);
      }
    }
    if (eligible.length >= 4) {
      competitions.push(buildCupDraw(cupSeed, eligible, seasonStartYear, rng));
    }
  }

  return { countries, leagues, clubs, aiPlayers, competitions };
}

export function getStartingClubForPathway(
  clubs: Club[],
  leagues: League[],
  countryId: string,
  pathway: string,
  age: number,
  rng?: () => number
): { club: Club; squadTier: 'U15' | 'U16' | 'U17' | 'U18' | 'U19' | 'U21' | 'Reserve' | 'First Team' } {
  const leagueById = new Map(leagues.map((l) => [l.id, l]));
  const domesticClubs = clubs.filter((c) => c.countryId === countryId);
  const pool = domesticClubs.length > 0 ? domesticClubs : clubs;

  const youthClubs = pool.filter((c) => leagueById.get(c.leagueId)?.isYouth);
  const seniorTop = pool.filter((c) => leagueById.get(c.leagueId)?.tier === 1).sort((a, b) => b.reputation - a.reputation);
  const seniorMid = pool.filter((c) => {
    const t = leagueById.get(c.leagueId)?.tier ?? 1;
    return t === 2 || t === 3;
  });
  const seniorLower = pool.filter((c) => (leagueById.get(c.leagueId)?.tier ?? 1) >= 3);

  const pickOrFallback = (candidates: Club[], fallbackIdx: number): Club => {
    if (candidates.length === 0) return youthClubs[0] || pool[0];
    if (rng) return pick(candidates, rng);
    return candidates[Math.min(Math.max(0, fallbackIdx), candidates.length - 1)] || pool[0];
  };

  const defaultYouthTier = age <= 15 ? 'U15' : age === 16 ? 'U16' : age === 17 ? 'U17' : age === 18 ? 'U18' : age === 19 ? 'U19' : 'U21';

  if (pathway === 'Academy Prospect') {
    const academyPool = seniorTop.length > 0 ? seniorTop.slice(0, Math.min(12, seniorTop.length)) : youthClubs;
    const c = pickOrFallback(academyPool, 4);
    return { club: c, squadTier: age <= 18 ? defaultYouthTier : 'Reserve' };
  }
  if (pathway === 'Established Youth International') {
    const elitePool = seniorTop.slice(0, Math.min(6, seniorTop.length));
    const c = pickOrFallback(elitePool, 0);
    return { club: c, squadTier: age <= 17 ? defaultYouthTier : age <= 19 ? 'U21' : 'First Team' };
  }
  if (pathway === 'Undiscovered Wonderkid') {
    const c = pickOrFallback(seniorMid, 0);
    return { club: c, squadTier: age <= 16 ? defaultYouthTier : 'Reserve' };
  }
  if (pathway === 'Released Academy Player') {
    const lowerPool = seniorLower.length > 0 ? seniorLower : seniorMid;
    const c = pickOrFallback(lowerPool, 0);
    return { club: c, squadTier: age <= 16 ? 'U18' : 'Reserve' };
  }
  if (pathway === 'Semi-Professional Prospect') {
    const lowerPool = seniorLower.length > 0 ? seniorLower : seniorMid;
    const c = pickOrFallback(lowerPool, lowerPool.length - 1);
    return { club: c, squadTier: age <= 16 ? 'U18' : 'First Team' };
  }
  // Local Talent
  const c = pickOrFallback(seniorMid, Math.floor(seniorMid.length / 2));
  return { club: c, squadTier: age <= 17 ? defaultYouthTier : 'Reserve' };
}
