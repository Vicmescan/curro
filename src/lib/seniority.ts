import type { Seniority } from '@/types/job';

import { fold } from './text';

const PATTERNS: Record<Seniority, RegExp> = {
  werkstudent: /\b(werkstudent\w*|working student|studentische\w*|studentenjob|student job)\b/,
  praktikum: /\b(praktik\w*|pflichtpraktik\w*|intern|internship|ausbildung|azubi)\b/,
  junior: /\b(junior|jr|entry[- ]level|berufseinsteiger\w*|einsteiger\w*|graduate|absolvent\w*|trainee)\b/,
  mid: /\b(mid|mid[- ]level|midlevel|medior|intermediate)\b/,
  senior: /\b(senior|sr|snr)\b/,
  lead: /\b(lead|leads|tech lead|team ?lead\w*|teamleit\w*|leiter\w*|leitung|head of|engineering manager|director)\b/,
  principal: /\b(principal|staff|distinguished)\b/,
};

/** Pistas que dan algunas fuentes en sus etiquetas (p. ej. `job_types` de Arbeitnow). */
const HINT_PATTERNS: [Seniority, RegExp][] = [
  ['praktikum', /\b(internship|praktikum|intern)\b/],
  ['werkstudent', /\b(student|werkstudent)\b/],
  ['junior', /\b(berufseinsteiger|entry|graduate|junior)\b/],
  ['mid', /\b(mid|midweight|intermediate)\b/],
  ['senior', /\b(senior)\b/],
  ['lead', /\b(manager|fuhrungskraft|director|executive|head|lead)\b/],
];

const YEARS_OF_EXPERIENCE =
  /(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?(?:years?|jahre?n?)\b[^.\n]{0,40}?(?:experience|erfahrung|berufserfahrung)/;

function fromTitle(title: string): Seniority | undefined {
  const t = fold(title);
  if (PATTERNS.werkstudent.test(t)) return 'werkstudent';
  if (PATTERNS.praktikum.test(t)) return 'praktikum';
  // "Junior/Mid" o "Mid/Senior": prima el nivel más bajo que se menciona.
  if (PATTERNS.junior.test(t)) return 'junior';
  if (PATTERNS.mid.test(t)) return 'mid';
  if (PATTERNS.principal.test(t)) return 'principal';
  if (PATTERNS.lead.test(t)) return 'lead';
  if (PATTERNS.senior.test(t)) return 'senior';
  return undefined;
}

function fromHints(hints: readonly string[]): Seniority | undefined {
  const joined = fold(hints.join(' | '));
  return HINT_PATTERNS.find(([, re]) => re.test(joined))?.[0];
}

function fromDescription(description: string): Seniority | undefined {
  const match = fold(description).match(YEARS_OF_EXPERIENCE);
  if (!match) return undefined;
  const years = Number(match[1]);
  if (years <= 1) return 'junior';
  if (years <= 4) return 'mid';
  return 'senior';
}

/**
 * Detecta el nivel por orden de fiabilidad: título → etiquetas de la fuente →
 * años de experiencia pedidos en la descripción.
 */
export function detectSeniority(
  title: string,
  hints: readonly string[] = [],
  description?: string,
): Seniority | undefined {
  return (
    fromTitle(title) ??
    (hints.length ? fromHints(hints) : undefined) ??
    (description ? fromDescription(description) : undefined)
  );
}
