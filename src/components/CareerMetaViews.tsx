import React, { useRef, useState } from 'react';
import {
  DifficultyLevel,
  GameState,
  KeyMomentFrequency,
  MatchPlayMode,
  MatchSpeed,
  NewsItem,
  SaveSlotMetadata,
} from '../types/game';
import { Download, Upload, Save, Trash2, CheckCircle2, Trophy, RefreshCw } from 'lucide-react';
import { getContextualManagerTopics } from '../engine/decisionEngine';
import { getLeagueStrengthInfo } from '../engine/leagueRankingEngine';

export const TasksView: React.FC<{ state: GameState }> = ({ state }) => (
  <div className="space-y-6">
    <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
      <h2 className="text-base font-semibold text-white">Active Career Objectives</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {state.objectives.map((obj) => (
          <div
            key={obj.id}
            className={`p-4 rounded-xl border ${
              obj.completed ? 'bg-emerald-950/30 border-emerald-500/40' : 'bg-[#080E1A] border-white/8'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-emerald-400">{obj.horizon}</span>
              <span className="text-xs font-mono tabular-nums text-white">
                {obj.progress} / {obj.target}
              </span>
            </div>
            <p className="text-sm font-semibold text-white mt-1">{obj.title}</p>
            <p className="text-xs text-slate-400 mt-0.5">{obj.description}</p>
            <p className="text-xs text-slate-300 mt-2">
              {obj.completed ? 'Completed' : `Reward: ${obj.rewardText}`}
            </p>
          </div>
        ))}
      </div>
    </div>

    <div className="bg-[#101829] border border-white/8 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-white mb-3">
        Unlocked Career Achievements ({state.achievementsUnlocked.length})
      </h3>
      {state.achievementsUnlocked.length === 0 ? (
        <p className="text-xs text-slate-400">Make appearances, score goals, sign pro deals, and reach the World Cup to unlock career honors.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {state.achievementsUnlocked.map((ach) => (
            <span key={ach} className="inline-flex items-center gap-1.5 text-xs text-emerald-300 px-3 py-1.5 rounded-lg bg-[#080E1A] border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5" /> {ach}
            </span>
          ))}
        </div>
      )}
    </div>
  </div>
);

export const RelationshipsView: React.FC<{
  state: GameState;
  onManagerTalk: (topic: string, label?: string, toneOrStyle?: 'Safe' | 'Balanced' | 'Ambitious' | 'Creative' | 'Aggressive' | 'Professional' | 'Team-first') => void;
  onTeammateInteract: (playerId: string, action: 'Befriend' | 'Tactics' | 'Encourage') => void;
}> = ({ state, onManagerTalk, onTeammateInteract }) => {
  const club = state.clubs.find((c) => c.id === state.player.clubId)!;
  const teammates = state.aiPlayers.filter((p) => p.clubId === club.id).slice(0, 12);
  const contextualTopics = getContextualManagerTopics(state.player, club);

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-400">Manager Relationship</p>
            <h2 className="text-lg font-bold text-white">{club.manager.name} ({club.manager.tacticalStyle})</h2>
          </div>
          <p className="text-sm font-mono tabular-nums text-white">
            Coach Trust: <strong className="text-emerald-400">{Math.round(state.player.coachTrust)}/100</strong>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {contextualTopics.map((btn) => (
            <button
              key={`${btn.topic}_${btn.label}`}
              type="button"
              onClick={() => onManagerTalk(btn.topic, btn.label, btn.toneOrStyle)}
              className="p-3.5 rounded-lg bg-[#080E1A] hover:bg-emerald-950/40 border border-white/10 text-left cursor-pointer"
            >
              <p className="text-xs font-semibold text-white">{btn.label}</p>
              <p className="text-[11px] text-slate-400 mt-1">{btn.detail}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Dressing Room Chemistry</h3>
          <span className="text-xs font-mono tabular-nums text-slate-300">
            Team Trust: <strong className="text-emerald-400">{Math.round(state.player.teamTrust)}/100</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {teammates.map((tm) => {
            const rel = tm.relationship || { friendship: 50, respect: 50, chemistry: 50, partnership: 45 };
            return (
              <div key={tm.id} className="p-3.5 rounded-lg bg-[#080E1A] border border-white/8 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{tm.name} · {tm.position}</p>
                  <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                    Friendship {rel.friendship} · Chemistry {rel.chemistry}
                  </p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTeammateInteract(tm.id, 'Befriend')}
                    className="px-2.5 py-1.5 rounded bg-[#101829] hover:bg-emerald-600/30 border border-white/10 text-[11px] text-slate-200 cursor-pointer"
                  >
                    Connect
                  </button>
                  <button
                    type="button"
                    onClick={() => onTeammateInteract(tm.id, 'Tactics')}
                    className="px-2.5 py-1.5 rounded bg-[#101829] hover:bg-emerald-600/30 border border-white/10 text-[11px] text-slate-200 cursor-pointer"
                  >
                    Tactics
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const StatisticsView: React.FC<{ state: GameState }> = ({ state }) => {
  const s = state.player.stats;
  const club = state.clubs.find((c) => c.id === state.player.clubId);
  const league = state.leagues.find((l) => l.id === club?.leagueId);
  const leagueInfo = getLeagueStrengthInfo(state.leagueRankings, league?.id);
  const cupBucket = s.currentSeasonCup;
  const leagueSeasonBucket = {
    ...s.currentSeasonClub,
    appearances: Math.max(0, s.currentSeasonClub.appearances - (cupBucket?.appearances || 0)),
    starts: Math.max(0, s.currentSeasonClub.starts - (cupBucket?.starts || 0)),
    minutes: Math.max(0, s.currentSeasonClub.minutes - (cupBucket?.minutes || 0)),
    goals: Math.max(0, s.currentSeasonClub.goals - (cupBucket?.goals || 0)),
    assists: Math.max(0, s.currentSeasonClub.assists - (cupBucket?.assists || 0)),
    cleanSheets: Math.max(0, s.currentSeasonClub.cleanSheets - (cupBucket?.cleanSheets || 0)),
    ratingSum: Math.max(0, s.currentSeasonClub.ratingSum - (cupBucket?.ratingSum || 0)),
  };
  const rows = [
    { label: 'This Season (League / Golden Boot)', b: leagueSeasonBucket },
    ...(cupBucket && cupBucket.appearances > 0
      ? [{ label: 'This Season (UEFA & Cups)', b: cupBucket }]
      : []),
    { label: 'Youth Academy Club', b: s.youthClub },
    { label: 'Senior Club', b: s.seniorClub },
    { label: 'Youth International', b: s.youthInternational },
    { label: 'Senior International', b: s.seniorInternational },
  ];

  return (
    <div className="bg-[#101829] border border-white/8 rounded-xl p-5 overflow-x-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">Career Statistical Breakdown</h2>
        {leagueInfo && (
          <span className="text-xs text-emerald-400 tabular-nums">
            Current League Level: {league?.name} · Strength {leagueInfo.strengthScore.toFixed(1)}/100 (#{leagueInfo.rank})
          </span>
        )}
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-slate-400 border-b border-white/8">
            <th className="text-left py-2">Category</th>
            <th className="text-right py-2">Apps</th>
            <th className="text-right py-2">Starts</th>
            <th className="text-right py-2">Mins</th>
            <th className="text-right py-2">Goals</th>
            <th className="text-right py-2">Assists</th>
            <th className="text-right py-2">Clean Sheets</th>
            <th className="text-right py-2">Avg Rating</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-white/5 last:border-0 text-slate-200">
              <td className="py-3 font-medium">{r.label}</td>
              <td className="py-3 text-right font-mono tabular-nums">{r.b.appearances}</td>
              <td className="py-3 text-right font-mono tabular-nums">{r.b.starts}</td>
              <td className="py-3 text-right font-mono tabular-nums">{r.b.minutes}</td>
              <td className="py-3 text-right font-mono tabular-nums font-semibold text-emerald-400">{r.b.goals}</td>
              <td className="py-3 text-right font-mono tabular-nums">{r.b.assists}</td>
              <td className="py-3 text-right font-mono tabular-nums">{r.b.cleanSheets}</td>
              <td className="py-3 text-right font-mono tabular-nums">
                {r.b.appearances > 0 ? (r.b.ratingSum / r.b.appearances).toFixed(2) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const NewsView: React.FC<{ state: GameState }> = ({ state }) => {
  const [cat, setCat] = useState<'All' | NewsItem['category']>('All');
  const items = state.news.filter((n) => cat === 'All' || n.category === cat);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {(['All', 'Club', 'Media', 'Transfer', 'International', 'World Cup', 'Academy'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              cat === c ? 'bg-emerald-600 text-white' : 'bg-[#101829] text-slate-300 border border-white/10'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="bg-[#101829] border border-white/8 rounded-xl p-4">
            <p className="text-xs text-slate-400 tabular-nums">
              {item.category} · {item.date} {item.isUserRelated ? '· About You' : ''}
            </p>
            <h3 className="text-sm font-semibold text-white mt-1">{item.headline}</h3>
            <p className="text-xs text-slate-300 mt-1">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CareerHistoryView: React.FC<{
  state: GameState;
  onSyncTrophies?: () => void;
}> = ({ state, onSyncTrophies }) => {
  const trophies = state.trophies || [];
  const goldenBootCount = trophies.filter(
    (t) => t.competitionType === 'Award' && /golden\s*(boot|shoe)/i.test(t.name)
  ).length;
  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">
              Trophy Cabinet ({trophies.length})
              {goldenBootCount > 0 && (
                <span className="ml-2 text-xs font-medium text-amber-300 tabular-nums">
                  · {goldenBootCount} Golden {goldenBootCount === 1 ? 'Boot' : 'Boots'}
                </span>
              )}
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 hidden sm:inline">
              League titles, cups, Golden Boots &amp; international honors
            </span>
            {onSyncTrophies && (
              <button
                type="button"
                onClick={onSyncTrophies}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                Sync Trophies &amp; Golden Boots
              </button>
            )}
          </div>
        </div>
        {trophies.length === 0 ? (
          <p className="text-xs text-slate-400">
            No trophies or Golden Boots lifted yet. Finish top of your league, win a cup or international title, or claim a Golden Boot to fill your cabinet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {trophies.map((tr) => (
              <div
                key={tr.id}
                className="p-3.5 rounded-xl bg-[#080E1A] border border-amber-400/25 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-amber-400/10 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{tr.name}</p>
                  <p className="text-xs text-amber-300 mt-0.5 tabular-nums">
                    {tr.seasonLabel} · {tr.competitionType}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{tr.clubOrNation}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {state.seasonHistory.length > 0 && (
        <div className="bg-[#101829] border border-white/8 rounded-xl p-5 overflow-x-auto">
          <h3 className="text-sm font-semibold text-white mb-3">Season-by-Season Record</h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-white/8">
                <th className="text-left py-2">Season</th>
                <th className="text-left py-2">Club</th>
                <th className="text-left py-2">Tier</th>
                <th className="text-right py-2">Apps</th>
                <th className="text-right py-2">Goals</th>
                <th className="text-right py-2">Assists</th>
                <th className="text-right py-2">Avg Rating</th>
                <th className="text-left py-2 pl-4">Trophies</th>
              </tr>
            </thead>
            <tbody>
              {state.seasonHistory.map((sh) => (
                <tr key={sh.season} className="border-b border-white/5 last:border-0 text-slate-200">
                  <td className="py-2 font-mono tabular-nums">{sh.season}/{sh.season + 1}</td>
                  <td className="py-2 font-medium">{sh.clubName}</td>
                  <td className="py-2 text-slate-400">{sh.squadTier}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{sh.appearances}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-emerald-400">{sh.goals}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{sh.assists}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{sh.avgRating || '—'}</td>
                  <td className="py-2 pl-4 text-amber-300">
                    {sh.trophies.length > 0 ? sh.trophies.join(', ') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">Career Timeline</h3>
        {state.timeline.map((entry) => (
          <div key={entry.id} className="p-3.5 rounded-lg bg-[#080E1A] border border-white/6">
            <p className="text-xs text-emerald-400 tabular-nums">{entry.date} · {entry.type}</p>
            <p className="text-sm font-semibold text-white mt-0.5">{entry.title}</p>
            <p className="text-xs text-slate-400 mt-0.5">{entry.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{
  state: GameState;
  saveSlots: SaveSlotMetadata[];
  onUpdateSettings: (patch: {
    difficulty?: DifficultyLevel;
    matchMode?: MatchPlayMode;
    simSpeed?: MatchSpeed;
    keyMomentFrequency?: KeyMomentFrequency;
    autosave?: boolean;
  }) => void;
  onManualSave: (slotName: string) => void;
  onLoadSave: (saveId: string) => void;
  onDeleteSave: (saveId: string) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onExitToTitle: () => void;
}> = ({
  state,
  saveSlots,
  onUpdateSettings,
  onManualSave,
  onLoadSave,
  onDeleteSave,
  onExportJson,
  onImportJson,
  onExitToTitle,
}) => {
  const [slotName, setSlotName] = useState(`${state.player.firstName} ${state.player.surname} (${state.season})`);
  const [confirmOverwriteId, setConfirmOverwriteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSaveClick = () => {
    const existing = saveSlots.find((s) => s.saveId === state.saveId);
    if (existing && confirmOverwriteId !== state.saveId) {
      setConfirmOverwriteId(state.saveId);
      return;
    }
    setConfirmOverwriteId(null);
    onManualSave(slotName);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-white">Gameplay & Match Pacing Configuration</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
          <div>
            <label className="block text-slate-400 mb-1.5" htmlFor="set-diff">Difficulty</label>
            <select
              id="set-diff"
              value={state.settings.difficulty}
              onChange={(e) => onUpdateSettings({ difficulty: e.target.value as DifficultyLevel })}
              className="w-full px-3 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-white"
            >
              {(['Casual', 'Normal', 'Professional', 'Realistic'] as DifficultyLevel[]).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1.5" htmlFor="set-mode">Default Match Mode</label>
            <select
              id="set-mode"
              value={state.settings.matchMode}
              onChange={(e) => onUpdateSettings({ matchMode: e.target.value as MatchPlayMode })}
              className="w-full px-3 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-white"
            >
              {(['Hybrid', 'Auto', 'Manual'] as MatchPlayMode[]).map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1.5" htmlFor="set-speed">Match Sim Speed</label>
            <select
              id="set-speed"
              value={state.settings.simSpeed}
              onChange={(e) => onUpdateSettings({ simSpeed: e.target.value as MatchSpeed })}
              className="w-full px-3 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-white"
            >
              {(['Slow', 'Normal', 'Fast', 'Instant'] as MatchSpeed[]).map((sp) => (
                <option key={sp} value={sp}>{sp}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1.5" htmlFor="set-freq">Key Moments</label>
            <select
              id="set-freq"
              value={state.settings.keyMomentFrequency}
              onChange={(e) => onUpdateSettings({ keyMomentFrequency: e.target.value as KeyMomentFrequency })}
              className="w-full px-3 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-white"
            >
              {(['Minimal', 'Selective', 'Frequent'] as KeyMomentFrequency[]).map((fq) => (
                <option key={fq} value={fq}>{fq}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#080E1A] border border-white/10 w-full cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.autosave}
                onChange={(e) => onUpdateSettings({ autosave: e.target.checked })}
              />
              <span className="text-slate-200">Automatic Autosave</span>
            </label>
          </div>
        </div>
      </div>

      <div className="bg-[#101829] border border-white/8 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">Save Slots & Backup</h3>
        <div className="flex flex-wrap items-center gap-3">
          <input
            aria-label="Save slot description"
            value={slotName}
            onChange={(e) => setSlotName(e.target.value)}
            className="flex-1 min-w-[220px] px-3.5 py-2 rounded-lg bg-[#080E1A] border border-white/10 text-xs text-white"
          />
          <button
            type="button"
            onClick={handleSaveClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {confirmOverwriteId === state.saveId ? 'Confirm Overwrite Save' : 'Save Career'}
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs text-slate-200 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => {
                if (typeof r.result === 'string') onImportJson(r.result);
              };
              r.readAsText(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="space-y-2 pt-2">
          {saveSlots.map((slot) => (
            <div key={slot.saveId} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#080E1A] border border-white/6 text-xs">
              <div>
                <p className="font-semibold text-white">{slot.slotName}</p>
                <p className="text-slate-400 tabular-nums">{slot.clubName} · Age {slot.age} · OVR {slot.ovr} · {slot.currentDate}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLoadSave(slot.saveId)}
                  className="px-3 py-1.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 cursor-pointer"
                >
                  Load
                </button>
                <button
                  type="button"
                  aria-label={`Delete slot ${slot.slotName}`}
                  onClick={() => onDeleteSave(slot.saveId)}
                  className="p-1.5 rounded text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-white/8 flex items-center justify-between">
          <p className="text-xs text-slate-400">Version {state.version} · Static browser build ready for GitHub Pages</p>
          <button
            type="button"
            onClick={onExitToTitle}
            className="px-4 py-2 rounded-lg bg-[#080E1A] hover:bg-white/5 border border-white/10 text-xs text-slate-300 cursor-pointer"
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
