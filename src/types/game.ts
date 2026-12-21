export type Position =
  | 'GK'
  | 'CB' | 'LB' | 'RB' | 'LWB' | 'RWB'
  | 'CDM' | 'CM' | 'CAM' | 'LM' | 'RM'
  | 'LW' | 'RW' | 'ST' | 'CF';

export type PreferredFoot = 'Right' | 'Left' | 'Both';

export type PersonalityType =
  | 'Professional'
  | 'Ambitious'
  | 'Confident'
  | 'Quiet'
  | 'Determined'
  | 'Team-oriented'
  | 'Competitive'
  | 'Disciplined'
  | 'Creative';

export type StartingPathway =
  | 'Academy Prospect'
  | 'Local Talent'
  | 'Undiscovered Wonderkid'
  | 'Released Academy Player'
  | 'Semi-Professional Prospect'
  | 'Established Youth International';

export type DifficultyLevel = 'Casual' | 'Normal' | 'Professional' | 'Realistic';

export type MatchPlayMode = 'Auto' | 'Hybrid' | 'Manual';

export type SquadTier = 'U15' | 'U16' | 'U17' | 'U18' | 'U19' | 'U20' | 'U21' | 'Reserve' | 'First Team';

export type SquadRole =
  | 'Academy Prospect'
  | 'Youth Regular'
  | 'Fringe Player'
  | 'Rotation Player'
  | 'Substitute'
  | 'First-Team Regular'
  | 'Important Player'
  | 'Star Player'
  | 'Captain';

export type Confederation = 'UEFA' | 'CONMEBOL' | 'CONCACAF' | 'CAF' | 'AFC' | 'OFC';

export interface TechnicalAttributes {
  finishing: number;
  longShots: number;
  shotPower: number;
  volleys: number;
  heading: number;
  shortPassing: number;
  longPassing: number;
  vision: number;
  crossing: number;
  curve: number;
  dribbling: number;
  ballControl: number;
  firstTouch: number;
  technique: number;
  tackling: number;
  marking: number;
  interceptions: number;
  defensivePositioning: number;
  freeKicks: number;
  penalties: number;
}

export interface PhysicalAttributes {
  acceleration: number;
  sprintSpeed: number;
  agility: number;
  balance: number;
  strength: number;
  stamina: number;
  jumping: number;
  naturalFitness: number;
  recovery: number;
  mobility: number;
}

export interface MentalAttributes {
  decisions: number;
  composure: number;
  concentration: number;
  positioning: number;
  anticipation: number;
  aggression: number;
  bravery: number;
  determination: number;
  leadership: number;
  teamwork: number;
  workRate: number;
  offTheBall: number;
  consistency: number;
  bigMatchTemperament: number;
}

export interface GoalkeeperAttributes {
  reflexes: number;
  handling: number;
  diving: number;
  positioning: number;
  oneOnOne: number;
  aerialAbility: number;
  communication: number;
  distribution: number;
  kicking: number;
  throwing: number;
}

export interface PlayerAttributes {
  technical: TechnicalAttributes;
  physical: PhysicalAttributes;
  mental: MentalAttributes;
  goalkeeper: GoalkeeperAttributes;
}

export interface PlayerAppearance {
  skinTone: string;
  hairStyle: 'Short' | 'Fade' | 'Curly' | 'Long' | 'Buzz' | 'Braids' | 'Slick';
  hairColor: string;
  facialStyle: 'Clean' | 'Stubble' | 'Beard' | 'Goatee';
  eyeColor: string;
  bootColor: string;
}

export interface PlayerInjury {
  name: string;
  severity: 'Minor' | 'Moderate' | 'Severe';
  daysRemaining: number;
  totalDays: number;
  rehabProgress: number; // 0-100
}

export interface PlayerContract {
  clubId: string;
  type: 'Youth' | 'Professional';
  weeklyWage: number;
  yearsRemaining: number;
  endSeason: number;
  releaseClause: number;
  appearanceBonus: number;
  goalBonus: number;
  isLoan: boolean;
  parentClubId?: string;
  loanEndSeason?: number;
  promisedRole?: SquadRole;
}

