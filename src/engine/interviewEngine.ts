import {
  DecisionMemoryState,
  InterviewInvitation,
  InterviewOption,
  InterviewQuestion,
  InterviewType,
  MatchSummary,
  NewsItem,
  UserPlayer,
} from '../types/game';
import { createRng, pick } from '../data/worldDatabase';

const OUTLETS = [
  { outlet: 'Matchday Live Network', journalist: 'Elena Rostova' },
  { outlet: 'Global Football Post', journalist: 'Marcus Vance' },
  { outlet: 'Continental Sports TV', journalist: 'Mateo Alvarez' },
  { outlet: 'Club Official Media', journalist: 'Hannah Davies' },
  { outlet: 'International Press Wire', journalist: 'Julien Moreau' },
];

export interface InterviewContextFlags {
  isFirstTeamDebut?: boolean;
  isFirstProGoal?: boolean;
  isIntlDebut?: boolean;
  isTrophyWin?: boolean;
  hasTransferRumor?: boolean;
  decisionMemory?: DecisionMemoryState;
}

interface QuestionTemplate {
  id: string;
  topic: string;
  condition: (m: MatchSummary, uGoals: number, uAssists: number, uRating: number, flags: InterviewContextFlags) => boolean;
  question: (m: MatchSummary, opponent: string, uGoals: number) => string;
  options: (player: UserPlayer, m: MatchSummary, opponent: string) => InterviewOption[];
}

