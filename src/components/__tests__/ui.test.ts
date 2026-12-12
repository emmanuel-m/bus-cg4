// Colori degli avvisi: neutri con bordo e icona del tono; l'errore resta rosso pieno.
import { temaChiaro } from '../theme';
import { coloriAvviso } from '../ui';

const c = temaChiaro.colors;

test('info: fondo neutro, bordo e icona blu penna', () => {
  expect(coloriAvviso('info', c)).toEqual({ fondo: c.surface, bordo: c.primary, icona: c.primary, testo: c.onSurface, pieno: false });
});

test('warning: bordo e icona ambra', () => {
  expect(coloriAvviso('warning', c)).toEqual({ fondo: c.surface, bordo: c.warning, icona: c.warning, testo: c.onSurface, pieno: false });
});

test('success: bordo e icona verdi', () => {
  expect(coloriAvviso('success', c)).toEqual({ fondo: c.surface, bordo: c.success, icona: c.success, testo: c.onSurface, pieno: false });
});

test('error: rosso pieno come prima', () => {
  expect(coloriAvviso('error', c)).toMatchObject({ fondo: c.errorContainer, testo: c.onErrorContainer, pieno: true });
});
