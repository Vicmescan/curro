import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { timeAgo } from '@/lib/time';
import type { Job } from '@/types/job';

import { JobBadges } from './job-badges';
import { AppText } from './ui';

interface Props {
  job: Job;
  isNew?: boolean;
  isFavorite?: boolean;
}

export const JobCard = memo(function JobCard({ job, isNew = false, isFavorite = false }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/job/[id]', params: { id: job.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.75 : 1 },
      ]}>
      <View style={styles.header}>
        <AppText style={styles.title} numberOfLines={2}>
          {job.title}
        </AppText>
        {isFavorite ? <AppText style={{ color: theme.tint }}>★</AppText> : null}
      </View>
      <AppText variant="secondary" numberOfLines={1}>
        {job.company} · {job.location}
      </AppText>
      <View style={styles.footer}>
        <JobBadges job={job} isNew={isNew} />
        <AppText variant="small">{timeAgo(job.postedAt)}</AppText>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  header: { flexDirection: 'row', gap: Spacing.two },
  title: { flex: 1, fontSize: 16, fontWeight: '600' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
});
