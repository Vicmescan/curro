import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';

import { useStore } from '@/lib/persisted-store';
import { JobBadges } from '@/components/job-badges';
import { AppText, Button, EmptyState } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/http';
import { timeAgo } from '@/lib/time';
import { useJobDescription } from '@/search/use-job-search';
import { findJob } from '@/state/job-cache';
import { discardJob, favoritesStore, markSeen, toggleFavorite } from '@/state/stores';

export default function JobDetailScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = findJob(id);
  const favorites = useStore(favoritesStore);
  const { description, isLoading, error } = useJobDescription(job);

  useEffect(() => {
    if (job) markSeen([job.id]);
  }, [job]);

  if (!job) {
    return <EmptyState title="Oferta no disponible" message="Vuelve a la lista y recárgala." />;
  }

  const isFavorite = job.id in favorites;

  const openOffer = () =>
    Linking.openURL(job.url).catch(() => Alert.alert('No se pudo abrir el enlace', job.url));

  const discard = () => {
    discardJob(job.id);
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: job.company }} />
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.content}>
        <AppText variant="title" selectable style={styles.title}>
          {job.title}
        </AppText>
        <AppText variant="secondary">
          {job.company} · {job.location}
        </AppText>
        <JobBadges job={job} />
        <AppText variant="small">
          Publicada {timeAgo(job.postedAt)}
          {job.salary ? ` · ${job.salary}` : ''}
        </AppText>

        <View style={styles.actions}>
          <Button label="Abrir oferta" kind="primary" onPress={openOffer} />
          <View style={styles.row}>
            <Button
              label={isFavorite ? '★ En favoritos' : '☆ Favorito'}
              onPress={() => toggleFavorite(job)}
              style={styles.flex}
            />
            <Button label="Descartar" kind="danger" onPress={discard} style={styles.flex} />
          </View>
        </View>

        {isLoading ? (
          <ActivityIndicator style={styles.loader} />
        ) : description ? (
          <AppText selectable>{description}</AppText>
        ) : (
          <AppText variant="secondary">
            {error ? `No se pudo cargar la descripción: ${errorMessage(error)}` : 'Sin descripción.'}
          </AppText>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.five },
  title: { fontSize: 22 },
  actions: { gap: Spacing.two, marginVertical: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  loader: { marginTop: Spacing.four },
});
