import React, { useMemo, useState } from 'react';
import {
  DifficultyLevel,
  PersonalityType,
  PlayerAppearance,
  Position,
  PreferredFoot,
  StartingPathway,
} from '../types/game';
import { COUNTRY_SEEDS } from '../data/countriesAndLeagues';
import { createInitialAttributes, calculateOverallRating, getPathwayProfile } from '../engine/playerDevelopment';
import { NewCareerConfig } from '../engine/careerEngine';
import { PlayerPortrait } from './PlayerPortrait';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

interface NewCareerWizardProps {
  onCancel: () => void;
  onConfirm: (config: NewCareerConfig) => void;
}

const POSITIONS: Position[] = [
  'GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF',
];

const PERSONALITIES: PersonalityType[] = [
  'Professional', 'Ambitious', 'Confident', 'Quiet', 'Determined', 'Team-oriented', 'Competitive', 'Disciplined', 'Creative',
];

const PATHWAYS: { name: StartingPathway; summary: string }[] = [
  { name: 'Academy Prospect', summary: 'Top-flight club academy setup with strong coaching and balanced potential.' },
  { name: 'Local Talent', summary: 'Mid-tier hometown club with early reserve minutes and loyal local support.' },
  { name: 'Undiscovered Wonderkid', summary: 'Raw gem with elite potential ceiling and rapid development rate.' },
  { name: 'Released Academy Player', summary: 'Rebuilding in a lower division with something to prove to doubters.' },
  { name: 'Semi-Professional Prospect', summary: 'Gritty non-league path offering immediate senior physicality.' },
  { name: 'Established Youth International', summary: 'Top-club prodigy already capped at youth national level.' },
];

const DIFFICULTIES: { name: DifficultyLevel; summary: string }[] = [
  { name: 'Casual', summary: 'Generous selection trust and faster training development.' },
  { name: 'Normal', summary: 'Balanced competition, progression, and tactical pressure.' },
  { name: 'Professional', summary: 'Demanding squad selection and tougher match margins.' },
  { name: 'Realistic', summary: 'Strict youth pathways, realistic setbacks, and demanding standards.' },
];

const SKIN_TONES = ['#F5D0B5', '#E2B18C', '#C68B59', '#9C6B49', '#6B442A', '#4A2C18'];
const HAIR_COLORS = ['#181412', '#3B281B', '#7A5438', '#C59A4D', '#8C3B2B', '#D1D5DB'];
const HAIR_STYLES: PlayerAppearance['hairStyle'][] = ['Short', 'Fade', 'Curly', 'Long', 'Buzz', 'Braids', 'Slick'];
const FACIAL_STYLES: PlayerAppearance['facialStyle'][] = ['Clean', 'Stubble', 'Goatee', 'Beard'];

