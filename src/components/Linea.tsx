// Le fermate della corsa, con il bus segnato e la mia fermata con la stella. Toccando una fermata la si sceglie.
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Vista } from '../logica/stato';
import { Orari } from '../logica/tipi';
import { spazio, useAppTheme } from './theme';

type Props = { orari: Orari; vista: Vista | null; fermata: number | null; onScegli: (i: number) => void };

export function Linea({ orari, vista, fermata, onScegli }: Props) {
  const { colors } = useAppTheme();
  const prossima = vista?.tipo === 'in-viaggio' || vista?.tipo === 'passato' ? vista.prossima : vista?.tipo === 'conclusa' ? orari.fermate.length : null;
  const soppresse = vista?.tipo === 'in-viaggio' && Array.isArray(vista.soppresse) ? vista.soppresse : [];
  return (
    <View>
      {orari.fermate.map((f) => {
        const passata = prossima !== null && f.indice < prossima;
        const busQui = prossima !== null && prossima === f.indice && vista?.tipo !== 'conclusa';
        const mia = f.indice === fermata;
        const testo = mia ? colors.onSecondaryContainer : passata ? colors.muted : colors.onSurface;
        return (
          <View key={f.stopId}>
            {busQui ? (
              <View style={styles.bus}>
                <MaterialCommunityIcons name="bus-side" size={22} color={colors.primary} />
                <Text variant="labelLarge" style={{ color: colors.primary }}>il bus sta arrivando qui</Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => onScegli(f.indice)}
              accessibilityRole="button"
              accessibilityLabel={`${f.nomeBreve}, ${f.orario}${mia ? ', la tua fermata' : ''}. Tocca per sceglierla come tua fermata`}
              style={[styles.riga, mia && { backgroundColor: colors.secondaryContainer }]}
            >
              <MaterialCommunityIcons
                name={passata ? 'check-circle' : 'circle-outline'}
                size={18}
                color={mia ? colors.onSecondaryContainer : passata ? colors.muted : colors.primary}
              />
              <Text
                variant="bodyLarge"
                style={[styles.nome, { color: testo },
                  soppresse.includes(f.indice) && styles.soppressa, mia && styles.mia]}
              >
                {f.nomeBreve}
              </Text>
              <Text variant="bodyLarge" style={{ color: testo }}>{f.orario}</Text>
              {mia ? <MaterialCommunityIcons name="star" size={18} color={colors.onSecondaryContainer} /> : <View style={{ width: 18 }} />}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  riga: { flexDirection: 'row', alignItems: 'center', gap: spazio.s, paddingVertical: spazio.s, paddingHorizontal: spazio.s, borderRadius: 8, minHeight: 44 },
  nome: { flex: 1 },
  soppressa: { textDecorationLine: 'line-through' },
  mia: { fontWeight: 'bold' },
  bus: { flexDirection: 'row', alignItems: 'center', gap: spazio.s, paddingLeft: spazio.s, paddingVertical: 2 },
});