export interface PlayerExperience {
  youth: number;
  senior: number;
  club: number;
  international: number;
  bigMatch: number;
  tournament: number;
  leadership: number;
  tactical: number;
  position: number;
}

export interface PlayerReputation {
  local: number;
  national: number;
  international: number;
  club: number;
  media: number;
}

export interface StatsBucket {
  appearances: number;
  starts: number;
  subAppearances: number;
  minutes: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  saves: number;
  yellowCards: number;
  redCards: number;
  shots: number;
  shotsOnTarget: number;
  passesCompleted: number;
  passesAttempted: number;
  tacklesWon: number;
  interceptions: number;
  keyPasses: number;
  ratingSum: number;
  potmAwards: number;
}

export interface PlayerCareerStats {
  youthClub: StatsBucket;
  seniorClub: StatsBucket;
  youthInternational: StatsBucket;
  seniorInternational: StatsBucket;
  currentSeasonClub: StatsBucket;
  currentSeasonCup?: StatsBucket;
  currentSeasonIntl: StatsBucket;
}

export interface UserPlayer {
  id: string;
  firstName: string;
  surname: string;
  nationality: string;
  secondaryNationality?: string;
  dateOfBirth: string;
  age: number;
  hometown: string;
  primaryPosition: Position;
  secondaryPosition?: Position;
  positionFamiliarity: Partial<Record<Position, number>>;
  preferredFoot: PreferredFoot;
  heightCm: number;
  weightKg: number;
  playingStyle: string;
  archetype: string;
  shirtNumber: number;
  appearance: PlayerAppearance;
  personality: PersonalityType;
  pathway: StartingPathway;

  attributes: PlayerAttributes;
  ovr: number;
  potentialMin: number;
  potentialMax: number;
  truePotential: number;
  developmentSpeed: number;

  clubId: string;
  squadTier: SquadTier;
  squadRole: SquadRole;
  contract: PlayerContract;
  marketValue: number;

  coachTrust: number; // 0-100
  teamTrust: number; // 0-100
  supporterOpinion: number; // 0-100
  morale: number; // 0-100
  confidence: number; // 0-100
  form: number; // 0-100

  energy: number; // 0-100
  fitness: number; // 0-100
  fatigue: number; // 0-100
  matchSharpness: number; // 0-100
  injuryRisk: number; // 0-100
  injury: PlayerInjury | null;

  experience: PlayerExperience;
  reputation: PlayerReputation;
  stats: PlayerCareerStats;

  responsibilities: {
    academyMentoring: boolean;
    teamLeadership: boolean;
    viceCaptain: boolean;
    captain: boolean;
    tacticalLeader: boolean;
  };

  nationalTeamStatus: {
    currentLevel: 'None' | 'U15' | 'U16' | 'U17' | 'U18' | 'U19' | 'U20' | 'U21' | 'U23' | 'Senior';
    calledUp: boolean;
    isCaptain: boolean;
    tournamentsPlayed: string[];
  };

  trainingFocus: TrainingFocus;
  trainingIntensity: 'Light' | 'Normal' | 'Intense';
  retired: boolean;
  retirementAge?: number;
}

export type TrainingFocus =
  | 'Finishing'
  | 'Passing'
  | 'Dribbling'
  | 'Crossing'
  | 'Ball Control'
  | 'Tackling'
  | 'Heading'
  | 'Speed'
  | 'Strength'
  | 'Stamina'
  | 'Agility'
  | 'Decisions'
  | 'Composure'
  | 'Vision'
  | 'Positioning'
  | 'Striker Movement'
  | 'Winger Attacking'
  | 'Midfielder Playmaking'
  | 'Defender Positioning'
  | 'Goalkeeper Training'
  | 'Recovery';

