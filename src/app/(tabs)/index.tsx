import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ListRenderItem,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStore } from '@/lib/persisted-store';
import { JobCard } from '@/components/job-card';
import { SourceErrors } from '@/components/source-errors';
import { AppText, Button, Chip, EmptyState } from '@/components/ui';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/http';
import { useJobSearch } from '@/search/use-job-search';
import { favoritesStore, isNewThisSession, presetsStore, setActivePreset, useActivePreset } from '@/state/stores';
import type { Job } from '@/types/job';

export default function JobsScreen() {
  const theme = useTheme();
  const { presets } = useStore(presetsStore);
  const preset = useActivePreset();
  const favorites = useStore(favoritesStore);
  const [text, setText] = useState('');
  const search = useJobSearch(preset, text);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = search;

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem: ListRenderItem<Job> = ({ item }) => (
    <JobCard job={item} isNew={isNewThisSession(item.id)} isFavorite={item.id in favorites} />
  );

  const header = (
    <View style={styles.header}>
      <AppText variant="title">Ofertas</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {presets.map((p) => (
          <Chip key={p.id} label={p.name} selected={p.id === preset.id} onPress={() => setActivePreset(p.id)} />
        ))}
      </ScrollView>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Filtrar por texto (empresa, tecnología…)"
        placeholderTextColor={theme.textSecondary}
        clearButtonMode="while-editing"
        autoCorrect={false}
        style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
      />
      <SourceErrors errors={search.errors} />
      {!search.isLoading && search.hasSources ? (
        <AppText variant="small">
          {search.jobs.length} ofertas
          {search.hiddenCount > 0 ? ` · ${search.hiddenCount} ocultas por nivel, texto o descartadas` : ''}
        </AppText>
      ) : null}
    </View>
  );

  const footer = isFetchingNextPage ? (
    <ActivityIndicator style={styles.footer} />
  ) : hasNextPage && search.jobs.length > 0 ? (
    // Respaldo por si una página filtrada no llena la pantalla y no salta onEndReached.
    <Button label="Cargar más" onPress={loadMore} style={styles.footer} />
  ) : search.jobs.length > 0 ? (
    <AppText variant="small" style={[styles.footer, styles.center]}>
      No hay más resultados
    </AppText>
  ) : undefined;

  const empty = search.isLoading ? (
    <ActivityIndicator style={styles.footer} size="large" />
  ) : !search.hasSources ? (
    <EmptyState title="Sin fuentes activas" message="Activa alguna fuente en Ajustes o en el preset." />
  ) : search.fatalError ? (
    <EmptyState title="Error al buscar" message={errorMessage(search.fatalError)}>
      <Button label="Reintentar" onPress={() => search.refetch()} />
    </EmptyState>
  ) : (
    <EmptyState
      title="Sin resultados"
      message={hasNextPage ? 'Prueba a cargar más páginas.' : 'Prueba con otro preset o menos filtros.'}>
      {hasNextPage ? <Button label="Cargar más" onPress={loadMore} /> : null}
    </EmptyState>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: theme.background }]}>
      <FlatList
        data={search.jobs}
        keyExtractor={(job) => job.id}
        renderItem={renderItem}
        extraData={favorites}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={empty}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={search.isRefreshing} onRefresh={() => void search.refetch()} />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: {
    paddingHorizontal: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.two,
  },
  header: { gap: Spacing.two, paddingTop: Spacing.two, marginBottom: Spacing.one },
  chips: { gap: Spacing.two },
  input: {
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    fontSize: 15,
  },
  footer: { marginVertical: Spacing.three },
  center: { textAlign: 'center' },
});