const QUESTION_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'q_debut',
    topic: 'Debut',
    condition: (_m, _g, _a, _r, flags) => Boolean(flags.isFirstTeamDebut || flags.isIntlDebut),
    question: (_m, opponent) => `You made a landmark debut against ${opponent} today. What does this moment mean to you and your family?`,
    options: (player) => [
      {
        id: 'opt_humble',
        tone: 'Humble',
        text: "I'm truly grateful to the manager and my coaches for trusting me. This is just the beginning of the hard work.",
        effects: { mediaRep: 4, supporters: 5, managerTrust: 3, confidence: 3 },
        newsSummary: `${player.firstName} ${player.surname} stays grounded and credits coaching staff after milestone debut.`,
      },
      {
        id: 'opt_team',
        tone: 'Team-oriented',
        text: 'The senior players talked me through every minute out there. Sharing that pitch with this squad made it special.',
        effects: { mediaRep: 3, teamTrust: 5, supporters: 3 },
        newsSummary: `${player.firstName} ${player.surname} praises teammates for helping settle into debut match.`,
      },
      {
        id: 'opt_confident',
        tone: 'Confident',
        text: "I've been preparing for this stage every single day in training, and I felt ready the moment I stepped onto the grass.",
        effects: { mediaRep: 4, confidence: 5, mediaAttention: 4 },
        newsSummary: `Self-assured ${player.firstName} ${player.surname} declares readiness for the big stage following debut.`,
      },
      {
        id: 'opt_ambitious',
        tone: 'Ambitious',
        text: "It's a dream come true, but I don't want to just make appearances—I want to earn a regular starting shirt.",
        effects: { mediaRep: 3, managerTrust: 2, confidence: 4, mediaAttention: 3 },
        newsSummary: `${player.firstName} ${player.surname} targets regular starting role immediately after debut appearance.`,
      },
    ],
  },
  {
    id: 'q_scored',
    topic: 'Goal',
    condition: (_m, g) => g >= 1,
    question: (_m, _opp, g) =>
      g >= 3
        ? 'A sensational hat-trick today! How do you put a performance like that into words?'
        : g === 2
          ? 'Two decisive goals from you today. How does it feel to make that kind of impact?'
          : 'You found the net today. How does it feel to get on the scoresheet?',
    options: (player) => [
      {
        id: 'opt_team',
        tone: 'Team-oriented',
        text: "I couldn't have scored without the movement and final pass from my teammates—this result belongs to the whole dressing room.",
        effects: { teamTrust: 5, supporters: 4, mediaRep: 3 },
        newsSummary: `${player.firstName} ${player.surname} dedicates strike to teammates after clinical display.`,
      },
      {
        id: 'opt_pro',
        tone: 'Professional',
        text: "It's a movement we've drilled repeatedly on the training pitch, so it's satisfying to see that work pay off in a competitive game.",
        effects: { managerTrust: 3, mediaRep: 3, confidence: 2 },
        newsSummary: `${player.firstName} ${player.surname} highlights training-ground preparation behind clinical finish.`,
      },
      {
        id: 'opt_confident',
        tone: 'Confident',
        text: 'Once the ball sat up inside the area, I knew exactly where the keeper was going and backed my strike.',
        effects: { confidence: 5, mediaRep: 3, mediaAttention: 4 },
        newsSummary: `Confident ${player.firstName} ${player.surname} speaks candidly about clinical finishing instincts.`,
      },
      {
        id: 'opt_humble',
        tone: 'Humble',
        text: 'Scoring always feels great, though there are still parts of my link-up play I want to sharpen before next weekend.',
        effects: { supporters: 4, managerTrust: 2, mediaRep: 2 },
        newsSummary: `Modest ${player.firstName} ${player.surname} seeks further improvement despite getting on the scoresheet.`,
      },
    ],
  },
  {
    id: 'q_assist',
    topic: 'Assist',
    condition: (_m, _g, a) => a >= 1,
    question: () => 'You created a key goal with your assist today. How did you spot that passing lane?',
    options: (player) => [
      {
        id: 'opt_team',
        tone: 'Team-oriented',
        text: 'When you train with these forwards every day, you learn their runs instinctively—the finish did the rest.',
        effects: { teamTrust: 5, mediaRep: 3, confidence: 2 },
        newsSummary: `${player.firstName} ${player.surname} hails attacking chemistry after providing decisive assist.`,
      },
      {
        id: 'opt_diplomatic',
        tone: 'Diplomatic',
        text: 'The manager asked us to look forward early in transition, and the space opened up right on cue.',
        effects: { managerTrust: 4, mediaRep: 2 },
        newsSummary: `${player.firstName} ${player.surname} credits tactical plan following match-turning creative pass.`,
      },
      {
        id: 'opt_ambitious',
        tone: 'Ambitious',
        text: 'I pride myself on unlocking compact defenses, and I want to keep piling up assists across the season.',
        effects: { confidence: 4, mediaAttention: 3, mediaRep: 2 },
        newsSummary: `${player.firstName} ${player.surname} sets high creative standards after incisive assist.`,
      },
    ],
  },
  {
    id: 'q_win',
    topic: 'Victory',
    condition: (m) => {
      const won = (m.winnerId === m.homeId && m.homeGoals > m.awayGoals) || (m.winnerId === m.awayId && m.awayGoals > m.homeGoals) || m.homeGoals !== m.awayGoals;
      return won;
    },
    question: (_m, opponent) => `Congratulations on picking up the victory against ${opponent}. What made the difference out there?`,
    options: (player) => [
      {
        id: 'opt_team',
        tone: 'Team-oriented',
        text: 'Our compactness without the ball and the willingness to work for each other over 90 minutes won us this match.',
        effects: { teamTrust: 4, managerTrust: 3, supporters: 3 },
        newsSummary: `${player.firstName} ${player.surname} points to collective work rate as key to victory.`,
      },
      {
        id: 'opt_pro',
        tone: 'Professional',
        text: "Three points matter, but it's a long campaign. We recover tomorrow and focus immediately on the next fixture.",
        effects: { managerTrust: 3, mediaRep: 3 },
        newsSummary: `Composed ${player.firstName} ${player.surname} urges focus ahead of upcoming schedule.`,
      },
      {
        id: 'opt_confident',
        tone: 'Confident',
        text: 'When we impose our tempo like that, very few teams in this competition can live with us.',
        effects: { confidence: 4, supporters: 3, mediaAttention: 3 },
        newsSummary: `Upbeat ${player.firstName} ${player.surname} praises squad's dominant tempo in victory.`,
      },
    ],
  },
  {
    id: 'q_poor',
    topic: 'Difficult Match',
    condition: (_m, _g, _a, r) => r <= 5.8,
    question: () => 'It looked like a testing afternoon individually and for the group. How do you assess that performance?',
    options: (player) => [
      {
        id: 'opt_honest',
        tone: 'Honest',
        text: "I hold my hands up—I wasn't sharp enough in key moments today. I'll review the tape and put it right in training.",
        effects: { managerTrust: 3, mediaRep: 3, supporters: 2, morale: -1 },
        newsSummary: `Candid ${player.firstName} ${player.surname} accepts responsibility and vows response in training.`,
      },
      {
        id: 'opt_diplomatic',
        tone: 'Diplomatic',
        text: 'Credit to the opposition, they closed spaces well. As a squad we know we have much higher levels to reach.',
        effects: { teamTrust: 2, mediaRep: 2 },
        newsSummary: `${player.firstName} ${player.surname} acknowledges tough test and backs squad to bounce back.`,
      },
      {
        id: 'opt_defensive',
        tone: 'Confident',
        text: 'Every player has tough afternoons, and I never let one match shake my belief—or maybe the tactical setup left us exposed.',
        effects: { managerTrust: -4, mediaAttention: 5, confidence: 1, mediaRep: -2 },
        newsSummary: `Eyebrows raised as ${player.firstName} ${player.surname} hints at tactical frustration after difficult outing.`,
      },
    ],
  },
  {
    id: 'q_derby',
    topic: 'Derby',
    condition: (m) => Boolean(m.isDerby),
    question: () => 'Could you feel the intensity of this derby atmosphere before kickoff, and what does it mean to the supporters?',
    options: (player) => [
      {
        id: 'opt_supporters',
        tone: 'Humble',
        text: 'You hear the stands from the tunnel. Playing in fixtures like this for our supporters is why you start playing football at five years old.',
        effects: { supporters: 7, morale: 4, mediaRep: 3 },
        newsSummary: `${player.firstName} ${player.surname} connects with fans after passionate derby clash.`,
      },
      {
        id: 'opt_pro',
        tone: 'Professional',
        text: 'The emotion is incredible, so staying disciplined and sticking to our game plan was essential.',
        effects: { managerTrust: 3, mediaRep: 3 },
        newsSummary: `${player.firstName} ${player.surname} highlights composure under derby pressure.`,
      },
    ],
  },
  {
    id: 'q_worldcup',
    topic: 'World Cup',
    condition: (m) => m.competitionType === 'World Cup',
    question: () => 'You have just competed on the biggest stage in international football at the FIFA World Cup. What was that experience like?',
    options: (player) => [
      {
        id: 'opt_proud',
        tone: 'Humble',
        text: 'Pulling on your national shirt at a World Cup gives you goosebumps. We are fighting for everyone back home.',
        effects: { supporters: 8, mediaRep: 5, confidence: 4, morale: 5 },
        newsSummary: `${player.firstName} ${player.surname} reflects on emotional pride of representing nation at the World Cup.`,
      },
      {
        id: 'opt_ambitious',
        tone: 'Ambitious',
        text: 'We did not travel here just to enjoy the occasion—this squad believes we can go deep into the knockout rounds.',
        effects: { confidence: 6, teamTrust: 3, mediaAttention: 6, mediaRep: 4 },
        newsSummary: `World Cup star ${player.firstName} ${player.surname} outlines bold tournament ambitions.`,
      },
    ],
  },
  {
    id: 'q_transfer',
    topic: 'Future',
    condition: (_m, _g, _a, _r, flags) => Boolean(flags.hasTransferRumor),
    question: () => 'There has been growing media speculation about interest from other clubs. Are you settled where you are?',
    options: (player) => [
      {
        id: 'opt_loyal',
        tone: 'Diplomatic',
        text: "I'm completely focused on giving everything for this badge and helping the manager win matches right now.",
        effects: { managerTrust: 4, supporters: 5, teamTrust: 2 },
        newsSummary: `${player.firstName} ${player.surname} reaffirms commitment to current club amid transfer links.`,
      },
      {
        id: 'opt_ambitious',
        tone: 'Ambitious',
        text: "Flattering links show you're doing something right on the pitch, though my agent handles anything outside football.",
        effects: { mediaAttention: 5, confidence: 2, supporters: -2 },
        newsSummary: `${player.firstName} ${player.surname} keeps door slightly ajar while fielding questions on club future.`,
      },
    ],
  },
  {
    id: 'q_style_reputation',
    topic: 'Playing Style',
    condition: (_m, _g, _a, r, flags) =>
      r >= 7.3 &&
      Boolean(flags.decisionMemory && (flags.decisionMemory.tendencies.riskAppetite >= 62 || flags.decisionMemory.tendencies.creativity >= 62 || flags.decisionMemory.tendencies.reliability >= 66)),
    question: () => 'Pundits have started talking about your distinctive style on the pitch. How conscious are you of balancing flair with discipline?',
    options: (player) => [
      {
        id: 'opt_team',
        tone: 'Team-oriented',
        text: 'Every decision comes down to what helps the team win that possession—sometimes that means simplicity, sometimes risk.',
        effects: { teamTrust: 4, managerTrust: 3, mediaRep: 3 },
        newsSummary: `${player.firstName} ${player.surname} stresses tactical balance between flair and team structure.`,
      },
      {
        id: 'opt_confident',
        tone: 'Confident',
        text: 'Football is about courage in big moments. If an incisive pass or signature move is on, I will back myself to execute it.',
        effects: { confidence: 4, supporters: 4, mediaAttention: 4 },
        newsSummary: `Bold ${player.firstName} ${player.surname} vows never to shy away from decisive expression on the ball.`,
      },
      {
        id: 'opt_pro',
        tone: 'Professional',
        text: 'The coaching staff sets clear parameters for when to accelerate play and when to keep control. I respect that structure.',
        effects: { managerTrust: 4, mediaRep: 3 },
        newsSummary: `${player.firstName} ${player.surname} credits coaching framework for guiding on-pitch decision making.`,
      },
    ],
  },
];

