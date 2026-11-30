import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { useStore } from '@/lib/persisted-store';
import { fold } from '@/lib/text';
import { getSource } from '@/sources';
import { rememberJobs } from '@/state/job-cache';
import { companiesStore, disabledSourcesStore, discardedStore, markSeen } from '@/state/stores';
import type { Job } from '@/types/job';
import type { Preset } from '@/types/preset';

import {
  activeSources,
  collectErrors,
  fetchSearchPage,
  FIRST_PAGE,
  mergeJobs,
  toSearchQuery,
  type PageParam,
} from './aggregate';

function createTextFilter(text: string): (job: Job) => boolean {
  const terms = fold(text).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return () => true;
  return (job) => {
    const haystack = fold(`${job.title} ${job.company} ${job.location} ${job.description ?? ''}`);
    return terms.every((t) => haystack.includes(t));
  };
}

function passesLevel(job: Job, preset: Preset): boolean {
  return job.seniority ? preset.levels.includes(job.seniority) : preset.includeUnknownLevel;
}

/**
 * Búsqueda del preset activo. La red solo depende de palabras clave, ubicación y fuentes;
 * niveles, descartadas y texto libre se aplican en memoria para que cambien al instante.
 */
export function useJobSearch(preset: Preset, text: string) {
  const disabled = useStore(disabledSourcesStore);
  const discarded = useStore(discardedStore);
  const companies = useStore(companiesStore);
  const sources = activeSources(preset, disabled);
  // Las empresas van en la consulta para que seguir/dejar de seguir una relance la búsqueda.
  const query = toSearchQuery(preset, companies);

  const result = useInfiniteQuery({
    queryKey: ['jobs', query, sources.map((s) => s.id)],
    queryFn: ({ pageParam, signal }) => fetchSearchPage(sources, query, pageParam, signal),
    initialPageParam: FIRST_PAGE as PageParam,
    getNextPageParam: (last): PageParam | undefined =>
      last.hasMore ? { page: last.page + 1, exhausted: last.exhausted, cursors: last.cursors } : undefined,
    enabled: sources.length > 0,
  });

  const pages = result.data?.pages;
  const allJobs = useMemo(() => mergeJobs(pages ?? []), [pages]);
  const errors = useMemo(() => collectErrors(pages ?? []), [pages]);

  const jobs = useMemo(() => {
    const matchesText = createTextFilter(text);
    return allJobs.filter((j) => !(j.id in discarded) && passesLevel(j, preset) && matchesText(j));
  }, [allJobs, discarded, preset, text]);

  // Solo se marcan como vistas las que se muestran: si luego amplías filtros, las demás salen como nuevas.
  useEffect(() => {
    rememberJobs(allJobs);
    markSeen(jobs.map((j) => j.id));
  }, [allJobs, jobs]);

  return {
    jobs,
    errors,
    hiddenCount: allJobs.length - jobs.length,
    hasSources: sources.length > 0,
    isLoading: result.isPending && sources.length > 0,
    isRefreshing: result.isRefetching && !result.isFetchingNextPage,
    isFetchingNextPage: result.isFetchingNextPage,
    hasNextPage: result.hasNextPage,
    fetchNextPage: result.fetchNextPage,
    refetch: result.refetch,
    fatalError: result.error,
  };
}

/** Descripción completa: la del listado o, si la fuente no la trae, la del endpoint de detalle. */
export function useJobDescription(job: Job | undefined) {
  const source = job ? getSource(job.source) : undefined;
  const needsFetch = Boolean(job && !job.description && source?.fetchDescription);

  const query = useQuery({
    queryKey: ['description', job?.id],
    queryFn: ({ signal }) => source!.fetchDescription!(job!, signal),
    enabled: needsFetch,
    staleTime: Infinity,
  });

  return {
    description: job?.description ?? query.data,
    isLoading: needsFetch && query.isPending,
    error: query.error,
  };
}
