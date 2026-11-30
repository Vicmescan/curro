import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { useStore } from '@/lib/persisted-store';
import { AppText, Button, Chip, Section } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SOURCE_LABELS, SOURCES } from '@/sources';
import { deletePreset, presetsStore, savePreset, setActivePreset } from '@/state/stores';
import { SENIORITY_LABELS, SENIORITY_LEVELS, type Seniority, type SourceId } from '@/types/job';
import { DEFAULT_PRESET, type Preset } from '@/types/preset';

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function parseIntOr(value: string, fallback: number, max: number): number {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
}

export default function PresetEditorScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { presets } = useStore(presetsStore);
  const existing = presets.find((p) => p.id === id);
  const isNew = !existing;

  const [draft, setDraft] = useState<Preset>(
    () => existing ?? { ...DEFAULT_PRESET, id: `p${Date.now()}`, name: '', keywords: [] },
  );
  const [keywordsText, setKeywordsText] = useState(draft.keywords.join(', '));
  const [radiusText, setRadiusText] = useState(String(draft.radiusKm));
  const [maxAgeText, setMaxAgeText] = useState(String(draft.maxAgeDays));

  const update = (patch: Partial<Preset>) => setDraft((d) => ({ ...d, ...patch }));

  const save = () => {
    const keywords = keywordsText
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const preset: Preset = {
      ...draft,
      name: draft.name.trim() || keywords.join(' / ') || 'Sin nombre',
      keywords,
      location: draft.location.trim(),
      radiusKm: parseIntOr(radiusText, DEFAULT_PRESET.radiusKm, 200),
      maxAgeDays: parseIntOr(maxAgeText, DEFAULT_PRESET.maxAgeDays, 100),
    };
    if (!preset.location && !preset.includeRemote) {
      Alert.alert('Falta ubicación', 'Indica una ciudad o activa la búsqueda en remoto.');
      return;
    }
    savePreset(preset);
    if (isNew) setActivePreset(preset.id);
    router.back();
  };

  const remove = () =>
    Alert.alert('Eliminar preset', `¿Eliminar "${draft.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          deletePreset(draft.id);
          router.back();
        },
      },
    ]);

  const inputProps: TextInputProps = {
    placeholderTextColor: theme.textSecondary,
    autoCorrect: false,
    style: [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }],
  };

  return (
    <>
      <Stack.Screen options={{ title: isNew ? 'Nuevo preset' : 'Editar preset' }} />
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <Section title="Nombre">
          <TextInput
            {...inputProps}
            value={draft.name}
            onChangeText={(name) => update({ name })}
            placeholder="p. ej. React · Hamburgo"
          />
        </Section>

        <Section title="Palabras clave">
          <TextInput
            {...inputProps}
            value={keywordsText}
            onChangeText={setKeywordsText}
            placeholder="Frontend Developer, Shopware Developer"
          />
          <AppText variant="small">Separadas por comas. Cada una es una búsqueda.</AppText>
        </Section>

        <Section title="Ubicación">
          <TextInput
            {...inputProps}
            value={draft.location}
            onChangeText={(location) => update({ location })}
            placeholder="Berlin (vacío = solo remoto)"
          />
          <View style={styles.inline}>
            <AppText style={styles.flex}>Radio (km, solo Arbeitsagentur)</AppText>
            <TextInput
              {...inputProps}
              style={[inputProps.style, styles.number]}
              value={radiusText}
              onChangeText={setRadiusText}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.inline}>
            <AppText style={styles.flex}>Incluir remoto en Alemania</AppText>
            <Switch value={draft.includeRemote} onValueChange={(includeRemote) => update({ includeRemote })} />
          </View>
          <View style={styles.inline}>
            <AppText style={styles.flex}>Publicadas en los últimos (días)</AppText>
            <TextInput
              {...inputProps}
              style={[inputProps.style, styles.number]}
              value={maxAgeText}
              onChangeText={setMaxAgeText}
              keyboardType="number-pad"
            />
          </View>
        </Section>

        <Section title="Niveles">
          <View style={styles.chips}>
            {SENIORITY_LEVELS.map((level: Seniority) => (
              <Chip
                key={level}
                label={SENIORITY_LABELS[level]}
                selected={draft.levels.includes(level)}
                onPress={() => update({ levels: toggle(draft.levels, level) })}
              />
            ))}
            <Chip
              label="Sin determinar"
              selected={draft.includeUnknownLevel}
              onPress={() => update({ includeUnknownLevel: !draft.includeUnknownLevel })}
            />
          </View>
        </Section>

        <Section title="Fuentes">
          <View style={styles.chips}>
            {SOURCES.map(({ id: sourceId }: { id: SourceId }) => (
              <Chip
                key={sourceId}
                label={SOURCE_LABELS[sourceId]}
                selected={draft.sources.includes(sourceId)}
                onPress={() => update({ sources: toggle(draft.sources, sourceId) })}
              />
            ))}
          </View>
        </Section>

        <View style={styles.actions}>
          <Button label="Guardar" kind="primary" onPress={save} />
          {!isNew && presets.length > 1 ? <Button label="Eliminar preset" kind="danger" onPress={remove} /> : null}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, paddingBottom: Spacing.five },
  input: {
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    fontSize: 15,
  },
  number: { width: 80, textAlign: 'right' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  actions: { gap: Spacing.two },
});