export function evaluatePostMatchInterview(
  player: UserPlayer,
  summary: MatchSummary,
  flags: InterviewContextFlags,
  askedQuestionIds: string[],
  seed: number
): InterviewInvitation | null {
  const perf = summary.userPerformance;
  if (!perf || perf.minutesPlayed < 10) return null;

  const rng = createRng(seed);
  const isYouthMatch = summary.competitionType === 'Youth League';
  const isWorldCup = summary.competitionType === 'World Cup';
  const isInternational = summary.competitionType === 'International';

  const notableTrigger =
    flags.isFirstTeamDebut ||
    flags.isFirstProGoal ||
    flags.isIntlDebut ||
    flags.isTrophyWin ||
    isWorldCup ||
    perf.goals >= 3 ||
    perf.rating >= 8.2 ||
    perf.rating <= 5.4 ||
    Boolean(summary.isDerby);

  // Strict age & reputation gating: never spam interviews after ordinary 15yo youth games
  if (isYouthMatch && !notableTrigger) {
    return null;
  }

  let probability = 0.08 + player.reputation.media * 0.0045;
  if (player.age <= 16 && isYouthMatch) probability *= 0.35;
  if (notableTrigger) probability = Math.max(probability, 0.82);
  if (isWorldCup || flags.isFirstTeamDebut || flags.isFirstProGoal || flags.isIntlDebut) probability = 1.0;

  if (rng() > probability) return null;

  // Determine Interview Type
  let type: InterviewType = 'Quick Post-Match';
  if (isWorldCup) type = 'Tournament Interview';
  else if (isInternational) type = 'International Interview';
  else if (flags.isTrophyWin || summary.isDerby) type = 'Television Interview';
  else if (flags.hasTransferRumor) type = 'Transfer-Related Interview';
  else if (flags.isFirstTeamDebut) type = 'Pitch-Side Interview';
  else if (player.reputation.media >= 65 && perf.rating >= 8.0) type = 'Press Conference';
  else if (player.age <= 17) type = 'Club Media Interview';

  const isUserHome =
    isInternational || isWorldCup
      ? summary.homeName === player.nationality || summary.homeName.startsWith(`${player.nationality} `)
      : summary.homeId === player.clubId;
  const opponent = isUserHome ? summary.awayName : summary.homeName;
  const recentSet = new Set(askedQuestionIds.slice(-10));

  const matchingTemplates = QUESTION_TEMPLATES.filter((t) =>
    t.condition(summary, perf.goals, perf.assists, perf.rating, flags)
  );
  const freshTemplates = matchingTemplates.filter((t) => !recentSet.has(t.id));
  const pool = freshTemplates.length > 0 ? freshTemplates : matchingTemplates;
  if (pool.length === 0) {
    pool.push(QUESTION_TEMPLATES[3]); // Fallback general match question
  }

  const maxQuestions = type === 'Press Conference' || type === 'Tournament Interview' ? 3 : type === 'Television Interview' ? 2 : 1;
  const selectedTemplates = pool.slice(0, maxQuestions);

  const questions: InterviewQuestion[] = selectedTemplates.map((tpl) => {
    const opts = tpl.options(player, summary, opponent);
    // Personality and decision-memory tendencies subtly order options without restricting choice
    const dm = flags.decisionMemory?.tendencies;
    const ordered = [...opts].sort((a, b) => {
      if (player.personality === 'Quiet' && a.tone === 'Humble') return -1;
      if (player.personality === 'Ambitious' && a.tone === 'Ambitious') return -1;
      if (player.personality === 'Team-oriented' && a.tone === 'Team-oriented') return -1;
      if (player.personality === 'Confident' && a.tone === 'Confident') return -1;
      if (dm && dm.riskAppetite >= 62 && (a.tone === 'Confident' || a.tone === 'Ambitious')) return -1;
      if (dm && dm.teamOrientation >= 64 && a.tone === 'Team-oriented') return -1;
      return 0;
    });
    return {
      id: tpl.id,
      topic: tpl.topic,
      question: tpl.question(summary, opponent, perf.goals),
      options: ordered,
    };
  });

  const mediaSource = pick(OUTLETS, rng);
  const triggerReason = flags.isFirstTeamDebut
    ? 'First-Team Debut'
    : flags.isFirstProGoal
      ? 'First Professional Goal'
      : isWorldCup
        ? 'FIFA World Cup Fixture'
        : perf.goals >= 3
          ? 'Matchday Hat-Trick'
          : summary.isDerby
            ? 'Derby Clash'
            : perf.rating >= 8.2
              ? 'Standout Performance'
              : perf.rating <= 5.4
                ? 'Tough Matchday Assessment'
                : 'Post-Match Media Duty';

  return {
    id: `int_${Date.now()}_${Math.floor(rng() * 9999)}`,
    date: summary.date,
    type,
    outlet: mediaSource.outlet,
    journalist: mediaSource.journalist,
    triggerReason,
    matchSummary: {
      opponent,
      scoreline: `${summary.homeName} ${summary.homeGoals} - ${summary.awayGoals} ${summary.awayName}`,
      competition: summary.competitionName,
      userGoals: perf.goals,
      userAssists: perf.assists,
      userRating: perf.rating,
    },
    intro: `MEDIA REQUEST — ${mediaSource.journalist} (${mediaSource.outlet}) has invited you for a ${type.toLowerCase()} following ${summary.competitionName}.`,
    questions,
    status: 'Pending',
  };
}

