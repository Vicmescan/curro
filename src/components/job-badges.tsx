import { StyleSheet, View } from 'react-native';

import { Spacing, SourceColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SOURCE_LABELS } from '@/sources';
import { SENIORITY_LABELS, type Job } from '@/types/job';

import { Badge } from './ui';

export function JobBadges({ job, isNew = false }: { job: Job; isNew?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {isNew ? <Badge label="Nueva" color={theme.success} filled /> : null}
      <Badge label={SOURCE_LABELS[job.source]} color={SourceColors[job.source]} />
      {job.seniority ? <Badge label={SENIORITY_LABELS[job.seniority]} color={theme.tint} /> : null}
      {job.remote ? <Badge label="Remoto" color={theme.textSecondary} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
});
