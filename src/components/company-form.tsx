import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, TextInput, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/http';
import { SOURCE_LABELS } from '@/sources';
import { parseCompanyInput, verifyCompany } from '@/sources/ats';
import { followCompany } from '@/state/stores';
import type { AtsId } from '@/types/job';

import { AppText, Button, Chip } from './ui';

const ATS_IDS: AtsId[] = ['greenhouse', 'lever', 'ashby'];

const PLACEHOLDERS: Record<AtsId, string> = {
  greenhouse: 'n26 o https://job-boards.greenhouse.io/n26',
  lever: 'spotify o https://jobs.lever.co/spotify',
  ashby: 'linear o https://jobs.ashbyhq.com/linear',
};

export function CompanyForm() {
  const theme = useTheme();
  const [ats, setAts] = useState<AtsId>('greenhouse');
  const [input, setInput] = useState('');
  const [checking, setChecking] = useState(false);

  const add = async () => {
    const parsed = parseCompanyInput(input, ats);
    if (!parsed) {
      Alert.alert('No lo entiendo', 'Escribe el identificador de la empresa o pega la URL de su página de empleo.');
      return;
    }
    setChecking(true);
    try {
      const { company, count } = await verifyCompany(parsed.ats, parsed.slug);
      followCompany(company);
      setInput('');
      setAts(parsed.ats);
      Alert.alert(company.name, `Añadida desde ${SOURCE_LABELS[parsed.ats]} con ${count} ofertas publicadas.`);
    } catch (error) {
      Alert.alert(
        'No se pudo añadir',
        `${SOURCE_LABELS[parsed.ats]} / ${parsed.slug}: ${errorMessage(error)}. Comprueba el identificador o el ATS.`,
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.chips}>
        {ATS_IDS.map((id) => (
          <Chip key={id} label={SOURCE_LABELS[id]} selected={ats === id} onPress={() => setAts(id)} />
        ))}
      </View>
      <View style={styles.row}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={PLACEHOLDERS[ats]}
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={add}
          style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
        />
        {checking ? <ActivityIndicator /> : <Button label="Añadir" kind="primary" onPress={add} disabled={!input.trim()} />}
      </View>
      <AppText variant="small">
        Puedes pegar la URL de la página de empleo: el ATS se detecta solo.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.two },
  chips: { flexDirection: 'row', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: {
    flex: 1,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    fontSize: 15,
  },
});
