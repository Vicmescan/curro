import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SourceError } from '@/search/aggregate';
import { SOURCE_LABELS } from '@/sources';

import { AppText } from './ui';

/** Aviso discreto de las fuentes que han fallado; el resto de resultados se muestra igual. */
export function SourceErrors({ errors }: { errors: SourceError[] }) {
  const theme = useTheme();
  if (errors.length === 0) return null;
  return (
    <View style={[styles.box, { backgroundColor: theme.warningBackground }]}>
      {errors.map((e) => (
        <AppText key={e.source} variant="small" style={{ color: theme.warningText }}>
          No se pudo cargar {SOURCE_LABELS[e.source]}: {e.message}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radius.small,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    gap: Spacing.half,
  },
});
