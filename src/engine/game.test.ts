import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorldCompetitions, createRng, generateFootballWorld, normalizeClubStem } from '../data/worldDatabase';
import { LEAGUE_SEEDS } from '../data/countriesAndLeagues';
import {
  createNewCareer,
  createRandomQuickStartConfig,
  computeSeasonalAwards,
  advanceCalendarDays,
  buildUserUpcomingFixtures,
  processMatchCompletion,
  findYouthLeagueAndClub,
  awardTrophyToUser,
  checkAndAwardCompletedLeagueTrophies,
  reconcileTrophiesFromState,
} from './careerEngine';
import {
  advanceCupRound,
  canSimulateCupRound,
  computeLeagueLeaders,
  getAILeagueSeasonStats,
  getUserLeagueSeasonStats,
  simulateBackgroundFixture,
} from './competitionEngine';
import { applyTrainingSession } from './playerDevelopment';
import { runCompleteAutoMatch, createLiveMatchSession, advanceMatchTick, formatMatchClock } from './matchEngine';
import { computeLivePitchFrame, resolvePitchKitPalette } from './pitchSimulation';
import {
  canSimulateWorldCupStage,
  createInitialWorldCup,
  getUpcomingWorldCupEditions,
  getWorldCupRunnerUpName,
  simulateWorldCupGroupStage,
  advanceWorldCupKnockoutRound,
} from './worldCupEngine';
import {
  canPlayIntlTournamentMatch,
  canSimulateIntlTournamentStage,
  createInternationalTournaments,
  getNextUserIntlMatch,
  simulateIntlTournamentGroupStage,
  advanceIntlTournamentKnockoutRound,
  advanceToNextIntlEdition,
} from './internationalTournamentsEngine';
import { evaluatePostMatchInterview, applyInterviewResponses, declineInterview } from './interviewEngine';
import { exportCareerJson, importCareerJson } from './saveEngine';
import { Fixture, MatchSummary } from '../types/game';

test('World database meets scale targets: 20+ countries, 40+ leagues, 600+ clubs, thousands of AI players', () => {
  const world = generateFootballWorld(2026, 424242);
  assert.ok(world.countries.length >= 21, `Expected >=21 countries, got ${world.countries.length}`);
  assert.ok(world.leagues.length >= 40, `Expected >=40 leagues, got ${world.leagues.length}`);
  assert.ok(world.clubs.length >= 600, `Expected >=600 clubs, got ${world.clubs.length}`);
  assert.ok(world.aiPlayers.length >= 5000, `Expected >=5000 AI players, got ${world.aiPlayers.length}`);
  assert.ok(world.competitions.length >= 25, `Expected >=25 domestic/continental cups, got ${world.competitions.length}`);
});

test('New Career defaults to age 15 youth pathway and advances training & calendar cleanly', () => {
  const state = createNewCareer({
    firstName: 'Liam',
    surname: 'Vance',
    nationalityId: 'eng',
    startingAge: 15,
    hometown: 'Manchester',
    primaryPosition: 'ST',
    secondaryPosition: 'LW',
    preferredFoot: 'Right',
    heightCm: 175,
    weightKg: 68,
    playingStyle: 'Poacher',
    archetype: 'Clinical Finisher',
    shirtNumber: 19,
    personality: 'Determined',
    pathway: 'Academy Prospect',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Fade',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#3B2F2F',
      bootColor: '#10B981',
    },
  });

  assert.equal(state.player.age, 15);
  assert.equal(state.player.squadTier, 'U15');
  assert.equal(state.player.contract.type, 'Youth');

  const initialEnergy = state.player.energy;
  const club = state.clubs.find((c) => c.id === state.player.clubId)!;
  const tr = applyTrainingSession(state.player, 'Finishing', 'Intense', club.coachingQuality, 'Normal', () => 0.2);
  assert.ok(tr.attributeGains.length >= 1, 'Expected at least 1 attribute gain on favorable roll');
  assert.ok(state.player.energy < initialEnergy, 'Intense training should consume energy');

  const adv = advanceCalendarDays(state, 7);
  assert.ok(adv.state.currentDate > '2026-08-10');
});

test('Match engine produces autonomous goals/assists from buildup sequences without interactive key moments', () => {
  const state = createNewCareer({
    firstName: 'Mateo',
    surname: 'Silva',
    nationalityId: 'esp',
    startingAge: 18,
    hometown: 'Madrid',
    primaryPosition: 'CAM',
    preferredFoot: 'Left',
    heightCm: 178,
    weightKg: 71,
    playingStyle: 'Playmaker',
    archetype: 'Creative Ten',
    shirtNumber: 10,
    personality: 'Creative',
    pathway: 'Established Youth International',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#C68B59',
      hairStyle: 'Curly',
      hairColor: '#181412',
      facialStyle: 'Stubble',
      eyeColor: '#2B1F1A',
      bootColor: '#F59E0B',
    },
  });

  const fixture = state.upcomingFixtures[0];
  const home = state.clubs.find((c) => c.id === fixture.homeClubId);
  const away = state.clubs.find((c) => c.id === fixture.awayClubId);

  let totalGoalsAcrossMatches = 0;
  let totalGoalsWithAssist = 0;
  for (let i = 0; i < 8; i++) {
    const summary = runCompleteAutoMatch(fixture, home, away, state.aiPlayers, state.player, 'home', 1000 + i * 77);
    assert.equal(summary.userPerformance?.userKeyMomentsTotal ?? 0, 0);
    const goalEvents = summary.events.filter((e) => e.type === 'goal');
    assert.equal(goalEvents.length, summary.homeGoals + summary.awayGoals, 'Goal count must match real goal events');
    totalGoalsAcrossMatches += goalEvents.length;
    totalGoalsWithAssist += goalEvents.filter((e) => Boolean(e.assistName)).length;
  }
  assert.ok(totalGoalsAcrossMatches > 0, 'Autonomous match engine should produce goals over 8 matches');
  assert.ok(totalGoalsWithAssist > 0, 'Autonomous goal sequences should credit assist providers');

  // Test Knockout Extra Time + Penalties path
  const koFixture: Fixture = { ...fixture, isKnockout: true };
  let session = createLiveMatchSession(koFixture, home, away, state.aiPlayers, state.player, 'home', 'Auto', 999);
  session.homeStrength = 75;
  session.awayStrength = 75;
  // Advance through 90' + stoppage time with tied scoreline -> Extra Time
  session.phase = 'second-half';
  session.minute = 89;
  session.homeGoals = 1;
  session.awayGoals = 1;
  for (let i = 0; i < 15 && session.phase === 'second-half'; i++) {
    session.homeGoals = 1;
    session.awayGoals = 1;
    session = advanceMatchTick(session, state.player);
  }
  assert.equal(session.wentToExtraTime, true);

  // Advance through 120' + stoppage time with tied scoreline -> Penalties
  session.phase = 'extra-time-2';
  session.minute = 119;
  session.stoppageAnnounced = false;
  session.addedTime = 0;
  session.stoppageTarget = 0;
  session.homeGoals = 1;
  session.awayGoals = 1;
  for (let i = 0; i < 15 && session.phase === 'extra-time-2'; i++) {
    session.homeGoals = 1;
    session.awayGoals = 1;
    session = advanceMatchTick(session, state.player);
  }
  assert.equal(session.wentToPenalties, true);
  assert.notEqual(session.homePenalties, session.awayPenalties);
});

test('FIFA World Cup builds 48 teams in 12 groups, advances 32 teams to R32, and crowns a champion', () => {
  const world = generateFootballWorld(2026, 555);
  let wc = createInitialWorldCup(world.countries, 2026, '48-Team', 2026);
  assert.equal(wc.teams.length, 48);
  assert.equal(wc.groupMatches.length, 72); // 12 groups * 6 matches

  wc = simulateWorldCupGroupStage(wc, 101);
  assert.equal(wc.phase, 'Knockout');
  const r32 = wc.knockoutMatches.filter((m) => m.stage === 'R32');
  assert.equal(r32.length, 16, '48-team World Cup must have 16 Round-of-32 ties (32 teams)');

  for (let round = 0; round < 5; round++) {
    wc = advanceWorldCupKnockoutRound(wc, 200 + round);
  }
  assert.equal(wc.phase, 'Completed');
  assert.ok(wc.championName && wc.championName.length > 0);
  assert.ok(wc.awards?.goldenBall);
});

test('Interview engine respects age/youth gating, handles accept/decline, and reflects chosen answers in news', () => {
  const state = createNewCareer({
    firstName: 'Noah',
    surname: 'Keller',
    nationalityId: 'ger',
    startingAge: 15,
    hometown: 'Munich',
    primaryPosition: 'CM',
    preferredFoot: 'Right',
    heightCm: 174,
    weightKg: 66,
    playingStyle: 'Box-to-Box',
    archetype: 'Engine',
    shirtNumber: 24,
    personality: 'Team-oriented',
    pathway: 'Academy Prospect',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#F2CCB0',
      hairStyle: 'Short',
      hairColor: '#7A5438',
      facialStyle: 'Clean',
      eyeColor: '#2E5A88',
      bootColor: '#FFFFFF',
    },
  });

  // Ordinary youth match with rating 6.8 should NOT trigger interview at age 15
  const ordinaryYouthSummary = {
    fixtureId: 'y1',
    competitionName: 'U19 League',
    competitionType: 'Youth League' as const,
    date: '2026-08-20',
    homeId: state.player.clubId,
    awayId: 'opp_1',
    homeName: 'Youth Home',
    awayName: 'Youth Away',
    homeGoals: 1,
    awayGoals: 1,
    wentToExtraTime: false,
    wentToPenalties: false,
    homeStats: { possession: 50, shots: 8, shotsOnTarget: 3, passesCompleted: 300, passesAttempted: 380, tackles: 12, interceptions: 8, saves: 2, fouls: 9, corners: 3, yellowCards: 1, redCards: 0 },
    awayStats: { possession: 50, shots: 7, shotsOnTarget: 3, passesCompleted: 290, passesAttempted: 370, tackles: 11, interceptions: 7, saves: 2, fouls: 10, corners: 2, yellowCards: 1, redCards: 0 },
    events: [],
    userPerformance: {
      started: true, minutesPlayed: 90, goals: 0, assists: 0, shots: 1, shotsOnTarget: 0,
      passesCompleted: 35, passesAttempted: 42, keyPasses: 1, tackles: 2, interceptions: 2, saves: 0,
      yellowCard: false, redCard: false, rating: 6.8, potm: false, userKeyMomentsTotal: 1,
    },
  };
  const youthInvite = evaluatePostMatchInterview(state.player, ordinaryYouthSummary, {}, [], 123);
  assert.equal(youthInvite, null, 'Ordinary 15yo youth match should not trigger interview');

  // First-team debut SHOULD trigger interview
  const debutInvite = evaluatePostMatchInterview(state.player, { ...ordinaryYouthSummary, competitionType: 'League' }, { isFirstTeamDebut: true }, [], 123);
  assert.ok(debutInvite !== null);
  assert.equal(debutInvite.status, 'Pending');

  const q = debutInvite.questions[0];
  const teamOption = q.options.find((o) => o.tone === 'Team-oriented') || q.options[0];
  const prevTeamTrust = state.player.teamTrust;
  const { newsItems } = applyInterviewResponses(state.player, debutInvite, [{ questionId: q.id, optionId: teamOption.id }], '2026-08-20');
  assert.equal(debutInvite.status, 'Completed');
  assert.ok(newsItems.length === 1);
  assert.ok(state.player.teamTrust >= prevTeamTrust);

  // Declining a routine interview works without harsh crash
  const secondInvite = evaluatePostMatchInterview(state.player, { ...ordinaryYouthSummary, competitionType: 'League', userPerformance: { ...ordinaryYouthSummary.userPerformance!, rating: 8.6, goals: 2 } }, { isFirstProGoal: true }, [], 456);
  assert.ok(secondInvite !== null);
  const msg = declineInterview(state.player, secondInvite);
  assert.equal(secondInvite.status, 'Declined');
  assert.ok(msg.length > 0);
});

test('Match completion updates career stats & save JSON export/import roundtrips cleanly', () => {
  const state = createNewCareer({
    firstName: 'Lucas',
    surname: 'Costa',
    nationalityId: 'bra',
    startingAge: 19,
    hometown: 'Rio de Janeiro',
    primaryPosition: 'RW',
    preferredFoot: 'Left',
    heightCm: 176,
    weightKg: 70,
    playingStyle: 'Inverted Winger',
    archetype: 'Trickster',
    shirtNumber: 11,
    personality: 'Confident',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#9C6B49',
      hairStyle: 'Curly',
      hairColor: '#14110F',
      facialStyle: 'Clean',
      eyeColor: '#2B1F1A',
      bootColor: '#10B981',
    },
  });

  const fixture = state.upcomingFixtures[0];
  const home = state.clubs.find((c) => c.id === fixture.homeClubId);
  const away = state.clubs.find((c) => c.id === fixture.awayClubId);
  const summary = runCompleteAutoMatch(fixture, home, away, state.aiPlayers, state.player, 'home', 777);
  const { state: afterMatch } = processMatchCompletion(state, summary);

  assert.equal(afterMatch.recentMatches.length, 1);

  const json = exportCareerJson(afterMatch);
  const restored = importCareerJson(json);
  assert.ok(restored.state, restored.error);
  assert.equal(restored.state.player.firstName, 'Lucas');
  assert.equal(restored.state.worldCup.teams.length, 48);
  assert.ok(restored.state.signatureMoves.length === 38);
  assert.ok(restored.state.leagueRankings.length >= 40);
});

import {
  SIGNATURE_MOVES_CATALOG,
  evaluateSignatureMovesAfterMatch,
  evaluateSignatureMovesAfterTraining,
  getSignatureMoveModifier,
  computePlayingIdentity,
} from './signatureMovesEngine';
import {
  createInitialDecisionMemory,
  generateDynamicMatchKeyMoment,
  recordDecision,
} from './decisionEngine';
import { computeAllLeagueRankings } from './leagueRankingEngine';
import { resolveKeyMomentChoice, runInstantMatch } from './matchEngine';

