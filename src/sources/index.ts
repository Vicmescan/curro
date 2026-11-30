import type { SourceId } from '@/types/job';

import { arbeitnowSource } from './arbeitnow';
import { ashbySource, greenhouseSource, leverSource } from './ats';
import { baSource } from './ba';
import { himalayasSource } from './himalayas';
import { jobicySource } from './jobicy';
import type { SourceAdapter } from './types';

export const SOURCES: readonly SourceAdapter[] = [
  baSource,
  arbeitnowSource,
  himalayasSource,
  jobicySource,
  greenhouseSource,
  leverSource,
  ashbySource,
];

export const SOURCE_LABELS: Record<SourceId, string> = {
  ba: 'Arbeitsagentur',
  arbeitnow: 'Arbeitnow',
  himalayas: 'Himalayas',
  jobicy: 'Jobicy',
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  ashby: 'Ashby',
};

export function getSource(id: SourceId): SourceAdapter | undefined {
  return SOURCES.find((s) => s.id === id);
}

export type { SearchQuery, SourceAdapter } from './types';
