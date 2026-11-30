import { createPersistedStore, useStore } from '@/lib/persisted-store';
import { SOURCE_IDS, type FollowedCompany, type Job, type SourceId } from '@/types/job';
import { DEFAULT_PRESET, type Preset } from '@/types/preset';

const DAY = 86_400_000;
/** Las marcas de "visto" caducan para que el almacenamiento no crezca sin límite. */
const SEEN_TTL = 120 * DAY;

// ---------- Presets ----------

const PRESETS_SCHEMA = 2;

interface PresetsState {
  presets: Preset[];
  activeId: string;
  schemaVersion?: number;
}

const INITIAL_PRESETS: PresetsState = {
  presets: [DEFAULT_PRESET],
  activeId: DEFAULT_PRESET.id,
  schemaVersion: PRESETS_SCHEMA,
};

/** Palabras clave del preset por defecto en la versión 1, para actualizarlo si no se tocó. */
const V1_DEFAULT_KEYWORDS = ['Shopware Developer', 'Frontend Developer'];

/** v1 → v2: se quita Adzuna, se añaden Himalayas y Jobicy, y palabras clave en alemán. */
function migratePresets(s: PresetsState): PresetsState {
  if (!s.presets.length) return INITIAL_PRESETS;
  if ((s.schemaVersion ?? 1) >= PRESETS_SCHEMA) return s;

  const presets = s.presets.map((p) => {
    const sources = p.sources.filter((id) => SOURCE_IDS.includes(id));
    for (const added of ['himalayas', 'jobicy'] as const) if (!sources.includes(added)) sources.push(added);
    const untouchedDefault =
      p.id === DEFAULT_PRESET.id && p.keywords.join('|') === V1_DEFAULT_KEYWORDS.join('|');
    return { ...p, sources, keywords: untouchedDefault ? DEFAULT_PRESET.keywords : p.keywords };
  });
  return { ...s, presets, schemaVersion: PRESETS_SCHEMA };
}

export const presetsStore = createPersistedStore<PresetsState>('presets:v1', INITIAL_PRESETS, migratePresets);

export function useActivePreset(): Preset {
  const { presets, activeId } = useStore(presetsStore);
  return presets.find((p) => p.id === activeId) ?? presets[0];
}

export function setActivePreset(id: string) {
  presetsStore.set((s) => ({ ...s, activeId: id }));
}

export function savePreset(preset: Preset) {
  presetsStore.set((s) => {
    const exists = s.presets.some((p) => p.id === preset.id);
    return {
      ...s,
      presets: exists ? s.presets.map((p) => (p.id === preset.id ? preset : p)) : [...s.presets, preset],
    };
  });
}

export function deletePreset(id: string) {
  presetsStore.set((s) => {
    const presets = s.presets.filter((p) => p.id !== id);
    if (presets.length === 0) return s;
    return { presets, activeId: s.activeId === id ? presets[0].id : s.activeId };
  });
}

// ---------- Fuentes activadas globalmente ----------

export const disabledSourcesStore = createPersistedStore<SourceId[]>('sources:disabled:v1', []);

export function toggleSourceEnabled(id: SourceId) {
  disabledSourcesStore.set((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
}

// ---------- Empresas que sigo (ATS) ----------

export const companiesStore = createPersistedStore<FollowedCompany[]>('companies:v1', []);

const sameCompany = (a: FollowedCompany, b: FollowedCompany) => a.ats === b.ats && a.slug === b.slug;

export function followCompany(company: FollowedCompany) {
  companiesStore.set((s) => [...s.filter((c) => !sameCompany(c, company)), company]);
}

export function unfollowCompany(company: FollowedCompany) {
  companiesStore.set((s) => s.filter((c) => !sameCompany(c, company)));
}

// ---------- Favoritos ----------

export interface FavoriteEntry {
  job: Job;
  savedAt: number;
}

export const favoritesStore = createPersistedStore<Record<string, FavoriteEntry>>('favorites:v1', {});

export function toggleFavorite(job: Job) {
  favoritesStore.set((s) => {
    const next = { ...s };
    if (next[job.id]) delete next[job.id];
    else next[job.id] = { job, savedAt: Date.now() };
    return next;
  });
}

// ---------- Descartadas ----------

export const discardedStore = createPersistedStore<Record<string, number>>('discarded:v1', {});

export function discardJob(id: string) {
  discardedStore.set((s) => ({ ...s, [id]: Date.now() }));
  favoritesStore.set((s) => {
    if (!s[id]) return s;
    const next = { ...s };
    delete next[id];
    return next;
  });
}

export function clearDiscarded() {
  discardedStore.set({});
}

// ---------- Vistas (para marcar "nueva") ----------

export const seenStore = createPersistedStore<Record<string, number>>('seen:v1', {}, (s) => {
  const cutoff = Date.now() - SEEN_TTL;
  return Object.fromEntries(Object.entries(s).filter(([, t]) => t >= cutoff));
});

export function markSeen(ids: string[]) {
  const current = seenStore.get();
  const unseen = ids.filter((id) => !(id in current));
  if (unseen.length === 0) return;
  const now = Date.now();
  seenStore.set((s) => ({ ...s, ...Object.fromEntries(unseen.map((id) => [id, now])) }));
}

/** Vistas al arrancar la app: "nueva" = no vista antes de esta sesión. */
let seenAtStartup: Readonly<Record<string, number>> = {};

export function isNewThisSession(id: string): boolean {
  return !(id in seenAtStartup);
}

export const storesReady = Promise.all([
  presetsStore.ready,
  disabledSourcesStore.ready,
  companiesStore.ready,
  favoritesStore.ready,
  discardedStore.ready,
  seenStore.ready,
]).then(() => {
  seenAtStartup = seenStore.get();
});
