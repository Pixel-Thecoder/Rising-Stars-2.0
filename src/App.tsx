/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivePage,
  DecisionMemoryEntry,
  DifficultyLevel,
  Fixture,
  GameState,
  KeyMomentFrequency,
  MatchPlayMode,
  MatchSpeed,
  MatchSummary,
  SaveSlotMetadata,
  TrainingFocus,
} from './types/game';
import {
  acceptTransferOffer,
  advanceCalendarDays,
  awardTrophyToUser,
  buildUserUpcomingFixtures,
  createNewCareer,
  createRandomQuickStartConfig,
  generateSponsorshipIfEligible,
  NewCareerConfig,
  processMatchCompletion,
  reconcileTrophiesFromState,
  recordDecision,
  updateKeyMomentFrequencySetting,
  updateMatchModeSetting,
  updateMatchSpeedSetting,
} from './engine/careerEngine';
import { advanceCupRound, canSimulateCupRound } from './engine/competitionEngine';
import { applyTrainingSession } from './engine/playerDevelopment';
import { applyInterviewResponses, declineInterview } from './engine/interviewEngine';
import {
  advanceWorldCupKnockoutRound,
  canSimulateWorldCupStage,
  createInitialWorldCup,
  getWorldCupRunnerUpName,
  simulateWorldCupGroupStage,
} from './engine/worldCupEngine';
import {
  advanceIntlTournamentKnockoutRound,
  advanceToNextIntlEdition,
  canSimulateIntlTournamentStage,
  simulateIntlTournamentGroupStage,
} from './engine/internationalTournamentsEngine';
import { evaluateSignatureMovesAfterTraining } from './engine/signatureMovesEngine';
import { ContextualPromptChoice } from './engine/decisionEngine';
import {
  deleteCareerSlot,
  exportCareerJson,
  importCareerJson,
  listSaveSlots,
  loadCareerSlot,
  saveCareerSlot,
} from './engine/saveEngine';
import { createRng, pick } from './data/worldDatabase';
import { TitleScreen } from './components/TitleScreen';
import { NewCareerWizard } from './components/NewCareerWizard';
import { SidebarLayout } from './components/SidebarLayout';
import { HomeDashboard } from './components/HomeDashboard';
import { MatchdayView } from './components/MatchdayView';
import { MediaView } from './components/MediaView';
import { WorldCupView } from './components/WorldCupView';
import {
  CareerStatusView,
  MyPlayerView,
  TrainingView,
} from './components/PlayerAndTrainingViews';
import {
  ClubView,
  SquadView,
  TransfersView,
} from './components/ClubSquadTransfersViews';
import {
  CompetitionsView,
  NationalTeamView,
  WorldFootballView,
} from './components/CompetitionsAndWorldViews';
import {
  CareerHistoryView,
  NewsView,
  SettingsView,
  StatisticsView,
  TasksView,
  RelationshipsView,
} from './components/CareerMetaViews';
import {
  DecisionHistoryView,
  SignatureProfileView,
  WorldRankingsView,
} from './components/V10ProfileAndRankingsViews';

