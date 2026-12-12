// Colori degli avvisi: neutri con bordo sottile, il tono sull'icona e sulla banda del titolo; l'errore resta rosso pieno.
import { temaChiaro } from '../theme';
import { coloriAvviso } from '../ui';

const c = temaChiaro.colors;

test('info: fondo neutro, icona blu penna, banda info', () => {
  expect(coloriAvviso('info', c)).toEqual({ fondo: c.surface, icona: c.primary, banda: 'info', testo: c.onSurface, pieno: false });
});

test('warning: icona ambra, banda gialla', () => {
  expect(coloriAvviso('warning', c)).toEqual({ fondo: c.surface, icona: c.warning, banda: 'warning', testo: c.onSurface, pieno: false });
});

test('success: icona verde, banda verde', () => {
  expect(coloriAvviso('success', c)).toEqual({ fondo: c.surface, icona: c.success, banda: 'success', testo: c.onSurface, pieno: false });
});

test('error: rosso pieno come prima', () => {
  expect(coloriAvviso('error', c)).toMatchObject({ fondo: c.errorContainer, testo: c.onErrorContainer, pieno: true });
});
