// Contrasto WCAG dei colori del design system, in chiaro e in scuro.
import { contrasto } from '../contrasto';
import { temaChiaro, temaScuro, TonoStato } from '../theme';

test('contrasto WCAG: bianco su nero 21, #777 su bianco 4,48', () => {
  expect(contrasto('#FFFFFF', '#000000')).toBeCloseTo(21, 2);
  expect(contrasto('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
});

const toni: TonoStato[] = ['success', 'warning', 'neutro', 'info'];

describe.each([['chiaro', temaChiaro], ['scuro', temaScuro]])('tema %s', (_nome, tema) => {
  const c = tema.colors;
  const coppie: [string, string, string][] = [
    ['onSurface/surface', c.onSurface, c.surface],
    ['onBackground/background', c.onBackground, c.background],
    ['muted/surface', c.muted, c.surface],
    ['muted/background', c.muted, c.background],
    ['primary/surface', c.primary, c.surface],
    ['primary/background', c.primary, c.background],
    ['onPrimary/primary', c.onPrimary, c.primary],
    ['warning/surface', c.warning, c.surface],
    ['success/surface', c.success, c.surface],
    ['onErrorContainer/errorContainer', c.onErrorContainer, c.errorContainer],
    ...toni.map((t): [string, string, string] => [`evidenziatore ${t}`, c.evidenziatore[t].testo, c.evidenziatore[t].fondo]),
  ];

  test.each(coppie)('%s almeno 4,5:1', (_n, testo, fondo) => {
    expect(contrasto(testo, fondo)).toBeGreaterThanOrEqual(4.5);
  });

  test('il bordo dei riquadri si vede (outlineVariant/surface almeno 1,25:1)', () => {
    expect(contrasto(c.outlineVariant, c.surface)).toBeGreaterThanOrEqual(1.25);
  });

  test('superfici piatte: fondo diverso dalla superficie, livelli di elevazione uguali alla superficie', () => {
    expect(c.background).not.toBe(c.surface);
    for (const l of ['level1', 'level2', 'level3', 'level4', 'level5'] as const) expect(c.elevation[l]).toBe(c.surface);
  });
});

test('primario chiaro: blu penna #1F3A93', () => {
  expect(temaChiaro.colors.primary).toBe('#1F3A93');
});
