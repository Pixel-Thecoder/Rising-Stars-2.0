import {
  ActivePage,
  AIPlayer,
  AwardRecord,
  Club,
  DifficultyLevel,
  Fixture,
  GameState,
  KeyMomentFrequency,
  MatchPlayMode,
  MatchSpeed,
  MatchSummary,
  NewsItem,
  Objective,
  PersonalityType,
  PlayerAppearance,
  Position,
  PreferredFoot,
  SponsorshipOffer,
  StartingPathway,
  TransferOffer,
  TrophyRecord,
  UserPlayer,
} from '../types/game';
import {
  buildRoundRobinFixtures,
  buildWorldCompetitions,
  createRng,
  generateAIPlayerName,
  generateFootballWorld,
  getStartingClubForPathway,
  pick,
  randInt,
} from '../data/worldDatabase';
import { ALL_COUNTRIES } from '../data/countriesAndLeagues';
import {
  applySeasonalAgingAndDevelopment,
  calculateOverallRating,
  createInitialAttributes,
  determineSquadPromotion,
  emptyStatsBucket,
  getPathwayProfile,
} from './playerDevelopment';
import {
  advanceCupRound,
  applyMatchResultToStandings,
  computeLeagueLeaders,
  getAILeagueSeasonStats,
  getUserLeagueSeasonStats,
  simulateAllWorldFixturesUpToDate,
  sortLeagueStandings,
} from './competitionEngine';
import { createInitialWorldCup, getWorldCupRunnerUpName } from './worldCupEngine';
import {
  advanceToNextIntlEdition,
  createInternationalTournaments,
  getNextUserIntlMatch,
} from './internationalTournamentsEngine';
import { evaluatePostMatchInterview, InterviewContextFlags } from './interviewEngine';
import {
  createInitialSignatureMoves,
  evaluateSignatureMovesAfterMatch,
  generateAISignatureMoves,
} from './signatureMovesEngine';
import {
  buildMatchDecisionNote,
  createInitialDecisionMemory,
  recordDecision,
} from './decisionEngine';
import {
  computeAllLeagueRankings,
  getLeagueStrengthInfo,
} from './leagueRankingEngine';

export interface NewCareerConfig {
  firstName: string;
  surname: string;
  nationalityId: string;
  secondaryNationalityId?: string;
  startingAge: number;
  hometown: string;
  primaryPosition: Position;
  secondaryPosition?: Position;
  preferredFoot: PreferredFoot;
  heightCm: number;
  weightKg: number;
  playingStyle: string;
  archetype: string;
  shirtNumber: number;
  personality: PersonalityType;
  pathway: StartingPathway;
  difficulty: DifficultyLevel;
  appearance: PlayerAppearance;
  randomizeClub?: boolean;
  randomizeBaseStats?: boolean;
  seed?: number;
}

const QS_POSITIONS: Position[] = [
  'ST', 'CF', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LM', 'RM', 'LB', 'RB', 'CB', 'GK',
];
const QS_PERSONALITIES: PersonalityType[] = [
  'Professional', 'Ambitious', 'Confident', 'Quiet', 'Determined', 'Team-oriented', 'Competitive', 'Disciplined', 'Creative',
];
const QS_PATHWAYS: StartingPathway[] = [
  'Academy Prospect', 'Local Talent', 'Undiscovered Wonderkid', 'Released Academy Player', 'Semi-Professional Prospect', 'Established Youth International',
];
const QS_SKIN_TONES = ['#F5D0B5', '#E2B18C', '#C68B59', '#9C6B49', '#6B442A', '#4A2C18'];
const QS_HAIR_COLORS = ['#181412', '#3B281B', '#7A5438', '#C59A4D', '#8C3B2B', '#D1D5DB'];
const QS_HAIR_STYLES: PlayerAppearance['hairStyle'][] = ['Short', 'Fade', 'Curly', 'Long', 'Buzz', 'Braids', 'Slick'];
const QS_FACIAL_STYLES: PlayerAppearance['facialStyle'][] = ['Clean', 'Clean', 'Stubble'];
const QS_EYE_COLORS = ['#2F241D', '#4A3728', '#2C5282', '#2F855A', '#5F4B32'];
const QS_BOOT_COLORS = ['#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#F8FAFC', '#EC4899'];

const QS_STYLES_BY_POS: Record<Position, { styles: string[]; archetypes: string[]; secondaries: Position[]; minH: number; maxH: number }> = {
  GK: { styles: ['Shot-Stopper', 'Sweeper Keeper'], archetypes: ['Commanding Keeper', 'Reflex Specialist'], secondaries: [], minH: 184, maxH: 196 },
  CB: { styles: ['Ball-Playing Defender', 'Stopper'], archetypes: ['Defensive Anchor', 'Aerial Dominator'], secondaries: ['CDM', 'RB', 'LB'], minH: 181, maxH: 194 },
  LB: { styles: ['Attacking Fullback', 'Inverted Fullback'], archetypes: ['Tireless Engine', 'Overlapping Creator'], secondaries: ['LWB', 'LM', 'CB'], minH: 171, maxH: 182 },
  RB: { styles: ['Attacking Fullback', 'Inverted Fullback'], archetypes: ['Tireless Engine', 'Overlapping Creator'], secondaries: ['RWB', 'RM', 'CB'], minH: 171, maxH: 182 },
  LWB: { styles: ['Wing-Back'], archetypes: ['Wide Engine'], secondaries: ['LB', 'LM'], minH: 171, maxH: 182 },
  RWB: { styles: ['Wing-Back'], archetypes: ['Wide Engine'], secondaries: ['RB', 'RM'], minH: 171, maxH: 182 },
  CDM: { styles: ['Deep-Lying Playmaker', 'Ball-Winning Midfielder'], archetypes: ['Midfield Shield', 'Tempo Controller'], secondaries: ['CM', 'CB'], minH: 174, maxH: 188 },
  CM: { styles: ['Box-to-Box', 'Central Playmaker'], archetypes: ['Midfield Engine', 'Complete Midfielder'], secondaries: ['CAM', 'CDM'], minH: 172, maxH: 185 },
  CAM: { styles: ['Advanced Playmaker', 'Shadow Striker'], archetypes: ['Creative Maestro', 'Pocket Threat'], secondaries: ['CM', 'LW', 'RW'], minH: 168, maxH: 181 },
  LM: { styles: ['Wide Playmaker', 'Traditional Winger'], archetypes: ['Chance Creator', 'Direct Runner'], secondaries: ['LW', 'CM'], minH: 169, maxH: 181 },
  RM: { styles: ['Wide Playmaker', 'Traditional Winger'], archetypes: ['Chance Creator', 'Direct Runner'], secondaries: ['RW', 'CM'], minH: 169, maxH: 181 },
  LW: { styles: ['Inside Forward', 'Inverted Winger'], archetypes: ['Flair Dribbler', 'Cut-Inside Finisher'], secondaries: ['RW', 'ST', 'LM'], minH: 168, maxH: 182 },
  RW: { styles: ['Inside Forward', 'Inverted Winger'], archetypes: ['Flair Dribbler', 'Cut-Inside Finisher'], secondaries: ['LW', 'ST', 'RM'], minH: 168, maxH: 182 },
  ST: { styles: ['Complete Forward', 'Poacher', 'Pressing Forward'], archetypes: ['Clinical Finisher', 'Dynamic Striker'], secondaries: ['CF', 'LW', 'RW'], minH: 173, maxH: 190 },
  CF: { styles: ['False Nine', 'Second Striker'], archetypes: ['Link-Up Forward', 'Clinical Finisher'], secondaries: ['ST', 'CAM'], minH: 172, maxH: 186 },
};

export function createRandomQuickStartConfig(rng: () => number = Math.random): NewCareerConfig {
  const country = pick(ALL_COUNTRIES, rng);
  const firstName = pick(country.firstNames, rng);
  const surname = pick(country.surnames, rng);
  const hometown = pick(country.hometowns, rng);
  const primaryPosition = pick(QS_POSITIONS, rng);
  const posMeta = QS_STYLES_BY_POS[primaryPosition];
  const secondaryPosition =
    posMeta.secondaries.length > 0 && rng() < 0.78 ? pick(posMeta.secondaries, rng) : undefined;
  const preferredFoot: PreferredFoot = rng() < 0.62 ? 'Right' : rng() < 0.88 ? 'Left' : 'Both';
  const heightCm = randInt(posMeta.minH, posMeta.maxH, rng);
  const weightKg = Math.round(heightCm - 107 + randInt(-3, 5, rng));
  const shirtNumber = primaryPosition === 'GK' ? pick([1, 13, 22, 25, 31], rng) : randInt(2, 47, rng);

  return {
    firstName,
    surname,
    nationalityId: country.id,
    startingAge: 15,
    hometown,
    primaryPosition,
    secondaryPosition,
    preferredFoot,
    heightCm,
    weightKg,
    playingStyle: pick(posMeta.styles, rng),
    archetype: pick(posMeta.archetypes, rng),
    shirtNumber,
    personality: pick(QS_PERSONALITIES, rng),
    pathway: pick(QS_PATHWAYS, rng),
    difficulty: 'Normal',
    appearance: {
      skinTone: pick(QS_SKIN_TONES, rng),
      hairStyle: pick(QS_HAIR_STYLES, rng),
      hairColor: pick(QS_HAIR_COLORS, rng),
      facialStyle: pick(QS_FACIAL_STYLES, rng),
      eyeColor: pick(QS_EYE_COLORS, rng),
      bootColor: pick(QS_BOOT_COLORS, rng),
    },
    randomizeClub: true,
    randomizeBaseStats: true,
    seed: Math.floor(rng() * 1000000000) + 1,
  };
}

