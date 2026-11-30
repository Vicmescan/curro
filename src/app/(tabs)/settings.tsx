import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CompanyForm } from '@/components/company-form';
import { AppText, Button, Section } from '@/components/ui';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/persisted-store';
import { SOURCE_LABELS, SOURCES } from '@/sources';
import {
  clearDiscarded,
  companiesStore,
  disabledSourcesStore,
  discardedStore,
  presetsStore,
  setActivePreset,
  toggleSourceEnabled,
  unfollowCompany,
} from '@/state/stores';
import type { SourceId } from '@/types/job';

const ATS_SOURCES: readonly SourceId[] = ['greenhouse', 'lever', 'ashby'];

export default function SettingsScreen() {
  const theme = useTheme();
  const { presets, activeId } = useStore(presetsStore);
  const disabled = useStore(disabledSourcesStore);
  const discardedCount = Object.keys(useStore(discardedStore)).length;
  const companies = useStore(companiesStore);

  const confirmClearDiscarded = () =>
    Alert.alert('Restaurar descartadas', `Volverán a aparecer ${discardedCount} ofertas.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Restaurar', style: 'destructive', onPress: clearDiscarded },
    ]);

  const rowStyle = [styles.row, { backgroundColor: theme.backgroundElement }];

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title" style={styles.header}>
          Ajustes
        </AppText>

        <Section
          title="Presets"
          action={
            <Button
              label="+ Nuevo"
              onPress={() => router.push({ pathname: '/preset/[id]', params: { id: 'new' } })}
            />
          }>
          {presets.map((p) => (
            <Pressable key={p.id} onPress={() => setActivePreset(p.id)} style={rowStyle}>
              <View style={styles.flex}>
                <AppText style={styles.bold}>
                  {p.id === activeId ? '● ' : ''}
                  {p.name}
                </AppText>
                <AppText variant="small" numberOfLines={1}>
                  {p.keywords.join(', ') || 'Sin palabras clave'} · {p.location || 'Sin ciudad'}
                  {p.location ? ` (${p.radiusKm} km)` : ''}
                  {p.includeRemote ? ' + remoto' : ''}
                </AppText>
              </View>
              <Button
                label="Editar"
                onPress={() => router.push({ pathname: '/preset/[id]', params: { id: p.id } })}
              />
            </Pressable>
          ))}
        </Section>

        <Section title="Fuentes activas">
          {SOURCES.map((s) => (
            <View key={s.id} style={rowStyle}>
              <View style={styles.flex}>
                <AppText style={styles.bold}>{s.label}</AppText>
                {ATS_SOURCES.includes(s.id) ? (
                  <AppText variant="small">
                    {companies.filter((c) => c.ats === s.id).length} empresas seguidas
                  </AppText>
                ) : null}
              </View>
              <Switch
                value={!disabled.includes(s.id) && s.isConfigured()}
                disabled={!s.isConfigured()}
                onValueChange={() => toggleSourceEnabled(s.id)}
              />
            </View>
          ))}
          <AppText variant="small">Cada preset elige además qué fuentes usa.</AppText>
        </Section>

        <Section title="Empresas que sigo">
          {companies.length === 0 ? (
            <AppText variant="secondary">
              Añade empresas que publiquen en Greenhouse, Lever o Ashby para ver sus ofertas.
            </AppText>
          ) : (
            companies.map((c) => (
              <View key={`${c.ats}:${c.slug}`} style={rowStyle}>
                <View style={styles.flex}>
                  <AppText style={styles.bold}>{c.name}</AppText>
                  <AppText variant="small">
                    {SOURCE_LABELS[c.ats]} · {c.slug}
                  </AppText>
                </View>
                <Button label="Quitar" kind="danger" onPress={() => unfollowCompany(c)} />
              </View>
            ))
          )}
          <CompanyForm />
        </Section>

        <Section title="Datos">
          <Button
            label={`Restaurar ofertas descartadas (${discardedCount})`}
            onPress={confirmClearDiscarded}
            disabled={discardedCount === 0}
          />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: Spacing.three, paddingBottom: BottomTabInset + Spacing.four },
  header: { marginBottom: Spacing.three },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
  },
  flex: { flex: 1, gap: Spacing.half },
  bold: { fontWeight: '600' },
});