export function applyInterviewResponses(
  player: UserPlayer,
  invitation: InterviewInvitation,
  answers: { questionId: string; optionId?: string; customText?: string }[],
  currentDate: string
): { newsItems: NewsItem[]; consequences: string[] } {
  const consequences: string[] = [];
  const newsItems: NewsItem[] = [];
  let reactionText = '';

  for (const ans of answers) {
    const q = invitation.questions.find((item) => item.id === ans.questionId);
    if (!q) continue;

    if (ans.customText && ans.customText.trim().length > 0) {
      q.customResponse = ans.customText.trim();
      const lower = q.customResponse.toLowerCase();
      const isPositiveTeam = lower.includes('team') || lower.includes('squad') || lower.includes('coach') || lower.includes('fans');
      const isCritical = lower.includes('fault') || lower.includes('bad manager') || lower.includes('bench') || lower.includes('leave');

      if (isCritical) {
        player.coachTrust = Math.max(0, player.coachTrust - 4);
        player.reputation.media = Math.min(100, player.reputation.media + 2);
        consequences.push('Coach Trust -4 (outspoken remarks)');
        reactionText = `${player.firstName} ${player.surname} sparks headlines with pointed remarks to ${invitation.outlet}.`;
      } else if (isPositiveTeam) {
        player.teamTrust = Math.min(100, player.teamTrust + 3);
        player.supporterOpinion = Math.min(100, player.supporterOpinion + 3);
        player.reputation.media = Math.min(100, player.reputation.media + 2);
        consequences.push('Team Trust +3, Supporter Opinion +3');
        reactionText = `${player.firstName} ${player.surname} draws warm applause for thoughtful post-match comments.`;
      } else {
        player.reputation.media = Math.min(100, player.reputation.media + 2);
        consequences.push('Media Reputation +2');
        reactionText = `${player.firstName} ${player.surname} speaks to ${invitation.outlet} after ${invitation.triggerReason.toLowerCase()}.`;
      }
    } else if (ans.optionId) {
      q.selectedOptionId = ans.optionId;
      const opt = q.options.find((o) => o.id === ans.optionId);
      if (opt) {
        const ef = opt.effects;
        if (ef.mediaRep) {
          player.reputation.media = Math.max(0, Math.min(100, player.reputation.media + ef.mediaRep));
          consequences.push(`Media Rep ${ef.mediaRep > 0 ? '+' : ''}${ef.mediaRep}`);
        }
        if (ef.supporters) {
          player.supporterOpinion = Math.max(0, Math.min(100, player.supporterOpinion + ef.supporters));
          consequences.push(`Supporters ${ef.supporters > 0 ? '+' : ''}${ef.supporters}`);
        }
        if (ef.managerTrust) {
          player.coachTrust = Math.max(0, Math.min(100, player.coachTrust + ef.managerTrust));
          consequences.push(`Coach Trust ${ef.managerTrust > 0 ? '+' : ''}${ef.managerTrust}`);
        }
        if (ef.teamTrust) {
          player.teamTrust = Math.max(0, Math.min(100, player.teamTrust + ef.teamTrust));
          consequences.push(`Team Trust ${ef.teamTrust > 0 ? '+' : ''}${ef.teamTrust}`);
        }
        if (ef.confidence) {
          player.confidence = Math.max(0, Math.min(100, player.confidence + ef.confidence));
        }
        if (ef.morale) {
          player.morale = Math.max(0, Math.min(100, player.morale + ef.morale));
        }
        reactionText = opt.newsSummary;
      }
    }
  }

  invitation.status = 'Completed';
  invitation.mediaReaction = reactionText;
  invitation.consequencesSummary = consequences;

  if (reactionText) {
    newsItems.push({
      id: `news_int_${invitation.id}`,
      date: currentDate,
      category: 'Media',
      headline: reactionText,
      body: `Speaking to ${invitation.journalist} (${invitation.outlet}) in a ${invitation.type.toLowerCase()}, ${player.firstName} ${player.surname} addressed ${invitation.triggerReason.toLowerCase()}.`,
      isUserRelated: true,
    });
  }

  return { newsItems, consequences };
}

export function declineInterview(
  player: UserPlayer,
  invitation: InterviewInvitation
): string {
  invitation.status = 'Declined';
  const isMajor = invitation.type === 'Press Conference' || invitation.type === 'Tournament Interview';
  if (isMajor) {
    player.reputation.media = Math.max(0, player.reputation.media - 2);
    invitation.mediaReaction = 'Declined major press duties; minor media chatter.';
    invitation.consequencesSummary = ['Media Rep -2'];
    return 'You politely declined the press conference. A few journalists noted your absence.';
  }
  invitation.mediaReaction = 'Declined routine interview without incident.';
  invitation.consequencesSummary = ['No major impact'];
  return 'You skipped the mixed zone interview to focus on recovery.';
}