test('V10 Match Control: Pause blocks tick advancement, Instant completes match, and Key Moments require explicit resolution', () => {
  const state = createNewCareer({
    firstName: 'Theo',
    surname: 'Brooks',
    nationalityId: 'eng',
    startingAge: 20,
    hometown: 'Leeds',
    primaryPosition: 'CM',
    preferredFoot: 'Right',
    heightCm: 180,
    weightKg: 74,
    playingStyle: 'Deep Playmaker',
    archetype: 'Controller',
    shirtNumber: 8,
    personality: 'Disciplined',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#E0B490',
      hairStyle: 'Short',
      hairColor: '#3B281B',
      facialStyle: 'Clean',
      eyeColor: '#3D5A80',
      bootColor: '#10B981',
    },
  });

  const fixture = state.upcomingFixtures[0];
  const home = state.clubs.find((c) => c.id === fixture.homeClubId);
  const away = state.clubs.find((c) => c.id === fixture.awayClubId);

  // 1. Pause preserves state and prevents ticks
  let session = createLiveMatchSession(fixture, home, away, state.aiPlayers, state.player, 'home', 'Hybrid', 1234, 'Slow', 'Frequent');
  session = advanceMatchTick(session, state.player, state.signatureMoves, state.decisionMemory);
  const minBeforePause = session.minute;
  session.paused = true;
  const afterPausedTick = advanceMatchTick(session, state.player, state.signatureMoves, state.decisionMemory);
  assert.equal(afterPausedTick.minute, minBeforePause, 'Paused match must not advance clock');

  // 2. Pending Key Moment locks match progression until resolveKeyMomentChoice is called
  session.paused = false;
  const moment = generateDynamicMatchKeyMoment(
    state.player,
    state.signatureMoves,
    state.decisionMemory,
    {
      minute: 32,
      userGoalsFor: 0,
      userGoalsAgainst: 0,
      isImportantMatch: false,
      possessionShare: 52,
      oppStrength: 70,
      teamTacticalStyle: 'Possession',
      teammateName: 'Partner Forward',
      secondaryTeammateName: 'Winger',
      recentActionIds: [],
    },
    'Home 0 - 0 Away',
    () => 0.4
  );
  session.pendingKeyMoment = moment;
  const frozenMin = session.minute;
  const blockedTick = advanceMatchTick(session, state.player, state.signatureMoves, state.decisionMemory);
  assert.equal(blockedTick.minute, frozenMin, 'Pending decision must freeze match progression without auto-selecting');

  // Resolving clears pendingKeyMoment and logs recentActionIds
  const chosen = moment.choices[0];
  const resolved = resolveKeyMomentChoice(session, chosen, state.player, state.signatureMoves);
  assert.equal(resolved.pendingKeyMoment, null);
  assert.ok(resolved.recentActionIds.includes(chosen.id));

  // 3. Instant mode finishes completely without stopping for interactive prompts
  const instantSession = createLiveMatchSession(fixture, home, away, state.aiPlayers, state.player, 'home', 'Manual', 4321, 'Instant', 'Frequent');
  const finished = runInstantMatch(instantSession, state.player);
  assert.equal(finished.phase, 'fulltime');
  assert.equal(finished.pendingKeyMoment, null);
});

test('V10 Context-Aware Choices prevent impossible GK attacking actions and avoid repetitive recent choices', () => {
  const gkState = createNewCareer({
    firstName: 'Marco',
    surname: 'Bellini',
    nationalityId: 'ita',
    startingAge: 21,
    hometown: 'Turin',
    primaryPosition: 'GK',
    preferredFoot: 'Right',
    heightCm: 192,
    weightKg: 85,
    playingStyle: 'Sweeper Keeper',
    archetype: 'Shot Stopper',
    shirtNumber: 1,
    personality: 'Professional',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#DFB697',
      hairStyle: 'Short',
      hairColor: '#221814',
      facialStyle: 'Clean',
      eyeColor: '#2B2118',
      bootColor: '#F59E0B',
    },
  });

  const gkMoment = generateDynamicMatchKeyMoment(
    gkState.player,
    gkState.signatureMoves,
    gkState.decisionMemory,
    {
      minute: 60,
      userGoalsFor: 1,
      userGoalsAgainst: 1,
      isImportantMatch: false,
      possessionShare: 48,
      oppStrength: 74,
      teamTacticalStyle: 'Balanced',
      teammateName: 'Center Back',
      secondaryTeammateName: 'Full Back',
      recentActionIds: [],
    },
    'Home 1 - 1 Away',
    () => 0.3
  );
  assert.equal(gkMoment.situationType, 'goalkeeper_threat');
  assert.ok(gkMoment.choices.every((c) => c.category === 'Goalkeeper'), 'GK should never be offered outfield shooting/dribbling choices');

  // Late lead game management context
  const attState = createNewCareer({
    firstName: 'Sander',
    surname: 'Lind',
    nationalityId: 'ned',
    startingAge: 22,
    hometown: 'Amsterdam',
    primaryPosition: 'LW',
    preferredFoot: 'Right',
    heightCm: 179,
    weightKg: 72,
    playingStyle: 'Inside Forward',
    archetype: 'Playmaker',
    shirtNumber: 7,
    personality: 'Creative',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#EED0B8',
      hairStyle: 'Short',
      hairColor: '#8B6542',
      facialStyle: 'Clean',
      eyeColor: '#3B6E8C',
      bootColor: '#10B981',
    },
  });
  const lateMoment = generateDynamicMatchKeyMoment(
    attState.player,
    attState.signatureMoves,
    attState.decisionMemory,
    {
      minute: 84,
      userGoalsFor: 2,
      userGoalsAgainst: 1,
      isImportantMatch: true,
      possessionShare: 51,
      oppStrength: 75,
      teamTacticalStyle: 'Counter-Attack',
      teammateName: 'Striker',
      secondaryTeammateName: 'Midfielder',
      recentActionIds: ['dyn_late_keep'],
    },
    'Home 2 - 1 Away',
    () => 0.2
  );
  assert.equal(lateMoment.situationType, 'protect_late_lead');
});

test('V10 Signature Moves are earned over sustained performance, never all unlocked at start, and AI players carry moves', () => {
  assert.equal(SIGNATURE_MOVES_CATALOG.length, 38);

  const state = createNewCareer({
    firstName: 'Julian',
    surname: 'Vega',
    nationalityId: 'esp',
    startingAge: 19,
    hometown: 'Valencia',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 181,
    weightKg: 75,
    playingStyle: 'Complete Forward',
    archetype: 'Finisher',
    shirtNumber: 9,
    personality: 'Determined',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D4A17A',
      hairStyle: 'Fade',
      hairColor: '#1B1410',
      facialStyle: 'Clean',
      eyeColor: '#2B1F1A',
      bootColor: '#10B981',
    },
  });

  // 1. None unlocked at career start
  assert.equal(state.signatureMoves.filter((m) => m.level !== 'Locked').length, 0);

  // 2. Boost attributes to threshold, train drills, and verify ONE lucky match still does NOT unlock Finesse Shot
  state.player.attributes.technical.finishing = 74;
  state.player.attributes.technical.curve = 70;
  state.player.coachTrust = 65;
  evaluateSignatureMovesAfterTraining(state.player, state.signatureMoves, 'Finishing', '2026-08-11');
  evaluateSignatureMovesAfterTraining(state.player, state.signatureMoves, 'Finishing', '2026-08-12');

  const dummyMatch = {
    fixtureId: 'sig_m1',
    competitionName: 'League',
    competitionType: 'League' as const,
    date: '2026-08-15',
    homeId: state.player.clubId,
    awayId: 'opp_1',
    homeName: 'Club A',
    awayName: 'Club B',
    homeGoals: 2,
    awayGoals: 0,
    wentToExtraTime: false,
    wentToPenalties: false,
    homeStats: { possession: 55, shots: 12, shotsOnTarget: 6, passesCompleted: 400, passesAttempted: 460, tackles: 14, interceptions: 10, saves: 2, fouls: 8, corners: 5, yellowCards: 1, redCards: 0 },
    awayStats: { possession: 45, shots: 6, shotsOnTarget: 2, passesCompleted: 310, passesAttempted: 380, tackles: 12, interceptions: 9, saves: 4, fouls: 10, corners: 2, yellowCards: 2, redCards: 0 },
    events: [],
    userPerformance: {
      started: true, minutesPlayed: 90, goals: 2, assists: 0, shots: 4, shotsOnTarget: 3,
      passesCompleted: 28, passesAttempted: 34, keyPasses: 2, dribblesCompleted: 2,
      tackles: 1, interceptions: 0, saves: 0, yellowCard: false, redCard: false,
      rating: 8.4, potm: true, userKeyMomentsTotal: 2,
    },
  };

  evaluateSignatureMovesAfterMatch(state.player, state.signatureMoves, dummyMatch, '2026-08-15');
  const finesseAfterOne = state.signatureMoves.find((m) => m.moveId === 'shot_finesse')!;
  assert.equal(finesseAfterOne.level, 'Locked', 'Cannot unlock a signature move from a single match');

  // 3. Two more consistent high-rating matches unlock Finesse Shot to Discovered
  evaluateSignatureMovesAfterMatch(state.player, state.signatureMoves, { ...dummyMatch, fixtureId: 'sig_m2', date: '2026-08-22' }, '2026-08-22');
  evaluateSignatureMovesAfterMatch(state.player, state.signatureMoves, { ...dummyMatch, fixtureId: 'sig_m3', date: '2026-08-29' }, '2026-08-29');
  assert.equal(finesseAfterOne.level, 'Discovered', 'Multi-match consistency unlocks signature move');

  // 4. Overuse penalty in single match reduces modifier
  assert.ok(getSignatureMoveModifier('Established', 0) > getSignatureMoveModifier('Established', 2));

  // 5. AI players have generated signature moves & Playing Identity updates
  const skilledAI = state.aiPlayers.filter((a) => a.ovr >= 74);
  assert.ok(skilledAI.some((a) => (a.signatureMoves?.length || 0) > 0), 'High-OVR AI players should carry signature moves');
  const identity = computePlayingIdentity(state.player, state.signatureMoves, state.decisionMemory);
  assert.notEqual(identity.title, 'Emerging Prospect');
});

test('V10 Decision Memory updates tendencies and World League Rankings compute valid 0-100 scores and seasonal movement', () => {
  let memory = createInitialDecisionMemory();
  const baseRisk = memory.tendencies.riskAppetite;
  const baseCreat = memory.tendencies.creativity;
  memory = recordDecision(memory, {
    date: '2026-09-01',
    season: 2026,
    context: 'Match',
    situation: 'Open channel in final third',
    choiceLabel: 'Thread audacious through ball',
    toneOrStyle: 'Creative',
    outcome: 'GOAL',
    impactSummary: 'Created decisive assist',
  });
  assert.equal(memory.entries.length, 1);
  assert.ok(memory.tendencies.creativity > baseCreat);
  assert.ok(memory.tendencies.riskAppetite > baseRisk);

  const world = generateFootballWorld(2026, 888);
  const rankings1 = computeAllLeagueRankings(world.leagues, world.countries, world.clubs, world.aiPlayers, world.competitions);
  assert.equal(rankings1.length, world.leagues.length);
  assert.ok(rankings1[0].strengthScore > 50 && rankings1[0].strengthScore <= 100);
  const topSenior = rankings1.find((r) => !r.isYouth)!;
  const topYouth = rankings1.find((r) => r.isYouth)!;
  assert.ok(topSenior.strengthScore > topYouth.strengthScore, 'Senior top leagues must rate higher than youth leagues');

  // Simulate improvement of one league's squads and verify ranking movement tracking
  const targetLeague = world.leagues.find((l) => !l.isYouth && l.tier === 2);
  if (targetLeague) {
    for (const cid of targetLeague.clubIds) {
      for (const pl of world.aiPlayers.filter((a) => a.clubId === cid)) {
        pl.ovr = Math.min(95, pl.ovr + 14);
      }
    }
  }
  const rankings2 = computeAllLeagueRankings(world.leagues, world.countries, world.clubs, world.aiPlayers, world.competitions, rankings1);
  const movedEntry = targetLeague ? rankings2.find((r) => r.leagueId === targetLeague.id) : undefined;
  assert.ok(movedEntry && movedEntry.movement > 0, 'Boosted league should show positive rank movement');
});