export const NewCareerWizard: React.FC<NewCareerWizardProps> = ({ onCancel, onConfirm }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [firstName, setFirstName] = useState('Jamie');
  const [surname, setSurname] = useState('Vance');
  const [nationalityId, setNationalityId] = useState('eng');
  const [secondaryNationalityId, setSecondaryNationalityId] = useState('');
  const [startingAge, setStartingAge] = useState(15);
  const [hometown, setHometown] = useState('Manchester');

  const [primaryPosition, setPrimaryPosition] = useState<Position>('ST');
  const [secondaryPosition, setSecondaryPosition] = useState<Position | ''>('LW');
  const [preferredFoot, setPreferredFoot] = useState<PreferredFoot>('Right');
  const [heightCm, setHeightCm] = useState(176);
  const [weightKg, setWeightKg] = useState(69);
  const [playingStyle, setPlayingStyle] = useState('Complete Forward');
  const [archetype, setArchetype] = useState('Clinical Finisher');
  const [shirtNumber, setShirtNumber] = useState(19);

  const [personality, setPersonality] = useState<PersonalityType>('Determined');
  const [pathway, setPathway] = useState<StartingPathway>('Academy Prospect');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Normal');

  const [appearance, setAppearance] = useState<PlayerAppearance>({
    skinTone: '#D6A37C',
    hairStyle: 'Fade',
    hairColor: '#2A1B12',
    facialStyle: 'Clean',
    eyeColor: '#2F241D',
    bootColor: '#10B981',
  });

  const selectedCountry = COUNTRY_SEEDS.find((c) => c.id === nationalityId) || COUNTRY_SEEDS[0];

  const previewStats = useMemo(() => {
    const attrs = createInitialAttributes(
      primaryPosition,
      secondaryPosition || undefined,
      pathway,
      startingAge,
      personality
    );
    const ovr = calculateOverallRating(attrs, primaryPosition);
    const prof = getPathwayProfile(pathway, startingAge);
    return { ovr, potMin: prof.potMin, potMax: prof.potMax, coachTrust: prof.coachTrust };
  }, [primaryPosition, secondaryPosition, pathway, startingAge, personality]);

  const handleConfirm = () => {
    onConfirm({
      firstName: firstName.trim() || 'Jamie',
      surname: surname.trim() || 'Vance',
      nationalityId,
      secondaryNationalityId: secondaryNationalityId || undefined,
      startingAge,
      hometown: hometown.trim() || selectedCountry.hometowns[0],
      primaryPosition,
      secondaryPosition: secondaryPosition && secondaryPosition !== primaryPosition ? secondaryPosition : undefined,
      preferredFoot,
      heightCm,
      weightKg,
      playingStyle,
      archetype,
      shirtNumber,
      personality,
      pathway,
      difficulty,
      appearance,
    });
  };

  return (
    <div className="min-h-screen bg-[#080E1A] text-slate-100 py-8 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-emerald-400">New Career Creation · Step {step} of 4</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Create Your Player</h1>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-[#101829] hover:bg-[#172238] border border-white/10 text-sm text-slate-300 cursor-pointer"
          >
            Back to Title
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {['1. Identity', '2. Football & Look', '3. Pathway & Rules', '4. Confirmation'].map((label, i) => {
            const idx = i + 1;
            const active = step === idx;
            const done = step > idx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx as 1 | 2 | 3 | 4)}
                className={`py-2.5 px-3 rounded-lg text-xs font-medium text-left border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                    : done
                      ? 'bg-[#101829] border-emerald-500/30 text-slate-200'
                      : 'bg-[#101829] border-white/10 text-slate-400'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="bg-[#101829] border border-white/10 rounded-xl p-6">
          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="fn-input">First Name</label>
                <input
                  id="fn-input"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="sn-input">Surname</label>
                <input
                  id="sn-input"
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="nat-select">Primary Nationality</label>
                <select
                  id="nat-select"
                  value={nationalityId}
                  onChange={(e) => {
                    setNationalityId(e.target.value);
                    const c = COUNTRY_SEEDS.find((item) => item.id === e.target.value);
                    if (c?.hometowns[0]) setHometown(c.hometowns[0]);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white focus:border-emerald-500 outline-none"
                >
                  {COUNTRY_SEEDS.map((c) => (
                    <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="sec-nat-select">Secondary Nationality (Optional)</label>
                <select
                  id="sec-nat-select"
                  value={secondaryNationalityId}
                  onChange={(e) => setSecondaryNationalityId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white focus:border-emerald-500 outline-none"
                >
                  <option value="">None</option>
                  {COUNTRY_SEEDS.filter((c) => c.id !== nationalityId).map((c) => (
                    <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="age-select">Starting Age (Default: 15)</label>
                <select
                  id="age-select"
                  value={startingAge}
                  onChange={(e) => setStartingAge(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white tabular-nums focus:border-emerald-500 outline-none"
                >
                  {[15, 16, 17, 18, 19, 20, 21].map((age) => (
                    <option key={age} value={age}>
                      Age {age} {age === 15 ? '(Recommended Youth Start)' : age <= 17 ? '(Academy)' : '(Senior Transition)'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="home-input">Hometown</label>
                <input
                  id="home-input"
                  value={hometown}
                  onChange={(e) => setHometown(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white focus:border-emerald-500 outline-none"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="pos-select">Primary Position</label>
                  <select
                    id="pos-select"
                    value={primaryPosition}
                    onChange={(e) => setPrimaryPosition(e.target.value as Position)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white"
                  >
                    {POSITIONS.map((pos) => <option key={pos} value={pos}>{pos}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="secpos-select">Secondary Position</label>
                  <select
                    id="secpos-select"
                    value={secondaryPosition}
                    onChange={(e) => setSecondaryPosition(e.target.value as Position | '')}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white"
                  >
                    <option value="">None</option>
                    {POSITIONS.filter((p) => p !== primaryPosition).map((pos) => <option key={pos} value={pos}>{pos}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="foot-select">Preferred Foot</label>
                  <select
                    id="foot-select"
                    value={preferredFoot}
                    onChange={(e) => setPreferredFoot(e.target.value as PreferredFoot)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white"
                  >
                    <option value="Right">Right</option>
                    <option value="Left">Left</option>
                    <option value="Both">Both</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="num-input">Preferred Shirt Number</label>
                  <input
                    id="num-input"
                    type="number"
                    min={1}
                    max={99}
                    value={shirtNumber}
                    onChange={(e) => setShirtNumber(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="height-input">Height (cm)</label>
                  <input
                    id="height-input"
                    type="number"
                    min={158}
                    max={204}
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value) || 175)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="weight-input">Weight (kg)</label>
                  <input
                    id="weight-input"
                    type="number"
                    min={52}
                    max={102}
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value) || 68)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="style-select">Playing Style</label>
                  <select
                    id="style-select"
                    value={playingStyle}
                    onChange={(e) => setPlayingStyle(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white"
                  >
                    {['Complete Forward', 'Poacher', 'Inside Forward', 'Deep-Lying Playmaker', 'Box-to-Box', 'Ball-Playing Defender', 'Sweeper Keeper'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="arch-select">Player Archetype</label>
                  <select
                    id="arch-select"
                    value={archetype}
                    onChange={(e) => setArchetype(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-white"
                  >
                    {['Clinical Finisher', 'Creative Architect', 'Relentless Engine', 'Defensive Wall', 'Explosive Winger', 'Commanding Keeper'].map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Portrait Customizer */}
              <div className="bg-[#080E1A] border border-white/10 rounded-xl p-4 flex flex-col items-center gap-4">
                <PlayerPortrait appearance={appearance} shirtNumber={shirtNumber} size="xl" />
                <div className="w-full space-y-3">
                  <div>
                    <p className="text-xs text-slate-400 mb-1.5">Skin Tone</p>
                    <div className="flex gap-1.5 flex-wrap">
                      {SKIN_TONES.map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          aria-label={`Select skin tone ${tone}`}
                          onClick={() => setAppearance({ ...appearance, skinTone: tone })}
                          style={{ backgroundColor: tone }}
                          className={`w-6 h-6 rounded-full cursor-pointer border-2 ${appearance.skinTone === tone ? 'border-emerald-400' : 'border-transparent'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-1.5">Hair Color</p>
                    <div className="flex gap-1.5 flex-wrap">
                      {HAIR_COLORS.map((hc) => (
                        <button
                          key={hc}
                          type="button"
                          aria-label={`Select hair color ${hc}`}
                          onClick={() => setAppearance({ ...appearance, hairColor: hc })}
                          style={{ backgroundColor: hc }}
                          className={`w-6 h-6 rounded-full cursor-pointer border-2 ${appearance.hairColor === hc ? 'border-emerald-400' : 'border-transparent'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1" htmlFor="hair-select">Hairstyle</label>
                      <select
                        id="hair-select"
                        value={appearance.hairStyle}
                        onChange={(e) => setAppearance({ ...appearance, hairStyle: e.target.value as PlayerAppearance['hairStyle'] })}
                        className="w-full px-2 py-1.5 rounded bg-[#101829] border border-white/10 text-xs text-white"
                      >
                        {HAIR_STYLES.map((hs) => <option key={hs} value={hs}>{hs}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1" htmlFor="facial-select">Facial Hair</label>
                      <select
                        id="facial-select"
                        value={appearance.facialStyle}
                        onChange={(e) => setAppearance({ ...appearance, facialStyle: e.target.value as PlayerAppearance['facialStyle'] })}
                        className="w-full px-2 py-1.5 rounded bg-[#101829] border border-white/10 text-xs text-white"
                      >
                        {FACIAL_STYLES.map((fs) => <option key={fs} value={fs}>{fs}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm font-semibold text-white mb-2">Personality</p>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {PERSONALITIES.map((pers) => (
                    <button
                      key={pers}
                      type="button"
                      onClick={() => setPersonality(pers)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                        personality === pers
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                          : 'bg-[#080E1A] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {pers}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-white mb-2">Starting Pathway</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {PATHWAYS.map((pw) => (
                    <button
                      key={pw.name}
                      type="button"
                      onClick={() => setPathway(pw.name)}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                        pathway === pw.name
                          ? 'bg-emerald-600/15 border-emerald-500'
                          : 'bg-[#080E1A] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <p className="text-sm font-semibold text-white mb-1">{pw.name}</p>
                      <p className="text-xs text-slate-400 leading-relaxed">{pw.summary}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-white mb-2">Difficulty</p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {DIFFICULTIES.map((df) => (
                    <button
                      key={df.name}
                      type="button"
                      onClick={() => setDifficulty(df.name)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        difficulty === df.name
                          ? 'bg-emerald-600/15 border-emerald-500'
                          : 'bg-[#080E1A] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <p className="text-sm font-semibold text-white mb-1">{df.name}</p>
                      <p className="text-xs text-slate-400">{df.summary}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 pb-5 border-b border-white/10">
                <PlayerPortrait appearance={appearance} shirtNumber={shirtNumber} size="lg" />
                <div>
                  <h2 className="text-2xl font-bold text-white">
                    {firstName || 'Jamie'} {surname || 'Vance'}
                  </h2>
                  <p className="text-sm text-slate-300 mt-0.5">
                    {selectedCountry.flag} {selectedCountry.name} · Age {startingAge} · {primaryPosition}
                    {secondaryPosition && secondaryPosition !== primaryPosition ? ` / ${secondaryPosition}` : ''} · {preferredFoot} Foot
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {pathway} · {personality} Personality · {difficulty} Difficulty
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-[#080E1A] border border-white/10">
                  <p className="text-xs text-slate-400">Starting OVR</p>
                  <p className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">{previewStats.ovr}</p>
                </div>
                <div className="p-4 rounded-lg bg-[#080E1A] border border-white/10">
                  <p className="text-xs text-slate-400">Potential Range</p>
                  <p className="text-2xl font-bold text-white tabular-nums mt-1">{previewStats.potMin}–{previewStats.potMax}</p>
                </div>
                <div className="p-4 rounded-lg bg-[#080E1A] border border-white/10">
                  <p className="text-xs text-slate-400">Starting Squad</p>
                  <p className="text-lg font-semibold text-white mt-1">
                    {startingAge <= 17 ? `U${startingAge} Academy` : 'Reserve / Pro'}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#080E1A] border border-white/10">
                  <p className="text-xs text-slate-400">Starting Season</p>
                  <p className="text-2xl font-bold text-white tabular-nums mt-1">2026/27</p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-slate-300">
                <p className="font-semibold text-white mb-1">Initial Career Expectations</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  You will register with a domestic club matching your {pathway} background, report for daily training sessions, compete in youth or senior fixtures, and work toward your first professional contract and national team call-up.
                </p>
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="flex items-center justify-between pt-6 mt-6 border-t border-white/10">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#080E1A] border border-white/10 text-sm text-slate-300 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Previous
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                data-confirm-career="true"
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Begin Career
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
