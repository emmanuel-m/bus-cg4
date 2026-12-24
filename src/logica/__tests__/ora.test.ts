import { hhmmDa, minutiDa, minutiRitardo, oraRoma } from '../ora';

describe('oraRoma', () => {
  test("d'inverno Roma è UTC+1", () => {
    expect(oraRoma(new Date('2026-12-03T06:10:00Z'))).toEqual({ data: '20261203', minuti: 430, hhmm: '07:10' });
  });
  test("con l'ora legale Roma è UTC+2", () => {
    expect(oraRoma(new Date('2027-04-01T05:10:00Z')).hhmm).toBe('07:10');
  });
  test('dopo la mezzanotte di Roma la data è già il giorno dopo', () => {
    expect(oraRoma(new Date('2026-12-03T23:30:00Z')).data).toBe('20261204');
  });
});

describe('minuti e orari', () => {
  test('minutiDa e hhmmDa sono inversi', () => {
    expect(minutiDa('07:34')).toBe(454);
    expect(hhmmDa(454)).toBe('07:34');
    expect(hhmmDa(461.4)).toBe('07:41');
  });
  test('minutiRitardo arrotonda i secondi al minuto più vicino', () => {
    expect(minutiRitardo(270)).toBe(5);
    expect(minutiRitardo(269)).toBe(4);
    expect(minutiRitardo(-279)).toBe(-5);
    expect(minutiRitardo(0)).toBe(0);
  });
});