export interface AIPlayer {
  id: string;
  name: string;
  nationality: string;
  age: number;
  position: Position;
  clubId: string;
  squadTier: 'First Team' | 'Reserve' | 'Youth';
  ovr: number;
  potential: number;
  shirtNumber: number;
  preferredFoot: PreferredFoot;
  personality: PersonalityType;
  marketValue: number;
  weeklyWage: number;
  contractEndSeason: number;
  injuredDays: number;
  form: number;
  seasonStats: {
    appearances: number;
    goals: number;
    assists: number;
    cleanSheets: number;
    avgRating: number;
    cupAppearances?: number;
    cupGoals?: number;
    cupAssists?: number;
  };
  careerStats: {
    appearances: number;
    goals: number;
    assists: number;
    trophies: number;
  };
  relationship?: {
    friendship: number; // 0-100
    respect: number; // 0-100
    chemistry: number; // 0-100
    partnership: number; // 0-100
  };
  signatureMoves?: string[];
}

export interface ManagerProfile {
  id: string;
  name: string;
  nationality: string;
  age: number;
  reputation: number;
  formation: '4-3-3' | '4-2-3-1' | '4-4-2' | '3-5-2' | '5-3-2' | '4-1-4-1';
  tacticalStyle: 'High Press' | 'Possession' | 'Counter-Attack' | 'Direct' | 'Balanced' | 'Wing Play';
  youthTrust: number; // 0-100
  experience: number;
  yearsAtClub: number;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  countryId: string;
  leagueId: string;
  reputation: number; // 1-100
  stadium: string;
  capacity: number;
  finances: number;
  transferBudget: number;
  wageBudget: number;
  facilities: number; // 1-20
  academyRating: number; // 1-20
  coachingQuality: number; // 1-20
  primaryColor: string;
  secondaryColor: string;
  manager: ManagerProfile;
  rivalryIds: string[];
  trophies: string[];
  squadIds: string[]; // AI player IDs
}

export interface LeagueRuleSet {
  promotionSpots: number;
  playoffSpots: number;
  relegationSpots: number;
  continentalSpots: number;
  tiebreakerOrder: ('points' | 'gd' | 'gf' | 'h2h')[];
}

export interface StandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface League {
  id: string;
  name: string;
  countryId: string;
  tier: number; // 1 = top flight, 2 = 2nd, etc., 9 = youth
  isYouth: boolean;
  youthLevel?: 'U18' | 'U19' | 'U21' | 'U23' | 'Reserve';
  reputation: number;
  clubIds: string[];
  rules: LeagueRuleSet;
  standings: StandingRow[];
  fixtures: Fixture[];
  currentMatchday: number;
  totalMatchdays: number;
}

export interface Country {
  id: string;
  name: string;
  code: string;
  flag: string;
  confederation: Confederation;
  fifaRanking: number;
  rankingPoints: number;
  youthRating: number;
  firstNames: string[];
  surnames: string[];
  hometowns: string[];
}

export interface Competition {
  id: string;
  name: string;
  type: 'Domestic Cup' | 'Super Cup' | 'Youth Cup' | 'Continental' | 'Youth Continental';
  countryId?: string;
  confederation?: Confederation;
  isHistorical?: boolean;
  prizeMoney: number;
  reputation: number;
  currentRoundIndex: number;
  rounds: CupRound[];
  winnerClubId?: string;
}

export interface CupTie {
  id: string;
  homeClubId: string;
  awayClubId: string;
  homeGoals?: number;
  awayGoals?: number;
  winnerClubId?: string;
  decidedBy?: 'Regular' | 'Extra Time' | 'Penalties';
  penaltyScore?: string;
  date: string;
  played: boolean;
}

export interface CupRound {
  name: string;
  ties: CupTie[];
}

export interface Fixture {
  id: string;
  competitionId: string;
  competitionName: string;
  competitionType: 'League' | 'Youth League' | 'Domestic Cup' | 'Continental' | 'International' | 'World Cup' | 'Friendly';
  date: string; // YYYY-MM-DD
  matchday?: number;
  homeClubId: string;
  awayClubId: string;
  homeName: string;
  awayName: string;
  isKnockout: boolean;
  isDerby?: boolean;
  played: boolean;
  result?: MatchSummary;
}