export function App() {
  const [screen, setScreen] = useState<'title' | 'new-career' | 'playing'>('title');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [saveSlots, setSaveSlots] = useState<SaveSlotMetadata[]>(() => listSaveSlots());
  const [importError, setImportError] = useState<string | null>(null);
  const [toastMessages, setToastMessages] = useState<string[]>([]);
  const [trainingFeedback, setTrainingFeedback] = useState<string | null>(null);
  const [overrideFixture, setOverrideFixture] = useState<Fixture | null>(null);
  const [activeInterviewId, setActiveInterviewId] = useState<string | null>(null);

  const pushToasts = useCallback((msgs: string[]) => {
    const clean = msgs.filter(Boolean);
    if (clean.length === 0) return;
    setToastMessages(clean);
  }, []);

  const persistIfAutosave = useCallback(async (next: GameState, force = false) => {
    if (!force && !next.settings.autosave) return;
    try {
      await saveCareerSlot(next);
      setSaveSlots(listSaveSlots());
    } catch {
      // ignore storage quota failure silently
    }
  }, []);

  const startCareerWithConfig = useCallback(
    async (config: NewCareerConfig) => {
      const fresh = createNewCareer(config);
      setGameState(fresh);
      setActivePage('home');
      setOverrideFixture(null);
      setTrainingFeedback(null);
      setActiveInterviewId(null);
      setScreen('playing');
      pushToasts([`Welcome to ${fresh.clubs.find((c) => c.id === fresh.player.clubId)?.name || 'your club'}!`]);
      await persistIfAutosave(fresh, true);
    },
    [persistIfAutosave, pushToasts]
  );

  // Mirror state for automated verification & accessibility (?autostart=1 support)
  useEffect(() => {
    document.body.dataset.state = screen === 'playing' ? 'playing' : 'title';
  }, [screen]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && screen === 'title' && !gameState) {
      void startCareerWithConfig(createRandomQuickStartConfig());
    }
  }, [gameState, screen, startCareerWithConfig]);

  // Enter / Space on title screen starts career wizard cleanly
  useEffect(() => {
    if (screen !== 'title') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setScreen('new-career');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  const handleLoadSave = async (saveId: string) => {
    const loaded = await loadCareerSlot(saveId);
    if (!loaded) {
      setImportError('Could not load save slot.');
      return;
    }
    setImportError(null);
    setGameState(loaded);
    setActivePage('home');
    setOverrideFixture(null);
    setScreen('playing');
    const trophyCount = loaded.trophies?.length || 0;
    pushToasts([
      trophyCount > 0
        ? `Resumed ${loaded.player.firstName} ${loaded.player.surname}'s career (${trophyCount} ${trophyCount === 1 ? 'trophy' : 'trophies'} in cabinet).`
        : `Resumed ${loaded.player.firstName} ${loaded.player.surname}'s career.`,
    ]);
  };

  const handleDeleteSave = async (saveId: string) => {
    await deleteCareerSlot(saveId);
    setSaveSlots(listSaveSlots());
  };

  const handleImportJson = async (raw: string) => {
    const res = importCareerJson(raw);
    if (res.error || !res.state) {
      setImportError(res.error || 'Failed to import career JSON.');
      return;
    }
    setImportError(null);
    await saveCareerSlot(res.state, `${res.state.player.firstName} ${res.state.player.surname} (Imported)`);
    setSaveSlots(listSaveSlots());
    setGameState(res.state);
    setActivePage('home');
    setScreen('playing');
    pushToasts(['Imported career save successfully.']);
  };

  const handleExportJson = () => {
    if (!gameState) return;
    const json = exportCareerJson(gameState);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rising_star_${gameState.player.surname.toLowerCase()}_${gameState.season}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToasts(['Exported career save JSON.']);
  };

  const handleAdvanceDays = async (days: number) => {
    if (!gameState) return;
    const copy: GameState = structuredClone(gameState);
    const { state: next, notifications } = advanceCalendarDays(copy, days);
    generateSponsorshipIfEligible(next);
    setGameState(next);
    pushToasts(notifications.length > 0 ? notifications : [`Advanced ${days} day${days > 1 ? 's' : ''} to ${next.currentDate}.`]);
    await persistIfAutosave(next);
  };

  const handleRunTraining = async (focus: TrainingFocus, intensity: 'Light' | 'Normal' | 'Intense') => {
    if (!gameState) return;
    const next: GameState = structuredClone(gameState);
    const club = next.clubs.find((c) => c.id === next.player.clubId);
    next.player.trainingFocus = focus;
    next.player.trainingIntensity = intensity;
    const rng = createRng(Date.now() + next.dayOfSeason);
    const res = applyTrainingSession(
      next.player,
      focus,
      intensity,
      club?.coachingQuality || 12,
      next.settings.difficulty,
      rng
    );
    next.lastTrainingDate = next.currentDate;

    // Training also advances Signature Move drill counts & XP
    const sigMsgs = evaluateSignatureMovesAfterTraining(next.player, next.signatureMoves, focus, next.currentDate);

    // Update training objective
    for (const obj of next.objectives) {
      if (!obj.completed && obj.metric === 'training_sessions') {
        obj.progress += 1;
        if (obj.progress >= obj.target) {
          obj.completed = true;
          next.player.coachTrust = Math.min(100, next.player.coachTrust + 3);
        }
      }
      if (!obj.completed && obj.metric === 'coach_trust') {
        obj.progress = Math.round(next.player.coachTrust);
        if (obj.progress >= obj.target) obj.completed = true;
      }
    }

    const fullMsg = sigMsgs.length > 0 ? `${res.feedback} · ${sigMsgs[0]}` : res.feedback;
    setTrainingFeedback(fullMsg);
    setGameState(next);
    pushToasts([fullMsg]);
    await persistIfAutosave(next);
  };

  const handleTrainingDecision = async (choice: ContextualPromptChoice, promptText: string) => {
    if (!gameState) return;
    const next: GameState = structuredClone(gameState);
    if (choice.toneOrStyle === 'Professional' || choice.toneOrStyle === 'Team-first') {
      next.player.coachTrust = Math.min(100, Number((next.player.coachTrust + 0.8).toFixed(1)));
      next.player.teamTrust = Math.min(100, Number((next.player.teamTrust + 0.6).toFixed(1)));
    } else if (choice.toneOrStyle === 'Creative') {
      evaluateSignatureMovesAfterTraining(next.player, next.signatureMoves, next.player.trainingFocus, next.currentDate);
    } else if (choice.toneOrStyle === 'Ambitious') {
      next.player.confidence = Math.min(100, next.player.confidence + 1);
    }
    next.decisionMemory = recordDecision(next.decisionMemory, {
      date: next.currentDate,
      season: next.season,
      context: 'Training',
      situation: promptText,
      choiceLabel: choice.label,
      toneOrStyle: choice.toneOrStyle,
      outcome: 'Applied to Training',
      impactSummary: choice.detail,
    });
    setTrainingFeedback(`Coach noted your approach: "${choice.label}"`);
    setGameState(next);
    pushToasts([`Training approach updated: ${choice.label}`]);
    await persistIfAutosave(next);
  };

  const handleRecordMatchDecision = (entry: Omit<DecisionMemoryEntry, 'id'>) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const nextMemory = recordDecision(prev.decisionMemory, entry);
      nextMemory.recentMatchActionIds = [...nextMemory.recentMatchActionIds, entry.choiceLabel].slice(-8);
      return { ...prev, decisionMemory: nextMemory };
    });
  };

  const handleCompleteMatch = async (summary: MatchSummary) => {
    if (!gameState) return;
    const copy: GameState = structuredClone(gameState);
    const extraMsgs: string[] = [];

    // Sync played World Cup fixture directly if applicable
    if (summary.competitionType === 'World Cup') {
      const gm = copy.worldCup.groupMatches.find((m) => m.id === summary.fixtureId);
      if (gm && !gm.played) {
        gm.played = true;
        gm.homeGoals = summary.homeGoals;
        gm.awayGoals = summary.awayGoals;
        const hTeam = copy.worldCup.teams.find((t) => t.countryId === gm.homeId);
        const aTeam = copy.worldCup.teams.find((t) => t.countryId === gm.awayId);
        if (hTeam && aTeam) {
          hTeam.played += 1;
          aTeam.played += 1;
          hTeam.gf += summary.homeGoals;
          hTeam.ga += summary.awayGoals;
          aTeam.gf += summary.awayGoals;
          aTeam.ga += summary.homeGoals;
          hTeam.gd = hTeam.gf - hTeam.ga;
          aTeam.gd = aTeam.gf - aTeam.ga;
          if (summary.homeGoals > summary.awayGoals) {
            hTeam.won += 1;
            hTeam.points += 3;
            aTeam.lost += 1;
          } else if (summary.awayGoals > summary.homeGoals) {
            aTeam.won += 1;
            aTeam.points += 3;
            hTeam.lost += 1;
          } else {
            hTeam.drawn += 1;
            aTeam.drawn += 1;
            hTeam.points += 1;
            aTeam.points += 1;
          }
        }
      }
      const km = copy.worldCup.knockoutMatches.find((m) => m.id === summary.fixtureId);
      if (km && !km.played) {
        km.played = true;
        km.homeGoals = summary.homeGoals;
        km.awayGoals = summary.awayGoals;
        km.homePens = summary.homePenalties;
        km.awayPens = summary.awayPenalties;
        km.winnerId = summary.winnerId;
      }
    }

    // Sync played Continental / Domestic Cup tie directly
    if (summary.competitionType === 'Domestic Cup' || summary.competitionType === 'Continental') {
      const clubsById = new Map(copy.clubs.map((c) => [c.id, c]));
      for (const comp of copy.competitions) {
        const round = comp.rounds[comp.currentRoundIndex];
        if (!round) continue;
        const tie = round.ties.find((t) => t.id === summary.fixtureId);
        if (tie && !tie.played) {
          tie.played = true;
          tie.homeGoals = summary.homeGoals;
          tie.awayGoals = summary.awayGoals;
          tie.winnerClubId =
            summary.winnerId || (summary.homeGoals >= summary.awayGoals ? tie.homeClubId : tie.awayClubId);
          tie.decidedBy = summary.wentToPenalties
            ? 'Penalties'
            : summary.wentToExtraTime
              ? 'Extra Time'
              : 'Regular';
          if (summary.wentToPenalties && summary.homePenalties !== undefined && summary.awayPenalties !== undefined) {
            tie.penaltyScore = `${summary.homePenalties}-${summary.awayPenalties}`;
          }
          // Check if the rest of the round is complete; advance draw if so
          if (round.ties.every((t) => t.played)) {
            advanceCupRound(comp, clubsById, copy.aiPlayers, copy.player.clubId, copy.currentDate, Date.now(), false);
            if (comp.winnerClubId === copy.player.clubId) {
              const userClub = clubsById.get(copy.player.clubId);
              const tMsg = awardTrophyToUser(copy, {
                name: comp.name,
                competitionType: comp.type === 'Continental' ? 'Continental' : 'Domestic Cup',
                season: copy.season,
                seasonLabel: `${copy.season}/${copy.season + 1}`,
                date: copy.currentDate,
                clubOrNation: userClub?.name || 'Your Club',
                wonByUser: true,
              });
              if (tMsg) extraMsgs.push(tMsg);
            }
          }
          break;
        }
      }
    }

    // Sync played International tournament fixture (Nations League, EURO, Copa, AFCON, etc.)
    if (summary.competitionType === 'International') {
      for (const t of copy.internationalTournaments || []) {
        const gm = t.groupMatches.find((m) => m.id === summary.fixtureId);
        if (gm && !gm.played) {
          gm.played = true;
          gm.homeGoals = summary.homeGoals;
          gm.awayGoals = summary.awayGoals;
          const hTeam = t.teams.find((tm) => tm.countryId === gm.homeId);
          const aTeam = t.teams.find((tm) => tm.countryId === gm.awayId);
          if (hTeam && aTeam) {
            hTeam.played += 1;
            aTeam.played += 1;
            hTeam.gf += summary.homeGoals;
            hTeam.ga += summary.awayGoals;
            aTeam.gf += summary.awayGoals;
            aTeam.ga += summary.homeGoals;
            hTeam.gd = hTeam.gf - hTeam.ga;
            aTeam.gd = aTeam.gf - aTeam.ga;
            if (summary.homeGoals > summary.awayGoals) {
              hTeam.won += 1;
              hTeam.points += 3;
              aTeam.lost += 1;
            } else if (summary.awayGoals > summary.homeGoals) {
              aTeam.won += 1;
              aTeam.points += 3;
              hTeam.lost += 1;
            } else {
              hTeam.drawn += 1;
              aTeam.drawn += 1;
              hTeam.points += 1;
              aTeam.points += 1;
            }
          }
          break;
        }
        const km = t.knockoutMatches.find((m) => m.id === summary.fixtureId);
        if (km && !km.played) {
          km.played = true;
          km.homeGoals = summary.homeGoals;
          km.awayGoals = summary.awayGoals;
          km.homePens = summary.homePenalties;
          km.awayPens = summary.awayPenalties;
          km.wentToExtraTime = summary.wentToExtraTime;
          km.winnerId = summary.winnerId;
          if (km.stage === 'Final' && km.winnerId) {
            t.phase = 'Completed';
            t.championId = km.winnerId;
            t.championName = km.winnerId === km.homeId ? km.homeName : km.awayName;
            t.runnerUpName = km.winnerId === km.homeId ? km.awayName : km.homeName;
            const userNat = copy.countries.find((c) => c.name === copy.player.nationality);
            if (userNat && t.championId === userNat.id) {
              const tMsg = awardTrophyToUser(copy, {
                name: t.name,
                competitionType: 'International',
                season: t.year,
                seasonLabel: t.editionLabel,
                date: copy.currentDate,
                clubOrNation: userNat.name,
                wonByUser: true,
              });
              if (tMsg) extraMsgs.push(tMsg);
            }
          }
          break;
        }
      }
    }

    const { state: next, milestoneMsgs } = processMatchCompletion(copy, summary);
    generateSponsorshipIfEligible(next);
    setOverrideFixture(null);
    setGameState(next);

    const pendingInt = next.interviews.find((i) => i.status === 'Pending');
    if (pendingInt) {
      setActiveInterviewId(pendingInt.id);
    }

    setActivePage(pendingInt ? 'media' : 'home');
    const allMsgs = [...extraMsgs, ...milestoneMsgs];
    pushToasts(
      allMsgs.length > 0
        ? allMsgs
        : [`Full Time: ${summary.homeName} ${summary.homeGoals} - ${summary.awayGoals} ${summary.awayName}`]
    );
    await persistIfAutosave(next);
  };

  const handleAcceptInterviewShortcut = (id: string) => {
    setActiveInterviewId(id);
    setActivePage('media');
  };

  const handleDeclineInterview = async (id: string) => {
    if (!gameState) return;
    const next: GameState = structuredClone(gameState);
    const inv = next.interviews.find((i) => i.id === id);
    if (!inv) return;
    const msg = declineInterview(next.player, inv);
    setGameState(next);
    pushToasts([msg]);
    await persistIfAutosave(next);
  };

  const handleSubmitInterview = async (
    interviewId: string,
    answers: { questionId: string; optionId?: string; customText?: string }[]
  ) => {
    if (!gameState) return;
    const next: GameState = structuredClone(gameState);
    const inv = next.interviews.find((i) => i.id === interviewId);
    if (!inv) return;
    const { newsItems, consequences } = applyInterviewResponses(next.player, inv, answers, next.currentDate);
    next.news.unshift(...newsItems);

    const firstAns = answers[0];
    const firstQ = inv.questions[0];
    const pickedOpt = firstAns?.optionId ? firstQ?.options.find((o) => o.id === firstAns.optionId) : undefined;
    next.decisionMemory = recordDecision(next.decisionMemory, {
      date: next.currentDate,
      season: next.season,
      context: 'Media',
      situation: `${inv.type} (${inv.outlet}): ${firstQ?.question || inv.triggerReason}`,
      choiceLabel: pickedOpt?.text || firstAns?.customText || 'Completed Interview',
      toneOrStyle:
        pickedOpt?.tone === 'Team-oriented'
          ? 'Team-first'
          : pickedOpt?.tone === 'Ambitious' || pickedOpt?.tone === 'Confident'
            ? 'Ambitious'
            : 'Professional',
      outcome: 'Published in Press',
      impactSummary: consequences.join(', ') || 'Media appearance recorded',
    });

    setGameState(next);
    setActiveInterviewId(null);
    pushToasts(
      consequences.length > 0
        ? [`Interview completed: ${consequences.join(' · ')}`]
        : ['Interview completed.']
    );
    await persistIfAutosave(next);
  };

  const handleManagerTalk = async (
    topic: string,
    label?: string,
    toneOrStyle: DecisionMemoryEntry['toneOrStyle'] = 'Professional'
  ) => {
    if (!gameState) return;
    const next: GameState = structuredClone(gameState);
    const club = next.clubs.find((c) => c.id === next.player.clubId)!;
    let feedback = '';
    if (topic === 'Playing Time') {
      if (next.player.coachTrust >= 60) {
        next.player.coachTrust = Math.min(100, next.player.coachTrust + 1.5);
        feedback = `${club.manager.name}: "Keep performing like this and your minutes will keep growing."`;
      } else {
        feedback = `${club.manager.name}: "Stay sharp in training and take your chances off the bench."`;
      }
    } else if (topic === 'Training') {
      next.player.coachTrust = Math.min(100, next.player.coachTrust + 1.2);
      next.player.morale = Math.min(100, next.player.morale + 2);
      feedback = `${club.manager.name} appreciated your eagerness for extra tactical feedback (+1.2 Coach Trust).`;
    } else if (topic === 'Tactical Role') {
      next.player.experience.tactical = Math.min(100, next.player.experience.tactical + 1.5);
      feedback = `${club.manager.name} clarified your duties in the ${club.manager.formation} shape.`;
    } else if (topic === 'Criticism') {
      next.player.coachTrust = Math.min(100, next.player.coachTrust + 1.0);
      next.player.confidence = Math.min(100, next.player.confidence + 2);
      feedback = `${club.manager.name} backed your accountability and work ethic.`;
    } else {
      feedback =
        next.player.squadTier === 'First Team'
          ? `${club.manager.name}: "You are part of my first-team plans right now."`
          : `${club.manager.name}: "We will evaluate suitable loan clubs during the next transfer window."`;
    }

    next.decisionMemory = recordDecision(next.decisionMemory, {
      date: next.currentDate,
      season: next.season,
      context: 'Manager',
      situation: `Conversation with ${club.manager.name} (${topic})`,
      choiceLabel: label || topic,
      toneOrStyle,
      outcome: 'Manager Responded',
      impactSummary: feedback,
    });

    setGameState(next);
    pushToasts([feedback]);
    await persistIfAutosave(next);
  };

  const handleTeammateInteract = async (
    playerId: string,
    action: 'Befriend' | 'Tactics' | 'Encourage'
  ) => {
    if (!gameState) return;
    const next: GameState = structuredClone(gameState);
    const mate = next.aiPlayers.find((a) => a.id === playerId);
    if (!mate) return;
    if (!mate.relationship) {
      mate.relationship = { friendship: 50, respect: 50, chemistry: 50, partnership: 45 };
    }
    if (action === 'Befriend') {
      mate.relationship.friendship = Math.min(100, mate.relationship.friendship + 5);
      next.player.morale = Math.min(100, next.player.morale + 1);
    } else {
      mate.relationship.chemistry = Math.min(100, mate.relationship.chemistry + 5);
      mate.relationship.partnership = Math.min(100, mate.relationship.partnership + 4);
    }
    next.player.teamTrust = Math.min(100, Number((next.player.teamTrust + 0.8).toFixed(1)));
    next.decisionMemory = recordDecision(next.decisionMemory, {
      date: next.currentDate,
      season: next.season,
      context: 'Teammate',
      situation: `Squad chemistry interaction with ${mate.name} (${mate.position})`,
      choiceLabel: action === 'Befriend' ? `Connect socially with ${mate.name}` : `Sync tactical understanding with ${mate.name}`,
      toneOrStyle: 'Team-first',
      outcome: 'Chemistry Strengthened',
      impactSummary: `Team Trust +0.8, ${mate.name} chemistry improved`,
    });
    setGameState(next);
    pushToasts([`Built stronger ${action === 'Befriend' ? 'camaraderie' : 'on-pitch chemistry'} with ${mate.name}.`]);
    await persistIfAutosave(next);
  };

  const handleRequestMove = async (kind: 'Transfer' | 'Loan') => {
    if (!gameState) return;
    const next: GameState = structuredClone(gameState);
    const p = next.player;
    const candidates = next.clubs.filter(
      (c) =>
        c.id !== p.clubId &&
        Math.abs(c.reputation - (p.ovr + 4)) <= 15 &&
        !next.leagues.find((l) => l.id === c.leagueId)?.isYouth
    );
    if (candidates.length === 0) {
      pushToasts(['Your agent found no immediate suitors matching your profile right now.']);
      return;
    }
    const rng = createRng(Date.now());
    const suitor = pick(candidates, rng);
    const league = next.leagues.find((l) => l.id === suitor.leagueId);
    const country = next.countries.find((c) => c.id === suitor.countryId);
    next.transferOffers.unshift({
      id: `off_req_${Date.now()}`,
      clubId: suitor.id,
      clubName: suitor.name,
      leagueName: league?.name || 'Domestic League',
      countryFlag: country?.flag || '⚽',
      type: kind,
      fee: kind === 'Loan' ? 0 : Math.max(300000, p.marketValue),
      weeklyWage: Math.max(p.contract.weeklyWage + 350, Math.round(p.ovr * 70)),
      contractYears: kind === 'Loan' ? 1 : 4,
      promisedRole: p.ovr >= suitor.reputation - 5 ? 'First-Team Regular' : 'Rotation Player',
      releaseClause: Math.max(2500000, p.marketValue * 2.4),
      expiresDate: next.currentDate,
      status: 'Pending',
    });
    setGameState(next);
    pushToasts([`Agent secured a ${kind.toLowerCase()} offer from ${suitor.name}!`]);
    await persistIfAutosave(next);
  };

  if (screen === 'title') {
    return (
      <TitleScreen
        saveSlots={saveSlots}
        onStartNewCareer={() => setScreen('new-career')}
        onQuickStart={() => void startCareerWithConfig(createRandomQuickStartConfig())}
        onLoadSave={(id) => void handleLoadSave(id)}
        onDeleteSave={(id) => void handleDeleteSave(id)}
        onImportJson={(raw) => void handleImportJson(raw)}
        importError={importError}
      />
    );
  }

  if (screen === 'new-career' || !gameState) {
    return (
      <NewCareerWizard
        onCancel={() => setScreen('title')}
        onConfirm={(cfg) => void startCareerWithConfig(cfg)}
      />
    );
  }

  const userCountry = gameState.countries.find((c) => c.name === gameState.player.nationality);

  return (
    <SidebarLayout
      state={gameState}
      activePage={activePage}
      onNavigate={(page) => {
        if (page !== 'matchday') setOverrideFixture(null);
        if ((page === 'career-history' || page === 'my-player') && gameState) {
          const copy: GameState = structuredClone(gameState);
          const added = reconcileTrophiesFromState(copy);
          if (added.length > 0) {
            setGameState(copy);
            void persistIfAutosave(copy, true);
          }
        }
        setActivePage(page);
      }}
      onAdvanceDays={(d) => void handleAdvanceDays(d)}
      onPlayNextMatch={() => {
        setOverrideFixture(null);
        setActivePage('matchday');
      }}
      toastMessages={toastMessages}
    >
      {activePage === 'home' && (
        <HomeDashboard
          state={gameState}
          onNavigate={setActivePage}
          onPlayMatch={() => {
            setOverrideFixture(null);
            setActivePage('matchday');
          }}
          onAcceptInterview={handleAcceptInterviewShortcut}
          onDeclineInterview={(id) => void handleDeclineInterview(id)}
        />
      )}

      {activePage === 'my-player' && <MyPlayerView state={gameState} />}

      {activePage === 'career-status' && <CareerStatusView state={gameState} />}

      {activePage === 'signature-profile' && <SignatureProfileView state={gameState} />}

      {activePage === 'training' && (
        <TrainingView
          state={gameState}
          lastFeedback={trainingFeedback}
          onRunTraining={(focus, intensity) => void handleRunTraining(focus, intensity)}
          onTrainingDecision={(ch, promptText) => void handleTrainingDecision(ch, promptText)}
          onRestDay={() => void handleAdvanceDays(1)}
        />
      )}

      {activePage === 'matchday' && (
        <MatchdayView
          state={gameState}
          overrideFixture={overrideFixture}
          onChangeMode={(mode) => setGameState((prev) => (prev ? updateMatchModeSetting(prev, mode) : prev))}
          onChangeSpeed={(speed) => setGameState((prev) => (prev ? updateMatchSpeedSetting(prev, speed) : prev))}
          onChangeFrequency={(fq) => setGameState((prev) => (prev ? updateKeyMomentFrequencySetting(prev, fq) : prev))}
          onRecordMatchDecision={handleRecordMatchDecision}
          onCompleteMatch={(summary) => void handleCompleteMatch(summary)}
        />
      )}

      {activePage === 'club' && <ClubView state={gameState} />}

      {activePage === 'squad' && <SquadView state={gameState} />}

      {activePage === 'transfers' && (
        <TransfersView
          state={gameState}
          onAcceptOffer={(id) => {
            const copy: GameState = structuredClone(gameState);
            const off = copy.transferOffers.find((o) => o.id === id);
            const msg = acceptTransferOffer(copy, id);
            if (off) {
              copy.decisionMemory = recordDecision(copy.decisionMemory, {
                date: copy.currentDate,
                season: copy.season,
                context: 'Transfer',
                situation: `${off.type} offer from ${off.clubName} (${off.leagueName})`,
                choiceLabel: `Accepted ${off.type} offer from ${off.clubName}`,
                toneOrStyle: 'Ambitious',
                outcome: 'Deal Signed',
                impactSummary: msg,
              });
            }
            setGameState(copy);
            pushToasts([msg]);
            void persistIfAutosave(copy);
          }}
          onRejectOffer={(id) => {
            const copy: GameState = structuredClone(gameState);
            const off = copy.transferOffers.find((o) => o.id === id);
            if (off) {
              off.status = 'Rejected';
              copy.decisionMemory = recordDecision(copy.decisionMemory, {
                date: copy.currentDate,
                season: copy.season,
                context: 'Transfer',
                situation: `${off.type} offer from ${off.clubName} (${off.leagueName})`,
                choiceLabel: `Declined ${off.type} offer from ${off.clubName}`,
                toneOrStyle: 'Professional',
                outcome: 'Remained at Current Club',
                impactSummary: 'Showed commitment to current club project',
              });
            }
            setGameState(copy);
            pushToasts(['Offer declined.']);
            void persistIfAutosave(copy);
          }}
          onRequestMove={(kind) => void handleRequestMove(kind)}
          onSignSponsor={(id) => {
            const copy: GameState = structuredClone(gameState);
            const sp = copy.sponsorships.find((s) => s.id === id);
            if (sp) {
              sp.active = true;
              copy.player.reputation.media = Math.min(100, copy.player.reputation.media + sp.reputationGain);
              setGameState(copy);
              pushToasts([`Signed sponsorship deal with ${sp.brand}!`]);
              void persistIfAutosave(copy);
            }
          }}
        />
      )}

      {activePage === 'competitions' && (
        <CompetitionsView
          state={gameState}
          onPlayCupMatch={(fix) => {
            setOverrideFixture(fix);
            setActivePage('matchday');
          }}
          onSimulateCupRound={(compId) => {
            const copy: GameState = structuredClone(gameState);
            const comp = copy.competitions.find((c) => c.id === compId);
            if (!comp) return;
            const gate = canSimulateCupRound(comp, copy.currentDate);
            if (!gate.allowed) {
              pushToasts([`Cannot simulate ${comp.name} yet — round unlocks on ${gate.unlockDate}.`]);
              return;
            }
            const clubsById = new Map(copy.clubs.map((c) => [c.id, c]));
            const roundName = comp.rounds[comp.currentRoundIndex]?.name || 'Round';
            const champMsg = advanceCupRound(
              comp,
              clubsById,
              copy.aiPlayers,
              copy.player.clubId,
              copy.currentDate,
              Date.now(),
              true
            );
            const userClub = clubsById.get(copy.player.clubId);
            let trophyMsg: string | null = null;
            if (comp.winnerClubId === copy.player.clubId) {
              trophyMsg = awardTrophyToUser(copy, {
                name: comp.name,
                competitionType: comp.type === 'Continental' ? 'Continental' : 'Domestic Cup',
                season: copy.season,
                seasonLabel: `${copy.season}/${copy.season + 1}`,
                date: copy.currentDate,
                clubOrNation: userClub?.name || 'Your Club',
                wonByUser: true,
              });
            }
            if (userClub) {
              const activeIntlCountryId =
                copy.player.nationalTeamStatus.currentLevel === 'Senior'
                  ? copy.countries.find((c) => c.name === copy.player.nationality)?.id
                  : undefined;
              copy.upcomingFixtures = buildUserUpcomingFixtures(
                copy.leagues,
                userClub,
                copy.player.squadTier,
                copy.clubs,
                copy.currentDate,
                copy.competitions,
                copy.internationalTournaments,
                activeIntlCountryId,
                copy.worldCup
              );
            }
            setGameState(copy);
            pushToasts([trophyMsg || champMsg || `${comp.name}: ${roundName} simulated!`]);
            void persistIfAutosave(copy);
          }}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'world-rankings' && <WorldRankingsView state={gameState} />}

      {activePage === 'national-team' && (
        <NationalTeamView
          state={gameState}
          onPlayInternationalMatch={(fix) => {
            if (fix.date && fix.date > gameState.currentDate) {
              pushToasts([`Locked until ${fix.date} — advance the calendar to unlock this international fixture.`]);
              return;
            }
            if (
              gameState.player.nationalTeamStatus.currentLevel !== 'Senior' &&
              gameState.internationalTournaments.some((t) => t.id === fix.competitionId)
            ) {
              const copy: GameState = structuredClone(gameState);
              copy.player.nationalTeamStatus.calledUp = true;
              copy.player.nationalTeamStatus.currentLevel = 'Senior';
              setGameState(copy);
              void persistIfAutosave(copy);
              pushToasts([`Called up to ${userCountry?.name || copy.player.nationality} Senior Squad for ${fix.competitionName}!`]);
            }
            setOverrideFixture(fix);
            setActivePage('matchday');
          }}
          onSimulateIntlGroup={(tournamentId) => {
            const copy: GameState = structuredClone(gameState);
            const idx = copy.internationalTournaments.findIndex((t) => t.id === tournamentId);
            if (idx < 0) return;
            const gate = canSimulateIntlTournamentStage(copy.internationalTournaments[idx], copy.currentDate);
            if (!gate.allowed) {
              pushToasts([`Cannot simulate yet — group stage unlocks on ${gate.unlockDate}.`]);
              return;
            }
            const updated = simulateIntlTournamentGroupStage(
              copy.internationalTournaments[idx],
              Date.now(),
              userCountry?.id,
              `${copy.player.firstName} ${copy.player.surname}`
            );
            copy.internationalTournaments[idx] = updated;
            setGameState(copy);
            pushToasts([`${updated.name} ${updated.editionLabel}: Group Stage complete — Knockout bracket set!`]);
            void persistIfAutosave(copy);
          }}
          onAdvanceIntlKnockout={(tournamentId) => {
            const copy: GameState = structuredClone(gameState);
            const idx = copy.internationalTournaments.findIndex((t) => t.id === tournamentId);
            if (idx < 0) return;
            const gate = canSimulateIntlTournamentStage(copy.internationalTournaments[idx], copy.currentDate);
            if (!gate.allowed) {
              pushToasts([`Cannot simulate yet — next knockout round unlocks on ${gate.unlockDate}.`]);
              return;
            }
            const updated = advanceIntlTournamentKnockoutRound(
              copy.internationalTournaments[idx],
              Date.now(),
              userCountry?.id,
              `${copy.player.firstName} ${copy.player.surname}`
            );
            copy.internationalTournaments[idx] = updated;
            let trophyMsg: string | null = null;
            if (updated.championId && userCountry && updated.championId === userCountry.id) {
              trophyMsg = awardTrophyToUser(copy, {
                name: `${updated.name}`,
                competitionType: 'International',
                season: updated.year,
                seasonLabel: updated.editionLabel,
                date: copy.currentDate,
                clubOrNation: userCountry.name,
                wonByUser: true,
              });
            }
            setGameState(copy);
            pushToasts([
              trophyMsg ||
                (updated.championName
                  ? `${updated.championName} crowned ${updated.name} ${updated.editionLabel} Champions!`
                  : `${updated.name}: Knockout round simulated!`),
            ]);
            void persistIfAutosave(copy);
          }}
          onAdvanceNextIntlEdition={(tournamentId) => {
            const copy: GameState = structuredClone(gameState);
            const idx = copy.internationalTournaments.findIndex((t) => t.id === tournamentId);
            if (idx < 0) return;
            const updated = advanceToNextIntlEdition(
              copy.internationalTournaments[idx],
              copy.countries,
              Date.now()
            );
            copy.internationalTournaments[idx] = updated;
            setGameState(copy);
            pushToasts([`${updated.name} ${updated.editionLabel} is ready — host: ${updated.hostCountry}!`]);
            void persistIfAutosave(copy);
          }}
        />
      )}

      {activePage === 'world-cup' && (
        <WorldCupView
          key={gameState.worldCup.year}
          state={gameState}
          onSimulateGroupStage={() => {
            const copy: GameState = structuredClone(gameState);
            const gate = canSimulateWorldCupStage(copy.worldCup, copy.currentDate);
            if (!gate.allowed) {
              pushToasts([`Cannot simulate yet — World Cup group stage unlocks on ${gate.unlockDate}.`]);
              return;
            }
            copy.worldCup = simulateWorldCupGroupStage(
              copy.worldCup,
              Date.now(),
              userCountry?.id,
              `${copy.player.firstName} ${copy.player.surname}`
            );
            const roundLabel = copy.worldCup.format === '32-Team' ? 'Round of 16' : 'Round of 32';
            setGameState(copy);
            pushToasts([`World Cup Group Stage complete — ${roundLabel} bracket is set!`]);
            void persistIfAutosave(copy);
          }}
          onAdvanceKnockout={() => {
            const copy: GameState = structuredClone(gameState);
            const gate = canSimulateWorldCupStage(copy.worldCup, copy.currentDate);
            if (!gate.allowed) {
              pushToasts([`Cannot simulate yet — next World Cup knockout round unlocks on ${gate.unlockDate}.`]);
              return;
            }
            copy.worldCup = advanceWorldCupKnockoutRound(
              copy.worldCup,
              Date.now(),
              userCountry?.id,
              `${copy.player.firstName} ${copy.player.surname}`
            );
            let trophyMsg: string | null = null;
            if (copy.worldCup.championId && userCountry && copy.worldCup.championId === userCountry.id) {
              trophyMsg = awardTrophyToUser(copy, {
                name: `FIFA World Cup ${copy.worldCup.year}`,
                competitionType: 'World Cup',
                season: copy.worldCup.year,
                seasonLabel: String(copy.worldCup.year),
                date: copy.currentDate,
                clubOrNation: userCountry.name,
                wonByUser: true,
              });
            }
            const userFullName = `${copy.player.firstName} ${copy.player.surname}`.trim().toLowerCase();
            if (
              copy.worldCup.phase === 'Completed' &&
              copy.worldCup.awards?.goldenBoot &&
              copy.worldCup.awards.goldenBoot.toLowerCase().includes(userFullName)
            ) {
              const wcBootMsg = awardTrophyToUser(copy, {
                name: `FIFA World Cup ${copy.worldCup.year} Golden Boot`,
                competitionType: 'Award',
                season: copy.worldCup.year,
                seasonLabel: String(copy.worldCup.year),
                date: copy.currentDate,
                clubOrNation: userCountry?.name || copy.player.nationality,
                wonByUser: true,
              });
              if (wcBootMsg && !trophyMsg) trophyMsg = wcBootMsg;
            }
            setGameState(copy);
            pushToasts([
              trophyMsg ||
                (copy.worldCup.championName
                  ? `${copy.worldCup.championName} crowned FIFA World Cup ${copy.worldCup.year} Champions!`
                  : 'Knockout round simulated!'),
            ]);
            void persistIfAutosave(copy);
          }}
          onAdvanceNextEdition={() => {
            const copy: GameState = structuredClone(gameState);
            if (copy.worldCup.championName) {
              copy.worldCupHistory.unshift({
                year: copy.worldCup.year,
                champion: copy.worldCup.championName,
                runnerUp: getWorldCupRunnerUpName(copy.worldCup),
                goldenBoot: copy.worldCup.awards?.goldenBoot || 'TBD',
                goldenBall: copy.worldCup.awards?.goldenBall || 'TBD',
              });
            }
            const nextYear = copy.worldCup.year + 4;
            copy.worldCup = createInitialWorldCup(copy.countries, nextYear, copy.settings.worldCupFormat);
            setGameState(copy);
            pushToasts([`FIFA World Cup ${nextYear} (${copy.worldCup.hostCountry}) draw is live!`]);
            void persistIfAutosave(copy);
          }}
          onPlayWorldCupMatch={(fix) => {
            if (fix.date && fix.date > gameState.currentDate) {
              pushToasts([`Locked until ${fix.date} — advance the calendar to unlock this World Cup fixture.`]);
              return;
            }
            setOverrideFixture(fix);
            setActivePage('matchday');
          }}
        />
      )}

      {activePage === 'world-football' && <WorldFootballView state={gameState} />}

      {activePage === 'tasks' && <TasksView state={gameState} />}

      {activePage === 'relationships' && (
        <RelationshipsView
          state={gameState}
          onManagerTalk={(topic, label, tone) => void handleManagerTalk(topic, label, tone)}
          onTeammateInteract={(id, act) => void handleTeammateInteract(id, act)}
        />
      )}

      {activePage === 'media' && (
        <MediaView
          state={gameState}
          activeInterviewId={activeInterviewId}
          onSelectInterview={setActiveInterviewId}
          onSubmitInterview={(id, ans) => void handleSubmitInterview(id, ans)}
          onDeclineInterview={(id) => void handleDeclineInterview(id)}
        />
      )}

      {activePage === 'decision-history' && <DecisionHistoryView state={gameState} />}

      {activePage === 'statistics' && <StatisticsView state={gameState} />}

      {activePage === 'news' && <NewsView state={gameState} />}

      {activePage === 'career-history' && (
        <CareerHistoryView
          state={gameState}
          onSyncTrophies={() => {
            const copy: GameState = structuredClone(gameState);
            const added = reconcileTrophiesFromState(copy);
            setGameState(copy);
            void persistIfAutosave(copy, true);
            pushToasts([
              added.length > 0
                ? `Synced ${added.length} missing ${added.length === 1 ? 'honor' : 'honors'}: ${added.join(', ')}.`
                : `Trophy & Golden Boot cabinet is up to date (${copy.trophies?.length || 0} total).`,
            ]);
          }}
        />
      )}

      {activePage === 'settings' && (
        <SettingsView
          state={gameState}
          saveSlots={saveSlots}
          onUpdateSettings={(patch: {
            difficulty?: DifficultyLevel;
            matchMode?: MatchPlayMode;
            simSpeed?: MatchSpeed;
            keyMomentFrequency?: KeyMomentFrequency;
            autosave?: boolean;
          }) => {
            setGameState((prev) => (prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev));
          }}
          onManualSave={(slotName) => {
            void saveCareerSlot(gameState, slotName).then(() => {
              setSaveSlots(listSaveSlots());
              pushToasts([`Saved career to "${slotName}".`]);
            });
          }}
          onLoadSave={(id) => void handleLoadSave(id)}
          onDeleteSave={(id) => void handleDeleteSave(id)}
          onExportJson={handleExportJson}
          onImportJson={(raw) => void handleImportJson(raw)}
          onExitToTitle={() => setScreen('title')}
        />
      )}
    </SidebarLayout>
  );
}

export default App;
