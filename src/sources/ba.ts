import { fetchJson } from '@/lib/http';
import { detectSeniority } from '@/lib/seniority';
import { markdownToText } from '@/lib/text';
import type { Job } from '@/types/job';

import { formatSalaryRange } from './shared';
import type { SearchQuery, SourceAdapter, SourcePage } from './types';

/*
 * Bundesagentur für Arbeit – Jobsuche.
 * Verificado 2026-11-30: `/pc/v4/jobs` devuelve 403; la búsqueda vive en `/pc/v6/jobs`.
 * El detalle sigue en `/pc/v4/jobdetails/{base64(referenznummer)}` y viene en Markdown.
 * Ref: https://github.com/bundesAPI/jobsuche-api
 */
const BASE = 'https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc';
const HEADERS = { 'X-API-Key': 'jobboerse-jobsuche' };
const PAGE_SIZE = 50;

interface BaAddress {
  plz?: string;
  ort?: string;
  region?: string;
  land?: string;
}

interface BaListing {
  referenznummer: string;
  stellenangebotsTitel: string;
  firma?: string;
  stellenlokationen?: { adresse?: BaAddress }[];
  datumErsteVeroeffentlichung?: string;
  veroeffentlichungszeitraum?: { von?: string };
  aenderungsdatum?: string;
  homeofficemoeglich?: boolean;
  externeURL?: string;
  verguetungsangabe?: string;
  artDerVerguetung?: 'FESTGEHALT' | 'GEHALTSSPANNE' | string;
  festgehalt?: number;
  gehaltsspanneVon?: number;
  gehaltsspanneBis?: number;
}

interface BaSearchResponse {
  /** Ausente cuando la página está fuera de rango. */
  ergebnisliste?: BaListing[];
  maxErgebnisse?: number;
}

interface BaDetailResponse {
  stellenangebotsBeschreibung?: string;
}

const SALARY_PERIODS: Record<string, string> = {
  STUNDENLOHN: 'hourly',
  MONATSGEHALT: 'monthly',
  JAHRESGEHALT: 'yearly',
};

function formatSalary(l: BaListing): string | undefined {
  const period = SALARY_PERIODS[l.verguetungsangabe ?? ''] ?? 'yearly';
  const min = l.gehaltsspanneVon ?? l.festgehalt;
  const max = l.gehaltsspanneBis ?? l.festgehalt;
  return formatSalaryRange(min, max, 'EUR', period);
}

function formatLocation(l: BaListing): string {
  const places = (l.stellenlokationen ?? [])
    .map((s) => s.adresse?.ort)
    .filter((o): o is string => Boolean(o));
  const unique = [...new Set(places)];
  if (unique.length === 0) return 'Alemania';
  return unique.length > 1 ? `${unique[0]} (+${unique.length - 1})` : unique[0];
}

function toJob(l: BaListing): Job {
  return {
    id: `ba:${l.referenznummer}`,
    source: 'ba',
    title: l.stellenangebotsTitel.trim(),
    company: l.firma?.trim() || 'Empresa no indicada',
    location: formatLocation(l),
    remote: l.homeofficemoeglich === true,
    url: l.externeURL ?? `https://www.arbeitsagentur.de/jobsuche/jobdetail/${l.referenznummer}`,
    postedAt:
      l.datumErsteVeroeffentlichung ?? l.veroeffentlichungszeitraum?.von ?? l.aenderungsdatum ?? '',
    salary: formatSalary(l),
    seniority: detectSeniority(l.stellenangebotsTitel),
  };
}

interface BaCall {
  was?: string;
  /** Sin `wo` se busca en toda Alemania y se filtra por teletrabajo en cliente. */
  wo?: string;
  umkreis?: number;
}

function buildCalls(q: SearchQuery): BaCall[] {
  const terms: (string | undefined)[] = q.keywords.length ? q.keywords : [undefined];
  return terms.flatMap((was) => {
    const calls: BaCall[] = [];
    if (q.location.trim()) calls.push({ was, wo: q.location.trim(), umkreis: q.radiusKm });
    // La API no tiene un filtro de teletrabajo que funcione (`arbeitszeit=ho` devuelve 0).
    if (q.includeRemote) calls.push({ was });
    return calls;
  });
}

async function runCall(call: BaCall, q: SearchQuery, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({
    angebotsart: '1',
    page: String(page),
    size: String(PAGE_SIZE),
    veroeffentlichtseit: String(Math.min(100, Math.max(0, q.maxAgeDays))),
  });
  if (call.was) params.set('was', call.was);
  if (call.wo) params.set('wo', call.wo);
  if (call.umkreis) params.set('umkreis', String(call.umkreis));

  const res = await fetchJson<BaSearchResponse>(`${BASE}/v6/jobs?${params}`, { headers: HEADERS, signal });
  const listings = res.ergebnisliste ?? [];
  const relevant = call.wo ? listings : listings.filter((l) => l.homeofficemoeglich === true);
  return {
    jobs: relevant.map(toJob),
    hasMore: page * PAGE_SIZE < (res.maxErgebnisse ?? 0),
  };
}

/** btoa solo acepta latin1; las referencias de la BA son ASCII. */
const encodeRef = (ref: string) => btoa(ref);

export const baSource: SourceAdapter = {
  id: 'ba',
  label: 'Arbeitsagentur',
  isConfigured: () => true,

  async search(query, { page }, signal): Promise<SourcePage> {
    const results = await Promise.all(buildCalls(query).map((c) => runCall(c, query, page, signal)));
    return {
      jobs: results.flatMap((r) => r.jobs),
      hasMore: results.some((r) => r.hasMore),
    };
  },

  async fetchDescription(job, signal) {
    const ref = job.id.slice('ba:'.length);
    const detail = await fetchJson<BaDetailResponse>(`${BASE}/v4/jobdetails/${encodeRef(ref)}`, {
      headers: HEADERS,
      signal,
    });
    return detail.stellenangebotsBeschreibung
      ? markdownToText(detail.stellenangebotsBeschreibung)
      : undefined;
  },
};
