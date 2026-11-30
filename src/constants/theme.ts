import { Platform } from 'react-native';

import type { SourceId } from '@/types/job';

export const Colors = {
  light: {
    text: '#11181C',
    textSecondary: '#60646C',
    background: '#FFFFFF',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    border: '#DFE1E5',
    tint: '#208AEF',
    onTint: '#FFFFFF',
    danger: '#D93036',
    success: '#1F8A4C',
    warningBackground: '#FFF4D6',
    warningText: '#7A5200',
  },
  dark: {
    text: '#ECEDEE',
    textSecondary: '#B0B4BA',
    background: '#000000',
    backgroundElement: '#1A1B1E',
    backgroundSelected: '#2E3135',
    border: '#2E3135',
    tint: '#4BA3F5',
    onTint: '#FFFFFF',
    danger: '#FF6369',
    success: '#3DD68C',
    warningBackground: '#3A2E10',
    warningText: '#F5C46B',
  },
} as const;

export type ThemeColors = (typeof Colors)['light' | 'dark'];

/** Color de cada fuente para su badge. Funciona sobre fondo claro y oscuro. */
export const SourceColors: Record<SourceId, string> = {
  ba: '#E2001A',
  arbeitnow: '#6E56CF',
  himalayas: '#0B8A5F',
  jobicy: '#D9480F',
  greenhouse: '#24A47F',
  lever: '#5F6B7A',
  ashby: '#4B5BD6',
};

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
} as const;

export const Radius = {
  small: 6,
  medium: 12,
  pill: 999,
} as const;

/** Espacio que ocupa la barra de pestañas nativa cuando flota sobre el contenido. */
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
