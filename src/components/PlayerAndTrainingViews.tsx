import React, { useState } from 'react';
import { GameState, TrainingFocus } from '../types/game';
import { PlayerPortrait } from './PlayerPortrait';
import { Dumbbell, HeartPulse, ShieldCheck, Sparkles } from 'lucide-react';
import { computePlayingIdentity } from '../engine/signatureMovesEngine';
import { getLeagueStrengthInfo } from '../engine/leagueRankingEngine';
import { ContextualPromptChoice, getContextualTrainingPrompt } from '../engine/decisionEngine';

const AttrList: React.FC<{ title: string; entries: Record<string, number> }> = ({ title, entries }) => (
  <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
    <h3 className="text-sm font-semibold text-white mb-4">{title}</h3>
    <div className="space-y-2.5">
      {Object.entries(entries).map(([k, val]) => {
        const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
        const tone = val >= 80 ? 'text-emerald-400' : val >= 65 ? 'text-white' : 'text-slate-300';
        return (
          <div key={k} className="flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-300">{label}</span>
            <div className="flex items-center gap-2.5 w-32 justify-end">
              <div className="w-20 h-1.5 rounded-full bg-white/8 overflow-hidden">
                <div
                  className={`h-full rounded-full ${val >= 80 ? 'bg-emerald-500' : val >= 65 ? 'bg-sky-500' : 'bg-slate-500'}`}
                  style={{ width: `${val}%` }}
                />
              </div>
              <span className={`font-mono tabular-nums font-semibold w-6 text-right ${tone}`}>{val}</span>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export const MyPlayerView: React.FC<{ state: GameState }> = ({ state }) => {
  const p = state.player;
  const club = state.clubs.find((c) => c.id === p.clubId);
  const identity = computePlayingIdentity(p, state.signatureMoves, state.decisionMemory);

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <PlayerPortrait
            appearance={p.appearance}
            primaryColor={club?.primaryColor}
            secondaryColor={club?.secondaryColor}
            shirtNumber={p.shirtNumber}
            size="xl"
          />
          <div>
            <h2 className="text-2xl font-bold text-white">{p.firstName} {p.surname}</h2>
            <p className="text-sm text-slate-300 mt-0.5">
              {p.nationality}{p.secondaryNationality ? ` / ${p.secondaryNationality}` : ''} · Born {p.dateOfBirth} · Age {p.age}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {p.primaryPosition}{p.secondaryPosition ? ` / ${p.secondaryPosition}` : ''} · {p.preferredFoot} Foot · {p.heightCm} cm · {p.weightKg} kg
            </p>
            <p className="text-xs text-emerald-400 mt-1">
              {identity.title} · {p.playingStyle} · {p.personality} Personality
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div>
            <p className="text-xs text-slate-400">Overall</p>
            <p className="text-3xl font-bold text-emerald-400 tabular-nums">{p.ovr}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Potential</p>
            <p className="text-2xl font-bold text-white tabular-nums">{p.potentialMin}–{p.potentialMax}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Market Value</p>
            <p className="text-lg font-bold text-white tabular-nums">${(p.marketValue / 1000).toFixed(0)}k</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <AttrList title="Technical" entries={p.attributes.technical as unknown as Record<string, number>} />
        <AttrList title="Physical" entries={p.attributes.physical as unknown as Record<string, number>} />
        <AttrList title="Mental" entries={p.attributes.mental as unknown as Record<string, number>} />
        <AttrList title="Goalkeeping" entries={p.attributes.goalkeeper as unknown as Record<string, number>} />
      </div>
    </div>
  );
};

export const CareerStatusView: React.FC<{ state: GameState }> = ({ state }) => {
  const p = state.player;
  const club = state.clubs.find((c) => c.id === p.clubId);
  const leagueInfo = getLeagueStrengthInfo(state.leagueRankings, club?.leagueId);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Contract & Squad Status</h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Club</span><span className="text-white font-medium">{club?.name}</span></div>
            {leagueInfo && (
              <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Competition Level</span><span className="font-mono tabular-nums text-emerald-400">Rank #{leagueInfo.rank} · {leagueInfo.strengthScore.toFixed(1)}/100</span></div>
            )}
            <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Squad Tier</span><span className="text-emerald-400 font-medium">{p.squadTier}</span></div>
            <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Squad Role</span><span className="text-white">{p.squadRole}</span></div>
            <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Contract Type</span><span className="text-white">{p.contract.type}</span></div>
            <div className="flex justify-between py-1.5 border-b border-white/6"><span className="text-slate-400">Weekly Wage</span><span className="font-mono tabular-nums text-white">${p.contract.weeklyWage.toLocaleString()}/wk</span></div>
            <div className="flex justify-between py-1.5"><span className="text-slate-400">Expires</span><span className="font-mono tabular-nums text-white">{p.contract.endSeason}</span></div>
          </div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Condition & Medical</h3>
          {p.injury ? (
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs space-y-1">
              <p className="font-semibold text-rose-300 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4" /> Injured: {p.injury.name} ({p.injury.severity})
              </p>
              <p className="text-slate-300 tabular-nums">{p.injury.daysRemaining} days remaining · Rehab {p.injury.rehabProgress}%</p>
            </div>
          ) : (
            <p className="text-xs text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Fully Fit & Available for Selection
            </p>
          )}
          <div className="space-y-2 text-xs pt-2">
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">Energy</span><span className="font-mono tabular-nums text-white">{p.energy}%</span></div>
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">Physical Fitness</span><span className="font-mono tabular-nums text-white">{p.fitness}%</span></div>
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">Fatigue</span><span className="font-mono tabular-nums text-white">{p.fatigue}%</span></div>
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">Match Sharpness</span><span className="font-mono tabular-nums text-white">{p.matchSharpness}%</span></div>
            <div className="flex justify-between py-1"><span className="text-slate-400">Injury Risk</span><span className="font-mono tabular-nums text-white">{p.injuryRisk}%</span></div>
          </div>
        </div>

        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Reputation & Experience</h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">Local Reputation</span><span className="font-mono tabular-nums text-white">{p.reputation.local}/100</span></div>
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">National Reputation</span><span className="font-mono tabular-nums text-white">{p.reputation.national}/100</span></div>
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">International Rep</span><span className="font-mono tabular-nums text-white">{p.reputation.international}/100</span></div>
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">Youth Experience</span><span className="font-mono tabular-nums text-white">{Math.round(p.experience.youth)}</span></div>
            <div className="flex justify-between py-1 border-b border-white/6"><span className="text-slate-400">Senior Experience</span><span className="font-mono tabular-nums text-white">{Math.round(p.experience.senior)}</span></div>
            <div className="flex justify-between py-1"><span className="text-slate-400">Tournament Exp</span><span className="font-mono tabular-nums text-white">{Math.round(p.experience.tournament)}</span></div>
          </div>
        </div>
      </div>

      <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-3">Player Responsibilities</h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          {[
            { label: 'Academy Mentoring', active: p.responsibilities.academyMentoring || p.age >= 19 },
            { label: 'Team Leadership', active: p.responsibilities.teamLeadership || p.teamTrust >= 75 },
            { label: 'Vice-Captaincy', active: p.responsibilities.viceCaptain || p.coachTrust >= 82 },
            { label: 'Club Captaincy', active: p.responsibilities.captain || p.squadRole === 'Captain' },
            { label: 'Tactical Leader', active: p.responsibilities.tacticalLeader || p.experience.tactical >= 65 },
          ].map((r) => (
            <div key={r.label} className={`p-3 rounded-lg border ${r.active ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300' : 'bg-[#080E1A] border-white/6 text-slate-500'}`}>
              <p className="font-medium">{r.label}</p>
              <p className="mt-1">{r.active ? 'Unlocked' : 'Locked'}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const TRAINING_GROUPS: { group: string; items: TrainingFocus[] }[] = [
  { group: 'Technical', items: ['Finishing', 'Passing', 'Dribbling', 'Crossing', 'Ball Control', 'Tackling', 'Heading'] },
  { group: 'Physical & Recovery', items: ['Speed', 'Strength', 'Stamina', 'Agility', 'Recovery'] },
  { group: 'Mental', items: ['Decisions', 'Composure', 'Vision', 'Positioning'] },
  { group: 'Position-Specific', items: ['Striker Movement', 'Winger Attacking', 'Midfielder Playmaking', 'Defender Positioning', 'Goalkeeper Training'] },
];

export const TrainingView: React.FC<{
  state: GameState;
  lastFeedback: string | null;
  onRunTraining: (focus: TrainingFocus, intensity: 'Light' | 'Normal' | 'Intense') => void;
  onTrainingDecision?: (choice: ContextualPromptChoice, promptText: string) => void;
  onRestDay: () => void;
}> = ({ state, lastFeedback, onRunTraining, onTrainingDecision, onRestDay }) => {
  const [focus, setFocus] = useState<TrainingFocus>(state.player.trainingFocus);
  const [intensity, setIntensity] = useState<'Light' | 'Normal' | 'Intense'>(state.player.trainingIntensity);
  const club = state.clubs.find((c) => c.id === state.player.clubId);
  const trainedToday = state.lastTrainingDate === state.currentDate;
  const coachPrompt = getContextualTrainingPrompt(state.player);

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/8">
          <div>
            <p className="text-xs font-medium text-emerald-400">
              {club?.name} Training Complex · Coaching Quality {club?.coachingQuality || 12}/20
            </p>
            <h2 className="text-xl font-bold text-white mt-0.5">Individual & Squad Training</h2>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-300 tabular-nums">Energy: <strong className="text-white">{state.player.energy}%</strong></span>
            <span className="text-slate-300 tabular-nums">Fatigue: <strong className="text-white">{state.player.fatigue}%</strong></span>
            <span className="text-slate-300 tabular-nums">Sharpness: <strong className="text-emerald-400">{state.player.matchSharpness}%</strong></span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-5">
          <div className="lg:col-span-2 space-y-5">
            {TRAINING_GROUPS.map((grp) => (
              <div key={grp.group}>
                <p className="text-xs font-medium text-slate-400 mb-2">{grp.group}</p>
                <div className="flex flex-wrap gap-2">
                  {grp.items.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setFocus(item)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                        focus === item
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                          : 'bg-[#080E1A] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#080E1A] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-400 mb-2">Training Intensity</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['Light', 'Normal', 'Intense'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setIntensity(lvl)}
                      className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        intensity === lvl
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-[#101829] text-slate-300 border-white/10'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-xs text-slate-400 space-y-1">
                <p>Selected Drill: <strong className="text-white">{focus}</strong></p>
                <p>Coach Trust Bonus: <strong className="text-emerald-400">+{intensity === 'Intense' ? '1.1' : '0.6'}</strong></p>
                <p>Expected Fatigue: <strong className="text-white">{focus === 'Recovery' ? '-20%' : intensity === 'Intense' ? '+16%' : '+9%'}</strong></p>
              </div>

              {lastFeedback && (
                <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200">
                  {lastFeedback}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                data-run-training="true"
                disabled={trainedToday || (state.player.energy < 15 && focus !== 'Recovery')}
                onClick={() => onRunTraining(focus, intensity)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-sm font-semibold cursor-pointer"
              >
                <Dumbbell className="w-4 h-4" />
                {trainedToday ? 'Trained Today (Advance Day)' : 'Complete Training Session'}
              </button>
              <button
                type="button"
                onClick={onRestDay}
                className="w-full px-4 py-2 rounded-lg bg-[#101829] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
              >
                Take Full Rest Day (+1 Day & Recover)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Contextual Coach Feedback & Approach Decision */}
      {onTrainingDecision && (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
          <p className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Coach Briefing & Personal Approach
          </p>
          <p className="text-sm text-slate-200">{coachPrompt.prompt}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {coachPrompt.choices.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onTrainingDecision(ch, coachPrompt.prompt)}
                className="p-3.5 rounded-lg bg-[#080E1A] hover:bg-emerald-950/35 border border-white/10 hover:border-emerald-500/40 text-left cursor-pointer"
              >
                <p className="text-xs font-semibold text-white">{ch.label}</p>
                <p className="text-[11px] text-slate-400 mt-1">{ch.detail} · Style: {ch.toneOrStyle}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
