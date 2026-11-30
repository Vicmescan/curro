import type { FollowedCompany, Job, SourceId } from '@/types/job';

/** Lo que necesita una fuente para buscar; se deriva del preset activo y de los ajustes. */
export interface SearchQuery {
  keywords: string[];
  location: string;
  radiusKm: number;
  includeRemote: boolean;
  maxAgeDays: number;
  companies: FollowedCompany[];
}

export interface PageRequest {
  /** Empieza en 1. */
  page: number;
  /** Cursor que devolvió esta fuente en la página anterior (fuentes con paginación por cursor). */
  cursor?: string;
}

export interface SourcePage {
  jobs: Job[];
  hasMore: boolean;
  cursor?: string;
  /** Fallos parciales que no impiden mostrar el resto (p. ej. una empresa que ya no existe). */
  warnings?: string[];
}

export interface SourceAdapter {
  id: SourceId;
  label: string;
  /** `false` si falta configuración; la fuente se ignora sin error. */
  isConfigured(): boolean;
  /** Debe devolver ya filtrado por ubicación. La relevancia y la antigüedad se aplican después. */
  search(query: SearchQuery, request: PageRequest, signal?: AbortSignal): Promise<SourcePage>;
  /** Para fuentes cuyo listado no trae la descripción completa. */
  fetchDescription?(job: Job, signal?: AbortSignal): Promise<string | undefined>;
}
