import { fetchJson } from '@/lib/http';
import { matchesLocation } from '@/lib/match';
import { detectSeniority } from '@/lib/seniority';
import { htmlToText } from '@/lib/text';
import type { Job } from '@/types/job';

import type { SourceAdapter, SourcePage } from './types';

/*
 * Arbeitnow – https://www.arbeitnow.com/api/job-board-api
 * Verificado 2026-11-30: 300 ofertas por página ordenadas por `created_at` (unix, segundos).
 * Ignora `search` y `remote`, y no devuelve `visa_sponsorship`: todo se filtra en cliente.
 * Límite: 50 peticiones/minuto.
 */
const ENDPOINT = 'https://www.arbeitnow.com/api/job-board-api';
/** Páginas de la API que se piden por cada página de la app (~900 ofertas antes de filtrar). */
const API_PAGES_PER_PAGE = 3;

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags: string[];
  job_types: string[];
  location: string;
  created_at: number;
}

interface ArbeitnowResponse {
  data: ArbeitnowJob[];
  links: { next: string | null };
}

function toJob(j: ArbeitnowJob): Job {
  const description = htmlToText(j.description);
  return {
    id: `arbeitnow:${j.slug}`,
    source: 'arbeitnow',
    title: j.title.trim(),
    company: j.company_name.trim(),
    location: j.location || (j.remote ? 'Remoto' : ''),
    remote: j.remote,
    url: j.url,
    postedAt: new Date(j.created_at * 1000).toISOString(),
    description,
    seniority: detectSeniority(j.title, j.job_types, description),
  };
}

export const arbeitnowSource: SourceAdapter = {
  id: 'arbeitnow',
  label: 'Arbeitnow',
  isConfigured: () => true,

  async search(query, { page }, signal): Promise<SourcePage> {
    const first = (page - 1) * API_PAGES_PER_PAGE + 1;
    const responses = await Promise.all(
      Array.from({ length: API_PAGES_PER_PAGE }, (_, i) =>
        fetchJson<ArbeitnowResponse>(`${ENDPOINT}?page=${first + i}`, { signal }),
      ),
    );

    const minCreatedAt = Date.now() / 1000 - query.maxAgeDays * 86_400;
    const raw = responses.flatMap((r) => r.data);
    // Se filtra antes de limpiar el HTML, que es lo costoso.
    const jobs = raw
      .filter((j) => j.created_at >= minCreatedAt && matchesLocation(j, query))
      .map(toJob);

    const last = responses[responses.length - 1];
    const oldest = raw.length ? Math.min(...raw.map((j) => j.created_at)) : 0;
    return { jobs, hasMore: Boolean(last.links.next) && oldest >= minCreatedAt };
  },
};
