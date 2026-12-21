import { GameState, SaveSlotMetadata } from '../types/game';
import { createInitialSignatureMoves } from './signatureMovesEngine';
import { computeAllLeagueRankings } from './leagueRankingEngine';
import { createInternationalTournaments } from './internationalTournamentsEngine';
import { reconcileTrophiesFromState } from './careerEngine';
import { ALL_COUNTRIES } from '../data/countriesAndLeagues';

const DB_NAME = 'rising_star_v8_db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const INDEX_KEY = 'rs_v8_save_index';
const AUTOSAVE_FALLBACK_KEY = 'rs_v8_autosave_fallback';

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SAVES)) {
        db.createObjectStore(STORE_SAVES, { keyPath: 'saveId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function extractSaveMetadata(state: GameState, slotName: string): SaveSlotMetadata {
  const club = state.clubs.find((c) => c.id === state.player.clubId);
  return {
    saveId: state.saveId,
    slotName,
    playerName: `${state.player.firstName} ${state.player.surname}`,
    age: state.player.age,
    ovr: state.player.ovr,
    clubName: club?.name || 'Free Agent',
    season: state.season,
    currentDate: state.currentDate,
    pathway: state.player.pathway,
    difficulty: state.settings.difficulty,
    updatedAt: new Date().toISOString(),
    version: state.version,
  };
}

export function listSaveSlots(): SaveSlotMetadata[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSaveIndex(list: SaveSlotMetadata[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(INDEX_KEY, JSON.stringify(list));
}

export async function saveCareerSlot(state: GameState, slotName?: string): Promise<SaveSlotMetadata> {
  const name = slotName || `${state.player.firstName} ${state.player.surname} — ${state.season}`;
  const updatedState: GameState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  const meta = extractSaveMetadata(updatedState, name);

  if (isIndexedDbAvailable()) {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        tx.objectStore(STORE_SAVES).put({ saveId: updatedState.saveId, payload: updatedState });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // Fallback if IndexedDB quota/privacy mode restricts writes
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`${AUTOSAVE_FALLBACK_KEY}_${updatedState.saveId}`, JSON.stringify(updatedState));
      }
    }
  } else if (typeof localStorage !== 'undefined') {
    localStorage.setItem(`${AUTOSAVE_FALLBACK_KEY}_${updatedState.saveId}`, JSON.stringify(updatedState));
  }

  const index = listSaveSlots().filter((s) => s.saveId !== meta.saveId);
  index.unshift(meta);
  writeSaveIndex(index);
  return meta;
}

export async function loadCareerSlot(saveId: string): Promise<GameState | null> {
  if (isIndexedDbAvailable()) {
    try {
      const db = await openDatabase();
      const record = await new Promise<{ saveId: string; payload: GameState } | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readonly');
        const req = tx.objectStore(STORE_SAVES).get(saveId);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (record?.payload && validateGameState(record.payload).valid) {
        const beforeTrophies = JSON.stringify(record.payload.trophies || []);
        const beforeHistory = JSON.stringify((record.payload.seasonHistory || []).map((s) => s.trophies || []));
        const hadCupTracking = record.payload.player.stats.currentSeasonCup !== undefined;
        const hydrated = hydrateV10Defaults(record.payload);
        if (
          JSON.stringify(hydrated.trophies || []) !== beforeTrophies ||
          JSON.stringify((hydrated.seasonHistory || []).map((s) => s.trophies || [])) !== beforeHistory ||
          !hadCupTracking
        ) {
          await saveCareerSlot(hydrated);
        }
        return hydrated;
      }
    } catch {
      // Try fallback
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`${AUTOSAVE_FALLBACK_KEY}_${saveId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (validateGameState(parsed).valid) {
          const beforeTrophies = JSON.stringify(parsed.trophies || []);
          const beforeHistory = JSON.stringify((parsed.seasonHistory || []).map((s: { trophies?: string[] }) => s.trophies || []));
          const hadCupTracking = parsed.player?.stats?.currentSeasonCup !== undefined;
          const hydrated = hydrateV10Defaults(parsed);
          if (
            JSON.stringify(hydrated.trophies || []) !== beforeTrophies ||
            JSON.stringify((hydrated.seasonHistory || []).map((s) => s.trophies || [])) !== beforeHistory ||
            !hadCupTracking
          ) {
            await saveCareerSlot(hydrated);
          }
          return hydrated;
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function deleteCareerSlot(saveId: string): Promise<void> {
  if (isIndexedDbAvailable()) {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        tx.objectStore(STORE_SAVES).delete(saveId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // ignore
    }
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(`${AUTOSAVE_FALLBACK_KEY}_${saveId}`);
    const next = listSaveSlots().filter((s) => s.saveId !== saveId);
    writeSaveIndex(next);
  }
}

export function exportCareerJson(state: GameState): string {
  return JSON.stringify(
    {
      format: 'RISING_STAR_2_V8_SAVE',
      version: state.version,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2
  );
}

export function validateGameState(candidate: unknown): { valid: boolean; reason?: string } {
  if (!candidate || typeof candidate !== 'object') {
    return { valid: false, reason: 'Invalid JSON object.' };
  }
  const obj = candidate as Partial<GameState>;
  if (!obj.player || !obj.player.firstName || !obj.player.attributes) {
    return { valid: false, reason: 'Missing player profile or attribute blocks.' };
  }
  if (!Array.isArray(obj.clubs) || obj.clubs.length === 0 || !Array.isArray(obj.leagues)) {
    return { valid: false, reason: 'Missing football world club/league database.' };
  }
  if (!obj.worldCup || !Array.isArray(obj.worldCup.teams)) {
    return { valid: false, reason: 'Missing World Cup tournament state.' };
  }
  return { valid: true };
}

export function hydrateV10Defaults(raw: GameState): GameState {
  const sigMoves =
    Array.isArray(raw.signatureMoves) && raw.signatureMoves.length > 0
      ? raw.signatureMoves
      : createInitialSignatureMoves();
  const leagueRankings =
    Array.isArray(raw.leagueRankings) && raw.leagueRankings.length > 0
      ? raw.leagueRankings
      : computeAllLeagueRankings(
          raw.leagues || [],
          raw.countries || [],
          raw.clubs || [],
          raw.aiPlayers || [],
          raw.competitions || []
        );

  const existingCountries = Array.isArray(raw.countries) ? raw.countries : [];
  const existingCountryIds = new Set(existingCountries.map((c) => c.id));
  const mergedCountries = [
    ...existingCountries,
    ...ALL_COUNTRIES.filter((c) => !existingCountryIds.has(c.id)),
  ];

  const freshIntl = createInternationalTournaments(mergedCountries, raw.season || 2026);
  const freshById = new Map(freshIntl.map((t) => [t.id, t]));
  const internationalTournaments =
    Array.isArray(raw.internationalTournaments) && raw.internationalTournaments.length > 0
      ? raw.internationalTournaments.map((t) => {
          const hasForeignTeam =
            !Array.isArray(t.teams) || t.teams.some((tm) => tm.confederation !== t.confederation);
          const isLegacySmallAsianCup =
            t.id === 'intl_asian_cup' &&
            t.phase === 'GroupStage' &&
            t.groupMatches.every((m) => !m.played) &&
            t.teams.length < 16;
          if ((hasForeignTeam || isLegacySmallAsianCup) && freshById.has(t.id)) {
            const replacement = freshById.get(t.id)!;
            return {
              ...replacement,
              history: Array.isArray(t.history) ? t.history : replacement.history,
            };
          }
          return t;
        })
      : freshIntl;

  const hydrated: GameState = {
    ...raw,
    countries: mergedCountries,
    settings: {
      difficulty: raw.settings?.difficulty || 'Normal',
      matchMode: raw.settings?.matchMode || 'Hybrid',
      autosave: raw.settings?.autosave ?? true,
      worldCupFormat: raw.settings?.worldCupFormat || '48-Team',
      simSpeed: raw.settings?.simSpeed || 'Normal',
      keyMomentFrequency: raw.settings?.keyMomentFrequency || 'Selective',
    },
    signatureMoves: sigMoves,
    decisionMemory: raw.decisionMemory || {
      entries: [],
      tendencies: {
        riskAppetite: 50,
        creativity: 50,
        reliability: 55,
        professionalism: 60,
        composureUnderPressure: 55,
        teamOrientation: 55,
      },
      recentMatchActionIds: [],
      lastTurnaroundNotes: [],
    },
    leagueRankings,
    leagueRankingHistory: Array.isArray(raw.leagueRankingHistory) ? raw.leagueRankingHistory : [],
    trophies: Array.isArray(raw.trophies) ? [...raw.trophies] : [],
    internationalTournaments,
  };
  reconcileTrophiesFromState(hydrated);
  return hydrated;
}

export function importCareerJson(rawJson: string): { state?: GameState; error?: string } {
  try {
    const parsed = JSON.parse(rawJson);
    const candidate = parsed?.state ? parsed.state : parsed;
    const check = validateGameState(candidate);
    if (!check.valid) {
      return { error: check.reason || 'Corrupted or incompatible save file.' };
    }
    const imported: GameState = hydrateV10Defaults({
      ...(candidate as GameState),
      updatedAt: new Date().toISOString(),
    });
    return { state: imported };
  } catch {
    return { error: 'Could not parse JSON save file.' };
  }
}
