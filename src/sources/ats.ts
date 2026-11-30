import { errorMessage, fetchJson } from '@/lib/http';
import { matchesLocation } from '@/lib/match';
import { detectSeniority } from '@/lib/seniority';
import { htmlToText } from '@/lib/text';
import type { AtsId, FollowedCompany, Job } from '@/types/job';

import { formatSalaryRange } from './shared';
import type { SearchQuery, SourceAdapter, SourcePage } from './types';

/*
 * Tablones públicos de ATS por empresa (verificado 2026-11-30, sin key):
 * - Greenhouse: { jobs[], meta.total }. `content` viene con el HTML escapado (&lt;p&gt;).
 * - Lever: array. `workplaceType` remote|hybrid|onsite, `createdAt` en ms, 404 si no existe.
 * - Ashby: { jobs[] }. `isRemote`, `workplaceType`, `publishedAt`, `descriptionHtml`.
 * Cada endpoint devuelve todas las ofertas de la empresa de una vez (sin paginación).
 */

// ---------- Greenhouse ----------

interface GreenhouseJob {
  id: number;
  title: string;
  company_name?: string;
  location?: { name?: string };
  absolute_url: string;
  first_published?: string;
  updated_at: string;
  content?: string;
}

async function fetchGreenhouse(c: FollowedCompany, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetchJson<{ jobs: GreenhouseJob[] }>(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs?content=true`,
    { signal },
  );
  return res.jobs.map((j) => {
    const location = j.location?.name?.trim() ?? '';
    const description = j.content ? htmlToText(j.content) : undefined;
    return {
      id: `greenhouse:${c.slug}:${j.id}`,
      source: 'greenhouse',
      title: j.title.trim(),
      company: j.company_name?.trim() || c.name,
      location,
      remote: /remote|home ?office/i.test(location),
      url: j.absolute_url,
      postedAt: j.first_published ?? j.updated_at,
      description,
      seniority: detectSeniority(j.title, [], description),
    };
  });
}

// ---------- Lever ----------

interface LeverJob {
  id: string;
  text: string;
  categories: { location?: string; allLocations?: string[]; commitment?: string };
  country?: string;
  workplaceType?: string;
  createdAt: number;
  hostedUrl: string;
  descriptionPlain?: string;
  lists?: { text: string; content: string }[];
  additionalPlain?: string;
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
}

function leverDescription(j: LeverJob): string {
  const sections = (j.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`);
  return [j.descriptionPlain, ...sections, j.additionalPlain].filter(Boolean).join('\n\n').trim();
}

async function fetchLever(c: FollowedCompany, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetchJson<LeverJob[]>(
    `https://api.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`,
    { signal },
  );
  return res.map((j) => {
    const places = j.categories.allLocations?.length ? j.categories.allLocations : [j.categories.location ?? ''];
    const description = leverDescription(j);
    return {
      id: `lever:${c.slug}:${j.id}`,
      source: 'lever',
      title: j.text.trim(),
      company: c.name,
      location: [...places.filter(Boolean), j.country === 'DE' ? 'Germany' : ''].filter(Boolean).join(' · '),
      remote: j.workplaceType === 'remote',
      url: j.hostedUrl,
      postedAt: new Date(j.createdAt).toISOString(),
      description,
      salary: j.salaryRange
        ? formatSalaryRange(j.salaryRange.min, j.salaryRange.max, j.salaryRange.currency, j.salaryRange.interval)
        : undefined,
      seniority: detectSeniority(j.text, [], description),
    };
  });
}

// ---------- Ashby ----------

interface AshbyJob {
  id: string;
  title: string;
  location?: string;
  secondaryLocations?: { location?: string }[];
  address?: { postalAddress?: { addressCountry?: string } };
  isRemote?: boolean;
  workplaceType?: string | null;
  isListed?: boolean;
  publishedAt: string;
  jobUrl: string;
  descriptionHtml?: string;
  descriptionPlain?: string;
  compensation?: { compensationTierSummary?: string | null };
}

