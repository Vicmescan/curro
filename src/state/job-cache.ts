import type { Job } from '@/types/job';

import { favoritesStore } from './stores';

/**
 * Ofertas cargadas en esta sesión, para abrir el detalle sin volver a pedirlas.
 * Los favoritos se guardan completos y sirven de respaldo tras reiniciar la app.
 */
const cache = new Map<string, Job>();

export function rememberJobs(jobs: Job[]) {
  for (const job of jobs) cache.set(job.id, job);
}

export function findJob(id: string): Job | undefined {
  return cache.get(id) ?? favoritesStore.get()[id]?.job;
}