test('User club & youth team standings advance on the leaderboard both when playing matches and advancing calendar', () => {
  const youthCareer = createNewCareer({
    firstName: 'Jamie',
    surname: 'Vance',
    nationalityId: 'eng',
    startingAge: 15,
    hometown: 'London',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 176,
    weightKg: 69,
    playingStyle: 'Poacher',
    archetype: 'Finisher',
    shirtNumber: 19,
    personality: 'Determined',
    pathway: 'Academy Prospect',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Fade',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  // 1. Play upcoming youth match and confirm youth league standings increment
  const fix = youthCareer.upcomingFixtures[0];
  const home = youthCareer.clubs.find((c) => c.id === fix.homeClubId);
  const away = youthCareer.clubs.find((c) => c.id === fix.awayClubId);
  const summary = runCompleteAutoMatch(fix, home, away, youthCareer.aiPlayers, youthCareer.player, fix.awayClubId === youthCareer.player.clubId ? 'away' : 'home', 4242);
  const { state: postMatch } = processMatchCompletion(youthCareer, summary);

  const userClub = postMatch.clubs.find((c) => c.id === postMatch.player.clubId)!;
  const { youthLeague, youthClubId } = findYouthLeagueAndClub(postMatch.leagues, userClub, postMatch.clubs, postMatch.player.squadTier);
  assert.ok(youthLeague, 'Expected matching domestic youth league');
  const userYouthRow = youthLeague!.standings.find((s) => s.clubId === youthClubId)!;
  assert.ok(userYouthRow.played >= 1, `Expected youth squad to have >= 1 played match on leaderboard, got ${userYouthRow.played}`);

  // 2. Advance calendar by 21 days and verify user's parent club senior league table ALSO advances
  const { state: later } = advanceCalendarDays(postMatch, 21);
  const seniorLeague = later.leagues.find((l) => l.id === userClub.leagueId)!;
  const userSeniorRow = seniorLeague.standings.find((s) => s.clubId === userClub.id)!;
  assert.ok(userSeniorRow.played >= 2, `Expected user's senior club to advance on leaderboard over 21 days, got played=${userSeniorRow.played}`);
});

test('Match engine produces realistic football scoring rates across 20 simulated fixtures', () => {
  const career = createNewCareer({
    firstName: 'Sam',
    surname: 'Cole',
    nationalityId: 'eng',
    startingAge: 20,
    hometown: 'Manchester',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 181,
    weightKg: 75,
    playingStyle: 'Complete Forward',
    archetype: 'Finisher',
    shirtNumber: 9,
    personality: 'Confident',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  const fixture = career.upcomingFixtures[0];
  const home = career.clubs.find((c) => c.id === fixture.homeClubId);
  const away = career.clubs.find((c) => c.id === fixture.awayClubId);

  let totalGoals = 0;
  let userTeamGoals = 0;
  let nonZeroMatches = 0;
  const userSide: 'home' | 'away' = fixture.awayClubId === career.player.clubId ? 'away' : 'home';

  for (let i = 0; i < 20; i++) {
    const s = runCompleteAutoMatch(fixture, home, away, career.aiPlayers, career.player, userSide, 5000 + i * 131);
    const matchGoals = s.homeGoals + s.awayGoals;
    totalGoals += matchGoals;
    userTeamGoals += userSide === 'home' ? s.homeGoals : s.awayGoals;
    if (matchGoals > 0) nonZeroMatches++;
  }

  const avgGoals = totalGoals / 20;
  assert.ok(avgGoals >= 1.8 && avgGoals <= 4.6, `Expected realistic 1.8-4.6 total goals/match, got ${avgGoals.toFixed(2)}`);
  assert.ok(userTeamGoals >= 16, `Expected user's team to score consistently over 20 games, got ${userTeamGoals}`);
  assert.ok(nonZeroMatches >= 14, `Expected most matches to produce goals, got ${nonZeroMatches}/20`);
});

test('computeLeagueLeaders includes the user player and handles ties accurately', () => {
  const career = createNewCareer({
    firstName: 'Jordan',
    surname: 'Striker',
    nationalityId: 'eng',
    startingAge: 20,
    hometown: 'Leeds',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 180,
    weightKg: 74,
    playingStyle: 'Poacher',
    archetype: 'Clinical Finisher',
    shirtNumber: 9,
    personality: 'Determined',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  career.player.squadTier = 'First Team';
  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const league = career.leagues.find((l) => l.id === userClub.leagueId)!;
  const clubsById = new Map(career.clubs.map((c) => [c.id, c]));

  // Force an exact tie at the top with fewer appearances for the user
  const sameLeagueAI = career.aiPlayers.filter((p) => clubsById.get(p.clubId)?.leagueId === league.id);
  for (const ai of sameLeagueAI) {
    ai.seasonStats.goals = 0;
    ai.seasonStats.assists = 0;
    ai.seasonStats.appearances = 10;
  }
  sameLeagueAI[0].seasonStats.goals = 12;
  sameLeagueAI[0].seasonStats.appearances = 12;
  sameLeagueAI[1].seasonStats.assists = 9;
  sameLeagueAI[1].seasonStats.appearances = 9;

  career.player.stats.currentSeasonClub.goals = 12;
  career.player.stats.currentSeasonClub.assists = 9;
  career.player.stats.currentSeasonClub.appearances = 8;

  const leaders = computeLeagueLeaders(league, clubsById, career.aiPlayers, career.player, { limit: 10 });
  assert.equal(leaders.topScorers[0].isUser, true, 'User tied on goals with fewer apps should lead Golden Boot');
  assert.equal(leaders.topScorers[0].value, 12);
  assert.equal(leaders.topAssisters[0].isUser, true, 'User tied on assists with fewer apps should lead Assist Leaders');
  assert.equal(leaders.userScorerRank, 1);
  assert.equal(leaders.userAssistRank, 1);

  // Even when tied on BOTH goals AND appearances, user should not be omitted
  career.player.stats.currentSeasonClub.appearances = 12;
  const tiedSameApps = computeLeagueLeaders(league, clubsById, career.aiPlayers, career.player, { limit: 10 });
  assert.equal(tiedSameApps.topScorers[0].isUser, true, 'User tied identically with AI leader should appear at top');

  // Youth-tier player in a nation without a domestic youth league should still appear in their club's league leaders
  career.player.squadTier = 'U18';
  const youthNoLeague = computeLeagueLeaders(league, clubsById, career.aiPlayers, career.player, { limit: 10 });
  assert.equal(youthNoLeague.topScorers[0].isUser, true, 'Youth-tier user without a youth league should appear in club league leaders');
});

test('createRandomQuickStartConfig produces varied names, clubs, and base stats', () => {
  const rng = createRng(987654);
  const names = new Set<string>();
  const clubIds = new Set<string>();
  const statSignatures = new Set<string>();

  for (let i = 0; i < 6; i++) {
    const cfg = createRandomQuickStartConfig(rng);
    const career = createNewCareer(cfg);
    names.add(`${career.player.firstName} ${career.player.surname}`);
    clubIds.add(career.player.clubId);
    statSignatures.add(
      `${career.player.ovr}:${career.player.attributes.technical.finishing}:${career.player.attributes.technical.shortPassing}:${career.player.attributes.physical.sprintSpeed}`
    );
  }

  assert.ok(names.size >= 4, `Expected varied random player names, got ${names.size}`);
  assert.ok(clubIds.size >= 4, `Expected varied random starting clubs, got ${clubIds.size}`);
  assert.ok(statSignatures.size >= 4, `Expected varied base stat profiles, got ${statSignatures.size}`);
});

test('Live match passesCompleted stays realistic and never exceeds passesAttempted', () => {
  const career = createNewCareer({
    firstName: 'Alex',
    surname: 'Passer',
    nationalityId: 'esp',
    startingAge: 19,
    hometown: 'Madrid',
    primaryPosition: 'CM',
    preferredFoot: 'Right',
    heightCm: 178,
    weightKg: 72,
    playingStyle: 'Central Playmaker',
    archetype: 'Tempo Controller',
    shirtNumber: 8,
    personality: 'Disciplined',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  const fixture = career.upcomingFixtures[0];
  const home = career.clubs.find((c) => c.id === fixture.homeClubId);
  const away = career.clubs.find((c) => c.id === fixture.awayClubId);
  let session = createLiveMatchSession(fixture, home, away, career.aiPlayers, career.player, 'home', 'Auto', 7777);

  for (let t = 0; t < 40 && session.phase !== 'fulltime'; t++) {
    session = advanceMatchTick(session, career.player, career.signatureMoves, career.decisionMemory);
    assert.ok(
      session.homeStats.passesCompleted <= session.homeStats.passesAttempted,
      `Home passesCompleted (${session.homeStats.passesCompleted}) exceeded passesAttempted (${session.homeStats.passesAttempted}) at min ${session.minute}`
    );
    assert.ok(
      session.awayStats.passesCompleted <= session.awayStats.passesAttempted,
      `Away passesCompleted (${session.awayStats.passesCompleted}) exceeded passesAttempted (${session.awayStats.passesAttempted}) at min ${session.minute}`
    );
  }
  assert.ok(session.homeStats.passesAttempted > 100, 'Expected realistic team pass volume');
});

test('computeSeasonalAwards awards Golden Shoe to leading user and credits AI club for Golden Boy', () => {
  const career = createNewCareer({
    firstName: 'Theo',
    surname: 'Finisher',
    nationalityId: 'fra',
    startingAge: 21,
    hometown: 'Lyon',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 182,
    weightKg: 76,
    playingStyle: 'Poacher',
    archetype: 'Clinical Finisher',
    shirtNumber: 9,
    personality: 'Ambitious',
    pathway: 'Established Youth International',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Fade',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const otherClub = career.clubs.find((c) => c.id !== userClub.id)!;
  career.player.squadTier = 'First Team';
  career.player.ovr = 72;
  career.player.stats.currentSeasonClub.goals = 42;
  career.player.stats.currentSeasonClub.assists = 11;
  career.player.stats.currentSeasonClub.appearances = 32;
  career.player.stats.currentSeasonClub.ratingSum = 256;

  // Ensure an AI youth player beats user for Golden Boy and belongs to otherClub
  const youngStar = career.aiPlayers.find((a) => a.age <= 21)!;
  youngStar.ovr = 92;
  youngStar.clubId = otherClub.id;
  for (const ai of career.aiPlayers) {
    if (ai.id !== youngStar.id) {
      if (ai.age <= 21) ai.ovr = Math.min(ai.ovr, 80);
      ai.seasonStats.goals = Math.min(ai.seasonStats.goals, 30);
    }
  }

  const awards = computeSeasonalAwards(2026, career.player, userClub, career.clubs, career.aiPlayers);
  const goldenShoe = awards.find((a) => a.awardName === 'Golden Shoe')!;
  const goldenBoy = awards.find((a) => a.awardName === 'Golden Boy')!;

  assert.equal(goldenShoe.isUser, true, 'User leading with 42 goals should win Golden Shoe');
  assert.equal(goldenShoe.clubOrNation, userClub.name);
  assert.equal(goldenBoy.isUser, false);
  assert.equal(goldenBoy.clubOrNation, otherClub.name, 'AI Golden Boy winner should display their real club, not userClub');
});

test('processMatchCompletion counts clean sheet accurately when user nation is home team in International match', () => {
  const career = createNewCareer({
    firstName: 'Marcus',
    surname: 'Keeper',
    nationalityId: 'eng',
    startingAge: 21,
    hometown: 'London',
    primaryPosition: 'GK',
    preferredFoot: 'Right',
    heightCm: 190,
    weightKg: 84,
    playingStyle: 'Shot-Stopper',
    archetype: 'Commanding Keeper',
    shirtNumber: 1,
    personality: 'Disciplined',
    pathway: 'Established Youth International',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  career.player.nationalTeamStatus.currentLevel = 'Senior';
  const summary: MatchSummary = {
    fixtureId: 'intl_cs_test',
    competitionName: 'International Qualifier',
    competitionType: 'International',
    date: career.currentDate,
    homeId: 'eng',
    awayId: 'esp',
    homeName: 'England',
    awayName: 'Spain',
    homeGoals: 2,
    awayGoals: 0,
    wentToExtraTime: false,
    wentToPenalties: false,
    winnerId: 'eng',
    homeStats: { possession: 52, shots: 12, shotsOnTarget: 6, passesCompleted: 420, passesAttempted: 500, tackles: 14, interceptions: 10, saves: 4, fouls: 8, corners: 5, yellowCards: 1, redCards: 0 },
    awayStats: { possession: 48, shots: 8, shotsOnTarget: 4, passesCompleted: 390, passesAttempted: 470, tackles: 12, interceptions: 9, saves: 4, fouls: 9, corners: 3, yellowCards: 2, redCards: 0 },
    events: [],
    userPerformance: {
      started: true,
      minutesPlayed: 90,
      rating: 7.8,
      goals: 0,
      assists: 0,
      shots: 0,
      shotsOnTarget: 0,
      passesCompleted: 26,
      passesAttempted: 30,
      keyPasses: 0,
      tackles: 0,
      interceptions: 0,
      saves: 4,
      yellowCard: false,
      redCard: false,
      potm: false,
      userKeyMomentsTotal: 0,
    },
  };

  const { state: after } = processMatchCompletion(career, summary);
  assert.equal(after.player.stats.seniorInternational.cleanSheets, 1, 'Expected clean sheet when home nation wins 2-0');
});

test('Centre back receives shooting/header key moments and can shoot autonomously in matches', () => {
  const career = createNewCareer({
    firstName: 'Virgil',
    surname: 'Stopper',
    nationalityId: 'ned',
    startingAge: 20,
    hometown: 'Rotterdam',
    primaryPosition: 'CB',
    preferredFoot: 'Right',
    heightCm: 192,
    weightKg: 87,
    playingStyle: 'Ball-Playing Defender',
    archetype: 'Aerial Dominator',
    shirtNumber: 4,
    personality: 'Determined',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  // 1. Key moments should surface real shooting/header choices for a CB
  const mem = createInitialDecisionMemory();
  let cbShootMoments = 0;
  let cbHeaderShots = 0;
  for (let i = 0; i < 60; i++) {
    const moment = generateDynamicMatchKeyMoment(
      career.player,
      career.signatureMoves,
      mem,
      {
        minute: 20 + (i % 50),
        userGoalsFor: 0,
        userGoalsAgainst: 0,
        isImportantMatch: false,
        possessionShare: 50,
        oppStrength: 70,
        teamTacticalStyle: 'Balanced',
        teammateName: 'Teammate A',
        secondaryTeammateName: 'Teammate B',
        recentActionIds: [],
      },
      '0 - 0',
      createRng(3000 + i * 97)
    );
    const shootChoice = moment.choices.find((c) => c.outcomeType === 'shoot');
    if (shootChoice) {
      cbShootMoments++;
      if (shootChoice.primaryAttr === 'heading') cbHeaderShots++;
    }
  }
  assert.ok(cbShootMoments >= 6, `Expected CB to receive shooting/header key moments, got ${cbShootMoments}/60`);
  assert.ok(cbHeaderShots >= 1, `Expected CB to receive attacking corner header chances, got ${cbHeaderShots}`);

  // 2. Autonomous matches should let a starting CB register shots & goals realistically
  const fix = career.upcomingFixtures[0];
  const home = career.clubs.find((c) => c.id === fix.homeClubId);
  const away = career.clubs.find((c) => c.id === fix.awayClubId);
  career.player.coachTrust = 95;
  career.player.squadTier = 'First Team';
  let cbShots = 0;
  for (let i = 0; i < 20; i++) {
    const s = runCompleteAutoMatch(fix, home, away, career.aiPlayers, career.player, fix.awayClubId === career.player.clubId ? 'away' : 'home', 8000 + i * 43);
    cbShots += s.userPerformance?.shots || 0;
  }
  assert.ok(cbShots >= 1, `Expected starting CB to register autonomous shots over 20 matches, got ${cbShots}`);
});

test('Underdog shooting key moments remain fairly scoreable (no impossible-goal lockout)', () => {
  const career = createNewCareer({
    firstName: 'Sam',
    surname: 'Underdog',
    nationalityId: 'eng',
    startingAge: 18,
    hometown: 'Bristol',
    primaryPosition: 'CB',
    preferredFoot: 'Right',
    heightCm: 189,
    weightKg: 82,
    playingStyle: 'Stopper',
    archetype: 'Aerial Dominator',
    shirtNumber: 5,
    personality: 'Determined',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  const fix = career.upcomingFixtures[0];
  const home = career.clubs.find((c) => c.id === fix.homeClubId);
  const away = career.clubs.find((c) => c.id === fix.awayClubId);

  let goals = 0;
  for (let i = 0; i < 100; i++) {
    const sess = createLiveMatchSession(fix, home, away, career.aiPlayers, career.player, 'home', 'Manual', 1000 + i * 37);
    sess.awayStrength = 85; // Strong opponent vs youth CB
    const resolved = resolveKeyMomentChoice(
      sess,
      {
        id: 'dyn_sp_def_header',
        label: 'Attack the cross with a powerful header on goal',
        category: 'Attacking',
        action: 'Corner header',
        description: 'Leap above your marker.',
        primaryAttr: 'heading',
        difficultyMod: 4,
        riskLevel: 'Medium',
        toneOrStyle: 'Ambitious',
        outcomeType: 'shoot',
      },
      career.player,
      career.signatureMoves
    );
    goals += resolved.userPerf.goals;
  }

  assert.ok(goals >= 20, `Expected fair goal conversion (>=20/100) for CB corner headers vs strong opponent, got ${goals}/100`);
});

test('All leagues have unique club names, unique short codes, and no procedural duplicate/clone teams', () => {
  const realByLeague = new Map(LEAGUE_SEEDS.map((l) => [l.id, new Set(l.realClubs.map((c) => c.name))]));

  for (const seed of [424242, 20260801, 999111]) {
    const world = generateFootballWorld(2026, seed);
    for (const league of world.leagues) {
      const leagueClubs = world.clubs.filter((c) => c.leagueId === league.id);
      const realNames = realByLeague.get(league.id)!;
      const seenNames = new Set<string>();
      const seenShorts = new Set<string>();
      const seenGenStems = new Set<string>();
      const realNormNames = [...realNames].map((n) =>
        n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
      );
      const realStems = new Set([...realNames].map((n) => normalizeClubStem(n)));

      for (const club of leagueClubs) {
        const lowerName = club.name.toLowerCase();
        assert.equal(seenNames.has(lowerName), false, `Duplicate club name in ${league.id}: ${club.name}`);
        seenNames.add(lowerName);

        assert.equal(seenShorts.has(club.shortName), false, `Duplicate shortName in ${league.id}: ${club.shortName} (${club.name})`);
        seenShorts.add(club.shortName);

        if (!realNames.has(club.name)) {
          const stem = normalizeClubStem(club.name);
          assert.equal(seenGenStems.has(stem), false, `Duplicate generated stem "${stem}" in ${league.id}: ${club.name}`);
          assert.equal(realStems.has(stem), false, `Generated club clashes with real club stem "${stem}" in ${league.id}: ${club.name}`);
          if (!league.isYouth && stem.length >= 4) {
            for (const rn of realNormNames) {
              assert.equal(rn.includes(stem), false, `Generated club "${club.name}" clashes with real club "${rn}" in ${league.id}`);
            }
          }
          seenGenStems.add(stem);
        }
      }
    }
  }
});

test('World Cup supports multi-edition schedule (2026, 2030, 2034), dated fixtures, and real runner-up archiving', () => {
  const editions = getUpcomingWorldCupEditions(2026, 3);
  assert.equal(editions.length, 3);
  assert.equal(editions[0].year, 2026);
  assert.ok(editions[0].host.includes('USA'));
  assert.equal(editions[1].year, 2030);
  assert.ok(editions[1].host.includes('Spain'));
  assert.equal(editions[2].year, 2034);
  assert.ok(editions[2].host.includes('Saudi Arabia'));

  const world = generateFootballWorld(2026, 12345);
  let wc = createInitialWorldCup(world.countries, 2030, '48-Team');
  assert.equal(wc.year, 2030);
  assert.ok(wc.groupMatches.every((m) => Boolean(m.date && m.date.startsWith('2030-'))));

  wc = simulateWorldCupGroupStage(wc, 303);
  assert.ok(wc.knockoutMatches.every((m) => Boolean(m.date && m.date.startsWith('2030-'))));

  for (let i = 0; i < 5; i++) {
    wc = advanceWorldCupKnockoutRound(wc, 400 + i);
  }
  assert.equal(wc.phase, 'Completed');
  const finalMatch = wc.knockoutMatches.find((m) => m.stage === 'Final')!;
  const expectedRunnerUp = finalMatch.winnerId === finalMatch.homeId ? finalMatch.awayName : finalMatch.homeName;
  assert.equal(getWorldCupRunnerUpName(wc), expectedRunnerUp);
});

test('buildWorldCompetitions cleanly separates UCL, UEL, UECL with senior clubs only and dated Sep-May rounds', () => {
  const world = generateFootballWorld(2026, 424242);
  const comps = buildWorldCompetitions(world.countries, world.clubs, world.leagues, 2026, createRng(99));
  const ucl = comps.find((c) => c.id === 'cont_ucl')!;
  const uel = comps.find((c) => c.id === 'cont_uel')!;
  const uecl = comps.find((c) => c.id === 'cont_uecl')!;
  assert.ok(ucl && uel && uecl, 'Expected UCL, UEL, and UECL competitions');

  const youthLeagueIds = new Set(world.leagues.filter((l) => l.isYouth).map((l) => l.id));
  const clubsById = new Map(world.clubs.map((c) => [c.id, c]));

  const clubSets = [ucl, uel, uecl].map((c) => {
    const ids = new Set<string>();
    for (const tie of c.rounds[0].ties) {
      ids.add(tie.homeClubId);
      ids.add(tie.awayClubId);
      assert.equal(youthLeagueIds.has(clubsById.get(tie.homeClubId)!.leagueId), false, `${c.name} must not include youth clubs`);
      assert.equal(youthLeagueIds.has(clubsById.get(tie.awayClubId)!.leagueId), false, `${c.name} must not include youth clubs`);
      assert.ok(tie.date && tie.date.startsWith('2026-'), `${c.name} tie should have 2026 schedule date`);
    }
    return ids;
  });

  // Zero overlap between UCL, UEL, and UECL starting pools
  for (const id of clubSets[0]) {
    assert.equal(clubSets[1].has(id), false, `Club ${id} appeared in both UCL and UEL`);
    assert.equal(clubSets[2].has(id), false, `Club ${id} appeared in both UCL and UECL`);
  }
  for (const id of clubSets[1]) {
    assert.equal(clubSets[2].has(id), false, `Club ${id} appeared in both UEL and UECL`);
  }

  // 16-team continental competitions start in September
  assert.ok(ucl.rounds[0].ties[0].date.startsWith('2026-09-'));
  assert.ok(uel.rounds[0].ties[0].date.startsWith('2026-09-') || uel.rounds[0].ties[0].date.startsWith('2026-11-'));

  // Advancing a full round creates the next round cleanly
  advanceCupRound(ucl, clubsById, world.aiPlayers, 'none', '2026-09-20', 777, true);
  assert.equal(ucl.currentRoundIndex, 1);
  assert.equal(ucl.rounds[1].ties.length, 4);
});

test('International tournaments cover Nations League, EURO, Copa, AFCON, Asian Cup, Gold Cup & cycle editions', () => {
  const world = generateFootballWorld(2026, 424242);
  const tournaments = createInternationalTournaments(world.countries, 2026, 20260904);
  const ids = new Set(tournaments.map((t) => t.id));
  for (const expected of [
    'intl_uefa_nations_league',
    'intl_uefa_euro',
    'intl_copa_america',
    'intl_afcon',
    'intl_asian_cup',
    'intl_gold_cup',
    'intl_ofc_nations',
  ]) {
    assert.ok(ids.has(expected), `Missing international tournament ${expected}`);
  }

  let nl = tournaments.find((t) => t.id === 'intl_uefa_nations_league')!;
  assert.equal(nl.editionLabel, '2026/27');
  assert.equal(nl.teams.length, 16);
  assert.equal(nl.groupMatches.length, 24);
  assert.ok(nl.groupMatches.every((m) => Boolean(m.date)));

  nl = simulateIntlTournamentGroupStage(nl, 501);
  assert.equal(nl.phase, 'Knockout');
  assert.equal(nl.knockoutMatches.filter((m) => m.stage === 'SF').length, 2);

  nl = advanceIntlTournamentKnockoutRound(nl, 502);
  nl = advanceIntlTournamentKnockoutRound(nl, 503);
  assert.equal(nl.phase, 'Completed');
  assert.ok(nl.championName);

  const nextNl = advanceToNextIntlEdition(nl, world.countries, 504);
  assert.equal(nextNl.editionLabel, '2028/29');
  assert.equal(nextNl.phase, 'GroupStage');
  assert.equal(nextNl.history.length, 1);
  assert.equal(nextNl.history[0].champion, nl.championName);
});

test('Legacy saves hydrate internationalTournaments and buildUserUpcomingFixtures merges user cup ties', () => {
  const career = createNewCareer(createRandomQuickStartConfig(createRng(12345)));
  const legacyObj = JSON.parse(exportCareerJson(career));
  delete legacyObj.internationalTournaments;
  const imported = importCareerJson(JSON.stringify(legacyObj));
  assert.ok(imported.state, imported.error);
  assert.ok(imported.state.internationalTournaments.length >= 7);

  // Inject user club into first tie of UCL round 0 and confirm it appears in upcomingFixtures
  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const ucl = career.competitions.find((c) => c.id === 'cont_ucl')!;
  ucl.rounds[0].ties[0].homeClubId = userClub.id;
  ucl.rounds[0].ties[0].date = career.currentDate;
  ucl.rounds[0].ties[0].played = false;

  const upcoming = buildUserUpcomingFixtures(
    career.leagues,
    userClub,
    'First Team',
    career.clubs,
    career.currentDate,
    career.competitions
  );
  assert.ok(upcoming.some((f) => f.competitionId === 'cont_ucl' && f.competitionType === 'Continental'));
});

test('Tournament rounds cannot be simulated before their scheduled date is reached', () => {
  const world = generateFootballWorld(2026, 424242);
  const clubsById = new Map(world.clubs.map((c) => [c.id, c]));

  // 1. UCL Round of 16 scheduled for 2026-09-16 is locked on 2026-08-10
  const comps = buildWorldCompetitions(world.countries, world.clubs, world.leagues, 2026, createRng(55));
  const ucl = comps.find((c) => c.id === 'cont_ucl')!;
  const earlyGate = canSimulateCupRound(ucl, '2026-08-10');
  assert.equal(earlyGate.allowed, false);
  assert.equal(earlyGate.unlockDate, '2026-09-16');

  advanceCupRound(ucl, clubsById, world.aiPlayers, 'none', '2026-08-10', 777, true);
  assert.equal(ucl.rounds[0].ties.every((t) => !t.played), true, 'advanceCupRound must not simulate ties before their date');
  assert.equal(ucl.currentRoundIndex, 0);

  const onDateGate = canSimulateCupRound(ucl, '2026-09-16');
  assert.equal(onDateGate.allowed, true);
  advanceCupRound(ucl, clubsById, world.aiPlayers, 'none', '2026-09-16', 777, true);
  assert.equal(ucl.currentRoundIndex, 1);

  // 2. World Cup 2030 is locked in 2026 and unlocks once its final group date arrives
  let wc2030 = createInitialWorldCup(world.countries, 2030, '48-Team');
  const wcEarly = canSimulateWorldCupStage(wc2030, '2026-08-10');
  assert.equal(wcEarly.allowed, false);
  assert.ok(wcEarly.unlockDate && wcEarly.unlockDate.startsWith('2030-06-'));
  assert.equal(canSimulateWorldCupStage(wc2030, wcEarly.unlockDate!).allowed, true);

  wc2030 = simulateWorldCupGroupStage(wc2030, 888);
  const wcKoEarly = canSimulateWorldCupStage(wc2030, '2030-06-25');
  assert.equal(wcKoEarly.allowed, false);
  assert.ok(wcKoEarly.unlockDate && wcKoEarly.unlockDate > '2030-06-25');

  // 3. UEFA Nations League 2026/27 is locked in August 2026 and unlocks on its final group matchday
  const intl = createInternationalTournaments(world.countries, 2026, 20260904);
  let nl = intl.find((t) => t.id === 'intl_uefa_nations_league')!;
  const nlEarly = canSimulateIntlTournamentStage(nl, '2026-08-10');
  assert.equal(nlEarly.allowed, false);
  assert.ok(nlEarly.unlockDate && nlEarly.unlockDate > '2026-08-10');
  assert.equal(canSimulateIntlTournamentStage(nl, nlEarly.unlockDate!).allowed, true);

  nl = simulateIntlTournamentGroupStage(nl, 999);
  const nlKoEarly = canSimulateIntlTournamentStage(nl, '2026-12-01');
  assert.equal(nlKoEarly.allowed, false);
  assert.ok(nlKoEarly.unlockDate && nlKoEarly.unlockDate.startsWith('2027-06-'));
});

test('International tournaments contain strictly same-confederation nations, ACL Elite/Two never overlap, and legacy saves self-heal', () => {
  const world = generateFootballWorld(2026, 424242);
  const tournaments = createInternationalTournaments(world.countries, 2026, 20260904);

  const expectedSizes: Record<string, { conf: string; size: number }> = {
    intl_uefa_nations_league: { conf: 'UEFA', size: 16 },
    intl_uefa_euro: { conf: 'UEFA', size: 16 },
    intl_copa_america: { conf: 'CONMEBOL', size: 8 },
    intl_afcon: { conf: 'CAF', size: 8 },
    intl_asian_cup: { conf: 'AFC', size: 16 },
    intl_gold_cup: { conf: 'CONCACAF', size: 8 },
    intl_ofc_nations: { conf: 'OFC', size: 4 },
  };

  for (const t of tournaments) {
    const spec = expectedSizes[t.id];
    assert.ok(spec, `Unexpected tournament id ${t.id}`);
    assert.equal(t.confederation, spec.conf);
    assert.equal(t.teams.length, spec.size, `${t.name} should have ${spec.size} teams`);
    for (const tm of t.teams) {
      assert.equal(
        tm.confederation,
        t.confederation,
        `${t.name} (${t.confederation}) must not include ${tm.name} (${tm.confederation})`
      );
    }
  }

  const afc = tournaments.find((t) => t.id === 'intl_asian_cup')!;
  const goldCup = tournaments.find((t) => t.id === 'intl_gold_cup')!;
  assert.equal(afc.teams.some((tm) => ['arg', 'fra', 'ita', 'bra'].includes(tm.countryId)), false);
  assert.equal(goldCup.teams.some((tm) => ['fra', 'ita', 'arg', 'esp'].includes(tm.countryId)), false);

  // Secondary continental club cups must not overlap primary cups
  const comps = buildWorldCompetitions(world.countries, world.clubs, world.leagues, 2026, createRng(99));
  const checkDisjoint = (aId: string, bId: string) => {
    const a = comps.find((c) => c.id === aId);
    const b = comps.find((c) => c.id === bId);
    if (!a || !b) return;
    const aIds = new Set(a.rounds[0].ties.flatMap((tie) => [tie.homeClubId, tie.awayClubId]));
    for (const tie of b.rounds[0].ties) {
      assert.equal(aIds.has(tie.homeClubId), false, `${tie.homeClubId} appeared in both ${aId} and ${bId}`);
      assert.equal(aIds.has(tie.awayClubId), false, `${tie.awayClubId} appeared in both ${aId} and ${bId}`);
    }
  };
  checkDisjoint('cont_acle', 'cont_acl2');
  checkDisjoint('cont_lib', 'cont_sud');
  checkDisjoint('cont_cafcl', 'cont_cafcc');

  // Legacy saves with foreign guest teams injected into AFC / CONCACAF must self-heal on import
  const career = createNewCareer(createRandomQuickStartConfig(createRng(555)));
  const exported = JSON.parse(exportCareerJson(career));
  const rawState = exported.state;
  const savedAfc = rawState.internationalTournaments.find((t: { id: string }) => t.id === 'intl_asian_cup');
  const savedGold = rawState.internationalTournaments.find((t: { id: string }) => t.id === 'intl_gold_cup');
  savedAfc.teams[0] = { ...savedAfc.teams[0], countryId: 'arg', name: 'Argentina', code: 'ARG', confederation: 'CONMEBOL' };
  savedGold.teams[0] = { ...savedGold.teams[0], countryId: 'fra', name: 'France', code: 'FRA', confederation: 'UEFA' };
  savedGold.teams[1] = { ...savedGold.teams[1], countryId: 'ita', name: 'Italy', code: 'ITA', confederation: 'UEFA' };
  // Also simulate an older save missing the newly added AFC/CONCACAF countries
  rawState.countries = rawState.countries.filter((c: { id: string }) => !['irq', 'jor', 'hon', 'fij'].includes(c.id));

  const healed = importCareerJson(JSON.stringify(exported));
  assert.ok(healed.state, healed.error);
  const healedAfc = healed.state.internationalTournaments.find((t) => t.id === 'intl_asian_cup')!;
  const healedGold = healed.state.internationalTournaments.find((t) => t.id === 'intl_gold_cup')!;
  assert.equal(healedAfc.teams.length, 16);
  assert.equal(healedAfc.teams.every((tm) => tm.confederation === 'AFC'), true);
  assert.equal(healedGold.teams.length, 8);
  assert.equal(healedGold.teams.every((tm) => tm.confederation === 'CONCACAF'), true);
});

test('Creative goal scoring gives RB, LB, and CB headers, dribble-and-shoot options, and varied commentary', () => {
  const mem = createInitialDecisionMemory();

  // 1. Check RB, LB, and CB each receive both header and dribble-and-shoot choices
  for (const pos of ['RB', 'LB', 'CB'] as const) {
    const career = createNewCareer({
      firstName: 'Alex',
      surname: pos,
      nationalityId: 'eng',
      startingAge: 21,
      hometown: 'London',
      primaryPosition: pos,
      preferredFoot: pos === 'LB' ? 'Left' : 'Right',
      heightCm: pos === 'CB' ? 190 : 178,
      weightKg: pos === 'CB' ? 84 : 74,
      playingStyle: 'Modern Defender',
      archetype: 'Ball Carrier',
      shirtNumber: pos === 'CB' ? 4 : pos === 'RB' ? 2 : 3,
      personality: 'Ambitious',
      pathway: 'Local Talent',
      difficulty: 'Normal',
      appearance: {
        skinTone: '#D6A37C',
        hairStyle: 'Short',
        hairColor: '#2A1B12',
        facialStyle: 'Clean',
        eyeColor: '#2F241D',
        bootColor: '#10B981',
      },
    });

    let gotHeader = false;
    let gotDribbleShoot = false;
    let gotSurgeDribble = false;

    for (let i = 0; i < 80; i++) {
      const m = generateDynamicMatchKeyMoment(
        career.player,
        career.signatureMoves,
        mem,
        {
          minute: 18 + (i % 55),
          userGoalsFor: 0,
          userGoalsAgainst: 0,
          isImportantMatch: false,
          possessionShare: 52,
          oppStrength: 70,
          teamTacticalStyle: 'High Press',
          teammateName: 'Winger',
          secondaryTeammateName: 'Striker',
          recentActionIds: [],
        },
        '0 - 0',
        createRng(4000 + i * 71 + pos.charCodeAt(0))
      );
      if (m.choices.some((c) => c.outcomeType === 'shoot' && c.primaryAttr === 'heading')) gotHeader = true;
      if (m.choices.some((c) => c.outcomeType === 'shoot' && c.id.includes('drib_shoot'))) gotDribbleShoot = true;
      if (m.choices.some((c) => c.id === 'dyn_mid_def_surge')) gotSurgeDribble = true;
    }

    assert.ok(gotHeader, `Expected ${pos} to get header scoring chances`);
    assert.ok(gotDribbleShoot, `Expected ${pos} to get dribble-and-shoot chances`);
    assert.ok(gotSurgeDribble, `Expected ${pos} to get surging dribble carry options`);
  }

  // 2. Check autonomous goal commentary is varied and creative (not a single repeated template)
  const career = createNewCareer({
    firstName: 'Theo',
    surname: 'Fullback',
    nationalityId: 'fra',
    startingAge: 22,
    hometown: 'Paris',
    primaryPosition: 'LB',
    preferredFoot: 'Left',
    heightCm: 180,
    weightKg: 74,
    playingStyle: 'Attacking Full-Back',
    archetype: 'Engine',
    shirtNumber: 3,
    personality: 'Confident',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Fade',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });
  const fix = career.upcomingFixtures[0];
  const home = career.clubs.find((c) => c.id === fix.homeClubId);
  const away = career.clubs.find((c) => c.id === fix.awayClubId);
  const goalStyles = new Set<string>();
  let sawSoloNoAssist = false;
  for (let i = 0; i < 40; i++) {
    const s = runCompleteAutoMatch(fix, home, away, career.aiPlayers, career.player, 'home', 9000 + i * 53);
    for (const ev of s.events) {
      if (ev.type === 'goal') {
        const prefix = ev.text.split('!')[0] + '!' + (ev.text.split('!')[1] || '').slice(0, 18);
        goalStyles.add(prefix);
        if (!ev.assistId) sawSoloNoAssist = true;
      }
    }
  }
  assert.ok(goalStyles.size >= 6, `Expected diverse creative goal styles, got ${goalStyles.size}`);
  assert.ok(sawSoloNoAssist, 'Expected solo dribble/long-range goals without fake assists');

  // 3. Surging defender dribble can follow through into a real shot/goal
  let surgeShots = 0;
  let surgeGoals = 0;
  for (let i = 0; i < 80; i++) {
    const sess = createLiveMatchSession(fix, home, away, career.aiPlayers, career.player, 'home', 'Manual', 7000 + i * 29);
    const resolved = resolveKeyMomentChoice(
      sess,
      {
        id: 'dyn_mid_def_surge',
        label: 'Overlap at pace, cut inside & look to shoot',
        category: 'Attacking',
        action: 'Defender surging carry',
        description: 'Drive into space toward goal.',
        primaryAttr: 'dribbling',
        difficultyMod: 10,
        riskLevel: 'High',
        toneOrStyle: 'Ambitious',
        outcomeType: 'dribble',
      },
      career.player,
      career.signatureMoves
    );
    surgeShots += resolved.userPerf.shots;
    surgeGoals += resolved.userPerf.goals;
  }
  assert.ok(surgeShots >= 15, `Expected defender surging dribble to create shots, got ${surgeShots}/80`);
  assert.ok(surgeGoals >= 3, `Expected defender surging dribble to score solo goals, got ${surgeGoals}/80`);
});

test('League, youth league, and cup trophies are awarded, deduplicated, saved in seasonHistory, and hydrated on legacy saves', () => {
  const career = createNewCareer({
    firstName: 'Jordan',
    surname: 'Champ',
    nationalityId: 'eng',
    startingAge: 21,
    hometown: 'London',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 182,
    weightKg: 76,
    playingStyle: 'Poacher',
    archetype: 'Clinical Finisher',
    shirtNumber: 9,
    personality: 'Ambitious',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  // 1. Senior league title clinched when all league fixtures finish
  career.player.squadTier = 'First Team';
  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const userLeague = career.leagues.find((l) => l.id === userClub.leagueId)!;
  for (const row of userLeague.standings) {
    row.played = 38;
    if (row.clubId === userClub.id) {
      row.points = 99;
      row.won = 32;
      row.drawn = 3;
      row.lost = 3;
      row.gf = 90;
      row.ga = 22;
      row.gd = 68;
    } else {
      row.points = 70;
      row.won = 21;
      row.drawn = 7;
      row.lost = 10;
      row.gf = 55;
      row.ga = 35;
      row.gd = 20;
    }
  }
  for (const f of userLeague.fixtures) f.played = true;

  const teammate = career.aiPlayers.find((a) => a.clubId === userClub.id)!;
  const prevTeammateTrophies = teammate.careerStats.trophies;

  const firstMsgs = checkAndAwardCompletedLeagueTrophies(career, false);
  assert.ok(firstMsgs.length >= 1, 'Expected championship message on clinching senior league');
  assert.equal(career.trophies?.length, 1);
  assert.equal(career.trophies![0].name, `${userLeague.name} Champions`);
  assert.equal(career.trophies![0].competitionType, 'League');
  assert.ok(userClub.trophies.some((t) => t.includes(`${userLeague.name} Champions`)));
  assert.ok(career.achievementsUnlocked.includes('First League Title'));
  assert.ok(career.achievementsUnlocked.includes('First Career Trophy'));
  assert.ok(career.timeline.some((t) => t.type === 'Trophy'));
  assert.equal(teammate.careerStats.trophies, prevTeammateTrophies + 1, 'Winning club AI teammate should gain 1 trophy');

  // Calling again should not duplicate trophy or teammate count
  const dupMsgs = checkAndAwardCompletedLeagueTrophies(career, false);
  assert.equal(dupMsgs.length, 0);
  assert.equal(career.trophies?.length, 1);
  assert.equal(teammate.careerStats.trophies, prevTeammateTrophies + 1);

  // 2. Cup trophy awards cleanly without overwriting league trophy
  const cupMsg = awardTrophyToUser(career, {
    name: 'FA Cup',
    competitionType: 'Domestic Cup',
    season: career.season,
    seasonLabel: `${career.season}/${career.season + 1}`,
    date: career.currentDate,
    clubOrNation: userClub.name,
    wonByUser: true,
  });
  assert.ok(cupMsg);
  assert.equal(career.trophies?.length, 2);

  // 3. Youth league title awards a Youth League trophy
  const youthCareer = createNewCareer({
    firstName: 'Kai',
    surname: 'Academy',
    nationalityId: 'eng',
    startingAge: 16,
    hometown: 'Manchester',
    primaryPosition: 'CAM',
    preferredFoot: 'Left',
    heightCm: 173,
    weightKg: 66,
    playingStyle: 'Playmaker',
    archetype: 'Creative Ten',
    shirtNumber: 10,
    personality: 'Determined',
    pathway: 'Academy Prospect',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Fade',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });
  const yUserClub = youthCareer.clubs.find((c) => c.id === youthCareer.player.clubId)!;
  const { youthLeague, youthClubId } = findYouthLeagueAndClub(
    youthCareer.leagues,
    yUserClub,
    youthCareer.clubs,
    youthCareer.player.squadTier
  );
  assert.ok(youthLeague && youthClubId, 'Expected academy player to belong to a youth league');
  for (const row of youthLeague.standings) {
    row.played = 20;
    if (row.clubId === youthClubId) {
      row.points = 58;
      row.gd = 40;
    } else {
      row.points = 35;
      row.gd = 5;
    }
  }
  for (const f of youthLeague.fixtures) f.played = true;
  const yMsgs = checkAndAwardCompletedLeagueTrophies(youthCareer, false);
  assert.ok(yMsgs.length >= 1, 'Expected youth league trophy message');
  assert.equal(youthCareer.trophies![0].competitionType, 'Youth League');

  // 4. Season rollover snapshots trophies into seasonHistory
  career.currentDate = `${career.season + 1}-06-14`;
  const adv = advanceCalendarDays(career, 2);
  assert.ok(adv.state.seasonHistory.length >= 1);
  assert.ok(adv.state.seasonHistory[0].trophies.includes(`${userLeague.name} Champions`));
  assert.ok(adv.state.seasonHistory[0].trophies.includes('FA Cup'));

  // 5. Legacy save missing trophies automatically backfills previously won trophies on import
  const raw = JSON.parse(exportCareerJson(career));
  if (raw.state) delete raw.state.trophies;
  delete raw.trophies;
  const reimported = importCareerJson(JSON.stringify(raw));
  assert.ok(reimported.state, reimported.error || 'Expected valid reimported state');
  assert.ok(Array.isArray(reimported.state.trophies));
  assert.equal(reimported.state.trophies.length, 2, 'Expected league & FA Cup trophies to be backfilled on legacy save import');
  assert.ok(reimported.state.trophies.some((t) => t.name === `${userLeague.name} Champions`));
  assert.ok(reimported.state.trophies.some((t) => t.name === 'FA Cup'));
});

test('reconcileTrophiesFromState backfills current-save trophies, ignores pre-seeded club history, and stays idempotent', () => {
  const fresh = createNewCareer({
    firstName: 'Alex',
    surname: 'Sync',
    nationalityId: 'eng',
    startingAge: 21,
    hometown: 'London',
    primaryPosition: 'CM',
    preferredFoot: 'Right',
    heightCm: 179,
    weightKg: 73,
    playingStyle: 'Box-to-Box',
    archetype: 'Engine',
    shirtNumber: 8,
    personality: 'Disciplined',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });
  fresh.player.squadTier = 'First Team';
  const club = fresh.clubs.find((c) => c.id === fresh.player.clubId)!;
  const league = fresh.leagues.find((l) => l.id === club.leagueId)!;
  const nation = fresh.countries.find((c) => c.name === fresh.player.nationality)!;

  // Pre-seeded club history must NOT be falsely counted as a career trophy
  club.trophies = [`${league.name} Champions`, 'Domestic Cup'];
  assert.deepEqual(reconcileTrophiesFromState(fresh), []);
  assert.equal(fresh.trophies?.length, 0);

  // Add real in-save trophies from multiple legacy sources (cup winner, untagged real cup, year-tagged league, World Cup, intl)
  club.trophies.push('Carabao Cup', `${league.name} Champions (${fresh.season}/${fresh.season + 1})`);
  const targetComp = fresh.competitions.find((c) => c.type === 'Continental')!;
  targetComp.winnerClubId = club.id;
  fresh.worldCup.phase = 'Completed';
  fresh.worldCup.championId = nation.id;
  fresh.worldCup.championName = nation.name;
  const intl = fresh.internationalTournaments[0];
  intl.phase = 'Completed';
  intl.championId = nation.id;
  intl.championName = nation.name;

  // Simulate an old save where state.trophies was missing/empty
  fresh.trophies = [];
  const added = reconcileTrophiesFromState(fresh);
  assert.equal(added.length, 5, `Expected 5 reconciled trophies, got ${added.length}: ${added.join(', ')}`);
  assert.equal(fresh.trophies.length, 5);
  assert.ok(fresh.trophies.some((t) => t.name === 'Carabao Cup'));
  assert.ok(fresh.trophies.some((t) => t.name === `${league.name} Champions`));
  assert.ok(fresh.trophies.some((t) => t.name === targetComp.name));
  assert.ok(fresh.trophies.some((t) => t.name === `FIFA World Cup ${fresh.worldCup.year}`));
  assert.ok(fresh.trophies.some((t) => t.name === intl.name));

  // Idempotent: second run adds nothing and does not duplicate
  const secondAdded = reconcileTrophiesFromState(fresh);
  assert.equal(secondAdded.length, 0);
  assert.equal(fresh.trophies.length, 5);

  // Pre-career year-tagged honors are ignored when newer careerStartSeason is later
  club.trophies.push(`${league.name} Champions (2020/2021)`);
  assert.equal(reconcileTrophiesFromState(fresh).length, 0);
  assert.equal(fresh.trophies.length, 5);
});

test('Matches feature free kick notes, penalties, red cards, bonus/stoppage time, extra time, and Nations League fixtures', () => {
  assert.equal(formatMatchClock(90, 3), "90+3'");
  assert.equal(formatMatchClock(45, 0), "45'");
  assert.equal(formatMatchClock(120, 2), "120+2'");

  const career = createNewCareer({
    firstName: 'Kylian',
    surname: 'Drama',
    nationalityId: 'fra',
    startingAge: 21,
    hometown: 'Paris',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 178,
    weightKg: 73,
    playingStyle: 'Poacher',
    archetype: 'Clinical Finisher',
    shirtNumber: 10,
    personality: 'Ambitious',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Fade',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  const fix = career.upcomingFixtures[0];
  const home = career.clubs.find((c) => c.id === fix.homeClubId);
  const away = career.clubs.find((c) => c.id === fix.awayClubId);

  let sawStoppage = false;
  let sawAddedMinuteEvent = false;
  let sawFreeKick = false;
  let sawPenalty = false;
  let sawRedCard = false;
  let sawExtraTime = false;

  for (let i = 0; i < 60; i++) {
    const koFix: Fixture = { ...fix, isKnockout: true };
    const s = runCompleteAutoMatch(koFix, home, away, career.aiPlayers, career.player, 'home', 12000 + i * 73);
    if (s.events.some((e) => e.type === 'stoppage_time')) sawStoppage = true;
    if (s.events.some((e) => (e.addedTime || 0) > 0)) sawAddedMinuteEvent = true;
    if (s.events.some((e) => e.type === 'free_kick' || e.tag === 'Free Kick')) sawFreeKick = true;
    if (s.events.some((e) => e.type === 'penalty_awarded' || e.tag === 'Penalty')) sawPenalty = true;
    if (s.events.some((e) => e.type === 'red') || s.homeStats.redCards > 0 || s.awayStats.redCards > 0) sawRedCard = true;
    if (s.wentToExtraTime && s.events.some((e) => e.type === 'extratime')) sawExtraTime = true;
  }

  assert.ok(sawStoppage, 'Expected stoppage time announcements');
  assert.ok(sawAddedMinuteEvent, 'Expected events occurring in added/bonus time');
  assert.ok(sawFreeKick, 'Expected free kick notes across simulated matches');
  assert.ok(sawPenalty, 'Expected penalty events across simulated matches');
  assert.ok(sawRedCard, 'Expected red card events across simulated matches');
  assert.ok(sawExtraTime, 'Expected tied knockout ties to play extra time');

  // Interactive penalty key moment resolves with Penalty tag and high realistic conversion
  let penGoals = 0;
  let sawPenAwarded = false;
  for (let i = 0; i < 60; i++) {
    const sess = createLiveMatchSession(fix, home, away, career.aiPlayers, career.player, 'home', 'Manual', 5500 + i * 19);
    const resolved = resolveKeyMomentChoice(
      sess,
      {
        id: 'dyn_pen_low',
        label: 'Slide it low into the bottom corner',
        category: 'Attacking',
        action: 'Placed penalty',
        description: 'Tuck it cleanly inside the post.',
        primaryAttr: 'penalties',
        difficultyMod: 16,
        riskLevel: 'Low',
        toneOrStyle: 'Professional',
        outcomeType: 'shoot',
      },
      career.player,
      career.signatureMoves
    );
    penGoals += resolved.userPerf.goals;
    if (resolved.events.some((e) => e.type === 'penalty_awarded' && e.tag === 'Penalty')) sawPenAwarded = true;
  }
  assert.ok(sawPenAwarded, 'Expected penalty_awarded event with Penalty tag on interactive penalty');
  assert.ok(penGoals >= 30, `Expected realistic penalty conversion (>=30/60), got ${penGoals}/60`);

  // UEFA Nations League fixture merges into Senior upcomingFixtures
  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const userCountry = career.countries.find((c) => c.name === career.player.nationality)!;
  const upcomingWithIntl = buildUserUpcomingFixtures(
    career.leagues,
    userClub,
    'First Team',
    career.clubs,
    career.currentDate,
    career.competitions,
    career.internationalTournaments,
    userCountry.id
  );
  assert.ok(
    upcomingWithIntl.some((f) => f.competitionType === 'International' && f.competitionName.includes('Nations League')),
    'Expected UEFA Nations League fixture in Senior player upcoming fixtures'
  );
});

test('UEFA & domestic cup goals are excluded from Golden Boot & Golden Shoe, and legacy saves reconcile Golden Boots', () => {
  const career = createNewCareer({
    firstName: 'Luka',
    surname: 'Boot',
    nationalityId: 'esp',
    startingAge: 21,
    hometown: 'Madrid',
    primaryPosition: 'ST',
    preferredFoot: 'Right',
    heightCm: 181,
    weightKg: 75,
    playingStyle: 'Complete Forward',
    archetype: 'Clinical Finisher',
    shirtNumber: 9,
    personality: 'Competitive',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  career.player.squadTier = 'First Team';
  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const userLeague = career.leagues.find((l) => l.id === userClub.leagueId)!;
  const clubsById = new Map(career.clubs.map((c) => [c.id, c]));
  const oppClub = career.clubs.find((c) => c.id !== userClub.id && c.leagueId === userLeague.id)!;

  // Reset AI stats in league
  for (const ai of career.aiPlayers) {
    ai.seasonStats.goals = 0;
    ai.seasonStats.assists = 0;
    ai.seasonStats.appearances = 0;
    ai.seasonStats.cupGoals = 0;
    ai.seasonStats.cupAssists = 0;
    ai.seasonStats.cupAppearances = 0;
  }

  // 1. User scores 2 goals in a League match + 5 goals in UEFA Champions League & Europa League
  const leagueFix = userLeague.fixtures.find((f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id)!;
  processMatchCompletion(career, {
    fixtureId: leagueFix.id,
    competitionName: userLeague.name,
    competitionType: 'League',
    date: '2026-08-22',
    homeId: leagueFix.homeClubId,
    awayId: leagueFix.awayClubId,
    homeName: clubsById.get(leagueFix.homeClubId)!.name,
    awayName: clubsById.get(leagueFix.awayClubId)!.name,
    homeGoals: 3,
    awayGoals: 0,
    wentToExtraTime: false,
    wentToPenalties: false,
    homeStats: { possession: 55, shots: 14, shotsOnTarget: 7, passesCompleted: 410, passesAttempted: 470, tackles: 12, interceptions: 9, saves: 2, fouls: 8, corners: 6, yellowCards: 1, redCards: 0 },
    awayStats: { possession: 45, shots: 6, shotsOnTarget: 2, passesCompleted: 300, passesAttempted: 380, tackles: 14, interceptions: 11, saves: 4, fouls: 12, corners: 2, yellowCards: 2, redCards: 0 },
    events: [],
    userPerformance: {
      minutesPlayed: 90,
      started: true,
      goals: 2,
      assists: 1,
      shots: 5,
      shotsOnTarget: 3,
      passesCompleted: 28,
      passesAttempted: 32,
      keyPasses: 2,
      tackles: 1,
      interceptions: 0,
      saves: 0,
      rating: 8.6,
      yellowCard: false,
      redCard: false,
      potm: true,
      userKeyMomentsTotal: 3,
    },
  });

  processMatchCompletion(career, {
    fixtureId: 'ucl_tie_1',
    competitionName: 'UEFA Champions League',
    competitionType: 'Continental',
    date: '2026-09-16',
    homeId: userClub.id,
    awayId: oppClub.id,
    homeName: userClub.name,
    awayName: oppClub.name,
    homeGoals: 4,
    awayGoals: 1,
    wentToExtraTime: false,
    wentToPenalties: false,
    homeStats: { possession: 56, shots: 16, shotsOnTarget: 8, passesCompleted: 440, passesAttempted: 500, tackles: 10, interceptions: 8, saves: 3, fouls: 7, corners: 7, yellowCards: 1, redCards: 0 },
    awayStats: { possession: 44, shots: 8, shotsOnTarget: 3, passesCompleted: 310, passesAttempted: 390, tackles: 13, interceptions: 10, saves: 4, fouls: 10, corners: 3, yellowCards: 2, redCards: 0 },
    events: [],
    userPerformance: {
      minutesPlayed: 90,
      started: true,
      goals: 3,
      assists: 2,
      shots: 6,
      shotsOnTarget: 5,
      passesCompleted: 34,
      passesAttempted: 38,
      keyPasses: 4,
      tackles: 1,
      interceptions: 1,
      saves: 0,
      rating: 9.6,
      yellowCard: false,
      redCard: false,
      potm: true,
      userKeyMomentsTotal: 5,
    },
  });

  processMatchCompletion(career, {
    fixtureId: 'uel_tie_1',
    competitionName: 'UEFA Europa League',
    competitionType: 'Continental',
    date: '2026-10-01',
    homeId: userClub.id,
    awayId: oppClub.id,
    homeName: userClub.name,
    awayName: oppClub.name,
    homeGoals: 2,
    awayGoals: 0,
    wentToExtraTime: false,
    wentToPenalties: false,
    homeStats: { possession: 54, shots: 13, shotsOnTarget: 5, passesCompleted: 400, passesAttempted: 460, tackles: 11, interceptions: 9, saves: 2, fouls: 9, corners: 5, yellowCards: 1, redCards: 0 },
    awayStats: { possession: 46, shots: 7, shotsOnTarget: 2, passesCompleted: 320, passesAttempted: 400, tackles: 12, interceptions: 8, saves: 3, fouls: 11, corners: 2, yellowCards: 1, redCards: 0 },
    events: [],
    userPerformance: {
      minutesPlayed: 90,
      started: true,
      goals: 2,
      assists: 0,
      shots: 4,
      shotsOnTarget: 3,
      passesCompleted: 25,
      passesAttempted: 30,
      keyPasses: 1,
      tackles: 0,
      interceptions: 1,
      saves: 0,
      rating: 8.4,
      yellowCard: false,
      redCard: false,
      potm: false,
      userKeyMomentsTotal: 3,
    },
  });

  assert.equal(career.player.stats.currentSeasonClub.goals, 7, 'Club all-comps total retains all 7 goals');
  assert.equal(career.player.stats.currentSeasonCup?.goals, 5, 'UEFA cup bucket tracks 5 cup goals');
  assert.equal(getUserLeagueSeasonStats(career.player).goals, 2, 'League-only goals should be 2');

  // 2. AI teammate scores in background UEFA Conference League simulation: excluded from Golden Boot
  for (const ai of career.aiPlayers) {
    ai.seasonStats.goals = 0;
    ai.seasonStats.assists = 0;
    ai.seasonStats.appearances = 0;
    ai.seasonStats.cupGoals = 0;
    ai.seasonStats.cupAssists = 0;
    ai.seasonStats.cupAppearances = 0;
  }
  const aiByClub = new Map<string, typeof career.aiPlayers>();
  for (const ai of career.aiPlayers) {
    const arr = aiByClub.get(ai.clubId);
    if (arr) arr.push(ai);
    else aiByClub.set(ai.clubId, [ai]);
  }
  const rivalAi = aiByClub.get(oppClub.id)![0];
  rivalAi.seasonStats.goals = 3; // 3 league goals
  rivalAi.seasonStats.appearances = 3;
  // Simulate a Conference League background tie involving oppClub
  simulateBackgroundFixture(
    {
      id: 'uecl_bg_1',
      competitionId: 'cont_uecl',
      competitionName: 'UEFA Conference League',
      competitionType: 'Continental',
      date: '2026-10-08',
      homeClubId: oppClub.id,
      awayClubId: career.clubs.find((c) => c.id !== oppClub.id && c.id !== userClub.id)!.id,
      homeName: oppClub.name,
      awayName: 'Other Club',
      isKnockout: true,
      played: false,
    },
    oppClub,
    career.clubs.find((c) => c.id !== oppClub.id && c.id !== userClub.id)!,
    aiByClub,
    createRng(42)
  );
  for (const oppAi of aiByClub.get(oppClub.id)!) {
    assert.equal(
      getAILeagueSeasonStats(oppAi).goals,
      oppAi.id === rivalAi.id ? 3 : 0,
      'UEFA Conference League goals must not increase AI league Golden Boot tallies'
    );
  }

  const leaders = computeLeagueLeaders(userLeague, clubsById, career.aiPlayers, career.player, { limit: 10 });
  assert.equal(leaders.userScorerEntry?.value, 2, 'Golden Boot Race shows user league goals only (2), not 7');
  assert.equal(leaders.userAssistEntry?.value, 1, 'Assist Leaders shows user league assists only (1), not 3');

  // Make user lead league scoring cleanly and verify Golden Shoe + League Golden Boot trophies
  rivalAi.seasonStats.goals = 1;
  rivalAi.seasonStats.cupGoals = 0;
  const awards = computeSeasonalAwards(career.season, career.player, userClub, career.clubs, career.aiPlayers);
  const shoe = awards.find((a) => a.awardName === 'Golden Shoe')!;
  assert.equal(shoe.isUser, true);
  assert.equal(shoe.statsLine, '2 league goals');

  for (const f of userLeague.fixtures) f.played = true;
  for (const r of userLeague.standings) {
    r.played = 38;
    r.points = r.clubId === userClub.id ? 90 : 60;
  }
  const lgMsgs = checkAndAwardCompletedLeagueTrophies(career, false);
  assert.ok(career.trophies?.some((t) => t.name === `${userLeague.name} Golden Boot` && t.competitionType === 'Award'), `Expected League Golden Boot in trophies, msgs=${lgMsgs.join(' | ')}`);

  // 3. Simulate a legacy localStorage save (no currentSeasonCup, no AI cupGoals, missing Golden Boot & Golden Shoe trophies)
  const legacyRaw = JSON.parse(exportCareerJson(career));
  delete legacyRaw.state.player.stats.currentSeasonCup;
  for (const ai of legacyRaw.state.aiPlayers) {
    delete ai.seasonStats.cupGoals;
    delete ai.seasonStats.cupAssists;
    delete ai.seasonStats.cupAppearances;
  }
  // Inject a 6-goal AI standing discrepancy from cup matches
  const oppStanding = legacyRaw.state.leagues.find((l: any) => l.id === userLeague.id).standings.find((s: any) => s.clubId === oppClub.id);
  oppStanding.gf = 1;
  rivalAi.seasonStats.goals = 1;
  legacyRaw.state.aiPlayers.find((a: any) => a.id === rivalAi.id).seasonStats.goals = 6;

  // Wipe trophies & seed awardsHistory + worldCup goldenBoot to verify save backfill
  legacyRaw.state.trophies = [];
  legacyRaw.state.awardsHistory = [
    {
      season: 2025,
      awardName: 'Golden Shoe',
      winnerId: career.player.id,
      winnerName: `${career.player.firstName} ${career.player.surname}`,
      clubOrNation: userClub.name,
      isUser: true,
      statsLine: '31 league goals',
    },
  ];
  legacyRaw.state.worldCup.phase = 'Completed';
  legacyRaw.state.worldCup.awards = {
    goldenBoot: `${career.player.firstName} ${career.player.surname} (7 goals)`,
    goldenBall: 'Star Player',
    bestYoungPlayer: 'Youth Star',
  };

  const reimported = importCareerJson(JSON.stringify(legacyRaw));
  assert.ok(reimported.state, reimported.error);
  const migratedState = reimported.state!;
  assert.equal(getUserLeagueSeasonStats(migratedState.player).goals, 2, 'Legacy save reconstruction strips 5 UEFA goals');
  const migratedRival = migratedState.aiPlayers.find((a) => a.id === rivalAi.id)!;
  assert.equal(getAILeagueSeasonStats(migratedRival).goals, 1, 'Legacy AI cup goal discrepancy is capped to club league gf');
  assert.ok(migratedState.trophies!.some((t) => t.name === `${userLeague.name} Golden Boot`));
  assert.ok(migratedState.trophies!.some((t) => t.name === 'European Golden Shoe' && t.season === 2025));
  assert.ok(migratedState.trophies!.some((t) => t.name === `FIFA World Cup ${migratedState.worldCup.year} Golden Boot`));
  assert.deepEqual(reconcileTrophiesFromState(migratedState), [], 'Golden Boot & trophy reconciliation must stay idempotent');
});

test('Weighted NPC scoring & assisting elevates star ST/CAM NPCs, balances user CAM, and syncs match NPC stats', () => {
  const career = createNewCareer({
    firstName: 'Jude',
    surname: 'Maestro',
    nationalityId: 'eng',
    startingAge: 21,
    hometown: 'Birmingham',
    primaryPosition: 'CAM',
    preferredFoot: 'Right',
    heightCm: 185,
    weightKg: 76,
    playingStyle: 'Advanced Playmaker',
    archetype: 'Creative Maestro',
    shirtNumber: 10,
    personality: 'Creative',
    pathway: 'Established Youth International',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#C68B59',
      hairStyle: 'Fade',
      hairColor: '#181412',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  career.player.squadTier = 'First Team';
  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const userLeague = career.leagues.find((l) => l.id === userClub.leagueId)!;
  const oppClub = career.clubs.find((c) => c.id !== userClub.id && c.leagueId === userLeague.id)!;

  // Give oppClub a clear 88 OVR ST and 87 OVR CAM vs lower OVR bench/defenders
  const oppSquad = career.aiPlayers.filter((a) => a.clubId === oppClub.id);
  for (const ai of oppSquad) {
    ai.seasonStats.goals = 0;
    ai.seasonStats.assists = 0;
    ai.seasonStats.appearances = 0;
    ai.ovr = 68;
  }
  const starST = oppSquad.find((a) => a.position === 'ST' || a.position === 'CF') || oppSquad[1];
  starST.position = 'ST';
  starST.ovr = 88;
  starST.injuredDays = 0;
  const starCAM = oppSquad.find((a) => a.id !== starST.id && a.position !== 'GK') || oppSquad[2];
  starCAM.position = 'CAM';
  starCAM.ovr = 87;
  starCAM.injuredDays = 0;
  const lowCB = oppSquad.find((a) => a.id !== starST.id && a.id !== starCAM.id && a.position === 'CB') || oppSquad[3];
  lowCB.position = 'CB';
  lowCB.ovr = 65;

  const thirdClub = career.clubs.find((c) => c.id !== oppClub.id && c.id !== userClub.id && c.leagueId === userLeague.id)!;
  const aiByClub = new Map<string, typeof career.aiPlayers>();
  for (const ai of career.aiPlayers) {
    const arr = aiByClub.get(ai.clubId);
    if (arr) arr.push(ai);
    else aiByClub.set(ai.clubId, [ai]);
  }

  // 1. Background fixtures heavily weight star ST for goals & star CAM for assists
  const bgRng = createRng(9001);
  for (let i = 0; i < 34; i++) {
    simulateBackgroundFixture(
      {
        id: `sim_npc_${i}`,
        competitionId: userLeague.id,
        competitionName: userLeague.name,
        competitionType: 'League',
        date: '2026-09-01',
        homeClubId: oppClub.id,
        awayClubId: thirdClub.id,
        homeName: oppClub.name,
        awayName: thirdClub.name,
        isKnockout: false,
        played: false,
      },
      oppClub,
      thirdClub,
      aiByClub,
      bgRng
    );
  }
  assert.ok(
    starST.seasonStats.goals > lowCB.seasonStats.goals * 2,
    `Expected 88 OVR ST (${starST.seasonStats.goals}G) to far outscore 65 OVR CB (${lowCB.seasonStats.goals}G)`
  );
  assert.ok(
    starCAM.seasonStats.assists > lowCB.seasonStats.assists * 2,
    `Expected 87 OVR CAM (${starCAM.seasonStats.assists}A) to far out-assist 65 OVR CB (${lowCB.seasonStats.assists}A)`
  );

  // 2. CAM key moments prioritize playmaking spaces over striker inside-box poaching
  const momentCounts = { inside_box: 0, playmaking: 0 };
  const decRng = createRng(4242);
  for (let i = 0; i < 80; i++) {
    const m = generateDynamicMatchKeyMoment(
      career.player,
      career.signatureMoves,
      career.decisionMemory,
      {
        minute: 35,
        userGoalsFor: 1,
        userGoalsAgainst: 1,
        isImportantMatch: false,
        possessionShare: 52,
        oppStrength: 74,
        teamTacticalStyle: 'Balanced',
        teammateName: starST.name,
        secondaryTeammateName: starCAM.name,
        recentActionIds: [],
      },
      'Team A 1 - 1 Team B',
      decRng
    );
    if (m.situationType === 'inside_box') momentCounts.inside_box++;
    if (m.situationType === 'attack_space' || m.situationType === 'midfield_progression') {
      momentCounts.playmaking++;
    }
  }
  assert.ok(
    momentCounts.playmaking > momentCounts.inside_box,
    `Expected CAM to trigger more playmaking moments (${momentCounts.playmaking}) than inside-box poaches (${momentCounts.inside_box})`
  );

  // 3. Played club matches credit real NPC goal/assist events into seasonStats & star teammate ST finishes well
  const userSquad = aiByClub.get(userClub.id)!;
  for (const ai of userSquad) {
    ai.seasonStats.goals = 0;
    ai.seasonStats.assists = 0;
    ai.seasonStats.appearances = 0;
    ai.ovr = 72;
  }
  const teamST = userSquad.find((a) => a.position === 'ST' || a.position === 'CF') || userSquad[1];
  teamST.position = 'ST';
  teamST.ovr = 88;
  teamST.injuredDays = 0;

  const userFix = userLeague.fixtures.find((f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id)!;
  const userSide = userFix.homeClubId === userClub.id ? 'home' : 'away';
  const home = career.clubs.find((c) => c.id === userFix.homeClubId)!;
  const away = career.clubs.find((c) => c.id === userFix.awayClubId)!;

  // Test 6 through-ball assists from CAM finish cleanly via high-OVR ST
  let sessForPass = createLiveMatchSession(userFix, home, away, career.aiPlayers, career.player, userSide, 'Manual', 7711);
  let camAssistGoals = 0;
  for (let i = 0; i < 40; i++) {
    sessForPass = resolveKeyMomentChoice(
      { ...sessForPass, seed: 8000 + i * 31, stepCounter: 1 },
      {
        id: 'dyn_att_through',
        label: `Thread killer pass to ${teamST.name}`,
        category: 'Attacking',
        action: 'Incisive through ball',
        description: 'Put the striker clear.',
        primaryAttr: 'vision',
        difficultyMod: 12,
        riskLevel: 'Low',
        toneOrStyle: 'Creative',
        outcomeType: 'through_ball',
      },
      career.player,
      career.signatureMoves
    );
    camAssistGoals = sessForPass.userPerf.assists;
  }
  assert.ok(camAssistGoals >= 15, `Expected elite 88 OVR NPC ST to convert CAM passes reliably (>=15/40), got ${camAssistGoals}/40`);

  // Run autonomous club match + processMatchCompletion and ensure NPC stats actually increment!
  const prevSTGoals = teamST.seasonStats.goals;
  const prevSTApps = teamST.seasonStats.appearances;
  let npcGoalsSynced = 0;
  for (let i = 0; i < 12; i++) {
    const summary = runCompleteAutoMatch(
      { ...userFix, id: `auto_npc_${i}`, date: `2026-08-${String(12 + i).padStart(2, '0')}` },
      home,
      away,
      career.aiPlayers,
      career.player,
      userSide,
      3000 + i * 97
    );
    const nonUserGoals = summary.events.filter((e) => e.type === 'goal' && e.actorId !== career.player.id).length;
    npcGoalsSynced += nonUserGoals;
    processMatchCompletion(career, summary);
  }
  assert.ok(npcGoalsSynced > 0, 'Expected autonomous matches to generate NPC goals');
  assert.ok(teamST.seasonStats.appearances > prevSTApps, 'Expected played matches to record appearances for NPC teammates');
  assert.ok(
    teamST.seasonStats.goals > prevSTGoals || career.aiPlayers.some((a) => a.clubId === oppClub.id && a.seasonStats.goals > 0),
    'Expected played match NPC goals to sync into aiPlayers seasonStats'
  );
});

test('Previous-season Golden Boots are recovered from seasonHistory, awardsHistory, news, and youth-club First Team leagues', () => {
  const career = createNewCareer({
    firstName: 'Leo',
    surname: 'Finisher',
    nationalityId: 'esp',
    startingAge: 19,
    hometown: 'Seville',
    primaryPosition: 'CAM',
    preferredFoot: 'Left',
    heightCm: 175,
    weightKg: 70,
    playingStyle: 'Playmaker',
    archetype: 'Creative Ten',
    shirtNumber: 10,
    personality: 'Ambitious',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#F59E0B',
    },
  });

  // 1. Youth-club club assigned to First Team user still gets Champions & League Golden Boot
  const youthLeague = career.leagues.find((l) => l.isYouth)!;
  const youthClub = career.clubs.find((c) => c.leagueId === youthLeague.id)!;
  career.player.clubId = youthClub.id;
  career.player.squadTier = 'First Team';
  career.player.stats.currentSeasonClub.appearances = 22;
  career.player.stats.currentSeasonClub.goals = 30;
  career.player.stats.currentSeasonCup = {
    ...career.player.stats.currentSeasonClub,
    appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, ratingSum: 0,
  };
  for (const f of youthLeague.fixtures) f.played = true;
  for (const r of youthLeague.standings) {
    r.played = 22;
    r.points = r.clubId === youthClub.id ? 60 : 30;
  }
  const byId = new Map(career.clubs.map((c) => [c.id, c]));
  const leaders = computeLeagueLeaders(youthLeague, byId, career.aiPlayers, career.player, { limit: 3 });
  assert.equal(leaders.userScorerRank, 1, 'First Team user at youth-league club should appear in Golden Boot race');
  checkAndAwardCompletedLeagueTrophies(career, false);
  assert.ok(
    career.trophies?.some((t) => t.name === `${youthLeague.name} Golden Boot` && t.season === career.season),
    'Expected youth-club First Team user to win their own league Golden Boot'
  );

  // 2. Legacy multi-season recovery in a fresh career now in season 2029
  const legacy = createNewCareer({
    firstName: 'Leo',
    surname: 'Finisher',
    nationalityId: 'esp',
    startingAge: 21,
    hometown: 'Seville',
    primaryPosition: 'CAM',
    preferredFoot: 'Left',
    heightCm: 175,
    weightKg: 70,
    playingStyle: 'Playmaker',
    archetype: 'Creative Ten',
    shirtNumber: 10,
    personality: 'Ambitious',
    pathway: 'Local Talent',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#F59E0B',
    },
  });
  legacy.season = 2029;
  legacy.currentDate = '2029-09-10';
  legacy.trophies = [];
  legacy.seasonHistory = [
    // 2026: user won Golden Shoe (normalized "(You)" name) -> recovers BOTH European Golden Shoe & League Golden Boot
    {
      season: 2026,
      clubName: 'Real Betis',
      squadTier: 'First Team',
      leagueName: 'La Liga',
      appearances: 36,
      goals: 34,
      assists: 15,
      avgRating: 8.2,
      trophies: [],
    },
    // 2027: user played U18/Reserve and outscored the global AI Golden Shoe winner (27 > 22) -> recovers League Golden Boot
    {
      season: 2027,
      clubName: 'Real Betis',
      squadTier: 'U18',
      leagueName: 'División de Honor Juvenil',
      appearances: 22,
      goals: 27,
      assists: 9,
      avgRating: 8.4,
      trophies: [],
    },
    // 2028: low-goal season (9 < 25) -> must NOT falsely grant Golden Boot
    {
      season: 2028,
      clubName: 'Real Betis',
      squadTier: 'First Team',
      leagueName: 'La Liga',
      appearances: 28,
      goals: 9,
      assists: 8,
      avgRating: 7.0,
      trophies: [],
    },
  ];
  legacy.awardsHistory = [
    {
      season: 2026,
      awardName: 'Golden Shoe',
      winnerId: 'old_id',
      winnerName: 'Leo Finisher (You)',
      clubOrNation: 'Real Betis',
      isUser: false,
      statsLine: '34 league goals',
    },
    {
      season: 2027,
      awardName: 'Golden Shoe',
      winnerId: 'ai_99',
      winnerName: 'Kylian AI',
      clubOrNation: 'Paris SG',
      isUser: false,
      statsLine: '22 league goals',
    },
    {
      season: 2028,
      awardName: 'Golden Shoe',
      winnerId: 'ai_99',
      winnerName: 'Kylian AI',
      clubOrNation: 'Paris SG',
      isUser: false,
      statsLine: '25 league goals',
    },
  ];
  legacy.news = [
    {
      id: 'n_gb_hist',
      date: '2028-05-20',
      category: 'Club',
      headline: 'GOLDEN BOOT! Leo Finisher wins Segunda División Golden Boot',
      body: 'Leo Finisher finished top scorer.',
      isUserRelated: true,
    },
  ];

  const added = reconcileTrophiesFromState(legacy);
  assert.ok(added.length >= 4, `Expected at least 4 recovered Golden Boot honors, got: ${added.join(', ')}`);
  assert.ok(legacy.trophies!.some((t) => t.name === 'European Golden Shoe' && t.season === 2026));
  assert.ok(legacy.trophies!.some((t) => t.name === 'La Liga Golden Boot' && t.season === 2026));
  assert.ok(legacy.trophies!.some((t) => t.name === 'División de Honor Juvenil Golden Boot' && t.season === 2027));
  assert.ok(legacy.trophies!.some((t) => t.name === 'Segunda División Golden Boot' && t.season === 2027));
  assert.ok(!legacy.trophies!.some((t) => t.name === 'La Liga Golden Boot' && t.season === 2028), 'Low-goal season 2028 must not receive a false Golden Boot');
  assert.ok(legacy.seasonHistory[0].trophies.includes('La Liga Golden Boot'), 'Mirrored into 2026 seasonHistory');
  assert.ok(legacy.seasonHistory[1].trophies.includes('División de Honor Juvenil Golden Boot'), 'Mirrored into 2027 seasonHistory');

  // Strict idempotency
  assert.deepEqual(reconcileTrophiesFromState(legacy), [], 'Repeated Golden Boot sync must be idempotent');

  // 3. Past-season U18 ('Academy') & lower-league Golden Boot recovery even when goals < global Golden Shoe winner
  const academySave = createNewCareer(createRandomQuickStartConfig(createRng(9191)));
  const engClub = academySave.clubs.find((c) => c.name === 'Wolverhampton') || academySave.clubs.find((c) => c.countryId === 'eng')!;
  const engYouth = findYouthLeagueAndClub(academySave.leagues, engClub, academySave.clubs, 'U18').youthLeague;
  const thirdTierEng = academySave.leagues.find((l) => l.name === 'EFL League One') || academySave.leagues.find((l) => !l.isYouth)!;
  const spanishChamp = academySave.clubs.find((c) => c.name === 'Real Madrid') || academySave.clubs[0];

  academySave.season = 2029;
  academySave.currentDate = '2029-09-01';
  academySave.trophies = [];
  academySave.seasonHistory = [
    {
      season: 2026,
      clubName: engClub.name,
      squadTier: 'U18',
      leagueName: 'Academy',
      appearances: 22,
      goals: 17,
      assists: 8,
      avgRating: 8.1,
      trophies: [],
    },
    {
      season: 2027,
      clubName: academySave.clubs.find((c) => c.leagueId === thirdTierEng.id)?.name || engClub.name,
      squadTier: 'First Team',
      leagueName: thirdTierEng.name,
      appearances: 38,
      goals: 21,
      assists: 10,
      avgRating: 8.0,
      trophies: [],
    },
  ];
  academySave.awardsHistory = [
    {
      season: 2026,
      awardName: 'Golden Shoe',
      winnerId: 'ai_1',
      winnerName: 'Erling AI',
      clubOrNation: spanishChamp.name,
      isUser: false,
      statsLine: '26 league goals',
    },
    {
      season: 2027,
      awardName: 'Golden Shoe',
      winnerId: 'ai_2',
      winnerName: 'Kylian AI',
      clubOrNation: spanishChamp.name,
      isUser: false,
      statsLine: '28 league goals',
    },
  ];

  const recovered = reconcileTrophiesFromState(academySave);
  assert.ok(recovered.length >= 2, `Expected youth & lower-league Golden Boots recovered, got: ${recovered.join(', ')}`);
  if (engYouth) {
    assert.ok(
      academySave.trophies.some((t) => t.name === `${engYouth.name} Golden Boot` && t.season === 2026),
      `Expected resolved ${engYouth.name} Golden Boot for 2026 'Academy' season`
    );
  }
  assert.ok(
    academySave.trophies.some((t) => t.name === `${thirdTierEng.name} Golden Boot` && t.season === 2027),
    `Expected ${thirdTierEng.name} Golden Boot for 2027 season`
  );
});

test('Live 2D tactical pitch computes all 22 moving spots, non-clashing kits, sent-off state, and key moment positioning', () => {
  const career = createNewCareer(createRandomQuickStartConfig(createRng(7070)));
  const fix = career.upcomingFixtures[0];
  const home = career.clubs.find((c) => c.id === fix.homeClubId)!;
  const away = career.clubs.find((c) => c.id === fix.awayClubId)!;
  const userSide = fix.awayClubId === career.player.clubId ? 'away' : 'home';

  const palette = resolvePitchKitPalette('#DC2626', '#FFFFFF', '#D91E28', '#FFFFFF');
  assert.notEqual(palette.homeFill.toLowerCase(), palette.awayFill.toLowerCase(), 'Clashing primary kit colors must be separated');

  const session = createLiveMatchSession(fix, home, away, career.aiPlayers, career.player, userSide, 'Manual', 4242, 'Normal');
  const preFrame = computeLivePitchFrame(session, career.player, {
    homePrimary: home.primaryColor,
    homeSecondary: home.secondaryColor,
    awayPrimary: away.primaryColor,
    awaySecondary: away.secondaryColor,
  }, 0);
  assert.equal(preFrame.spots.length, 22, 'Pitch must render all 22 starters (11 home + 11 away)');
  assert.equal(preFrame.spots.filter((s) => s.side === 'home').length, 11);
  assert.equal(preFrame.spots.filter((s) => s.side === 'away').length, 11);
  assert.equal(preFrame.spots.filter((s) => s.isUser).length, 1, 'Exactly one player spot must be flagged as the user');

  // Active play frames move outfield spots smoothly as animPhase advances
  const liveSession = {
    ...session,
    phase: 'first-half' as const,
    minute: 24,
    possessionSide: 'home' as const,
    stepCounter: 5,
    sentOffActorIds: [session.awayLineup[2].id],
  };
  const frameA = computeLivePitchFrame(liveSession, career.player, { homePrimary: '#1D4ED8', awayPrimary: '#DC2626' }, 0);
  const frameB = computeLivePitchFrame(liveSession, career.player, { homePrimary: '#1D4ED8', awayPrimary: '#DC2626' }, 1.8);

  const movedCount = frameA.spots.filter((spA) => {
    const spB = frameB.spots.find((x) => x.id === spA.id)!;
    return Math.hypot(spB.x - spA.x, spB.y - spA.y) > 0.2;
  }).length;
  assert.ok(movedCount >= 14, `Expected outfield player spots to move organically across animPhase ticks (moved: ${movedCount})`);
  assert.equal(frameA.spots.find((s) => s.id === session.awayLineup[2].id)?.isSentOff, true);

  // Key moment inside_box places user spot & ball inside opponent penalty box
  const kmSession = {
    ...liveSession,
    pendingKeyMoment: {
      id: 'km_box',
      minute: 67,
      phase: 'Attacking' as const,
      situationType: 'inside_box' as const,
      title: 'Loose Ball in Box',
      situation: 'Tap in chance',
      scoreline: '1 - 1',
      pitchZone: 'inside_box' as const,
      pressureLevel: 'High' as const,
      availableSpace: 'Tight' as const,
      turnPrompt: 'Your Call',
      choices: [],
    },
  };
  const kmFrame = computeLivePitchFrame(kmSession, career.player, {}, 0);
  if (userSide === 'home') {
    assert.ok(kmFrame.ball.x > 80, `Expected ball inside right penalty box for home attack, got ${kmFrame.ball.x}`);
  } else {
    assert.ok(kmFrame.ball.x < 20, `Expected ball inside left penalty box for away attack, got ${kmFrame.ball.x}`);
  }
});

test('Future international fixtures stay locked until due date and surface as Next Match when due', () => {
  const career = createNewCareer({
    firstName: 'Lukas',
    surname: 'Kaiser',
    nationalityId: 'ger',
    startingAge: 21,
    hometown: 'Munich',
    primaryPosition: 'CM',
    preferredFoot: 'Right',
    heightCm: 181,
    weightKg: 75,
    playingStyle: 'Box-to-Box',
    archetype: 'Tempo Controller',
    shirtNumber: 8,
    personality: 'Disciplined',
    pathway: 'Established Youth International',
    difficulty: 'Normal',
    appearance: {
      skinTone: '#D6A37C',
      hairStyle: 'Short',
      hairColor: '#2A1B12',
      facialStyle: 'Clean',
      eyeColor: '#2F241D',
      bootColor: '#10B981',
    },
  });

  career.player.squadTier = 'First Team';
  career.player.nationalTeamStatus.calledUp = true;
  career.player.nationalTeamStatus.currentLevel = 'Senior';
  const userClub = career.clubs.find((c) => c.id === career.player.clubId)!;
  const userLeague = career.leagues.find((l) => l.id === userClub.leagueId)!;

  // 1. Stale June 2026 World Cup match (>28 days before 2026-08-10) must NOT hijack Next Match on career start
  const startUpcoming = buildUserUpcomingFixtures(
    career.leagues,
    userClub,
    'First Team',
    career.clubs,
    career.currentDate,
    career.competitions,
    career.internationalTournaments,
    'ger',
    career.worldCup
  );
  assert.notEqual(
    startUpcoming[0]?.competitionType,
    'World Cup',
    'Stale 2026-06 World Cup match must not hijack career start Next Match on 2026-08-10'
  );

  // 2. Jan 9, 2029 scenario: EURO / International match scheduled in April 2029 is locked on 2029-01-09
  career.currentDate = '2029-01-09';
  const euro = career.internationalTournaments.find((t) => t.id === 'intl_uefa_euro')!;
  euro.phase = 'GroupStage';
  const gerGroupMatch = euro.groupMatches.find((m) => m.homeId === 'ger' || m.awayId === 'ger')!;
  for (const m of euro.groupMatches) {
    m.played = false;
    m.date = m.id === gerGroupMatch.id ? '2029-04-12' : '2029-04-18';
  }
  // Ensure user's Nations League doesn't interfere before April
  for (const t of career.internationalTournaments) {
    if (t.id !== 'intl_uefa_euro') {
      for (const m of t.groupMatches) m.date = '2029-06-15';
      for (const m of t.knockoutMatches) m.date = '2029-06-25';
    }
  }
  // Place a club league match in Jan 2029 before April
  const clubLeagueFix = userLeague.fixtures.find((f) => !f.played && (f.homeClubId === userClub.id || f.awayClubId === userClub.id))!;
  clubLeagueFix.date = '2029-01-14';

  const nextGerMatch = getNextUserIntlMatch(euro, 'ger');
  assert.equal(nextGerMatch?.id, gerGroupMatch.id);

  const lockedGate = canPlayIntlTournamentMatch(nextGerMatch, '2029-01-09');
  assert.equal(lockedGate.allowed, false, 'April 2029 international fixture must be locked on 2029-01-09');
  assert.equal(lockedGate.unlockDate, '2029-04-12');

  const stageLocked = canSimulateIntlTournamentStage(euro, '2029-01-09');
  assert.equal(stageLocked.allowed, false, 'April 2029 international stage sim must be locked on 2029-01-09');

  const janUpcoming = buildUserUpcomingFixtures(
    career.leagues,
    userClub,
    'First Team',
    career.clubs,
    '2029-01-09',
    career.competitions,
    career.internationalTournaments,
    'ger',
    career.worldCup
  );
  assert.equal(janUpcoming[0]?.id, clubLeagueFix.id, 'Earlier Jan 2029 club match should be Next Match before April');

  // 3. When calendar reaches April 12, 2029 (or advances 2 days past it to April 14), EURO match unlocks and rises to Next Match
  const unlockedGate = canPlayIntlTournamentMatch(nextGerMatch, '2029-04-12');
  assert.equal(unlockedGate.allowed, true, 'International fixture must unlock on its scheduled date 2029-04-12');

  const aprilDueUpcoming = buildUserUpcomingFixtures(
    career.leagues,
    userClub,
    'First Team',
    career.clubs,
    '2029-04-14',
    career.competitions,
    career.internationalTournaments,
    'ger',
    career.worldCup
  );
  assert.equal(
    aprilDueUpcoming[0]?.id,
    gerGroupMatch.id,
    'Due international fixture within active window must rise to upcomingFixtures[0] (Next Match)'
  );
  assert.equal(aprilDueUpcoming[0]?.competitionType, 'International');

  // 4. Using advanceCalendarDays onto April 12 preserves and surfaces the due international match in state.upcomingFixtures[0]
  career.currentDate = '2029-04-11';
  const { state: onMatchday } = advanceCalendarDays(career, 1);
  assert.equal(onMatchday.currentDate, '2029-04-12');
  assert.equal(
    onMatchday.upcomingFixtures[0]?.id,
    gerGroupMatch.id,
    'advanceCalendarDays onto international fixture date must show it in Next Match'
  );
});






