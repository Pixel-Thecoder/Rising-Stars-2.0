import React, { useRef, useState } from 'react';
import { SaveSlotMetadata } from '../types/game';
import titleBg from '../assets/images/title_stadium_bg_1797514440518.jpg';
import { Upload, Play, FolderOpen, Trash2 } from 'lucide-react';

interface TitleScreenProps {
  saveSlots: SaveSlotMetadata[];
  onStartNewCareer: () => void;
  onQuickStart: () => void;
  onLoadSave: (saveId: string) => void;
  onDeleteSave: (saveId: string) => void;
  onImportJson: (raw: string) => void;
  importError: string | null;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveSlots,
  onStartNewCareer,
  onQuickStart,
  onLoadSave,
  onDeleteSave,
  onImportJson,
  importError,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showSaves, setShowSaves] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#080E1A] text-slate-100 flex flex-col justify-between">
      {/* Background Stadium Tunnel Photography + Scrim */}
      <img
        src={titleBg}
        alt="Floodlit football stadium tunnel"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#080E1A] via-[#080E1A]/85 to-[#080E1A]/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#080E1A] via-transparent to-[#080E1A]/70" />

      {/* Main Stage */}
      <div className="relative z-10 max-w-6xl w-full mx-auto px-6 sm:px-10 pt-14 pb-10 flex-1 flex flex-col justify-center">
        <div className="max-w-xl">
          {/* Custom Inline SVG Emblem Lockup */}
          <div className="flex items-center gap-4 mb-6">
            <svg viewBox="0 0 56 56" className="w-14 h-14 shrink-0" aria-hidden="true">
              <path
                d="M8 10 L28 4 L48 10 L48 29 C48 42, 28 52, 28 52 C28 52, 8 42, 8 29 Z"
                fill="#0F172A"
                stroke="#10B981"
                strokeWidth="2.5"
              />
              <polygon points="28,15 31.5,23.5 40.5,24 33.5,29.5 36,38.5 28,33.5 20,38.5 22.5,29.5 15.5,24 24.5,23.5" fill="#10B981" />
            </svg>
            <div>
              <p className="text-xs font-medium tracking-wider text-emerald-400">Football Player Career Simulator</p>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
                Rising Star 2.0
              </h1>
            </div>
          </div>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed mb-8 max-w-lg text-balance">
            Begin at age 15 in a local youth academy. Earn first-team minutes, navigate press conferences and transfers, and lead your nation into the 48-team FIFA World Cup.
          </p>

          {/* Primary Menu Actions (<= 3 primary buttons) */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <button
              type="button"
              data-start="true"
              onClick={onStartNewCareer}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              <Play className="w-4 h-4" />
              New Career
            </button>

            {saveSlots.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSaves((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#111A2D] hover:bg-[#19243C] border border-white/15 text-slate-100 font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-emerald-400" />
                Load Career ({saveSlots.length})
              </button>
            )}

            <button
              type="button"
              onClick={onQuickStart}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#111A2D]/80 hover:bg-[#19243C] border border-white/10 text-slate-200 font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Quick Start (Age 15)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-lg bg-transparent hover:bg-white/5 border border-white/10 text-slate-300 font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Import Save
            </button>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />
          </div>

          {importError && (
            <p className="text-sm text-rose-400 mb-4">{importError}</p>
          )}

          {/* Save Slots Drawer */}
          {showSaves && saveSlots.length > 0 && (
            <div className="mt-4 bg-[#0F172A]/95 border border-white/10 rounded-xl p-4 space-y-2.5 max-w-lg">
              <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-white/10">
                <span>Saved Careers</span>
                <span>Select a slot to resume</span>
              </div>
              {saveSlots.map((slot) => (
                <div
                  key={slot.saveId}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#162033] border border-white/5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{slot.playerName}</p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {slot.clubName} · Age {slot.age} · OVR {slot.ovr} · {slot.currentDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadSave(slot.saveId)}
                      className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete save ${slot.playerName}`}
                      onClick={() => onDeleteSave(slot.saveId)}
                      className="p-1.5 rounded-md bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Safe Margin Hints */}
      <div className="relative z-10 max-w-6xl w-full mx-auto px-6 sm:px-10 py-5 border-t border-white/5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <span>21 Nations · 47 Leagues · 730+ Clubs · 48-Team World Cup</span>
        <span>Press Enter to Start · Offline IndexedDB Saves Enabled</span>
      </div>
    </div>
  );
};
