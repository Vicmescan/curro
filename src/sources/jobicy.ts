import { fetchJson } from '@/lib/http';
import { detectSeniority } from '@/lib/seniority';
import { htmlToText } from '@/lib/text';
import type { Job } from '@/types/job';

import { formatSalaryRange, remoteLabel } from './shared';
import type { SourceAdapter, SourcePage } from './types';

/*
 * Jobicy – https://jobicy.com/api/jobs (el endpoint v2 es "legacy").
 * Verificado 2026-11-30: solo remoto. `geo=germany` y `tag` filtran en servidor.
 * Paginación por cursor (`nextCursor` → `cursor`). Piden citar Jobicy y enlazar a la oferta original.
 */
const ENDPOINT = 'https://jobicy.com/api/jobs';
const PAGE_SIZE = 50;

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo: string;
  jobLevel?: string;
  jobType?: string[];
  jobDescription: string;
  pubDate: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  salaryPeriod?: string;
}

interface JobicyResponse {
  jobs?: JobicyJob[];
  hasMore?: boolean;
  nextCursor?: string;
}

/** Un cursor por palabra clave; `null` = esa búsqueda ya no tiene más páginas. */
type Cursors = Record<string, string | null>;

function toJob(j: JobicyJob): Job {
  const description = htmlToText(j.jobDescription);
  return {
    id: `jobicy:${j.id}`,
    source: 'jobicy',
    title: htmlToText(j.jobTitle),
    company: j.companyName.trim(),
    location: remoteLabel(j.jobGeo.split(',')),
    remote: true,
    url: j.url,
    postedAt: j.pubDate,
    description,
    salary: formatSalaryRange(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod),
    seniority: detectSeniority(j.jobTitle, [j.jobLevel ?? '', ...(j.jobType ?? [])], description),
  };
}

export const jobicySource: SourceAdapter = {
  id: 'jobicy',
  label: 'Jobicy',
  isConfigured: () => true,

  async search(query, { cursor }, signal): Promise<SourcePage> {
    if (!query.includeRemote) return { jobs: [], hasMore: false };
    const previous: Cursors = cursor ? JSON.parse(cursor) : {};
    const terms = query.keywords.length ? query.keywords : [''];
    const pending = terms.filter((t) => previous[t] !== null);

    const responses = await Promise.all(
      pending.map((tag) => {
        const params = new URLSearchParams({ geo: 'germany', count: String(PAGE_SIZE) });
        if (tag) params.set('tag', tag);
        if (previous[tag]) params.set('cursor', previous[tag]);
        return fetchJson<JobicyResponse>(`${ENDPOINT}?${params}`, { signal });
      }),
    );

    const next: Cursors = { ...previous };
    responses.forEach((r, i) => {
      next[pending[i]] = r.hasMore && r.nextCursor ? r.nextCursor : null;
    });

    return {
      jobs: responses.flatMap((r) => (r.jobs ?? []).map(toJob)),
      hasMore: Object.values(next).some((c) => c !== null),
      cursor: JSON.stringify(next),
    };
  },
};
