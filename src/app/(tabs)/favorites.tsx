import { FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStore } from '@/lib/persisted-store';
import { JobCard } from '@/components/job-card';
import { AppText, EmptyState } from '@/components/ui';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { favoritesStore } from '@/state/stores';

export default function FavoritesScreen() {
  const theme = useTheme();
  const favorites = useStore(favoritesStore);
  const entries = Object.values(favorites).sort((a, b) => b.savedAt - a.savedAt);

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: theme.background }]}>
      <FlatList
        data={entries}
        keyExtractor={(e) => e.job.id}
        renderItem={({ item }) => <JobCard job={item.job} />}
        ListHeaderComponent={<AppText variant="title" style={styles.header}>Favoritos</AppText>}
        ListEmptyComponent={
          <EmptyState title="Aún no hay favoritos" message="Guarda ofertas desde su detalle con ☆ Favorito." />
        }
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: Spacing.two, marginBottom: Spacing.one },
  list: { paddingHorizontal: Spacing.three, paddingBottom: BottomTabInset + Spacing.four, gap: Spacing.two },
});
