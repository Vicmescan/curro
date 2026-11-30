import { fetchJson } from '@/lib/http';
import { detectSeniority } from '@/lib/seniority';
import { htmlToText } from '@/lib/text';
import type { Job } from '@/types/job';

import { formatSalaryRange, remoteLabel } from './shared';
import type { SearchQuery, SourceAdapter, SourcePage } from './types';

/*
 * Himalayas – https://himalayas.app/jobs/api/search
 * Verificado 2026-11-30: solo ofertas remotas. `q` + `country=Germany` filtra en servidor
 * (las que admiten trabajar desde Alemania). 20 por página con `page`; `pubDate` en segundos.
 * `seniority` viene ya clasificado: Entry-level, Mid-level, Senior, Manager, Director…
 */
const ENDPOINT = 'https://himalayas.app/jobs/api/search';
const PAGE_SIZE = 20;

interface HimalayasJob {
  title: string;
  companyName: string;
  companySlug?: string;
  employmentType?: string;
  minSalary: number | null;
  maxSalary: number | null;
  currency: string | null;
  salaryPeriod?: string;
  seniority: string[];
  locationRestrictions: string[];
  description: string;
  pubDate: number;
  applicationLink?: string;
  guid: string;
}

interface HimalayasResponse {
  jobs: HimalayasJob[];
  totalCount: number;
}

function toJob(j: HimalayasJob): Job {
  const description = htmlToText(j.description);
  return {
    id: `himalayas:${j.guid}`,
    source: 'himalayas',
    title: j.title.trim(),
    company: j.companyName.trim(),
    location: remoteLabel(j.locationRestrictions),
    remote: true,
    url: j.applicationLink ?? j.guid,
    postedAt: new Date(j.pubDate * 1000).toISOString(),
    description,
    salary: formatSalaryRange(j.minSalary, j.maxSalary, j.currency, j.salaryPeriod),
    seniority: detectSeniority(j.title, j.seniority, description),
  };
}

async function searchKeyword(keyword: string | undefined, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ country: 'Germany', page: String(page) });
  if (keyword) params.set('q', keyword);
  const res = await fetchJson<HimalayasResponse>(`${ENDPOINT}?${params}`, { signal });
  return { jobs: res.jobs.map(toJob), hasMore: page * PAGE_SIZE < res.totalCount };
}

export const himalayasSource: SourceAdapter = {
  id: 'himalayas',
  label: 'Himalayas',
  isConfigured: () => true,

  async search(query: SearchQuery, { page }, signal): Promise<SourcePage> {
    // Solo publica remoto: sin "incluir remoto" no aporta nada.
    if (!query.includeRemote) return { jobs: [], hasMore: false };
    const terms = query.keywords.length ? query.keywords : [undefined];
    const results = await Promise.all(terms.map((k) => searchKeyword(k, page, signal)));
    return { jobs: results.flatMap((r) => r.jobs), hasMore: results.some((r) => r.hasMore) };
  },
};
