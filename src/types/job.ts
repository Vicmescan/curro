export const SOURCE_IDS = ['ba', 'arbeitnow', 'himalayas', 'jobicy', 'greenhouse', 'lever', 'ashby'] as const;

export type SourceId = (typeof SOURCE_IDS)[number];

export type AtsId = Extract<SourceId, 'greenhouse' | 'lever' | 'ashby'>;

/** Empresa seguida en un ATS: `slug` es el identificador del tablón (p. ej. `n26`). */
export interface FollowedCompany {
  ats: AtsId;
  slug: string;
  name: string;
}

export type Seniority = 'werkstudent' | 'praktikum' | 'junior' | 'mid' | 'senior' | 'lead' | 'principal';

export const SENIORITY_LEVELS: readonly Seniority[] = [
  'werkstudent',
  'praktikum',
  'junior',
  'mid',
  'senior',
  'lead',
  'principal',
];

export const SENIORITY_LABELS: Record<Seniority, string> = {
  werkstudent: 'Werkstudent',
  praktikum: 'Prácticas',
  junior: 'Junior',
  mid: 'Mid',
  senior: 'Senior',
  lead: 'Lead',
  principal: 'Principal',
};

/** Modelo común al que se normalizan todas las fuentes. */
export interface Job {
  /** Único entre fuentes: `${source}:${idNativo}`. */
  id: string;
  source: SourceId;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  /** ISO 8601. Puede ser solo fecha (`2026-11-30`) si la fuente no da hora. */
  postedAt: string;
  /** Texto plano ya limpio de HTML/Markdown. */
  description?: string;
  salary?: string;
  seniority?: Seniority;
}
