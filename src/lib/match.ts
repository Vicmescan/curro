import type { Job } from '@/types/job';

import { compact, fold } from './text';

/** Palabras de rol que no aportan a la relevancia ("Frontend Developer" ≈ "Frontend-Entwickler"). */
const ROLE_WORDS = new Set([
  'developer',
  'developerin',
  'entwickler',
  'entwicklerin',
  'engineer',
  'engineering',
  'programmer',
  'programmierer',
  'programmiererin',
  'dev',
  'software',
  'softwareentwickler',
  'mwd',
  'wmd',
]);

const ROLE_IN_TITLE = /(develop|entwickl|engineer|programm|\bdev\b)/;

interface KeywordMatcher {
  /** Términos que deben aparecer (comparados sin espacios ni guiones). */
  core: string[];
}

function toMatcher(keyword: string): KeywordMatcher {
  const core = fold(keyword)
    .split(/\s+/)
    .map(compact)
    .filter((w) => w && !ROLE_WORDS.has(w));
  return { core };
}

/** Menciones mínimas en la descripción para que cuente (1–2 suelen ser de pasada). */
const MIN_DESCRIPTION_MENTIONS = 3;

function containsAll(haystack: string, needles: string[]): boolean {
  return needles.every((n) => haystack.includes(n));
}

function mentionsAll(haystack: string, needles: string[], times: number): boolean {
  return needles.every((n) => haystack.split(n).length - 1 >= times);
}

/**
 * Filtro de relevancia común a todas las fuentes. Hace falta porque la BA hace
 * búsqueda difusa ("Shopware" devuelve "Hausmeister") y Arbeitnow no filtra nada.
 *
 * Una oferta encaja con una palabra clave si:
 * - el título contiene sus términos principales ("shopware", "frontend"), o
 * - el título es de un puesto técnico y la descripción menciona esos términos
 *   varias veces (p. ej. "PHP Developer" centrado en Shopware).
 */
export function createKeywordFilter(keywords: string[]): (job: Job) => boolean {
  const matchers = keywords.map(toMatcher).filter((m) => m.core.length > 0);
  const onlyRoleWords = keywords.length > 0 && matchers.length === 0;

  return (job) => {
    if (keywords.length === 0) return true;
    const title = fold(job.title);
    const titleCompact = compact(job.title);
    if (onlyRoleWords) return ROLE_IN_TITLE.test(title);

    if (matchers.some(({ core }) => containsAll(titleCompact, core))) return true;
    if (!job.description || !ROLE_IN_TITLE.test(title)) return false;
    const description = compact(job.description);
    return matchers.some(({ core }) => mentionsAll(description, core, MIN_DESCRIPTION_MENTIONS));
  };
}

const CITY_ALIASES: string[][] = [
  ['munchen', 'munich'],
  ['koln', 'cologne'],
  ['nurnberg', 'nuremberg'],
  ['hannover', 'hanover'],
];

const GERMAN_PLACES = [
  'germany',
  'deutschland',
  'berlin',
  'hamburg',
  'munchen',
  'munich',
  'koln',
  'cologne',
  'frankfurt',
  'stuttgart',
  'dusseldorf',
  'leipzig',
  'dortmund',
  'essen',
  'bremen',
  'dresden',
  'hannover',
  'nurnberg',
  'nuremberg',
  'duisburg',
  'bochum',
  'wuppertal',
  'bielefeld',
  'bonn',
  'munster',
  'mannheim',
  'karlsruhe',
  'augsburg',
  'wiesbaden',
  'aachen',
  'kiel',
  'freiburg',
  'potsdam',
  'heidelberg',
  'darmstadt',
  'regensburg',
  'mainz',
  'ulm',
  'erlangen',
  'jena',
  'rostock',
  'magdeburg',
  'braunschweig',
  'kassel',
  'lubeck',
  'osnabruck',
  'wurzburg',
  'ingolstadt',
  'wolfsburg',
  'gottingen',
];

/** Zonas amplias que incluyen Alemania. */
const EUROPE_WIDE = /\b(europe|european|emea|dach|eu|cet|cest)\b/;
/** Palabras que no indican país: "Remote", "Remote job", "Anywhere"… */
const NO_COUNTRY = /\b(remote|remotely|job|jobs|anywhere|worldwide|global|weltweit|fully|100|work from home|wfh|home ?office)\b/g;

/**
 * ¿Se puede hacer este remoto desde Alemania? Sí si menciona Alemania, una ciudad alemana o
 * Europa; también si no menciona ningún país ("Remote", "Anywhere"). "Remote, United States", no.
 */
export function isRemoteFromGermany(location: string): boolean {
  const l = fold(location);
  if (GERMAN_PLACES.some((p) => l.includes(p)) || EUROPE_WIDE.test(l)) return true;
  return l.replace(NO_COUNTRY, '').replace(/[^a-z]+/g, '') === '';
}

/** Coincidencia por nombre de ciudad, para fuentes sin búsqueda geográfica. */
export function matchesCity(location: string, city: string): boolean {
  if (!city.trim()) return false;
  const l = fold(location);
  const c = fold(city.trim());
  const names = CITY_ALIASES.find((group) => group.includes(c)) ?? [c];
  return names.some((name) => l.includes(name));
}

export interface LocationQuery {
  location: string;
  includeRemote: boolean;
}

/** Filtro de ubicación para fuentes que no filtran en servidor. */
export function matchesLocation(job: Pick<Job, 'location' | 'remote'>, query: LocationQuery): boolean {
  if (matchesCity(job.location, query.location)) return true;
  return query.includeRemote && job.remote && isRemoteFromGermany(job.location);
}
