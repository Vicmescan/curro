import { errorMessage } from '@/lib/http';
import { createKeywordFilter } from '@/lib/match';
import { normalizeCompany, normalizeTitle } from '@/lib/text';
import { isWithinDays, parsePostedAt } from '@/lib/time';
import { SOURCES, type SearchQuery, type SourceAdapter } from '@/sources';
import type { FollowedCompany, Job, SourceId } from '@/types/job';
import type { Preset } from '@/types/preset';

export interface SourceError {
  source: SourceId;
  message: string;
}

export interface PageParam {
  page: number;
  /** Fuentes que ya no tienen más resultados. */
  exhausted: SourceId[];
  /** Cursor de cada fuente que pagina por cursor. */
  cursors: Partial<Record<SourceId, string>>;
}

export interface SearchPage extends PageParam {
  jobs: Job[];
  errors: SourceError[];
  hasMore: boolean;
}

export const FIRST_PAGE: PageParam = { page: 1, exhausted: [], cursors: {} };

export function toSearchQuery(preset: Preset, companies: FollowedCompany[]): SearchQuery {
  return {
    keywords: preset.keywords,
    location: preset.location,
    radiusKm: preset.radiusKm,
    includeRemote: preset.includeRemote,
    maxAgeDays: preset.maxAgeDays,
    companies,
  };
}

export function activeSources(preset: Preset, disabled: readonly SourceId[]): SourceAdapter[] {
  return SOURCES.filter((s) => preset.sources.includes(s.id) && !disabled.includes(s.id) && s.isConfigured());
}

/** Pide una página a todas las fuentes en paralelo; una fuente caída no tumba al resto. */
export async function fetchSearchPage(
  sources: SourceAdapter[],
  query: SearchQuery,
  param: PageParam,
  signal?: AbortSignal,
): Promise<SearchPage> {
  const pending = sources.filter((s) => !param.exhausted.includes(s.id));
  const results = await Promise.allSettled(
    pending.map((s) => s.search(query, { page: param.page, cursor: param.cursors[s.id] }, signal)),
  );

  const matchesKeywords = createKeywordFilter(query.keywords);
  // La BA filtra por fecha de modificación y devuelve ofertas publicadas hace meses:
  // se aplica la antigüedad sobre la fecha de publicación para todas las fuentes.
  const isRelevant = (job: Job) => isWithinDays(job.postedAt, query.maxAgeDays) && matchesKeywords(job);
  const jobs: Job[] = [];
  const errors: SourceError[] = [];
  const exhausted = [...param.exhausted];
  const cursors = { ...param.cursors };

  results.forEach((result, i) => {
    const source = pending[i].id;
    if (result.status === 'fulfilled') {
      const { jobs: found, hasMore, cursor, warnings = [] } = result.value;
      jobs.push(...found.filter(isRelevant));
      if (!hasMore) exhausted.push(source);
      if (cursor) cursors[source] = cursor;
      if (warnings.length) errors.push({ source, message: warnings.join('; ') });
    } else {
      errors.push({ source, message: errorMessage(result.reason) });
    }
  });

  return {
    page: param.page,
    jobs,
    errors,
    exhausted,
    cursors,
    hasMore: sources.some((s) => !exhausted.includes(s.id)),
  };
}

const dedupeKey = (job: Job) => `${normalizeTitle(job.title)}|${normalizeCompany(job.company)}`;

/** Cuánta información trae una oferta; ante duplicados se queda la más completa. */
const richness = (job: Job) => (job.description ? 2 : 0) + (job.salary ? 1 : 0);

/** Une páginas, elimina duplicados (por id y por título+empresa) y ordena por fecha. */
export function mergeJobs(pages: readonly SearchPage[]): Job[] {
  const byKey = new Map<string, Job>();
  const seenIds = new Set<string>();

  for (const job of pages.flatMap((p) => p.jobs)) {
    if (seenIds.has(job.id)) continue;
    seenIds.add(job.id);
    const key = dedupeKey(job);
    const existing = byKey.get(key);
    if (!existing || richness(job) > richness(existing)) byKey.set(key, job);
  }

  return [...byKey.values()].sort((a, b) => parsePostedAt(b.postedAt) - parsePostedAt(a.postedAt));
}

/** Un aviso por fuente que haya fallado en alguna de las páginas cargadas. */
export function collectErrors(pages: readonly SearchPage[]): SourceError[] {
  const bySource = new Map<SourceId, SourceError>();
  for (const e of pages.flatMap((p) => p.errors)) bySource.set(e.source, e);
  return [...bySource.values()];
}