export interface MatchEvent {
  minute: number;
  addedTime?: number;
  team: 'home' | 'away';
  type:
    | 'kickoff'
    | 'buildup'
    | 'pass'
    | 'chance'
    | 'shot'
    | 'save'
    | 'goal'
    | 'miss'
    | 'tackle'
    | 'interception'
    | 'foul'
    | 'yellow'
    | 'red'
    | 'sub'
    | 'injury'
    | 'corner'
    | 'free_kick'
    | 'penalty_awarded'
    | 'stoppage_time'
    | 'halftime'
    | 'fulltime'
    | 'extratime';
  actorId?: string;
  actorName?: string;
  assistId?: string;
  assistName?: string;
  text: string;
  tag?: 'Free Kick' | 'Penalty' | 'Second Yellow' | 'Stoppage Time' | 'Extra Time';
  isUserInvolved?: boolean;
}

export interface MatchTeamStats {
  possession: number;
  shots: number;
  shotsOnTarget: number;
  passesCompleted: number;
  passesAttempted: number;
  tackles: number;
  interceptions: number;
  saves: number;
  fouls: number;
  corners: number;
  yellowCards: number;
  redCards: number;
}

export interface KeyMomentChoice {
  id: string;
  label: string;
  category: 'Attacking' | 'Midfield' | 'Defensive' | 'Goalkeeper';
  action: string;
  description: string;
  primaryAttr: string;
  difficultyMod: number;
  riskLevel?: 'Low' | 'Medium' | 'High';
  toneOrStyle?: DecisionMemoryEntry['toneOrStyle'];
  signatureMoveId?: string;
  signatureMoveName?: string;
  outcomeType?: 'shoot' | 'through_ball' | 'cross' | 'dribble' | 'hold' | 'tackle' | 'intercept' | 'clear' | 'jockey' | 'save_dive' | 'save_rush' | 'save_hold' | 'distribute' | 'win_foul' | 'pass_safe';
}

export interface ActiveKeyMoment {
  minute: number;
  phase: 'Attacking' | 'Midfield' | 'Defensive' | 'Goalkeeper' | 'SetPiece';
  situationType:
    | 'attack_space'
    | 'surrounded_pressure'
    | 'inside_box'
    | 'defend_counter'
    | 'protect_late_lead'
    | 'set_piece'
    | 'midfield_progression'
    | 'goalkeeper_threat';
  pitchZone: string;
  pressureLevel: 'Low' | 'Moderate' | 'High';
  availableSpace: 'Tight' | 'Balanced' | 'Wide Open';
  title: string;
  situation: string;
  turnPrompt: string;
  scoreline: string;
  choices: KeyMomentChoice[];
}

export interface MatchUserPerformance {
  started: boolean;
  subbedInMinute?: number;
  subbedOutMinute?: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  passesCompleted: number;
  passesAttempted: number;
  keyPasses: number;
  dribblesCompleted?: number;
  tackles: number;
  interceptions: number;
  saves: number;
  yellowCard: boolean;
  redCard: boolean;
  rating: number;
  potm: boolean;
  userKeyMomentsTotal: number;
  signatureMoveAttemptedIds?: string[];
  signatureMoveSucceededIds?: string[];
}

export interface MatchSummary {
  fixtureId: string;
  competitionName: string;
  competitionType: Fixture['competitionType'];
  date: string;
  homeId: string;
  awayId: string;
  homeName: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  wentToExtraTime: boolean;
  wentToPenalties: boolean;
  homePenalties?: number;
  awayPenalties?: number;
  winnerId?: string;
  homeStats: MatchTeamStats;
  awayStats: MatchTeamStats;
  events: MatchEvent[];
  userPerformance?: MatchUserPerformance;
  isDerby?: boolean;
}

export type InterviewType =
  | 'Quick Post-Match'
  | 'Television Interview'
  | 'Pitch-Side Interview'
  | 'Club Media Interview'
  | 'Press Conference'
  | 'International Interview'
  | 'Tournament Interview'
  | 'Transfer-Related Interview'
  | 'End-of-Season Interview'
  | 'Special Milestone Interview';

export type AnswerTone =
  | 'Humble'
  | 'Confident'
  | 'Professional'
  | 'Ambitious'
  | 'Team-oriented'
  | 'Honest'
  | 'Diplomatic';

