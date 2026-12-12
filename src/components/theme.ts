// Design system delle app di famiglia: Material 3 con React Native Paper, in un solo posto.
// Cambiare qui cambia tutta l'app, chiaro e scuro. Regole d'uso in DESIGN.md.
// Lo schema è generato dal blu #2E5BDA con @material/material-color-utilities (SchemeFidelity, che tiene
// il colore vivo: primaryContainer resta #2E5BDA). Per un'app con un altro colore si rifà quel calcolo.
import { MD3DarkTheme, MD3LightTheme, MD3Theme, useTheme } from 'react-native-paper';

const lightScheme = {
  primary: '#0041BF', onPrimary: '#FFFFFF', primaryContainer: '#2E5BDA', onPrimaryContainer: '#DEE3FF',
  secondary: '#4E5C8E', onSecondary: '#FFFFFF', secondaryContainer: '#B6C4FD', onSecondaryContainer: '#425082',
  tertiary: '#873300', onTertiary: '#FFFFFF', tertiaryContainer: '#AE4400', onTertiaryContainer: '#FFDDCF',
  error: '#BA1A1A', onError: '#FFFFFF', errorContainer: '#FFDAD6', onErrorContainer: '#93000A',
  background: '#FAF8FF', onBackground: '#1A1B23', surface: '#FAF8FF', onSurface: '#1A1B23',
  surfaceVariant: '#E0E1F3', onSurfaceVariant: '#434654', outline: '#747686', outlineVariant: '#C4C5D6',
  inverseSurface: '#2E3038', inverseOnSurface: '#F0F0FB', inversePrimary: '#B6C4FF',
  surfaceContainerLowest: '#FFFFFF', surfaceContainerLow: '#F3F2FE', surfaceContainer: '#EDEDF8',
  surfaceContainerHigh: '#E8E7F2', surfaceContainerHighest: '#E2E1EC',
};

const darkScheme: typeof lightScheme = {
  primary: '#B6C4FF', onPrimary: '#00287E', primaryContainer: '#2E5BDA', onPrimaryContainer: '#DEE3FF',
  secondary: '#B6C4FD', onSecondary: '#1F2D5D', secondaryContainer: '#364475', onSecondaryContainer: '#A5B3EB',
  tertiary: '#FFB595', onTertiary: '#571E00', tertiaryContainer: '#AE4400', onTertiaryContainer: '#FFDDCF',
  error: '#FFB4AB', onError: '#690005', errorContainer: '#93000A', onErrorContainer: '#FFDAD6',
  background: '#11131A', onBackground: '#E2E1EC', surface: '#11131A', onSurface: '#E2E1EC',
  surfaceVariant: '#434654', onSurfaceVariant: '#C4C5D6', outline: '#8E90A0', outlineVariant: '#434654',
  inverseSurface: '#E2E1EC', inverseOnSurface: '#2E3038', inversePrimary: '#2353D2',
  surfaceContainerLowest: '#0C0E15', surfaceContainerLow: '#1A1B23', surfaceContainer: '#1E1F27',
  surfaceContainerHigh: '#282A32', surfaceContainerHighest: '#33343D',
};

// Colori che Material non ha. «warning» (ambra) per ciò che richiede attenzione ma non è un errore:
// il rosso (error) è solo per errori veri. «success» (verde) per «fatto». «muted» per testo secondario.
const chiaroExtra = {
  warning: '#8F5300', onWarning: '#FFFFFF', warningContainer: '#FFDDB8', onWarningContainer: '#2D1600',
  success: '#2E7D32', onSuccess: '#FFFFFF', successContainer: '#C8E6C9', onSuccessContainer: '#0B3D0F',
  muted: '#5F6170',
};
const scuroExtra: typeof chiaroExtra = {
  warning: '#F2B03D', onWarning: '#462A00', warningContainer: '#6B3F00', onWarningContainer: '#FFDDB8',
  success: '#6CCB72', onSuccess: '#003909', successContainer: '#1E5221', onSuccessContainer: '#C8E6C9',
  muted: '#A9ABBC',
};

export type AppTheme = MD3Theme & { colors: MD3Theme['colors'] & typeof lightScheme & typeof chiaroExtra };

function crea(base: MD3Theme, scheme: typeof lightScheme, extra: typeof chiaroExtra): AppTheme {
  return {
    ...base,
    colors: {
      ...base.colors,
      ...scheme,
      ...extra,
      // Paper 5 colora le superfici sollevate con i livelli di elevazione: qui diventano i
      // «surface container» di Material 3, come nelle app Google recenti.
      elevation: {
        level0: 'transparent',
        level1: scheme.surfaceContainerLow,
        level2: scheme.surfaceContainer,
        level3: scheme.surfaceContainerHigh,
        level4: scheme.surfaceContainerHigh,
        level5: scheme.surfaceContainerHighest,
      },
    },
  };
}

export const temaChiaro = crea(MD3LightTheme, lightScheme, chiaroExtra);
export const temaScuro = crea(MD3DarkTheme, darkScheme, scuroExtra);
export const useAppTheme = () => useTheme<AppTheme>();

// Spaziature (multipli di 4). Raggio degli angoli dei riquadri: 12.
export const spazio = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
export const raggio = 12;
