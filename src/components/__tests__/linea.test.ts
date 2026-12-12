// Linea del tempo delle fermate: tratto pieno per le passate, tratteggiato per quelle da fare.
import { larghezzaOrario, stiliLinea, trattoFermata } from '../Linea';

test('fermata passata: tratto pieno', () => {
  expect(trattoFermata(0, 2, 5)).toBe('pieno');
});

test('fermata dove sta arrivando il bus e fermate da fare: tratteggiato', () => {
  expect(trattoFermata(2, 2, 5)).toBe('tratteggiato');
  expect(trattoFermata(3, null, 5)).toBe('tratteggiato');
});

test("dopo l'ultima fermata non c'è tratto", () => {
  expect(trattoFermata(5, 2, 5)).toBe('nessuno');
});

test("la colonna degli orari si allarga con il testo grande (minWidth, mai width fisso)", () => {
  expect(stiliLinea.orario.minWidth).toBeGreaterThan(0);
  expect(stiliLinea.orario).not.toHaveProperty('width');
});

test('la colonna degli orari ha la stessa larghezza in tutte le righe e cresce col testo', () => {
  expect(larghezzaOrario(1)).toBe(52);
  expect(larghezzaOrario(1.3)).toBe(68);
});