export interface InterviewOption {
  id: string;
  text: string;
  tone: AnswerTone;
  effects: {
    mediaRep?: number;
    supporters?: number;
    managerTrust?: number;
    teamTrust?: number;
    confidence?: number;
    morale?: number;
    mediaAttention?: number;
  };
  newsSummary: string;
}

export interface InterviewQuestion {
  id: string;
  topic: string;
  question: string;
  options: InterviewOption[];
  selectedOptionId?: string;
  customResponse?: string;
}

export interface InterviewInvitation {
  id: string;
  date: string;
  type: InterviewType;
  outlet: string;
  journalist: string;
  triggerReason: string;
  matchSummary?: {
    opponent: string;
    scoreline: string;
    competition: string;
    userGoals: number;
    userAssists: number;
    userRating: number;
  };
  intro: string;
  questions: InterviewQuestion[];
  status: 'Pending' | 'Accepted' | 'Declined' | 'Completed';
  mediaReaction?: string;
  consequencesSummary?: string[];
}

export interface Objective {
  id: string;
  horizon: 'Daily' | 'Weekly' | 'Training' | 'Match' | 'Monthly' | 'Seasonal' | 'Long-Term';
  title: string;
  description: string;
  target: number;
  progress: number;
  metric:
    | 'training_sessions'
    | 'goals'
    | 'assists'
    | 'appearances'
    | 'clean_sheets'
    | 'avg_rating'
    | 'coach_trust'
    | 'team_trust'
    | 'ovr'
    | 'intl_caps'
    | 'world_cup_apps'
    | 'trophies';
  completed: boolean;
  rewardText: string;
  seasonCreated: number;
}

export interface TransferOffer {
  id: string;
  clubId: string;
  clubName: string;
  leagueName: string;
  countryFlag: string;
  type: 'Transfer' | 'Loan' | 'Contract Renewal' | 'Pro Contract';
  fee: number;
  weeklyWage: number;
  contractYears: number;
  promisedRole: SquadRole;
  releaseClause: number;
  expiresDate: string;
  status: 'Pending' | 'Accepted' | 'Rejected' | 'Expired';
}

export interface SponsorshipOffer {
  id: string;
  brand: string;
  category: 'Boots' | 'Apparel' | 'Beverage' | 'Global Ambassador';
  weeklyIncome: number;
  durationSeasons: number;
  reputationGain: number;
  active: boolean;
}

export interface AwardRecord {
  season: number;
  awardName: string;
  winnerId: string;
  winnerName: string;
  clubOrNation: string;
  isUser: boolean;
  statsLine: string;
}

export interface NewsItem {
  id: string;
  date: string;
  category: 'Club' | 'Transfer' | 'Match' | 'Media' | 'International' | 'World Cup' | 'Awards' | 'Academy';
  headline: string;
  body: string;
  isUserRelated: boolean;
}

export interface CareerTimelineEntry {
  id: string;
  date: string;
  season: number;
  type: 'Debut' | 'Contract' | 'Transfer' | 'Loan' | 'Trophy' | 'Award' | 'International' | 'World Cup' | 'Injury' | 'Interview' | 'Milestone' | 'Season Summary';
  title: string;
  description: string;
}

export interface WorldCupTeamEntry {
  countryId: string;
  name: string;
  code: string;
  flag: string;
  confederation: Confederation;
  pot: 1 | 2 | 3 | 4;
  group: string; // 'A'..'L'
  rating: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  qualifiedKnockout?: boolean;
}

export interface WorldCupMatch {
  id: string;
  stage: 'Group' | 'R32' | 'R16' | 'QF' | 'SF' | 'ThirdPlace' | 'Final';
  group?: string;
  date?: string; // YYYY-MM-DD
  matchNumber: number;
  homeId: string;
  awayId: string;
  homeName: string;
  awayName: string;
  homeFlag: string;
  awayFlag: string;
  homeGoals?: number;
  awayGoals?: number;
  homePens?: number;
  awayPens?: number;
  wentToExtraTime?: boolean;
  winnerId?: string;
  played: boolean;
  scorers?: { name: string; minute: number; team: 'home' | 'away' }[];
}

