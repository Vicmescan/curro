import { SOURCE_IDS, type Seniority, type SourceId } from './job';

export interface Preset {
  id: string;
  name: string;
  /** Cada entrada es una búsqueda independiente, p. ej. "Frontend Developer". */
  keywords: string[];
  /** Ciudad para la búsqueda presencial. Vacío = solo remoto. */
  location: string;
  radiusKm: number;
  /** Incluir ofertas remotas en Alemania además de la ubicación. */
  includeRemote: boolean;
  /** Niveles que se muestran. */
  levels: Seniority[];
  /** Mostrar ofertas en las que no se pudo detectar el nivel. */
  includeUnknownLevel: boolean;
  sources: SourceId[];
  /** Antigüedad máxima de la publicación, en días. */
  maxAgeDays: number;
}

export const DEFAULT_PRESET: Preset = {
  id: 'default',
  name: 'Shopware / Frontend · Berlín',
  keywords: [
    'Shopware Developer',
    'Frontend Developer',
    'Shopware Entwickler',
    'Frontend Entwickler',
    'Webentwickler',
  ],
  location: 'Berlin',
  radiusKm: 30,
  includeRemote: true,
  levels: ['junior', 'mid'],
  includeUnknownLevel: true,
  sources: [...SOURCE_IDS],
  maxAgeDays: 30,
};
