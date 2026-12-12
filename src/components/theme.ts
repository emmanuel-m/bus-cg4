// Design system delle app di famiglia: Material 3 con React Native Paper, in un solo posto.
// Cambiare qui cambia tutta l'app, chiaro e scuro. Regole d'uso in DESIGN.md.
// Aspetto «Quaderno e penne» (12/12/2026): fondo e superfici neutri, riquadri piatti con bordo, il colore dice lo stato
// (bande d'evidenziatore) e il blu penna dice cosa si tocca. I ruoli di colore sono generati dal blu penna #1F3A93 con
// @material/material-color-utilities (SchemeFidelity); in chiaro «primary» è forzato a #1F3A93. I ruoli neutri
// (fondo, superfici, bordi, testo) sono sostituiti a mano con grigi senza tinta blu, controllati dal test di contrasto.
import { MD3DarkTheme, MD3LightTheme, MD3Theme, useTheme } from 'react-native-paper';

const lightScheme = {
  primary: '#1F3A93', onPrimary: '#FFFFFF', primaryContainer: '#1F3A93', onPrimaryContainer: '#FFFFFF',
  secondary: '#545D81', onSecondary: '#FFFFFF', secondaryContainer: '#EEEFEC', onSecondaryContainer: '#1C1D1F',
  tertiary: '#501B00', onTertiary: '#FFFFFF', tertiaryContainer: '#742B00', onTertiaryContainer: '#FC9362',
  error: '#BA1A1A', onError: '#FFFFFF', errorContainer: '#FFDAD6', onErrorContainer: '#93000A',
  background: '#F7F7F5', onBackground: '#1C1D1F', surface: '#FFFFFF', onSurface: '#1C1D1F',
  surfaceVariant: '#EEEFEC', onSurfaceVariant: '#44474A', outline: '#8C8F92', outlineVariant: '#DADBD8',
  inverseSurface: '#2F3036', inverseOnSurface: '#F1F0F8', inversePrimary: '#B7C4FF',
  surfaceContainerLowest: '#FFFFFF', surfaceContainerLow: '#FBFBFA', surfaceContainer: '#F5F5F3',
  surfaceContainerHigh: '#F0F0EE', surfaceContainerHighest: '#ECEDEA',
};

const darkScheme: typeof lightScheme = {
  primary: '#B7C4FF', onPrimary: '#022681', primaryContainer: '#1F3A93', onPrimaryContainer: '#FFFFFF',
  secondary: '#BDC5EE', onSecondary: '#262F50', secondaryContainer: '#2A2B2E', onSecondaryContainer: '#E6E6E3',
  tertiary: '#FFB695', onTertiary: '#571E00', tertiaryContainer: '#742B00', onTertiaryContainer: '#FC9362',
  error: '#FFB4AB', onError: '#690005', errorContainer: '#93000A', onErrorContainer: '#FFDAD6',
  background: '#121314', onBackground: '#E6E6E3', surface: '#1B1C1E', onSurface: '#E6E6E3',
  surfaceVariant: '#2A2B2E', onSurfaceVariant: '#C4C6C9', outline: '#8C8F92', outlineVariant: '#3A3C3F',
  inverseSurface: '#E3E1EA', inverseOnSurface: '#2F3036', inversePrimary: '#4058B1',
  surfaceContainerLowest: '#0E0F10', surfaceContainerLow: '#1B1C1E', surfaceContainer: '#202124',
  surfaceContainerHigh: '#27282B', surfaceContainerHighest: '#2E3033',
};

// I toni dell'etichetta di stato (mattoncino «Stato»): una banda d'evidenziatore dietro la parola.
export type TonoStato = 'success' | 'warning' | 'neutro' | 'info';

// Colori che Material non ha. «warning» (ambra) per ciò che richiede attenzione ma non è un errore:
// il rosso (error) è solo per errori veri. «success» (verde) per «fatto». «muted» per testo secondario.
// «evidenziatore»: fondo e testo delle bande di stato.
const chiaroExtra = {
  warning: '#8F5300', onWarning: '#FFFFFF', warningContainer: '#FFDDB8', onWarningContainer: '#2D1600',
  success: '#2E7D32', onSuccess: '#FFFFFF', successContainer: '#C8E6C9', onSuccessContainer: '#0B3D0F',
  muted: '#5F6266',
  evidenziatore: {
    success: { fondo: '#C3F0C8', testo: '#0F3D1C' },
    warning: { fondo: '#FFE58A', testo: '#3D2E00' },
    neutro: { fondo: '#E4E5E2', testo: '#2E3033' },
    info: { fondo: '#D3DDFB', testo: '#14286B' },
  } as Record<TonoStato, { fondo: string; testo: string }>,
};
const scuroExtra: typeof chiaroExtra = {
  warning: '#F2B03D', onWarning: '#462A00', warningContainer: '#6B3F00', onWarningContainer: '#FFDDB8',
  success: '#6CCB72', onSuccess: '#003909', successContainer: '#1E5221', onSuccessContainer: '#C8E6C9',
  muted: '#A3A6AA',
  evidenziatore: {
    success: { fondo: '#1F4D2A', testo: '#C3F0C8' },
    warning: { fondo: '#5A4700', testo: '#FFE58A' },
    neutro: { fondo: '#35373A', testo: '#E4E5E2' },
    info: { fondo: '#24366F', testo: '#D3DDFB' },
  },
};

export type AppTheme = MD3Theme & { colors: MD3Theme['colors'] & typeof lightScheme & typeof chiaroExtra };

function crea(base: MD3Theme, scheme: typeof lightScheme, extra: typeof chiaroExtra): AppTheme {
  return {
    ...base,
    colors: {
      ...base.colors,
      ...scheme,
      ...extra,
      // Paper 5 colora le superfici sollevate con i livelli di elevazione: qui sono tutti la superficie,
      // perché i riquadri sono piatti e si staccano dal fondo con il bordo, non con il colore o l'ombra.
      elevation: {
        level0: 'transparent',
        level1: scheme.surface,
        level2: scheme.surface,
        level3: scheme.surface,
        level4: scheme.surface,
        level5: scheme.surface,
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