export interface WorldCupTournament {
  year: number;
  format: '48-Team' | '32-Team';
  hostCountry: string;
  phase: 'Qualification' | 'GroupStage' | 'Knockout' | 'Completed';
  teams: WorldCupTeamEntry[];
  groupMatches: WorldCupMatch[];
  knockoutMatches: WorldCupMatch[];
  championId?: string;
  championName?: string;
  awards?: {
    goldenBall: string;
    goldenBoot: string;
    goldenGlove: string;
    bestYoungPlayer: string;
  };
  qualificationStandings: Record<Confederation, {
    countryId: string;
    name: string;
    flag: string;
    played: number;
    points: number;
    gd: number;
    qualified: boolean;
  }[]>;
}

export type InternationalTournamentKind =
  | 'Nations League'
  | 'EURO'
  | 'Copa America'
  | 'AFCON'
  | 'Asian Cup'
  | 'Gold Cup'
  | 'OFC Nations Cup';

export interface InternationalTournament {
  id: string;
  name: string;
  kind: InternationalTournamentKind;
  confederation: Confederation;
  year: number;
  editionLabel: string; // e.g. "2026/27" or "2028"
  cycleYears: number;
  hostCountry: string;
  dateWindow: string; // e.g. "Sep 2026 – Jun 2027"
  phase: 'GroupStage' | 'Knockout' | 'Completed';
  teams: WorldCupTeamEntry[];
  groupMatches: WorldCupMatch[];
  knockoutMatches: WorldCupMatch[];
  championId?: string;
  championName?: string;
  runnerUpName?: string;
  history: { year: number; editionLabel: string; champion: string; runnerUp: string }[];
}

export interface CareerSeasonSnapshot {
  season: number;
  clubName: string;
  squadTier: SquadTier;
  leagueName: string;
  appearances: number;
  goals: number;
  assists: number;
  avgRating: number;
  trophies: string[];
}

export type MatchSpeed = 'Slow' | 'Normal' | 'Fast' | 'Instant';

export type KeyMomentFrequency = 'Minimal' | 'Selective' | 'Frequent';

export type SignatureMoveCategory =
  | 'Dribbling'
  | 'Passing & Playmaking'
  | 'Shooting'
  | 'Movement & Attacking'
  | 'Defending'
  | 'Goalkeeping';

export type SignatureMasteryLevel =
  | 'Locked'
  | 'Discovered'
  | 'Developing'
  | 'Established'
  | 'Mastered';

export interface SignatureMoveDefinition {
  id: string;
  name: string;
  category: SignatureMoveCategory;
  description: string;
  allowedPositions: Position[];
  applicableSituations: string[];
  primaryAttr: string;
  secondaryAttr: string;
  minAttrThreshold: number;
  secondaryAttrThreshold: number;
  requiredSuccessfulActions: number;
  requiredTrainingOrExp: number;
  requiredMatchesConsistency: number;
  statActionKey: 'dribbles' | 'keyPasses' | 'goals' | 'shots' | 'tackles' | 'interceptions' | 'saves' | 'aerials' | 'runs';
  difficultyMod: number;
}

export interface SignatureMoveProgress {
  moveId: string;
  level: SignatureMasteryLevel;
  progressXp: number; // 0-100 toward next level
  successfulUses: number;
  totalAttempts: number;
  actionCountTowardUnlock: number;
  consistentMatches: number;
  trainingDrillCount: number;
  unlockedAtDate?: string;
  bestMatchDescription?: string;
  bestMatchImpact: number;
  lastUsedMatchId?: string;
  recentMatchUses: number;
}

export interface DecisionMemoryEntry {
  id: string;
  date: string;
  season: number;
  context: 'Match' | 'Training' | 'Manager' | 'Teammate' | 'Media' | 'Transfer';
  situation: string;
  choiceLabel: string;
  toneOrStyle: 'Safe' | 'Balanced' | 'Ambitious' | 'Creative' | 'Aggressive' | 'Professional' | 'Team-first';
  outcome: string;
  impactSummary: string;
  signatureMoveId?: string;
  matchId?: string;
}

export interface PlayerTendencies {
  riskAppetite: number; // 0-100 (0 cautious, 100 daring)
  creativity: number; // 0-100
  reliability: number; // 0-100
  professionalism: number; // 0-100
  composureUnderPressure: number; // 0-100
  teamOrientation: number; // 0-100
}