async function fetchAshby(c: FollowedCompany, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetchJson<{ jobs: AshbyJob[] }>(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.slug)}?includeCompensation=true`,
    { signal },
  );
  return res.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const places = [j.location, ...(j.secondaryLocations ?? []).map((s) => s.location)];
      const country = j.address?.postalAddress?.addressCountry;
      const description = j.descriptionPlain?.trim() || (j.descriptionHtml ? htmlToText(j.descriptionHtml) : undefined);
      return {
        id: `ashby:${c.slug}:${j.id}`,
        source: 'ashby',
        title: j.title.trim(),
        company: c.name,
        location: [...new Set([...places, country].filter((p): p is string => Boolean(p?.trim())))].join(' · '),
        remote: j.isRemote === true || j.workplaceType === 'Remote',
        url: j.jobUrl,
        postedAt: j.publishedAt,
        description,
        salary: j.compensation?.compensationTierSummary ?? undefined,
        seniority: detectSeniority(j.title, [], description),
      };
    });
}

// ---------- Adaptadores ----------

const FETCHERS: Record<AtsId, (c: FollowedCompany, signal?: AbortSignal) => Promise<Job[]>> = {
  greenhouse: fetchGreenhouse,
  lever: fetchLever,
  ashby: fetchAshby,
};

function createAtsSource(id: AtsId, label: string): SourceAdapter {
  return {
    id,
    label,
    isConfigured: () => true,

    async search(query: SearchQuery, { page }, signal): Promise<SourcePage> {
      const companies = query.companies.filter((c) => c.ats === id);
      if (page > 1 || companies.length === 0) return { jobs: [], hasMore: false };

      const results = await Promise.allSettled(companies.map((c) => FETCHERS[id](c, signal)));
      const failures = results.flatMap((r, i) =>
        r.status === 'rejected' ? [`${companies[i].name}: ${errorMessage(r.reason)}`] : [],
      );
      if (failures.length === companies.length) throw new Error(failures.join('; '));

      const jobs = results
        .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
        .filter((j) => matchesLocation(j, query));
      return { jobs, hasMore: false, warnings: failures };
    },
  };
}

export const greenhouseSource = createAtsSource('greenhouse', 'Greenhouse');
export const leverSource = createAtsSource('lever', 'Lever');
export const ashbySource = createAtsSource('ashby', 'Ashby');

// ---------- Alta de empresas ----------

const URL_PATTERNS: [AtsId, RegExp][] = [
  ['greenhouse', /greenhouse\.io\/(?:v1\/boards\/|embed\/job_board\?for=)?([\w.-]+)/i],
  ['lever', /lever\.co\/(?:v0\/postings\/)?([\w.-]+)/i],
  ['ashby', /ashbyhq\.com\/(?:posting-api\/job-board\/)?([\w.%-]+)/i],
];

/** Acepta un slug ("n26") o la URL del tablón de empleo ("https://jobs.lever.co/spotify"). */
export function parseCompanyInput(input: string, fallbackAts: AtsId): { ats: AtsId; slug: string } | null {
  const text = input.trim();
  for (const [ats, re] of URL_PATTERNS) {
    const m = text.match(re);
    if (m) return { ats, slug: decodeURIComponent(m[1]) };
  }
  if (/^[\w.%-]+$/.test(text)) return { ats: fallbackAts, slug: text };
  return null;
}

const prettify = (slug: string) => slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Comprueba que el tablón existe y devuelve la empresa lista para guardar + nº de ofertas. */
export async function verifyCompany(ats: AtsId, slug: string): Promise<{ company: FollowedCompany; count: number }> {
  const draft: FollowedCompany = { ats, slug, name: prettify(slug) };
  const jobs = await FETCHERS[ats](draft);
  const name = ats === 'greenhouse' ? jobs[0]?.company || draft.name : draft.name;
  return { company: { ...draft, name }, count: jobs.length };
}