export function createNewCareer(config: NewCareerConfig): GameState {
  const seasonYear = 2026;
  const baseSeed = config.seed ?? Date.now();
  const world = generateFootballWorld(seasonYear, baseSeed % 1000000);
  const rng = createRng(baseSeed);
  const country = world.countries.find((c) => c.id === config.nationalityId) || world.countries[0];
  const { club: startingClub, squadTier } = getStartingClubForPathway(
    world.clubs,
    world.leagues,
    country.id,
    config.pathway,
    config.startingAge,
    config.randomizeClub ? rng : undefined
  );

  const prof = getPathwayProfile(config.pathway, config.startingAge);
  const attrs = createInitialAttributes(
    config.primaryPosition,
    config.secondaryPosition,
    config.pathway,
    config.startingAge,
    config.personality,
    config.randomizeBaseStats ? rng : undefined
  );
  const ovr = calculateOverallRating(attrs, config.primaryPosition);
  const truePotential = randInt(prof.potMin, prof.potMax, rng);
  const dobYear = seasonYear - config.startingAge;

  const isProAtStart = squadTier === 'First Team' || config.pathway === 'Semi-Professional Prospect';

  const player: UserPlayer = {
    id: 'user_player',
    firstName: config.firstName.trim() || 'Alex',
    surname: config.surname.trim() || 'Mercer',
    nationality: country.name,
    secondaryNationality: config.secondaryNationalityId
      ? world.countries.find((c) => c.id === config.secondaryNationalityId)?.name
      : undefined,
    dateOfBirth: `${dobYear}-04-14`,
    age: config.startingAge,
    hometown: config.hometown || country.hometowns[0] || 'London',
    primaryPosition: config.primaryPosition,
    secondaryPosition: config.secondaryPosition,
    positionFamiliarity: {
      [config.primaryPosition]: 100,
      ...(config.secondaryPosition ? { [config.secondaryPosition]: 78 } : {}),
    },
    preferredFoot: config.preferredFoot,
    heightCm: config.heightCm,
    weightKg: config.weightKg,
    playingStyle: config.playingStyle,
    archetype: config.archetype,
    shirtNumber: config.shirtNumber,
    appearance: config.appearance,
    personality: config.personality,
    pathway: config.pathway,

    attributes: attrs,
    ovr,
    potentialMin: prof.potMin,
    potentialMax: prof.potMax,
    truePotential,
    developmentSpeed: prof.devSpeed,

    clubId: startingClub.id,
    squadTier,
    squadRole: squadTier === 'First Team' ? 'Rotation Player' : 'Academy Prospect',
    contract: {
      clubId: startingClub.id,
      type: isProAtStart ? 'Professional' : 'Youth',
      weeklyWage: prof.wage,
      yearsRemaining: 2,
      endSeason: seasonYear + 2,
      releaseClause: prof.wage * 600,
      appearanceBonus: Math.round(prof.wage * 0.15),
      goalBonus: Math.round(prof.wage * 0.25),
      isLoan: false,
    },
    marketValue: Math.round(Math.pow(Math.max(1, ovr - 40), 2.2) * 18000),

    coachTrust: prof.coachTrust,
    teamTrust: 52,
    supporterOpinion: 50,
    morale: 74,
    confidence: 65,
    form: 64,

    energy: 96,
    fitness: 88,
    fatigue: 6,
    matchSharpness: 68,
    injuryRisk: 5,
    injury: null,

    experience: {
      youth: config.startingAge <= 17 ? 18 : 35,
      senior: isProAtStart ? 10 : 0,
      club: 12,
      international: config.pathway === 'Established Youth International' ? 22 : 0,
      bigMatch: 4,
      tournament: 0,
      leadership: 8,
      tactical: 15,
      position: 25,
    },
    reputation: {
      local: prof.repLocal,
      national: prof.repNat,
      international: config.pathway === 'Established Youth International' ? 12 : 2,
      club: 28,
      media: prof.repNat,
    },
    stats: {
      youthClub: emptyStatsBucket(),
      seniorClub: emptyStatsBucket(),
      youthInternational: emptyStatsBucket(),
      seniorInternational: emptyStatsBucket(),
      currentSeasonClub: emptyStatsBucket(),
      currentSeasonCup: emptyStatsBucket(),
      currentSeasonIntl: emptyStatsBucket(),
    },
    responsibilities: {
      academyMentoring: false,
      teamLeadership: false,
      viceCaptain: false,
      captain: false,
      tacticalLeader: false,
    },
    nationalTeamStatus: {
      currentLevel:
        config.pathway === 'Established Youth International'
          ? config.startingAge <= 16
            ? 'U17'
            : 'U19'
          : 'None',
      calledUp: config.pathway === 'Established Youth International',
      isCaptain: false,
      tournamentsPlayed: [],
    },
    trainingFocus: config.primaryPosition === 'GK' ? 'Goalkeeper Training' : 'Ball Control',
    trainingIntensity: 'Normal',
    retired: false,
  };

  // Seed initial teammate relationships for the player's club
  for (const teammate of world.aiPlayers.filter((p) => p.clubId === startingClub.id)) {
    teammate.relationship = {
      friendship: randInt(42, 68, rng),
      respect: randInt(40, 62, rng),
      chemistry: randInt(45, 65, rng),
      partnership: randInt(35, 58, rng),
    };
  }

  const startDate = `${seasonYear}-08-10`;
  const userLeague = world.leagues.find((l) => l.id === startingClub.leagueId);
  const youthMatch = findYouthLeagueAndClub(world.leagues, startingClub, world.clubs, squadTier);
  const targetLeague = squadTier !== 'First Team' && squadTier !== 'Reserve' && youthMatch.youthLeague ? youthMatch.youthLeague : userLeague;

  const upcomingFixtures = buildUserUpcomingFixtures(world.leagues, startingClub, squadTier, world.clubs, startDate);

  const objectives = generateObjectivesForPlayer(player, seasonYear);

  const initialNews: NewsItem[] = [
    {
      id: 'news_init_1',
      date: startDate,
      category: squadTier === 'First Team' ? 'Club' : 'Academy',
      headline: `${startingClub.name} confirm ${player.firstName} ${player.surname} (${player.age}) in ${squadTier} squad`,
      body: `${config.pathway} ${player.firstName} ${player.surname} joins ${startingClub.name}'s ${squadTier} setup ahead of the ${seasonYear}/${seasonYear + 1} campaign under manager ${startingClub.manager.name}.`,
      isUserRelated: true,
    },
    {
      id: 'news_init_2',
      date: startDate,
      category: 'World Cup',
      headline: `Road to the ${seasonYear} 48-Team World Cup heats up across six confederations`,
      body: `National team selectors are monitoring club and youth academies worldwide ahead of the expanded 12-group tournament.`,
      isUserRelated: false,
    },
  ];

  const worldCup = createInitialWorldCup(world.countries, seasonYear, '48-Team');
  const internationalTournaments = createInternationalTournaments(world.countries, seasonYear);
  const leagueRankings = computeAllLeagueRankings(
    world.leagues,
    world.countries,
    world.clubs,
    world.aiPlayers,
    world.competitions
  );

  return {
    version: '10.0.0',
    saveId: `career_${Date.now()}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    currentDate: startDate,
    season: seasonYear,
    dayOfSeason: 1,
    transferWindowOpen: true,
    settings: {
      difficulty: config.difficulty,
      matchMode: 'Hybrid',
      autosave: true,
      worldCupFormat: '48-Team',
      simSpeed: 'Normal',
      keyMomentFrequency: 'Selective',
    },
    player,
    signatureMoves: createInitialSignatureMoves(),
    decisionMemory: createInitialDecisionMemory(),
    countries: world.countries,
    leagues: world.leagues,
    leagueRankings,
    leagueRankingHistory: [],
    clubs: world.clubs,
    aiPlayers: world.aiPlayers,
    competitions: world.competitions,
    upcomingFixtures,
    recentMatches: [],
    objectives,
    transferOffers: [],
    sponsorships: [],
    interviews: [],
    askedQuestionIds: [],
    news: initialNews,
    timeline: [
      {
        id: 'tl_start',
        date: startDate,
        season: seasonYear,
        type: 'Milestone',
        title: `Career Begins at ${startingClub.name}`,
        description: `Entered football at age ${player.age} via the ${player.pathway} pathway (${targetLeague?.name || 'Academy'}).`,
      },
    ],
    seasonHistory: [],
    awardsHistory: [],
    trophies: [],
    achievementsUnlocked: [],
    worldCup,
    worldCupHistory: [],
    internationalTournaments,
  };
}

export function findYouthLeagueAndClub(
  leagues: GameState['leagues'],
  club: Club,
  allClubs: Club[],
  squadTier: UserPlayer['squadTier']
): { youthLeague: GameState['leagues'][number] | undefined; youthClubId: string } {
  const youthLeagues = leagues.filter((l) => l.countryId === club.countryId && l.isYouth);
  if (youthLeagues.length === 0) return { youthLeague: undefined, youthClubId: club.id };

  const preferU18 = squadTier === 'U15' || squadTier === 'U16' || squadTier === 'U17' || squadTier === 'U18';
  const youthLeague =
    youthLeagues.find((l) => (preferU18 ? l.youthLevel === 'U18' || l.youthLevel === 'U19' : l.youthLevel === 'U21')) ||
    youthLeagues[0];

  const clubsById = new Map(allClubs.map((c) => [c.id, c]));
  const baseName = club.name.toLowerCase();
  const shortBase = club.shortName.toLowerCase();
  const matchedId =
    youthLeague.clubIds.find((cid) => {
      const yName = (clubsById.get(cid)?.name || '').toLowerCase();
      return yName.startsWith(baseName) || (shortBase.length >= 3 && yName.startsWith(shortBase));
    }) ||
    youthLeague.clubIds[0] ||
    club.id;

  return { youthLeague, youthClubId: matchedId };
}

function daysBetweenIso(earlierIso: string, laterIso: string): number {
  const a = Date.parse(`${earlierIso}T00:00:00Z`);
  const b = Date.parse(`${laterIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 9999;
  return Math.round((b - a) / 86400000);
}

export function buildUserUpcomingFixtures(
  leagues: GameState['leagues'],
  club: Club,
  squadTier: UserPlayer['squadTier'],
  allClubs: Club[],
  fromDate: string,
  competitions?: GameState['competitions'],
  internationalTournaments?: GameState['internationalTournaments'],
  userCountryId?: string,
  worldCup?: GameState['worldCup']
): Fixture[] {
  const clubLeague = leagues.find((l) => l.id === club.leagueId);
  const { youthLeague, youthClubId } = findYouthLeagueAndClub(leagues, club, allClubs, squadTier);
  const clubsById = new Map(allClubs.map((c) => [c.id, c]));

  // Gather unplayed International Tournament & World Cup fixtures involving the user's nation.
  // - Due fixtures (date <= fromDate, within active 28-day window) rise to the front for Next Match.
  // - Future fixtures (date > fromDate) sit chronologically behind earlier club fixtures and stay date-locked until due.
  const dueIntlFixtures: Fixture[] = [];
  const futureIntlFixtures: Fixture[] = [];
  const pushIntlCandidate = (fx: Fixture) => {
    if (!fx.date || fx.date <= fromDate) {
      const overdueDays = fx.date ? daysBetweenIso(fx.date, fromDate) : 0;
      if (overdueDays <= 28) {
        dueIntlFixtures.push(fx);
      }
    } else {
      futureIntlFixtures.push(fx);
    }
  };

  if (internationalTournaments && userCountryId) {
    for (const t of internationalTournaments) {
      const nextMatch = getNextUserIntlMatch(t, userCountryId);
      if (!nextMatch) continue;
      const isKo = nextMatch.stage !== 'Group';
      pushIntlCandidate({
        id: nextMatch.id,
        competitionId: t.id,
        competitionName: isKo ? `${t.name} ${t.editionLabel} (${nextMatch.stage})` : `${t.name} ${t.editionLabel}`,
        competitionType: 'International',
        date: nextMatch.date || fromDate,
        homeClubId: nextMatch.homeId,
        awayClubId: nextMatch.awayId,
        homeName: nextMatch.homeName,
        awayName: nextMatch.awayName,
        isKnockout: isKo,
        played: false,
      });
    }
  }

  if (worldCup && worldCup.phase !== 'Completed' && userCountryId) {
    const wcPool = worldCup.phase === 'Knockout' ? worldCup.knockoutMatches : worldCup.groupMatches;
    const nextWcMatch = wcPool
      .filter((m) => !m.played && (m.homeId === userCountryId || m.awayId === userCountryId))
      .sort((a, b) => (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31'))[0];
    if (nextWcMatch) {
      const isKo = nextWcMatch.stage !== 'Group';
      pushIntlCandidate({
        id: nextWcMatch.id,
        competitionId: `wc_${worldCup.year}`,
        competitionName: `FIFA World Cup ${worldCup.year} (${nextWcMatch.stage})`,
        competitionType: 'World Cup',
        date: nextWcMatch.date || fromDate,
        homeClubId: nextWcMatch.homeId,
        awayClubId: nextWcMatch.awayId,
        homeName: nextWcMatch.homeName,
        awayName: nextWcMatch.awayName,
        isKnockout: isKo,
        played: false,
      });
    }
  }

  dueIntlFixtures.sort((a, b) => a.date.localeCompare(b.date));

  // Gather unplayed cup / continental ties involving the user's senior club
  const cupFixtures: Fixture[] = [];
  if (competitions && (squadTier === 'First Team' || squadTier === 'Reserve')) {
    for (const comp of competitions) {
      const round = comp.rounds[comp.currentRoundIndex];
      if (!round) continue;
      for (const tie of round.ties) {
        if (tie.played || tie.date < fromDate) continue;
        if (tie.homeClubId !== club.id && tie.awayClubId !== club.id) continue;
        const h = clubsById.get(tie.homeClubId);
        const a = clubsById.get(tie.awayClubId);
        if (!h || !a) continue;
        cupFixtures.push({
          id: tie.id,
          competitionId: comp.id,
          competitionName: `${comp.name} (${round.name})`,
          competitionType:
            comp.type === 'Continental' || comp.type === 'Youth Continental' ? 'Continental' : 'Domestic Cup',
          date: tie.date,
          homeClubId: h.id,
          awayClubId: a.id,
          homeName: h.name,
          awayName: a.name,
          isKnockout: true,
          played: false,
        });
      }
    }
  }

  // If player is in Youth Academy (U15-U21), schedule their academy matches (plus any due senior international fixtures)
  if (squadTier !== 'First Team' && squadTier !== 'Reserve' && youthLeague) {
    const youthFixtures = youthLeague.fixtures
      .filter((f) => !f.played && f.date >= fromDate && (f.homeClubId === youthClubId || f.awayClubId === youthClubId))
      .slice(0, 8)
      .map((f) => ({
        ...f,
        homeClubId: f.homeClubId === youthClubId ? club.id : f.homeClubId,
        awayClubId: f.awayClubId === youthClubId ? club.id : f.awayClubId,
        homeName: f.homeClubId === youthClubId ? `${club.name} ${squadTier}` : f.homeName.replace(/\bU\d+\b/, squadTier),
        awayName: f.awayClubId === youthClubId ? `${club.name} ${squadTier}` : f.awayName.replace(/\bU\d+\b/, squadTier),
      }));
    const mergedYouth = [...dueIntlFixtures, ...youthFixtures].slice(0, 12);
    if (mergedYouth.length > 0) return mergedYouth;
  }

  const seniorFixtures = clubLeague
    ? clubLeague.fixtures.filter((f) => !f.played && f.date >= fromDate && (f.homeClubId === club.id || f.awayClubId === club.id)).slice(0, 8)
    : [];

  const upcomingClubAndFutureIntl = [...seniorFixtures, ...cupFixtures, ...futureIntlFixtures].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const merged = [...dueIntlFixtures, ...upcomingClubAndFutureIntl].slice(0, 12);
  if (merged.length > 0) return merged;

  // Fallback friendly if offseason
  const opp = allClubs.find((c) => c.id !== club.id && c.countryId === club.countryId) || allClubs[0];
  return [
    {
      id: `fix_friendly_${Date.now()}`,
      competitionId: 'friendly',
      competitionName: 'Pre-Season Friendly',
      competitionType: 'Friendly',
      date: fromDate,
      homeClubId: club.id,
      awayClubId: opp.id,
      homeName: club.name,
      awayName: opp.name,
      isKnockout: false,
      played: false,
    },
  ];
}

export function generateObjectivesForPlayer(player: UserPlayer, season: number): Objective[] {
  const isYouth = player.squadTier !== 'First Team' && player.squadTier !== 'Reserve';
  const isAtt = ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(player.primaryPosition);
  const isGK = player.primaryPosition === 'GK';

  return [
    {
      id: `obj_daily_train_${season}`,
      horizon: 'Training',
      title: 'Complete Training Sessions',
      description: 'Maintain high effort across club training sessions.',
      target: 3,
      progress: 0,
      metric: 'training_sessions',
      completed: false,
      rewardText: '+3 Coach Trust',
      seasonCreated: season,
    },
    {
      id: `obj_weekly_trust_${season}`,
      horizon: 'Weekly',
      title: isYouth ? 'Impress Youth Coaches' : 'Secure Manager Confidence',
      description: 'Raise Coach Trust to unlock greater matchday responsibility.',
      target: isYouth ? 60 : 72,
      progress: Math.round(player.coachTrust),
      metric: 'coach_trust',
      completed: player.coachTrust >= (isYouth ? 60 : 72),
      rewardText: 'Squad Promotion Progress',
      seasonCreated: season,
    },
    {
      id: `obj_season_apps_${season}`,
      horizon: 'Seasonal',
      title: isYouth ? 'Break Into Senior Action' : 'Establish Season Appearances',
      description: 'Earn consistent minutes across domestic competitions.',
      target: isYouth ? 10 : 20,
      progress: player.stats.currentSeasonClub.appearances,
      metric: 'appearances',
      completed: false,
      rewardText: '+5 Local Reputation',
      seasonCreated: season,
    },
    {
      id: `obj_season_contrib_${season}`,
      horizon: 'Seasonal',
      title: isGK ? 'Command the Penalty Box' : isAtt ? 'Contribute Goals' : 'Create Chances & Assists',
      description: isGK ? 'Keep clean sheets for your side.' : isAtt ? 'Deliver decisive finishing in front of goal.' : 'Supply assists and tempo control.',
      target: isGK ? 5 : isAtt ? 8 : 5,
      progress: isGK ? player.stats.currentSeasonClub.cleanSheets : isAtt ? player.stats.currentSeasonClub.goals : player.stats.currentSeasonClub.assists,
      metric: isGK ? 'clean_sheets' : isAtt ? 'goals' : 'assists',
      completed: false,
      rewardText: '+6 Confidence & Media Attention',
      seasonCreated: season,
    },
    {
      id: `obj_longterm_wc_${season}`,
      horizon: 'Long-Term',
      title: 'Represent Country at the World Cup',
      description: 'Develop into an international-caliber player and play on the World Cup stage.',
      target: 1,
      progress: 0,
      metric: 'world_cup_apps',
      completed: false,
      rewardText: 'Global Legend Milestone',
      seasonCreated: season,
    },
  ];
}

export function advanceCalendarDays(state: GameState, days: number): { state: GameState; notifications: string[] } {
  const notifications: string[] = [];
  const rng = createRng(Date.now() + state.dayOfSeason);

  const cur = new Date(state.currentDate + 'T00:00:00Z');
  cur.setUTCDate(cur.getUTCDate() + days);
  const newDate = cur.toISOString().slice(0, 10);

  state.currentDate = newDate;
  state.dayOfSeason += days;

  // Recover energy & fatigue naturally each day
  const recBonus = state.player.attributes.physical.recovery / 20;
  state.player.energy = Math.min(100, Math.round(state.player.energy + days * (5.5 + recBonus)));
  state.player.fatigue = Math.max(0, Math.round(state.player.fatigue - days * (4.5 + recBonus * 0.5)));
  state.player.injuryRisk = Math.max(3, Math.round(state.player.fatigue * 0.5));

  // Injury rehabilitation progression
  if (state.player.injury) {
    state.player.injury.daysRemaining -= days;
    state.player.injury.rehabProgress = Math.min(
      100,
      Math.round(((state.player.injury.totalDays - Math.max(0, state.player.injury.daysRemaining)) / state.player.injury.totalDays) * 100)
    );
    if (state.player.injury.daysRemaining <= 0) {
      notifications.push(`Cleared for full training after recovering from ${state.player.injury.name}.`);
      state.news.unshift({
        id: `news_rec_${Date.now()}`,
        date: newDate,
        category: 'Club',
        headline: `${state.player.firstName} ${state.player.surname} returns to full training`,
        body: `Medical staff have cleared the ${state.player.primaryPosition} to rejoin full squad drills.`,
        isUserRelated: true,
      });
      state.player.injury = null;
      state.player.fitness = Math.max(76, state.player.fitness);
    }
  }

  // Transfer windows: Aug 1-31 & Jan 1-31
  const month = cur.getUTCMonth() + 1;
  state.transferWindowOpen = month === 8 || month === 1 || month === 7;

  // Generate realistic transfer / loan / pro-contract offers periodically
  if (state.transferWindowOpen && state.transferOffers.filter((o) => o.status === 'Pending').length < 3 && rng() < 0.35) {
    const newOffer = maybeGenerateOffer(state, rng);
    if (newOffer) {
      state.transferOffers.unshift(newOffer);
      notifications.push(`New ${newOffer.type} offer from ${newOffer.clubName}!`);
    }
  }

  // Simulate world league matches up to newDate (preserve user's next unplayed fixture only if its date hasn't already passed)
  const clubsById = new Map(state.clubs.map((c) => [c.id, c]));
  const activeNextFix = state.upcomingFixtures[0];
  const skipFixtureId = activeNextFix && activeNextFix.date >= newDate ? activeNextFix.id : undefined;
  simulateAllWorldFixturesUpToDate(
    state.leagues,
    clubsById,
    state.aiPlayers,
    state.player.clubId,
    newDate,
    state.dayOfSeason * 1337,
    skipFixtureId
  );

  // Advance cups up to newDate
  for (const comp of state.competitions) {
    const cupMsg = advanceCupRound(comp, clubsById, state.aiPlayers, state.player.clubId, newDate, state.dayOfSeason * 911);
    if (cupMsg) {
      notifications.push(cupMsg);
      state.news.unshift({
        id: `news_cup_${comp.id}_${state.season}`,
        date: newDate,
        category: 'Club',
        headline: cupMsg,
        body: `Historic celebrations follow the conclusion of the ${comp.name}.`,
        isUserRelated: comp.winnerClubId === state.player.clubId,
      });
      if (comp.winnerClubId === state.player.clubId) {
        const userClub = clubsById.get(state.player.clubId);
        const trophyMsg = awardTrophyToUser(state, {
          name: `${comp.name}`,
          competitionType: comp.type === 'Continental' ? 'Continental' : 'Domestic Cup',
          season: state.season,
          seasonLabel: `${state.season}/${state.season + 1}`,
          date: newDate,
          clubOrNation: userClub?.name || 'Your Club',
          wonByUser: true,
        });
        if (trophyMsg) notifications.push(trophyMsg);
      }
    }
  }

  // Check if any league just finished its season schedule and crown champions immediately
  const leagueTrophyMsgs = checkAndAwardCompletedLeagueTrophies(state, false);
  notifications.push(...leagueTrophyMsgs);

  // Check National Team call-up periodically
  const userCountry = state.countries.find((c) => c.name === state.player.nationality);
  if (userCountry && !state.player.nationalTeamStatus.calledUp && rng() < 0.14) {
    const neededOvr = Math.max(54, Math.round(92 - userCountry.fifaRanking * 0.45));
    if (state.player.ovr >= neededOvr && state.player.age >= 17) {
      state.player.nationalTeamStatus.calledUp = true;
      state.player.nationalTeamStatus.currentLevel = 'Senior';
      state.player.reputation.international = Math.min(100, state.player.reputation.international + 12);
      notifications.push(`SENIOR CALL-UP: ${userCountry.name} selected you for international duty!`);
      state.timeline.unshift({
        id: `tl_intl_${Date.now()}`,
        date: newDate,
        season: state.season,
        type: 'International',
        title: `First Senior Call-Up — ${userCountry.name}`,
        description: `Earned selection for the ${userCountry.name} senior national squad at age ${state.player.age}.`,
      });
      state.news.unshift({
        id: `news_intl_${Date.now()}`,
        date: newDate,
        category: 'International',
        headline: `${userCountry.name} hand maiden senior call-up to ${state.player.firstName} ${state.player.surname}`,
        body: `Impressive club displays have earned the ${state.player.age}-year-old a place in the national setup.`,
        isUserRelated: true,
      });
    } else if (state.player.age <= 20 && state.player.ovr >= neededOvr - 16 && state.player.nationalTeamStatus.currentLevel === 'None') {
      const yLvl = state.player.age <= 16 ? 'U17' : state.player.age <= 18 ? 'U19' : 'U21';
      state.player.nationalTeamStatus.calledUp = true;
      state.player.nationalTeamStatus.currentLevel = yLvl;
      notifications.push(`Youth International Call-Up: ${userCountry.name} ${yLvl}!`);
    }
  }

  // Check End-of-Season transition (June 15 of season + 1)
  if (cur.getUTCFullYear() > state.season && ((month === 6 && cur.getUTCDate() >= 15) || month > 6)) {
    const seasonMsgs = processSeasonTransition(state, rng);
    notifications.push(...seasonMsgs);
  }

  // Refresh user upcoming fixtures
  const club = clubsById.get(state.player.clubId)!;
  const activeIntlCountryId =
    state.player.nationalTeamStatus.currentLevel === 'Senior'
      ? state.countries.find((c) => c.name === state.player.nationality)?.id
      : undefined;
  state.upcomingFixtures = buildUserUpcomingFixtures(
    state.leagues,
    club,
    state.player.squadTier,
    state.clubs,
    state.currentDate,
    state.competitions,
    state.internationalTournaments,
    activeIntlCountryId,
    state.worldCup
  );
  state.updatedAt = new Date().toISOString();

  return { state: { ...state }, notifications };
}

function maybeGenerateOffer(state: GameState, rng: () => number): TransferOffer | null {
  const player = state.player;
  const currentClub = state.clubs.find((c) => c.id === player.clubId);
  if (!currentClub) return null;

  // Youth academy player turning 16/17 with high trust gets Pro Contract offer from own club
  if (player.contract.type === 'Youth' && player.age >= 16 && player.coachTrust >= 58) {
    return {
      id: `off_pro_${Date.now()}`,
      clubId: currentClub.id,
      clubName: currentClub.name,
      leagueName: state.leagues.find((l) => l.id === currentClub.leagueId)?.name || 'League',
      countryFlag: state.countries.find((c) => c.id === currentClub.countryId)?.flag || '⚽',
      type: 'Pro Contract',
      fee: 0,
      weeklyWage: Math.max(1200, Math.round(player.ovr * 45)),
      contractYears: 3,
      promisedRole: player.ovr >= currentClub.reputation - 8 ? 'Rotation Player' : 'Fringe Player',
      releaseClause: Math.max(1500000, player.marketValue * 2),
      expiresDate: state.currentDate,
      status: 'Pending',
    };
  }

  // Find interested clubs matching player OVR
  const candidates = state.clubs.filter(
    (c) =>
      c.id !== currentClub.id &&
      Math.abs(c.reputation - (player.ovr + 4)) <= 12 &&
      !state.leagues.find((l) => l.id === c.leagueId)?.isYouth
  );
  if (candidates.length === 0) return null;
  const suitor = pick(candidates, rng);
  const suitorLeague = state.leagues.find((l) => l.id === suitor.leagueId);
  const suitorCountry = state.countries.find((c) => c.id === suitor.countryId);
  const leagueStrength = getLeagueStrengthInfo(state.leagueRankings, suitor.leagueId);
  const prestigeMultiplier = leagueStrength ? 0.8 + leagueStrength.strengthScore / 140 : 1.0;

  const isLoan = player.age <= 21 && player.squadTier !== 'First Team' && rng() < 0.65;

  return {
    id: `off_${Date.now()}_${Math.floor(rng() * 1000)}`,
    clubId: suitor.id,
    clubName: suitor.name,
    leagueName: suitorLeague?.name || 'League',
    countryFlag: suitorCountry?.flag || '⚽',
    type: isLoan ? 'Loan' : 'Transfer',
    fee: isLoan ? 0 : Math.max(250000, Math.round(player.marketValue * (0.9 + rng() * 0.35) * prestigeMultiplier)),
    weeklyWage: Math.max(player.contract.weeklyWage + 250, Math.round(player.ovr * 75 * prestigeMultiplier)),
    contractYears: isLoan ? 1 : 4,
    promisedRole: player.ovr >= suitor.reputation - 4 ? 'First-Team Regular' : 'Rotation Player',
    releaseClause: Math.max(3000000, Math.round(player.marketValue * 2.5 * prestigeMultiplier)),
    expiresDate: state.currentDate,
    status: 'Pending',
  };
}

export function processMatchCompletion(
  state: GameState,
  summary: MatchSummary
): { state: GameState; milestoneMsgs: string[] } {
  const milestoneMsgs: string[] = [];
  const p = state.player;
  const perf = summary.userPerformance;
  const isYouth = summary.competitionType === 'Youth League';
  const isIntl = summary.competitionType === 'International' || summary.competitionType === 'World Cup';

  // Mark league fixture played and update standings
  const league = state.leagues.find((l) => l.id === state.clubs.find((c) => c.id === p.clubId)?.leagueId);
  if (summary.competitionType === 'League' || summary.competitionType === 'Youth League') {
    const fixInLeague = state.leagues
      .flatMap((l) => l.fixtures)
      .find((f) => f.id === summary.fixtureId);
    if (fixInLeague) {
      fixInLeague.played = true;
      fixInLeague.result = summary;
      const fixLeague = state.leagues.find((l) => l.id === fixInLeague.competitionId);
      if (fixLeague) {
        const homeStandingId = fixLeague.standings.some((s) => s.clubId === summary.homeId)
          ? summary.homeId
          : fixInLeague.homeClubId;
        const awayStandingId = fixLeague.standings.some((s) => s.clubId === summary.awayId)
          ? summary.awayId
          : fixInLeague.awayClubId;
        applyMatchResultToStandings(fixLeague, homeStandingId, awayStandingId, summary.homeGoals, summary.awayGoals);
      }
    }
  }

  // Credit NPC teammates & opponents from played club matches so Squad stats, Golden Boot, and Assist Leaders reflect user matches
  if (!isIntl) {
    const isLeagueMatch =
      summary.competitionType === 'League' || summary.competitionType === 'Youth League';
    const aiById = new Map(state.aiPlayers.map((ai) => [ai.id, ai]));
    const clubsToCredit: { clubId: string; conceded: number }[] = [
      { clubId: summary.homeId, conceded: summary.awayGoals },
      { clubId: summary.awayId, conceded: summary.homeGoals },
    ];
    for (const { clubId, conceded } of clubsToCredit) {
      const clubSquad = state.aiPlayers.filter((ai) => ai.clubId === clubId && ai.injuredDays === 0);
      if (clubSquad.length === 0) continue;
      const gk =
        [...clubSquad].filter((a) => a.position === 'GK').sort((a, b) => b.ovr - a.ovr)[0] ||
        clubSquad.find((a) => a.position === 'GK');
      const userOnThisClub = clubId === p.clubId && perf && perf.minutesPlayed > 0 && perf.started;
      const outfieldCount = (gk ? 10 : 11) - (userOnThisClub && p.primaryPosition !== 'GK' ? 1 : 0);
      const sortedOut = clubSquad
        .filter((a) => a.id !== gk?.id)
        .sort((a, b) => {
          if (isYouth) {
            const ay = a.squadTier === 'Youth' || a.squadTier === 'Reserve' ? 1 : 0;
            const by = b.squadTier === 'Youth' || b.squadTier === 'Reserve' ? 1 : 0;
            if (ay !== by) return by - ay;
          }
          return b.ovr - a.ovr;
        });
      const xi = [
        ...(gk && !(userOnThisClub && p.primaryPosition === 'GK') ? [gk] : []),
        ...sortedOut.slice(0, Math.max(0, outfieldCount)),
      ];
      for (const starter of xi) {
        starter.seasonStats.appearances += 1;
        starter.careerStats.appearances += 1;
        if (!isLeagueMatch) {
          starter.seasonStats.cupAppearances = (starter.seasonStats.cupAppearances || 0) + 1;
        }
      }
      if (gk && conceded === 0 && !(userOnThisClub && p.primaryPosition === 'GK')) {
        gk.seasonStats.cleanSheets += 1;
      }
    }

    for (const ev of summary.events || []) {
      if (ev.type !== 'goal') continue;
      if (ev.actorId && ev.actorId !== p.id) {
        const scorer = aiById.get(ev.actorId);
        if (scorer) {
          scorer.seasonStats.goals += 1;
          scorer.careerStats.goals += 1;
          if (!isLeagueMatch) {
            scorer.seasonStats.cupGoals = (scorer.seasonStats.cupGoals || 0) + 1;
          }
        }
      }
      if (ev.assistId && ev.assistId !== p.id) {
        const assister = aiById.get(ev.assistId);
        if (assister) {
          assister.seasonStats.assists += 1;
          assister.careerStats.assists += 1;
          if (!isLeagueMatch) {
            assister.seasonStats.cupAssists = (assister.seasonStats.cupAssists || 0) + 1;
          }
        }
      }
    }
  }

  state.recentMatches.unshift(summary);
  if (state.recentMatches.length > 25) state.recentMatches.pop();

  const flags: InterviewContextFlags = {};

  if (perf && perf.minutesPlayed > 0) {
    const addBucket = (bucket: ReturnType<typeof emptyStatsBucket>) => {
      bucket.appearances += 1;
      if (perf.started) bucket.starts += 1;
      else bucket.subAppearances += 1;
      bucket.minutes += perf.minutesPlayed;
      bucket.goals += perf.goals;
      bucket.assists += perf.assists;
      bucket.shots += perf.shots;
      bucket.shotsOnTarget += perf.shotsOnTarget;
      bucket.passesCompleted += perf.passesCompleted;
      bucket.passesAttempted += perf.passesAttempted;
      bucket.keyPasses += perf.keyPasses;
      bucket.tacklesWon += perf.tackles;
      bucket.interceptions += perf.interceptions;
      bucket.saves += perf.saves;
      if (perf.yellowCard) bucket.yellowCards += 1;
      if (perf.redCard) bucket.redCards += 1;
      bucket.ratingSum += perf.rating;
      if (perf.potm) bucket.potmAwards += 1;
      const userCountryId = isIntl ? state.countries.find((c) => c.name === p.nationality)?.id : undefined;
      const isUserHome = isIntl && userCountryId ? summary.homeId === userCountryId : summary.homeId === p.clubId;
      const userGoalsConceded = isUserHome ? summary.awayGoals : summary.homeGoals;
      if (userGoalsConceded === 0) bucket.cleanSheets += 1;
    };

    if (isIntl) {
      const wasZeroCaps = p.stats.seniorInternational.appearances === 0;
      if (p.nationalTeamStatus.currentLevel === 'Senior') {
        addBucket(p.stats.seniorInternational);
        addBucket(p.stats.currentSeasonIntl);
        if (wasZeroCaps) {
          flags.isIntlDebut = true;
          milestoneMsgs.push('Milestone Unlocked: Senior International Debut!');
        }
      } else {
        addBucket(p.stats.youthInternational);
      }
      p.experience.international = Math.min(100, p.experience.international + 3);
      if (summary.competitionType === 'World Cup') {
        p.experience.tournament = Math.min(100, p.experience.tournament + 6);
        if (!state.achievementsUnlocked.includes('First World Cup Appearance')) {
          state.achievementsUnlocked.push('First World Cup Appearance');
          milestoneMsgs.push('Achievement Unlocked: First FIFA World Cup Appearance!');
        }
      }
    } else {
      const wasZeroSenior = p.stats.seniorClub.appearances === 0;
      const wasZeroProGoals = p.stats.seniorClub.goals === 0;
      if (isYouth) {
        addBucket(p.stats.youthClub);
        p.experience.youth = Math.min(100, p.experience.youth + 2);
      } else {
        addBucket(p.stats.seniorClub);
        p.experience.senior = Math.min(100, p.experience.senior + 2.5);
        if (wasZeroSenior) {
          flags.isFirstTeamDebut = true;
          state.achievementsUnlocked.push('First Senior Appearance');
          state.timeline.unshift({
            id: `tl_debut_${Date.now()}`,
            date: summary.date,
            season: state.season,
            type: 'Debut',
            title: 'First-Team Debut',
            description: `Made senior debut against ${summary.homeId === p.clubId ? summary.awayName : summary.homeName} (Rating ${perf.rating.toFixed(1)}).`,
          });
          milestoneMsgs.push('Milestone Unlocked: First-Team Debut!');
        }
        if (wasZeroProGoals && perf.goals > 0) {
          flags.isFirstProGoal = true;
          state.achievementsUnlocked.push('First Professional Goal');
          milestoneMsgs.push('Milestone Unlocked: First Professional Goal!');
        }
      }
      addBucket(p.stats.currentSeasonClub);
      if (
        summary.competitionType === 'Domestic Cup' ||
        summary.competitionType === 'Continental' ||
        summary.competitionType === 'Friendly'
      ) {
        if (!p.stats.currentSeasonCup) {
          p.stats.currentSeasonCup = emptyStatsBucket();
        }
        addBucket(p.stats.currentSeasonCup);
      }
    }

    // Physical & psychological impact
    p.energy = Math.max(12, p.energy - Math.round(perf.minutesPlayed * 0.28));
    p.fatigue = Math.min(95, p.fatigue + Math.round(perf.minutesPlayed * 0.24));
    p.matchSharpness = Math.min(100, p.matchSharpness + 5);
    p.form = Math.max(25, Math.min(99, Math.round(p.form * 0.65 + perf.rating * 4.2)));
    p.confidence = Math.max(20, Math.min(99, p.confidence + (perf.rating >= 7.5 ? 4 : perf.rating < 6.0 ? -4 : 1)));
    p.coachTrust = Math.max(10, Math.min(100, Number((p.coachTrust + (perf.rating - 6.5) * 1.4).toFixed(1))));
    p.teamTrust = Math.max(15, Math.min(100, Number((p.teamTrust + (perf.assists > 0 ? 1.5 : 0.4)).toFixed(1))));
    p.reputation.local = Math.min(100, p.reputation.local + (perf.rating >= 7.8 ? 2 : 0));
    if (!isYouth && perf.goals > 0) {
      p.reputation.national = Math.min(100, p.reputation.national + perf.goals);
    }

    // Occasional match injury check
    const injRng = createRng(Date.now() + perf.minutesPlayed);
    if (p.fatigue > 80 && injRng() < 0.06) {
      const days = 14;
      p.injury = { name: 'Hamstring Strain', severity: 'Minor', daysRemaining: days, totalDays: days, rehabProgress: 0 };
      milestoneMsgs.push(`Injury Alert: Hamstring Strain (${days} days).`);
    }

    // Evaluate Signature Move progression from sustained match actions & consistency
    const sigFeedback = evaluateSignatureMovesAfterMatch(p, state.signatureMoves, summary, summary.date);
    for (const msg of sigFeedback) {
      milestoneMsgs.push(msg);
      const userCountryId = isIntl ? state.countries.find((c) => c.name === p.nationality)?.id : undefined;
      const isUserHome = isIntl && userCountryId ? summary.homeId === userCountryId : summary.homeId === p.clubId;
      const oppName = isUserHome ? summary.awayName : summary.homeName;
      state.news.unshift({
        id: `news_sig_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        date: summary.date,
        category: 'Club',
        headline: `${p.firstName} ${p.surname}: ${msg}`,
        body: `Consistent matchday execution against ${oppName} elevated ${p.firstName}'s signature repertoire.`,
        isUserRelated: true,
      });
    }

    // Update market value factoring in League Strength prestige
    const clubLeagueInfo = getLeagueStrengthInfo(state.leagueRankings, league?.id);
    const leaguePrestigeFactor = clubLeagueInfo ? 0.72 + clubLeagueInfo.strengthScore / 130 : 1.0;
    p.marketValue = Math.round(Math.pow(Math.max(1, p.ovr - 38), 2.25) * 18500 * leaguePrestigeFactor);

    // Record notable match performance insight into Decision Memory
    const note = buildMatchDecisionNote(state.decisionMemory, summary);
    if (note && !state.decisionMemory.lastTurnaroundNotes.includes(note)) {
      state.decisionMemory.lastTurnaroundNotes = [note, ...state.decisionMemory.lastTurnaroundNotes].slice(0, 6);
    }

    // Check promotion from academy/reserves
    const userClub = state.clubs.find((c) => c.id === p.clubId);
    if (userClub) {
      const promo = determineSquadPromotion(p, userClub.reputation, userClub.manager.youthTrust);
      if (promo.promoted) {
        milestoneMsgs.push(`Promoted to ${promo.newTier} squad!`);
        state.news.unshift({
          id: `news_promo_${Date.now()}`,
          date: summary.date,
          category: 'Club',
          headline: `${userClub.name} promote ${p.firstName} ${p.surname} to ${promo.newTier}`,
          body: `Manager ${userClub.manager.name} rewarded the youngster's training and match displays with a step up to ${promo.newTier}.`,
          isUserRelated: true,
        });
      }
    }

    // Evaluate Post-Match Interview Invitation factoring decision tendencies
    flags.decisionMemory = state.decisionMemory;
    const invite = evaluatePostMatchInterview(p, summary, flags, state.askedQuestionIds, Date.now());
    if (invite) {
      state.interviews.unshift(invite);
      for (const q of invite.questions) {
        state.askedQuestionIds.push(q.id);
      }
      milestoneMsgs.push(`MEDIA REQUEST: ${invite.type} invitation available!`);
    }
  }

  // Update Objectives progress
  for (const obj of state.objectives) {
    if (obj.completed) continue;
    if (obj.metric === 'appearances') obj.progress = p.stats.currentSeasonClub.appearances;
    if (obj.metric === 'goals') obj.progress = p.stats.currentSeasonClub.goals;
    if (obj.metric === 'assists') obj.progress = p.stats.currentSeasonClub.assists;
    if (obj.metric === 'clean_sheets') obj.progress = p.stats.currentSeasonClub.cleanSheets;
    if (obj.metric === 'coach_trust') obj.progress = Math.round(p.coachTrust);
    if (obj.metric === 'world_cup_apps' && summary.competitionType === 'World Cup') obj.progress += 1;
    if (obj.progress >= obj.target) {
      obj.completed = true;
      p.coachTrust = Math.min(100, p.coachTrust + 3);
      p.reputation.local = Math.min(100, p.reputation.local + 2);
      milestoneMsgs.push(`Objective Completed: ${obj.title}`);
    }
  }

  // Advance calendar 3 days past match (never rewinding currentDate), sync league matchday fixtures, and refresh user fixtures
  const anchorDate = summary.date >= state.currentDate ? summary.date : state.currentDate;
  const nextCur = new Date(anchorDate + 'T00:00:00Z');
  nextCur.setUTCDate(nextCur.getUTCDate() + 3);
  state.currentDate = nextCur.toISOString().slice(0, 10);
  const club = state.clubs.find((c) => c.id === p.clubId)!;
  if (league || club) {
    const activeIntlCountryId =
      p.nationalTeamStatus.currentLevel === 'Senior'
        ? state.countries.find((c) => c.name === p.nationality)?.id
        : undefined;
    state.upcomingFixtures = buildUserUpcomingFixtures(
      state.leagues,
      club,
      p.squadTier,
      state.clubs,
      state.currentDate,
      state.competitions,
      state.internationalTournaments,
      activeIntlCountryId,
      state.worldCup
    );
  }
  const clubsById = new Map(state.clubs.map((c) => [c.id, c]));
  simulateAllWorldFixturesUpToDate(
    state.leagues,
    clubsById,
    state.aiPlayers,
    p.clubId,
    state.currentDate,
    state.dayOfSeason * 1337 + 97,
    state.upcomingFixtures[0]?.id
  );
  const leagueMsgs = checkAndAwardCompletedLeagueTrophies(state, false);
  milestoneMsgs.push(...leagueMsgs);
  state.updatedAt = new Date().toISOString();

  return { state: { ...state }, milestoneMsgs };
}

export function computeSeasonalAwards(
  season: number,
  p: UserPlayer,
  userClub: Club,
  clubs: Club[],
  aiPlayers: AIPlayer[]
): AwardRecord[] {
  const sClub = p.stats.currentSeasonClub;
  const userLgStats = getUserLeagueSeasonStats(p);
  const avgRat = sClub.appearances > 0 ? Number((sClub.ratingSum / sClub.appearances).toFixed(2)) : 0;

  const seniorAiPool = aiPlayers.filter((a) => a.squadTier !== 'Youth');
  const goldenShoePool = seniorAiPool.length > 0 ? seniorAiPool : aiPlayers;
  const topScorer = [...goldenShoePool].sort((a, b) => {
    const aLg = getAILeagueSeasonStats(a);
    const bLg = getAILeagueSeasonStats(b);
    if (bLg.goals !== aLg.goals) return bLg.goals - aLg.goals;
    return aLg.appearances - bLg.appearances;
  })[0];

  const ballonScore = (ovr: number, g: number, a: number) => ovr * 2 + g * 1.4 + a;
  const bestStar = [...aiPlayers].sort(
    (a, b) =>
      ballonScore(b.ovr, b.seasonStats.goals, b.seasonStats.assists) -
      ballonScore(a.ovr, a.seasonStats.goals, a.seasonStats.assists)
  )[0];
  const bestYouth = [...aiPlayers].filter((a) => a.age <= 21).sort((a, b) => b.ovr - a.ovr)[0];

  const userBallonScore = ballonScore(p.ovr, sClub.goals, sClub.assists);
  const bestStarScore = bestStar
    ? ballonScore(bestStar.ovr, bestStar.seasonStats.goals, bestStar.seasonStats.assists)
    : 190;
  const userWinsBallon = p.squadTier === 'First Team' && userBallonScore >= bestStarScore;

  const userWinsGoldenBoy = p.age <= 21 && p.ovr >= (bestYouth?.ovr || 78);
  const bestYouthClubName = clubs.find((c) => c.id === bestYouth?.clubId)?.name || 'Top Academy';

  const topAiLgStats = topScorer ? getAILeagueSeasonStats(topScorer) : { goals: 0, appearances: Number.MAX_SAFE_INTEGER };
  const topAiGoals = topAiLgStats.goals;
  const userWinsGoldenShoe =
    p.squadTier === 'First Team' &&
    userLgStats.goals > 0 &&
    (userLgStats.goals > topAiGoals ||
      (userLgStats.goals === topAiGoals && userLgStats.appearances <= topAiLgStats.appearances));

  return [
    {
      season,
      awardName: "Ballon d'Or",
      winnerId: userWinsBallon ? p.id : bestStar?.id || 'ai_1',
      winnerName: userWinsBallon ? `${p.firstName} ${p.surname}` : bestStar?.name || 'Star Player',
      clubOrNation: userWinsBallon ? userClub.name : clubs.find((c) => c.id === bestStar?.clubId)?.name || 'Top Club',
      isUser: userWinsBallon,
      statsLine: userWinsBallon
        ? `${sClub.goals}G ${sClub.assists}A · ${avgRat} Avg`
        : `${bestStar?.seasonStats.goals || 0}G ${bestStar?.seasonStats.assists || 0}A`,
    },
    {
      season,
      awardName: 'Golden Boy',
      winnerId: userWinsGoldenBoy ? p.id : bestYouth?.id || 'ai_2',
      winnerName: userWinsGoldenBoy ? `${p.firstName} ${p.surname}` : bestYouth?.name || 'Youth Star',
      clubOrNation: userWinsGoldenBoy ? userClub.name : bestYouthClubName,
      isUser: userWinsGoldenBoy,
      statsLine: `Age ${userWinsGoldenBoy ? p.age : bestYouth?.age || 19}`,
    },
    {
      season,
      awardName: 'Golden Shoe',
      winnerId: userWinsGoldenShoe ? p.id : topScorer?.id || 'ai_3',
      winnerName: userWinsGoldenShoe ? `${p.firstName} ${p.surname}` : topScorer?.name || 'Top Striker',
      clubOrNation: userWinsGoldenShoe
        ? userClub.name
        : clubs.find((c) => c.id === topScorer?.clubId)?.name || 'League Leader',
      isUser: userWinsGoldenShoe,
      statsLine: `${userWinsGoldenShoe ? userLgStats.goals : topAiGoals} league goals`,
    },
  ];
}

export function awardTrophyToUser(
  state: GameState,
  record: Omit<TrophyRecord, 'id'>,
  options?: { silent?: boolean }
): string | null {
  if (!Array.isArray(state.trophies)) state.trophies = [];
  const normName = record.name.trim().toLowerCase();
  const exists = state.trophies.some(
    (t) =>
      t.season === record.season &&
      t.name.trim().toLowerCase() === normName &&
      t.clubOrNation === record.clubOrNation
  );
  if (exists) return null;

  const isAward = record.competitionType === 'Award';
  const full: TrophyRecord = {
    ...record,
    id: `tr_${record.season}_${record.competitionType}_${state.trophies.length + 1}`,
  };
  state.trophies.unshift(full);

  const p = state.player;
  if (!options?.silent) {
    p.confidence = Math.min(100, p.confidence + 12);
    p.coachTrust = Math.min(100, p.coachTrust + 8);
    p.teamTrust = Math.min(100, p.teamTrust + 8);
    p.reputation.local = Math.min(100, p.reputation.local + 8);
    p.reputation.national = Math.min(100, p.reputation.national + 10);
    if (
      isAward ||
      record.competitionType === 'Continental' ||
      record.competitionType === 'World Cup' ||
      record.competitionType === 'International'
    ) {
      p.reputation.international = Math.min(100, p.reputation.international + 12);
    }
  }

  if (!isAward && Array.isArray(state.achievementsUnlocked)) {
    if (!state.achievementsUnlocked.includes('First Career Trophy')) {
      state.achievementsUnlocked.push('First Career Trophy');
    }
    if ((record.competitionType === 'League' || record.competitionType === 'Youth League') && !state.achievementsUnlocked.includes('First League Title')) {
      state.achievementsUnlocked.push('First League Title');
    }
  }

  if (!isAward && Array.isArray(state.objectives)) {
    for (const obj of state.objectives) {
      if (!obj.completed && obj.metric === 'trophies') {
        obj.progress += 1;
        if (obj.progress >= obj.target) {
          obj.completed = true;
        }
      }
    }
  }

  if (!options?.silent) {
    if (Array.isArray(state.timeline)) {
      state.timeline.unshift({
        id: `tl_tr_${Date.now()}_${state.trophies.length}`,
        date: record.date,
        season: record.season,
        type: isAward ? 'Award' : 'Trophy',
        title: `Won ${record.name}`,
        description: isAward
          ? `${p.firstName} ${p.surname} claimed the ${record.name} (${record.seasonLabel}) with ${record.clubOrNation}.`
          : `${record.clubOrNation} lifted the ${record.name} (${record.seasonLabel}).`,
      });
    }

    if (Array.isArray(state.news)) {
      state.news.unshift({
        id: `news_tr_${Date.now()}_${state.trophies.length}`,
        date: record.date,
        category: record.competitionType === 'World Cup' ? 'World Cup' : record.competitionType === 'International' ? 'International' : 'Club',
        headline: isAward
          ? `GOLDEN BOOT! ${p.firstName} ${p.surname} wins ${record.name}`
          : `CHAMPIONS! ${record.clubOrNation} win the ${record.name}`,
        body: isAward
          ? `${p.firstName} ${p.surname} finished top of the scoring charts to claim the ${record.name} (${record.seasonLabel}).`
          : `${p.firstName} ${p.surname} celebrates lifting the ${record.name} (${record.seasonLabel}) as the trophy enters the career cabinet.`,
        isUserRelated: true,
      });
    }
  }

  return isAward
    ? `GOLDEN BOOT! Won the ${record.name} (${record.seasonLabel}) — Added to your cabinet!`
    : `CHAMPIONS! Won the ${record.name} (${record.seasonLabel}) — Trophy added to your cabinet!`;
}

export function checkAndAwardCompletedLeagueTrophies(
  state: GameState,
  forceAll = false,
  options?: { silent?: boolean }
): string[] {
  const msgs: string[] = [];
  const p = state.player;
  const userClub = state.clubs.find((c) => c.id === p.clubId);
  if (!userClub) return msgs;

  const isYouthTier = p.squadTier !== 'First Team' && p.squadTier !== 'Reserve';
  const { youthLeague, youthClubId } = findYouthLeagueAndClub(state.leagues, userClub, state.clubs, p.squadTier);
  const seasonLabel = `${state.season}/${state.season + 1}`;
  const clubsById = new Map(state.clubs.map((c) => [c.id, c]));

  for (const lg of state.leagues) {
    if (!lg.standings || lg.standings.length === 0) continue;
    const allPlayed = lg.fixtures.length > 0 && lg.fixtures.every((f) => f.played);
    if (!forceAll && !allPlayed) continue;

    const sorted = sortLeagueStandings(lg.standings);
    const champRow = sorted[0];
    if (!champRow || champRow.played === 0) continue;

    const trophyLabel = `${lg.name} Champions (${seasonLabel})`;
    const champClub = clubsById.get(champRow.clubId);
    if (champClub && !champClub.trophies.includes(trophyLabel)) {
      champClub.trophies.push(trophyLabel);
      for (const ai of state.aiPlayers) {
        if (ai.clubId === champClub.id) {
          ai.careerStats.trophies += 1;
        }
      }
    }

    const userWonSeniorLeague =
      !isYouthTier && champRow.clubId === userClub.id && (!lg.isYouth || lg.id === userClub.leagueId);
    const userWonYouthLeague = isYouthTier && youthLeague?.id === lg.id && champRow.clubId === youthClubId;
    const userWonSeniorWithoutYouth = isYouthTier && !youthLeague && !lg.isYouth && champRow.clubId === userClub.id;

    if (userWonSeniorLeague || userWonYouthLeague || userWonSeniorWithoutYouth) {
      const displayTeam = userWonYouthLeague ? `${userClub.name} ${p.squadTier}` : userClub.name;
      const msg = awardTrophyToUser(
        state,
        {
          name: `${lg.name} Champions`,
          competitionType: lg.isYouth ? 'Youth League' : 'League',
          season: state.season,
          seasonLabel,
          date: state.currentDate,
          clubOrNation: displayTeam,
          wonByUser: true,
        },
        options
      );
      if (msg) msgs.push(msg);
    }

    const userPlaysInLeague =
      (!isYouthTier && lg.id === userClub.leagueId) ||
      (isYouthTier && youthLeague?.id === lg.id) ||
      (isYouthTier && !youthLeague && !lg.isYouth && lg.id === userClub.leagueId);
    if (userPlaysInLeague) {
      const leaders = computeLeagueLeaders(lg, clubsById, state.aiPlayers, p, {
        userYouthLeagueId: youthLeague?.id,
        userYouthClubId: youthClubId,
        limit: 1,
      });
      if (leaders.userScorerRank === 1 && (leaders.userScorerEntry?.value || 0) > 0) {
        const displayTeam =
          isYouthTier && youthLeague?.id === lg.id ? `${userClub.name} ${p.squadTier}` : userClub.name;
        const gbMsg = awardTrophyToUser(
          state,
          {
            name: `${lg.name} Golden Boot`,
            competitionType: 'Award',
            season: state.season,
            seasonLabel,
            date: state.currentDate,
            clubOrNation: displayTeam,
            wonByUser: true,
          },
          options
        );
        if (gbMsg) msgs.push(gbMsg);
      }
    }
  }

  return msgs;
}

function inferTrophyType(name: string): TrophyRecord['competitionType'] {
  const lower = name.toLowerCase();
  if (
    lower.includes('golden boot') ||
    lower.includes('golden shoe') ||
    lower.includes('golden boy') ||
    lower.includes("ballon d'or")
  ) {
    return 'Award';
  }
  if (lower.includes('world cup')) return 'World Cup';
  if (/\bu1[5789]\b/.test(lower) || lower.includes('youth')) return 'Youth League';
  if (
    lower.includes('champions league') ||
    lower.includes('europa league') ||
    lower.includes('conference league') ||
    lower.includes('libertadores') ||
    lower.includes('sudamericana') ||
    lower.includes('acl')
  ) {
    return 'Continental';
  }
  if (
    lower.includes('euro') ||
    lower.includes('copa america') ||
    lower.includes('afcon') ||
    lower.includes('asian cup') ||
    lower.includes('gold cup') ||
    lower.includes('nations league') ||
    lower.includes('ofc nations')
  ) {
    return 'International';
  }
  if (
    lower.includes('cup') ||
    lower.includes('copa ') ||
    lower.includes('dfb') ||
    lower.includes('coppa') ||
    lower.includes('coupe') ||
    lower.includes('taça') ||
    lower.includes('shield') ||
    lower.includes('trophy')
  ) {
    return 'Domestic Cup';
  }
  return 'League';
}

/**
 * Reconstructs separate cup/UEFA stat counters on legacy saves that did not
 * previously store `currentSeasonCup` or AI `cupGoals`, so UEFA Champions
 * League, Europa League, Conference League, and domestic cup goals are excluded
 * from Golden Boot and Golden Shoe leaderboards.
 */
export function reconcileCupGoalsInState(state: GameState): boolean {
  let changed = false;
  const p = state.player;
  const currentSeason = state.season || 2026;
  const seasonStart = `${currentSeason}-07-01`;

  if (p.stats.currentSeasonCup === undefined) {
    const cupBucket = emptyStatsBucket();
    let recentApps = 0;
    let recentGoals = 0;
    let recentAssists = 0;
    for (const m of state.recentMatches || []) {
      const isCupOrFriendly =
        m.competitionType === 'Domestic Cup' ||
        m.competitionType === 'Continental' ||
        m.competitionType === 'Friendly';
      if (isCupOrFriendly && m.date >= seasonStart && m.userPerformance && m.userPerformance.minutesPlayed > 0) {
        recentApps += 1;
        recentGoals += m.userPerformance.goals;
        recentAssists += m.userPerformance.assists;
      }
    }

    let recordedLeagueApps = 0;
    let recordedLeagueGoals = 0;
    let recordedLeagueAssists = 0;
    for (const lg of state.leagues || []) {
      for (const fix of lg.fixtures || []) {
        if (fix.played && fix.result?.userPerformance && fix.result.userPerformance.minutesPlayed > 0) {
          recordedLeagueApps += 1;
          recordedLeagueGoals += fix.result.userPerformance.goals;
          recordedLeagueAssists += fix.result.userPerformance.assists;
        }
      }
    }

    const totalClub = p.stats.currentSeasonClub;
    const inferredCupApps =
      recordedLeagueApps > 0 ? Math.max(recentApps, totalClub.appearances - recordedLeagueApps) : recentApps;
    const inferredCupGoals =
      recordedLeagueApps > 0 ? Math.max(recentGoals, totalClub.goals - recordedLeagueGoals) : recentGoals;
    const inferredCupAssists =
      recordedLeagueApps > 0 ? Math.max(recentAssists, totalClub.assists - recordedLeagueAssists) : recentAssists;

    cupBucket.appearances = Math.min(totalClub.appearances, Math.max(0, inferredCupApps));
    cupBucket.goals = Math.min(totalClub.goals, Math.max(0, inferredCupGoals));
    cupBucket.assists = Math.min(totalClub.assists, Math.max(0, inferredCupAssists));
    p.stats.currentSeasonCup = cupBucket;
    changed = true;
  }

  const unmigratedAI = (state.aiPlayers || []).filter((ai) => ai.seasonStats.cupGoals === undefined);
  if (unmigratedAI.length > 0) {
    const clubLeagueGf = new Map<string, number>();
    for (const lg of state.leagues || []) {
      for (const row of lg.standings || []) {
        clubLeagueGf.set(row.clubId, row.gf);
      }
    }
    const isYouthTier = p.squadTier !== 'First Team' && p.squadTier !== 'Reserve';
    const userLeagueGoals = Math.max(
      0,
      p.stats.currentSeasonClub.goals - (p.stats.currentSeasonCup?.goals || 0)
    );
    const byClub = new Map<string, AIPlayer[]>();
    for (const ai of unmigratedAI) {
      const list = byClub.get(ai.clubId);
      if (list) list.push(ai);
      else byClub.set(ai.clubId, [ai]);
    }
    for (const [clubId, squad] of byClub.entries()) {
      const standingGf = clubLeagueGf.get(clubId);
      const totalAiGoals = squad.reduce((sum, a) => sum + a.seasonStats.goals, 0);
      const maxAiLeagueGf =
        standingGf !== undefined
          ? Math.max(0, standingGf - (clubId === p.clubId && !isYouthTier ? userLeagueGoals : 0))
          : totalAiGoals;
      if (standingGf !== undefined && totalAiGoals > maxAiLeagueGf && totalAiGoals > 0) {
        const ratio = maxAiLeagueGf / totalAiGoals;
        for (const ai of squad) {
          const estLeagueGoals = Math.round(ai.seasonStats.goals * ratio);
          ai.seasonStats.cupGoals = Math.max(0, ai.seasonStats.goals - estLeagueGoals);
          ai.seasonStats.cupAssists = Math.max(0, ai.seasonStats.assists - Math.round(ai.seasonStats.assists * ratio));
          ai.seasonStats.cupAppearances = Math.max(
            0,
            ai.seasonStats.appearances - Math.round(ai.seasonStats.appearances * ratio)
          );
        }
      } else {
        for (const ai of squad) {
          ai.seasonStats.cupGoals = 0;
          ai.seasonStats.cupAssists = 0;
          ai.seasonStats.cupAppearances = 0;
        }
      }
    }
    changed = true;
  }

  return changed;
}

/**
 * Scans an existing/loaded career state for trophies & Golden Boots already won
 * (completed leagues, cups, World Cup, international tournaments, past seasonHistory,
 * awardsHistory, timeline entries, news, and club honors) and backfills any missing
 * records into `state.trophies` without duplicating or re-boosting stats.
 * Returns the names of newly added trophies / Golden Boots.
 */
export function reconcileTrophiesFromState(state: GameState): string[] {
  if (!Array.isArray(state.trophies)) state.trophies = [];
  reconcileCupGoalsInState(state);

  const added: string[] = [];
  const p = state.player;
  const fullName = `${p.firstName} ${p.surname}`.trim();
  const fullNameLower = fullName.toLowerCase();
  const userClub = state.clubs.find((c) => c.id === p.clubId);
  const userCountry = (state.countries || []).find((c) => c.name === p.nationality);
  const currentSeason = state.season || 2026;
  const historySeasons = Array.isArray(state.seasonHistory) ? state.seasonHistory.map((s) => s.season) : [];
  const careerStartSeason = historySeasons.length > 0 ? Math.min(...historySeasons, currentSeason) : currentSeason;

  const normalizePerson = (name: string) =>
    name.replace(/\(you\)/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const fullNameNorm = normalizePerson(fullName);
  const hasNameSeason = (name: string, season: number): boolean => {
    const norm = name.trim().toLowerCase();
    return state.trophies!.some((t) => t.season === season && t.name.trim().toLowerCase() === norm);
  };
  const hasLeagueGoldenBootSeason = (season: number): boolean =>
    state.trophies!.some(
      (t) =>
        t.season === season &&
        /golden\s*boot/i.test(t.name) &&
        !/world\s*cup/i.test(t.name)
    );
  const hasAnyName = (name: string): boolean => {
    const norm = name.trim().toLowerCase();
    return state.trophies!.some((t) => t.name.trim().toLowerCase() === norm);
  };
  const addSilent = (record: Omit<TrophyRecord, 'id'>) => {
    if (hasNameSeason(record.name, record.season)) return;
    if (awardTrophyToUser(state, record, { silent: true })) {
      added.push(`${record.name} (${record.seasonLabel})`);
    }
  };

  // 1. Completed senior & youth leagues (titles + Golden Boot) in the current campaign
  const beforeLeague = state.trophies.length;
  checkAndAwardCompletedLeagueTrophies(state, false, { silent: true });
  if (state.trophies.length > beforeLeague) {
    for (let i = 0; i < state.trophies.length - beforeLeague; i++) {
      added.push(`${state.trophies[i].name} (${state.trophies[i].seasonLabel})`);
    }
  }

  // 2. Completed domestic & continental competitions in the current campaign
  if (userClub && Array.isArray(state.competitions)) {
    for (const comp of state.competitions) {
      if (comp.winnerClubId === userClub.id && !hasNameSeason(comp.name, currentSeason)) {
        addSilent({
          name: comp.name,
          competitionType: comp.type === 'Continental' ? 'Continental' : 'Domestic Cup',
          season: currentSeason,
          seasonLabel: `${currentSeason}/${currentSeason + 1}`,
          date: state.currentDate,
          clubOrNation: userClub.name,
          wonByUser: true,
        });
      }
    }
  }

  // 3. Completed World Cup won by user's nation & World Cup Golden Boot
  if (userCountry && state.worldCup && state.worldCup.phase === 'Completed') {
    if (state.worldCup.championId === userCountry.id || state.worldCup.championName === userCountry.name) {
      const wcName = `FIFA World Cup ${state.worldCup.year}`;
      if (!hasNameSeason(wcName, state.worldCup.year)) {
        addSilent({
          name: wcName,
          competitionType: 'World Cup',
          season: state.worldCup.year,
          seasonLabel: String(state.worldCup.year),
          date: state.currentDate,
          clubOrNation: userCountry.name,
          wonByUser: true,
        });
      }
    }
    if (
      fullNameLower &&
      state.worldCup.awards?.goldenBoot &&
      state.worldCup.awards.goldenBoot.toLowerCase().includes(fullNameLower)
    ) {
      const wcBootName = `FIFA World Cup ${state.worldCup.year} Golden Boot`;
      if (!hasNameSeason(wcBootName, state.worldCup.year)) {
        addSilent({
          name: wcBootName,
          competitionType: 'Award',
          season: state.worldCup.year,
          seasonLabel: String(state.worldCup.year),
          date: state.currentDate,
          clubOrNation: userCountry.name,
          wonByUser: true,
        });
      }
    }
  }
  if (fullNameLower && Array.isArray(state.worldCupHistory)) {
    for (const wh of state.worldCupHistory) {
      if (wh.goldenBoot && wh.goldenBoot.toLowerCase().includes(fullNameLower)) {
        const wcBootName = `FIFA World Cup ${wh.year} Golden Boot`;
        if (!hasNameSeason(wcBootName, wh.year)) {
          addSilent({
            name: wcBootName,
            competitionType: 'Award',
            season: wh.year,
            seasonLabel: String(wh.year),
            date: `${wh.year}-07-19`,
            clubOrNation: userCountry?.name || p.nationality,
            wonByUser: true,
          });
        }
      }
    }
  }

  // 4. Completed international tournaments won by user's nation
  if (userCountry && Array.isArray(state.internationalTournaments)) {
    for (const t of state.internationalTournaments) {
      if (
        t.phase === 'Completed' &&
        (t.championId === userCountry.id || t.championName === userCountry.name) &&
        !hasNameSeason(t.name, t.year)
      ) {
        addSilent({
          name: t.name,
          competitionType: 'International',
          season: t.year,
          seasonLabel: t.editionLabel || String(t.year),
          date: state.currentDate,
          clubOrNation: userCountry.name,
          wonByUser: true,
        });
      }
    }
  }

  // 4b. Seasonal Golden Shoe / Golden Boot awards already won by the user in awardsHistory
  if (Array.isArray(state.awardsHistory)) {
    for (const aw of state.awardsHistory) {
      const matchesUser =
        aw.isUser ||
        aw.winnerId === p.id ||
        (fullNameNorm && aw.winnerName && normalizePerson(aw.winnerName) === fullNameNorm);
      if (!matchesUser) continue;
      if (/golden\s*(shoe|boot)/i.test(aw.awardName)) {
        const isGlobalShoe = aw.awardName.trim().toLowerCase() === 'golden shoe';
        const mappedName = isGlobalShoe ? 'European Golden Shoe' : aw.awardName.trim();
        if (!hasNameSeason(mappedName, aw.season) && !hasNameSeason(aw.awardName, aw.season)) {
          addSilent({
            name: mappedName,
            competitionType: 'Award',
            season: aw.season,
            seasonLabel: `${aw.season}/${aw.season + 1}`,
            date: `${aw.season + 1}-06-15`,
            clubOrNation: aw.clubOrNation || userClub?.name || 'Your Club',
            wonByUser: true,
          });
        }
        // Winning the global European Golden Shoe implies also winning that season's league Golden Boot
        if (isGlobalShoe && !hasLeagueGoldenBootSeason(aw.season)) {
          const histMatch = Array.isArray(state.seasonHistory)
            ? state.seasonHistory.find((sh) => sh.season === aw.season)
            : undefined;
          const clubMatch =
            state.clubs.find((c) => c.name.toLowerCase() === (histMatch?.clubName || aw.clubOrNation || '').toLowerCase()) ||
            userClub;
          const clubLeague = clubMatch ? state.leagues.find((l) => l.id === clubMatch.leagueId) : undefined;
          const resolvedShoeLeague =
            histMatch?.leagueName && histMatch.leagueName !== 'Academy'
              ? histMatch.leagueName
              : clubLeague?.name;
          if (resolvedShoeLeague && resolvedShoeLeague !== 'Academy') {
            addSilent({
              name: `${resolvedShoeLeague} Golden Boot`,
              competitionType: 'Award',
              season: aw.season,
              seasonLabel: `${aw.season}/${aw.season + 1}`,
              date: `${aw.season + 1}-06-15`,
              clubOrNation: histMatch?.clubName || aw.clubOrNation || userClub?.name || 'Your Club',
              wonByUser: true,
            });
          }
        }
      }
    }
  }

  // 5. Previously completed seasonHistory snapshots
  if (Array.isArray(state.seasonHistory)) {
    for (const sh of state.seasonHistory) {
      if (Array.isArray(sh.trophies)) {
        for (const rawName of sh.trophies) {
          const cleanName = String(rawName || '').trim();
          if (!cleanName || hasNameSeason(cleanName, sh.season)) continue;
          addSilent({
            name: cleanName,
            competitionType: inferTrophyType(cleanName),
            season: sh.season,
            seasonLabel: `${sh.season}/${sh.season + 1}`,
            date: `${sh.season + 1}-06-15`,
            clubOrNation: sh.clubName,
            wonByUser: true,
          });
        }
      }

      // Recover previous-season League Golden Boot for legacy saves where seasonHistory
      // was recorded before Golden Boot trophy tracking existed (including Youth, Reserve,
      // lower divisions, and pre-rebalance campaigns where global Golden Shoe had more goals).
      if (sh.season < currentSeason && sh.goals > 0 && !hasLeagueGoldenBootSeason(sh.season)) {
        const shClub = state.clubs.find(
          (c) => c.name.trim().toLowerCase() === (sh.clubName || '').trim().toLowerCase()
        );
        const isYouthSeason = sh.squadTier !== 'First Team' && sh.squadTier !== 'Reserve';
        const isReserveOrYouth = sh.squadTier !== 'First Team';
        const seniorLeague = shClub ? state.leagues.find((l) => l.id === shClub.leagueId) : undefined;
        const youthMatch = shClub
          ? findYouthLeagueAndClub(state.leagues, shClub, state.clubs, sh.squadTier).youthLeague
          : undefined;
        const rawLeagueNorm = (sh.leagueName || '').trim().toLowerCase();
        const namedLeague = state.leagues.find((l) => l.name.trim().toLowerCase() === rawLeagueNorm);

        let matchedLeague = namedLeague;
        if (isYouthSeason && youthMatch) {
          if (!matchedLeague || !matchedLeague.isYouth || sh.leagueName === 'Academy' || sh.leagueName === seniorLeague?.name) {
            matchedLeague = youthMatch;
          }
        } else if (!matchedLeague && seniorLeague) {
          matchedLeague = seniorLeague;
        }

        const resolvedLeagueName =
          isYouthSeason && youthMatch && (!sh.leagueName || sh.leagueName === 'Academy' || sh.leagueName === seniorLeague?.name)
            ? youthMatch.name
            : sh.leagueName && sh.leagueName !== 'Academy'
              ? sh.leagueName
              : matchedLeague?.name || '';

        if (resolvedLeagueName && resolvedLeagueName !== 'Academy') {
          const expectedMatches = matchedLeague
            ? Math.max(10, (matchedLeague.clubIds.length - 1) * 2)
            : isReserveOrYouth || sh.appearances <= 24
              ? 22
              : 34;
          const leagueBootMin =
            isReserveOrYouth || matchedLeague?.isYouth || expectedMatches <= 24
              ? 14
              : Math.max(16, Math.round(expectedMatches * 0.48));

          const shoeAward = Array.isArray(state.awardsHistory)
            ? state.awardsHistory.find(
                (aw) => aw.season === sh.season && /golden\s*shoe/i.test(aw.awardName)
              )
            : undefined;
          const m = shoeAward?.statsLine?.match(/(\d+)/);
          const shoeGoals = m ? Number(m[1]) : NaN;
          const beatsGlobalShoe =
            Number.isFinite(shoeGoals) &&
            shoeGoals > 0 &&
            (sh.goals > shoeGoals || (sh.goals === shoeGoals && isReserveOrYouth));

          // Check whether the recorded Golden Shoe winner played in the exact same league as the user
          const shoeClub = shoeAward?.clubOrNation
            ? state.clubs.find(
                (c) => c.name.trim().toLowerCase() === shoeAward.clubOrNation.trim().toLowerCase()
              )
            : undefined;
          const shoeWinnerInSameLeague = Boolean(
            shoeAward &&
              !shoeAward.isUser &&
              !isYouthSeason &&
              matchedLeague &&
              shoeClub &&
              shoeClub.leagueId === matchedLeague.id
          );

          if (beatsGlobalShoe || (!shoeWinnerInSameLeague && sh.goals >= leagueBootMin)) {
            addSilent({
              name: `${resolvedLeagueName} Golden Boot`,
              competitionType: 'Award',
              season: sh.season,
              seasonLabel: `${sh.season}/${sh.season + 1}`,
              date: `${sh.season + 1}-06-15`,
              clubOrNation: sh.clubName,
              wonByUser: true,
            });
          }
        }
      }
    }
  }

  // 6. Existing Trophy & Golden Boot Award timeline entries
  if (Array.isArray(state.timeline)) {
    for (const entry of state.timeline) {
      const isGoldenAwardEntry =
        (entry.type === 'Award' || entry.type === 'Milestone' || entry.type === 'Season Summary') &&
        /golden\s*(boot|shoe)/i.test(entry.title);
      if (entry.type !== 'Trophy' && !isGoldenAwardEntry) continue;
      const cleanName = entry.title.replace(/^Won\s+/i, '').trim();
      if (!cleanName || hasNameSeason(cleanName, entry.season)) continue;
      const cType = isGoldenAwardEntry ? 'Award' : inferTrophyType(cleanName);
      addSilent({
        name: cleanName,
        competitionType: cType,
        season: entry.season,
        seasonLabel: cType === 'World Cup' ? String(entry.season) : `${entry.season}/${entry.season + 1}`,
        date: entry.date,
        clubOrNation:
          cType === 'World Cup' || cType === 'International'
            ? userCountry?.name || userClub?.name || 'National Team'
            : userClub?.name || 'Your Club',
        wonByUser: true,
      });
    }
  }

  // 6b. Existing user-related Golden Boot / Golden Shoe news headlines
  if (Array.isArray(state.news) && fullNameNorm) {
    for (const item of state.news) {
      if (!/golden\s*(boot|shoe)/i.test(item.headline)) continue;
      const headlineLower = item.headline.toLowerCase();
      if (!headlineLower.includes(fullNameNorm)) continue;
      const match = item.headline.match(/(?:wins|won|claims|claimed)\s+(?:the\s+)?(.+?)\s*$/i);
      const awardTitle = match?.[1]?.replace(/[.!]+$/, '').trim();
      if (!awardTitle || !/golden\s*(boot|shoe)/i.test(awardTitle)) continue;
      const y = Number(item.date?.slice(0, 4));
      const m = Number(item.date?.slice(5, 7));
      const inferredSeason = Number.isFinite(y) && Number.isFinite(m) ? (m >= 7 ? y : y - 1) : currentSeason;
      if (hasNameSeason(awardTitle, inferredSeason)) continue;
      addSilent({
        name: awardTitle,
        competitionType: 'Award',
        season: inferredSeason,
        seasonLabel: /world\s*cup/i.test(awardTitle)
          ? String(inferredSeason)
          : `${inferredSeason}/${inferredSeason + 1}`,
        date: item.date || state.currentDate,
        clubOrNation: /world\s*cup/i.test(awardTitle)
          ? userCountry?.name || p.nationality
          : userClub?.name || 'Your Club',
        wonByUser: true,
      });
    }
  }

  // 7. Club honors (user senior club + active youth club) excluding pre-seeded untagged history
  if (userClub) {
    const isYouthTier = p.squadTier !== 'First Team' && p.squadTier !== 'Reserve';
    const { youthClubId } = findYouthLeagueAndClub(state.leagues, userClub, state.clubs, p.squadTier);
    const youthClub = youthClubId && youthClubId !== userClub.id
      ? state.clubs.find((c) => c.id === youthClubId)
      : undefined;
    const compNames = new Set((state.competitions || []).map((c) => c.name.trim().toLowerCase()));
    const preSeededLeagueLabels = new Set((state.leagues || []).map((l) => `${l.name} Champions`.toLowerCase()));

    const candidateClubs: { club: typeof userClub; displayTeam: string }[] = [
      { club: userClub, displayTeam: userClub.name },
    ];
    if (youthClub && isYouthTier) {
      candidateClubs.push({ club: youthClub, displayTeam: `${userClub.name} ${p.squadTier}` });
    }

    for (const { club, displayTeam } of candidateClubs) {
      if (!Array.isArray(club.trophies)) continue;
      for (const rawHonor of club.trophies) {
        const honor = String(rawHonor || '').trim();
        if (!honor) continue;

        // Year-tagged honors (e.g. "Premier League Champions (2026/2027)")
        const yearMatch = honor.match(/^(.*?)\s*\((\d{4})\/(\d{4})\)$/);
        if (yearMatch) {
          const baseName = yearMatch[1].trim();
          const year = Number(yearMatch[2]);
          if (year >= careerStartSeason && baseName && !hasNameSeason(baseName, year)) {
            addSilent({
              name: baseName,
              competitionType: inferTrophyType(baseName),
              season: year,
              seasonLabel: `${year}/${year + 1}`,
              date: `${year + 1}-05-20`,
              clubOrNation: displayTeam,
              wonByUser: true,
            });
          }
          continue;
        }

        // Skip pre-seeded club honors written by worldDatabase.ts ("Domestic Cup", untagged "<League> Champions")
        const lowerHonor = honor.toLowerCase();
        if (lowerHonor === 'domestic cup' || preSeededLeagueLabels.has(lowerHonor)) {
          continue;
        }

        // Match actual cup/continental wins pushed by competitionEngine.ts
        if ((compNames.has(lowerHonor) || inferTrophyType(honor) === 'Domestic Cup' || inferTrophyType(honor) === 'Continental') && !hasAnyName(honor)) {
          const matchingNews = Array.isArray(state.news)
            ? state.news.find(
                (n) =>
                  n.headline.toLowerCase().includes(honor.toLowerCase()) &&
                  n.headline.toLowerCase().includes(club.name.toLowerCase()) &&
                  (n.headline.toLowerCase().includes('win ') || n.headline.toLowerCase().includes('won '))
              )
            : undefined;
          let inferredSeason = currentSeason;
          let inferredDate = state.currentDate;
          if (matchingNews?.date) {
            inferredDate = matchingNews.date;
            const y = Number(matchingNews.date.slice(0, 4));
            const m = Number(matchingNews.date.slice(5, 7));
            if (Number.isFinite(y) && Number.isFinite(m)) {
              inferredSeason = m >= 7 ? y : y - 1;
            }
          }
          addSilent({
            name: honor,
            competitionType: inferTrophyType(honor),
            season: inferredSeason,
            seasonLabel: `${inferredSeason}/${inferredSeason + 1}`,
            date: inferredDate,
            clubOrNation: displayTeam,
            wonByUser: true,
          });
        }
      }
    }
  }

  // 8. Mirror any reconciled trophies & Golden Boots for completed seasons into seasonHistory[i].trophies
  if (Array.isArray(state.seasonHistory)) {
    for (const sh of state.seasonHistory) {
      if (!Array.isArray(sh.trophies)) sh.trophies = [];
      for (const tr of state.trophies) {
        if (tr.season === sh.season && !sh.trophies.includes(tr.name)) {
          sh.trophies.push(tr.name);
        }
      }
    }
  }

  return added;
}

function processSeasonTransition(state: GameState, rng: () => number): string[] {
  const msgs: string[] = [];
  const p = state.player;
  const userClub = state.clubs.find((c) => c.id === p.clubId)!;
  const userLeague = state.leagues.find((l) => l.id === userClub.leagueId);

  // Award league champions & Golden Boots BEFORE resetting league tables for the new campaign
  const leagueTrophyMsgs = checkAndAwardCompletedLeagueTrophies(state, true);
  msgs.push(...leagueTrophyMsgs);

  // Compute Seasonal Individual Awards (Ballon d'Or, Golden Boy, European Golden Shoe) BEFORE resetting stats
  const awards = computeSeasonalAwards(state.season, p, userClub, state.clubs, state.aiPlayers);
  state.awardsHistory.unshift(...awards);
  const goldenShoe = awards.find((a) => a.awardName === 'Golden Shoe');
  if (goldenShoe?.isUser) {
    const shoeMsg = awardTrophyToUser(state, {
      name: 'European Golden Shoe',
      competitionType: 'Award',
      season: state.season,
      seasonLabel: `${state.season}/${state.season + 1}`,
      date: state.currentDate,
      clubOrNation: userClub.name,
      wonByUser: true,
    });
    if (shoeMsg) msgs.push(shoeMsg);
  }

  // Collect all trophies & Golden Boots earned during the completed season for seasonHistory
  const seasonTrophies = (state.trophies || [])
    .filter((t) => t.season === state.season)
    .map((t) => t.name);

  // Snapshot completed season using the league the user actually played in
  const isYouthTierTransition = p.squadTier !== 'First Team' && p.squadTier !== 'Reserve';
  const { youthLeague: transitionYouthLeague } = findYouthLeagueAndClub(
    state.leagues,
    userClub,
    state.clubs,
    p.squadTier
  );
  const effectiveLeagueName =
    isYouthTierTransition && transitionYouthLeague
      ? transitionYouthLeague.name
      : userLeague?.name || 'Academy';
  const sClub = p.stats.currentSeasonClub;
  const avgRat = sClub.appearances > 0 ? Number((sClub.ratingSum / sClub.appearances).toFixed(2)) : 0;
  state.seasonHistory.push({
    season: state.season,
    clubName: userClub.name,
    squadTier: p.squadTier,
    leagueName: effectiveLeagueName,
    appearances: sClub.appearances,
    goals: sClub.goals,
    assists: sClub.assists,
    avgRating: avgRat,
    trophies: seasonTrophies,
  });

  // Age user & AI world, evolve AI clubs & new youth intake
  const agingNotes = applySeasonalAgingAndDevelopment(p, rng);
  msgs.push(...agingNotes);

  // Retirement check for veteran user (36+)
  if (p.age >= 38 && rng() < 0.35) {
    p.retired = true;
    p.retirementAge = p.age;
    msgs.push(`You announced your retirement from professional football at age ${p.age} after a storied career.`);
  }

  // Age AI players, retire veterans, generate new 15-16yo academy prospects
  const retainedAI: typeof state.aiPlayers = [];
  for (const ai of state.aiPlayers) {
    ai.age += 1;
    ai.seasonStats = {
      appearances: 0,
      goals: 0,
      assists: 0,
      cleanSheets: 0,
      avgRating: 6.7,
      cupAppearances: 0,
      cupGoals: 0,
      cupAssists: 0,
    };
    if (ai.age <= 23 && ai.ovr < ai.potential) {
      ai.ovr = Math.min(ai.potential, ai.ovr + randInt(1, 3, rng));
    } else if (ai.age >= 31) {
      ai.ovr = Math.max(45, ai.ovr - randInt(1, 2, rng));
    }
    if (ai.age >= 36 && rng() < 0.5) {
      // Retired — spawn fresh 16yo academy talent for that club
      const club = state.clubs.find((c) => c.id === ai.clubId);
      const country = state.countries.find((c) => c.id === club?.countryId) || state.countries[0];
      if (club) {
        const newOvr = Math.max(45, club.reputation - randInt(16, 24, rng));
        retainedAI.push({
          ...ai,
          id: `ai_new_${state.season}_${Math.floor(rng() * 100000)}`,
          name: generateAIPlayerName(country, rng),
          age: 16,
          squadTier: 'Youth',
          ovr: newOvr,
          potential: randInt(72, 92, rng),
          careerStats: { appearances: 0, goals: 0, assists: 0, trophies: 0 },
          signatureMoves: generateAISignatureMoves(ai.position, newOvr, ai.personality, rng),
        });
      }
      continue;
    }
    retainedAI.push(ai);
  }
  state.aiPlayers = retainedAI;

  // Update League Strength Scores & World Rankings based on completed season performance, squad quality & continental finishes
  if (state.leagueRankings.length > 0) {
    state.leagueRankingHistory.unshift({
      season: state.season,
      topLeagues: state.leagueRankings.slice(0, 15).map((r) => ({
        leagueId: r.leagueId,
        leagueName: r.leagueName,
        rank: r.rank,
        strengthScore: r.strengthScore,
      })),
    });
    if (state.leagueRankingHistory.length > 20) state.leagueRankingHistory.pop();
  }
  state.leagueRankings = computeAllLeagueRankings(
    state.leagues,
    state.countries,
    state.clubs,
    state.aiPlayers,
    state.competitions,
    state.leagueRankings
  );

  // Reset user seasonal counters & generate next season fixtures
  p.stats.currentSeasonClub = emptyStatsBucket();
  p.stats.currentSeasonCup = emptyStatsBucket();
  p.stats.currentSeasonIntl = emptyStatsBucket();
  p.contract.yearsRemaining = Math.max(0, p.contract.yearsRemaining - 1);
  if (p.contract.isLoan && p.contract.parentClubId && p.contract.loanEndSeason && state.season >= p.contract.loanEndSeason) {
    p.clubId = p.contract.parentClubId;
    p.contract.clubId = p.contract.parentClubId;
    p.contract.isLoan = false;
    p.contract.parentClubId = undefined;
    p.contract.loanEndSeason = undefined;
    msgs.push('Loan spell concluded; returned to parent club.');
  }

  state.season += 1;
  state.dayOfSeason = 1;
  state.currentDate = `${state.season}-08-10`;
  const clubsById = new Map(state.clubs.map((c) => [c.id, c]));

  for (const lg of state.leagues) {
    lg.standings = lg.clubIds.map((cid) => ({
      clubId: cid, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, form: [],
    }));
    lg.fixtures = buildRoundRobinFixtures(lg.clubIds, lg, state.season, clubsById);
    lg.currentMatchday = 1;
  }

  // Refresh domestic cups & continental competitions (Champions League, Europa League, Conference League, etc.)
  state.competitions = buildWorldCompetitions(state.countries, state.clubs, state.leagues, state.season, rng);

  // Reset World Cup every 4 years (2026, 2030, 2034, 2038...)
  if (state.season % 4 === 2 && state.season > state.worldCup.year) {
    if (state.worldCup.championName) {
      state.worldCupHistory.unshift({
        year: state.worldCup.year,
        champion: state.worldCup.championName,
        runnerUp: getWorldCupRunnerUpName(state.worldCup),
        goldenBoot: state.worldCup.awards?.goldenBoot || '-',
        goldenBall: state.worldCup.awards?.goldenBall || '-',
      });
    }
    state.worldCup = createInitialWorldCup(state.countries, state.season, state.settings.worldCupFormat);
    msgs.push(`FIFA World Cup ${state.season} (${state.worldCup.hostCountry}) draw is now live!`);
  }

  // Advance completed/past-cycle International Tournaments (Nations League, EURO, Copa America, AFCON, Asian Cup, Gold Cup)
  if (!Array.isArray(state.internationalTournaments) || state.internationalTournaments.length === 0) {
    state.internationalTournaments = createInternationalTournaments(state.countries, state.season);
  } else {
    state.internationalTournaments = state.internationalTournaments.map((t) => {
      if (state.season >= t.year + t.cycleYears) {
        return advanceToNextIntlEdition(t, state.countries, state.season * 997 + 13);
      }
      return t;
    });
  }

  state.objectives = generateObjectivesForPlayer(p, state.season);
  msgs.push(`Welcome to the ${state.season}/${state.season + 1} season!`);
  return msgs;
}

export function acceptTransferOffer(state: GameState, offerId: string): string {
  const offer = state.transferOffers.find((o) => o.id === offerId);
  if (!offer || offer.status !== 'Pending') return 'Offer is no longer active.';

  const targetClub = state.clubs.find((c) => c.id === offer.clubId);
  if (!targetClub) return 'Target club unavailable.';

  const p = state.player;
  const oldClubId = p.clubId;
  offer.status = 'Accepted';
  for (const other of state.transferOffers) {
    if (other.id !== offer.id && other.status === 'Pending') other.status = 'Expired';
  }

  if (offer.type === 'Pro Contract' || offer.type === 'Contract Renewal') {
    p.contract.type = 'Professional';
    p.contract.weeklyWage = offer.weeklyWage;
    p.contract.yearsRemaining = offer.contractYears;
    p.contract.endSeason = state.season + offer.contractYears;
    p.contract.releaseClause = offer.releaseClause;
    p.squadRole = offer.promisedRole;
    if (p.squadTier !== 'First Team') p.squadTier = 'First Team';
    state.achievementsUnlocked.push('First Professional Contract');
    state.timeline.unshift({
      id: `tl_con_${Date.now()}`,
      date: state.currentDate,
      season: state.season,
      type: 'Contract',
      title: `Signed Professional Contract at ${targetClub.name}`,
      description: `Agreed ${offer.contractYears}-year pro deal at $${offer.weeklyWage.toLocaleString()}/wk.`,
    });
    return `Signed ${offer.contractYears}-year professional contract with ${targetClub.name}!`;
  }

  p.clubId = targetClub.id;
  p.squadTier = 'First Team';
  p.squadRole = offer.promisedRole;
  p.coachTrust = 54;
  p.teamTrust = 50;
  p.contract = {
    clubId: targetClub.id,
    type: 'Professional',
    weeklyWage: offer.weeklyWage,
    yearsRemaining: offer.contractYears,
    endSeason: state.season + offer.contractYears,
    releaseClause: offer.releaseClause,
    appearanceBonus: Math.round(offer.weeklyWage * 0.15),
    goalBonus: Math.round(offer.weeklyWage * 0.25),
    isLoan: offer.type === 'Loan',
    parentClubId: offer.type === 'Loan' ? oldClubId : undefined,
    loanEndSeason: offer.type === 'Loan' ? state.season : undefined,
    promisedRole: offer.promisedRole,
  };

  state.timeline.unshift({
    id: `tl_tr_${Date.now()}`,
    date: state.currentDate,
    season: state.season,
    type: offer.type === 'Loan' ? 'Loan' : 'Transfer',
    title: `${offer.type}: Joined ${targetClub.name}`,
    description: `${offer.type === 'Loan' ? 'Season-long loan' : `Permanent move ($${offer.fee.toLocaleString()})`} to ${targetClub.name} (${offer.leagueName}).`,
  });
  state.news.unshift({
    id: `news_tr_${Date.now()}`,
    date: state.currentDate,
    category: 'Transfer',
    headline: `OFFICIAL: ${targetClub.name} complete ${offer.type.toLowerCase()} signing of ${p.firstName} ${p.surname}`,
    body: `${p.firstName} ${p.surname} arrives on a ${offer.contractYears}-year agreement with a promised ${offer.promisedRole} role.`,
    isUserRelated: true,
  });
  const activeIntlCountryId =
    p.nationalTeamStatus.currentLevel === 'Senior'
      ? state.countries.find((c) => c.name === p.nationality)?.id
      : undefined;
  state.upcomingFixtures = buildUserUpcomingFixtures(
    state.leagues,
    targetClub,
    p.squadTier,
    state.clubs,
    state.currentDate,
    state.competitions,
    state.internationalTournaments,
    activeIntlCountryId,
    state.worldCup
  );
  return `Completed ${offer.type.toLowerCase()} move to ${targetClub.name}!`;
}

export function generateSponsorshipIfEligible(state: GameState): SponsorshipOffer[] {
  const rep = state.player.reputation.national + state.player.reputation.international;
  if (rep < 25 || state.sponsorships.length >= 2) return state.sponsorships;
  const brands: { brand: string; category: SponsorshipOffer['category']; minRep: number; pay: number }[] = [
    { brand: 'Apex Strike Boots', category: 'Boots', minRep: 25, pay: 1200 },
    { brand: 'Veloce Athletic', category: 'Apparel', minRep: 65, pay: 4500 },
    { brand: 'HydraPro Performance', category: 'Beverage', minRep: 100, pay: 9500 },
  ];
  for (const b of brands) {
    if (rep >= b.minRep && !state.sponsorships.some((s) => s.brand === b.brand)) {
      state.sponsorships.push({
        id: `sp_${b.brand.replace(/\s+/g, '_')}`,
        brand: b.brand,
        category: b.category,
        weeklyIncome: b.pay,
        durationSeasons: 2,
        reputationGain: 3,
        active: false,
      });
    }
  }
  return state.sponsorships;
}

export function getPageMeta(page: ActivePage): { title: string; subtitle: string } {
  const map: Record<ActivePage, { title: string; subtitle: string }> = {
    home: { title: 'Career Hub', subtitle: 'Daily schedule, club status, objectives, and latest developments' },
    'my-player': { title: 'My Player', subtitle: 'Technical, physical, mental, and goalkeeper attributes' },
    'career-status': { title: 'Career Status', subtitle: 'Contract, squad standing, condition, and responsibilities' },
    'signature-profile': { title: 'Signature Profile', subtitle: 'Playing identity, signature moves mastery, and unlock requirements' },
    training: { title: 'Training Ground', subtitle: 'Develop attributes, sharpen match fitness, and coach feedback choices' },
    matchday: { title: 'Matchday', subtitle: 'Controlled event-based simulation, pacing settings, and confirmed decisions' },
    club: { title: 'Club Overview', subtitle: 'Facilities, league strength rating, manager identity, and honors' },
    squad: { title: 'Squad Depth', subtitle: 'First team, reserves, and youth academy rosters' },
    transfers: { title: 'Transfers & Contracts', subtitle: 'Offers, loans, agent guidance, and league prestige context' },
    competitions: { title: 'Competitions', subtitle: 'Leagues, Champions League, Europa League, Conference League & cups' },
    'world-rankings': { title: 'World League Rankings', subtitle: 'Global 0–100 league strength table, factors, and seasonal movement' },
    'national-team': { title: 'National Team', subtitle: 'Nations League, continental cups, fixtures & international caps' },
    'world-cup': { title: 'FIFA World Cup', subtitle: '2026, 2030, 2034 editions, fixtures, brackets & awards' },
    'world-football': { title: 'World Football', subtitle: 'Global league browser, clubs, rankings, and Ballon d\'Or' },
    tasks: { title: 'Tasks & Objectives', subtitle: 'Short-term targets, seasonal goals, and career milestones' },
    relationships: { title: 'Relationships', subtitle: 'Manager conversations, teammate interactions, and chemistry' },
    media: { title: 'Media & Interviews', subtitle: 'Press requests, post-match interviews, and media reputation' },
    'decision-history': { title: 'Decision History', subtitle: 'Recorded match & off-pitch choices, outcomes, and player tendencies' },
    statistics: { title: 'Career Statistics', subtitle: 'Club, international, youth, and competition-level performance breakdown' },
    news: { title: 'Football News', subtitle: 'Live headlines generated across clubs, transfers, and tournaments' },
    'career-history': { title: 'Career History', subtitle: 'Season-by-season timeline, transfers, trophies, and records' },
    settings: { title: 'Settings & Saves', subtitle: 'Match pacing, gameplay configuration, save slots, and JSON export/import' },
  };
  return map[page];
}

export function updateMatchModeSetting(state: GameState, mode: MatchPlayMode): GameState {
  return { ...state, settings: { ...state.settings, matchMode: mode } };
}

export function updateMatchSpeedSetting(state: GameState, simSpeed: MatchSpeed): GameState {
  return { ...state, settings: { ...state.settings, simSpeed } };
}

export function updateKeyMomentFrequencySetting(state: GameState, keyMomentFrequency: KeyMomentFrequency): GameState {
  return { ...state, settings: { ...state.settings, keyMomentFrequency } };
}

export { recordDecision };

