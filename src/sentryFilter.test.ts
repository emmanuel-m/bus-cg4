import { filterBreadcrumb } from './sentryFilter';

describe('filterBreadcrumb', () => {
  it('scarta console e tocchi, che possono contenere testi del registro', () => {
    expect(filterBreadcrumb({ category: 'console', data: { arguments: ['voto 8'] } })).toBeNull();
    expect(filterBreadcrumb({ category: 'touch', data: { path: [{ label: 'Matematica' }] } })).toBeNull();
    expect(filterBreadcrumb({ category: 'ui.click' })).toBeNull();
  });

  it('toglie la query string dagli URL', () => {
    expect(filterBreadcrumb({ category: 'fetch', data: { url: 'https://api.github.com/x?ref=main', status_code: 200 } }))
      .toEqual({ category: 'fetch', data: { url: 'https://api.github.com/x', status_code: 200 } });
  });

  it('toglie il nome degli allegati dagli URL', () => {
    const url = 'https://api.github.com/repos/o/registro-feed/contents/allegati/comunicazione-8/Circ.020-Uscita.pdf';
    expect(filterBreadcrumb({ category: 'http', data: { url } }))
      .toEqual({ category: 'http', data: { url: 'https://api.github.com/repos/o/registro-feed/contents/allegati/…' } });
  });

  it('lascia passare navigazione e ciclo di vita', () => {
    const nav = { category: 'navigation', data: { from: '/', to: '/registro' } };
    expect(filterBreadcrumb(nav)).toBe(nav);
    expect(filterBreadcrumb({ category: 'app.lifecycle' })).toEqual({ category: 'app.lifecycle' });
  });
});