export interface DecisionMemoryState {
  entries: DecisionMemoryEntry[];
  tendencies: PlayerTendencies;
  recentMatchActionIds: string[];
  lastTurnaroundNotes: string[];
}

export interface LeagueStrengthBreakdown {
  avgPlayerAbility: number;
  startingXIQuality: number;
  squadDepth: number;
  topClubStrength: number;
  competitiveBalance: number;
  clubFinances: number;
  youthDevelopment: number;
  continentalResults: number;
  recentPerformance: number;
  managerAndFacilities: number;
}

export interface LeagueRankingEntry {
  leagueId: string;
  leagueName: string;
  countryId: string;
  countryName: string;
  countryFlag: string;
  confederation: Confederation;
  tier: number;
  isYouth: boolean;
  rank: number;
  previousRank: number;
  movement: number; // +N moved up, -N dropped, 0 steady
  strengthScore: number; // 0-100
  previousScore: number;
  breakdown: LeagueStrengthBreakdown;
}

export interface LeagueRankingHistorySnapshot {
  season: number;
  topLeagues: { leagueId: string; leagueName: string; rank: number; strengthScore: number }[];
}

export interface GameSettings {
  difficulty: DifficultyLevel;
  matchMode: MatchPlayMode;
  autosave: boolean;
  worldCupFormat: '48-Team' | '32-Team';
  simSpeed: MatchSpeed;
  keyMomentFrequency: KeyMomentFrequency;
}

export type ActivePage =
  | 'home'
  | 'my-player'
  | 'career-status'
  | 'signature-profile'
  | 'training'
  | 'matchday'
  | 'club'
  | 'squad'
  | 'transfers'
  | 'competitions'
  | 'world-rankings'
  | 'national-team'
  | 'world-cup'
  | 'world-football'
  | 'tasks'
  | 'relationships'
  | 'media'
  | 'decision-history'
  | 'statistics'
  | 'news'
  | 'career-history'
  | 'settings';

export interface TrophyRecord {
  id: string;
  name: string;
  competitionType: 'League' | 'Youth League' | 'Domestic Cup' | 'Continental' | 'International' | 'World Cup' | 'Award';
  season: number;
  seasonLabel: string;
  date: string;
  clubOrNation: string;
  wonByUser: boolean;
}

export interface GameState {
  version: string;
  saveId: string;
  createdAt: string;
  updatedAt: string;
  currentDate: string; // YYYY-MM-DD
  season: number; // e.g., 2026
  dayOfSeason: number;
  transferWindowOpen: boolean;
  settings: GameSettings;

  player: UserPlayer;
  signatureMoves: SignatureMoveProgress[];
  decisionMemory: DecisionMemoryState;
  countries: Country[];
  leagues: League[];
  leagueRankings: LeagueRankingEntry[];
  leagueRankingHistory: LeagueRankingHistorySnapshot[];
  clubs: Club[];
  aiPlayers: AIPlayer[];
  competitions: Competition[];
  upcomingFixtures: Fixture[];
  recentMatches: MatchSummary[];

  objectives: Objective[];
  transferOffers: TransferOffer[];
  sponsorships: SponsorshipOffer[];
  interviews: InterviewInvitation[];
  askedQuestionIds: string[];
  news: NewsItem[];
  timeline: CareerTimelineEntry[];
  seasonHistory: CareerSeasonSnapshot[];
  awardsHistory: AwardRecord[];
  trophies?: TrophyRecord[];
  achievementsUnlocked: string[];
  worldCup: WorldCupTournament;
  worldCupHistory: { year: number; champion: string; runnerUp: string; goldenBoot: string; goldenBall: string }[];
  internationalTournaments: InternationalTournament[];
  lastTrainingDate?: string;
}

export interface SaveSlotMetadata {
  saveId: string;
  slotName: string;
  playerName: string;
  age: number;
  ovr: number;
  clubName: string;
  season: number;
  currentDate: string;
  pathway: StartingPathway;
  difficulty: DifficultyLevel;
  updatedAt: string;
  version: string;
}
