// Filtro privacy dei breadcrumb di Sentry: console e tocchi possono contenere testi personali,
// quindi si scartano; delle richieste resta l'URL senza query string.
export type Crumb = { category?: string; data?: Record<string, unknown> };

export function filterBreadcrumb<T extends Crumb>(breadcrumb: T): T | null {
  const category = breadcrumb.category ?? '';
  if (category === 'console' || category === 'touch' || category.startsWith('ui.')) return null;
  if (typeof breadcrumb.data?.url === 'string') {
    breadcrumb.data = { ...breadcrumb.data, url: breadcrumb.data.url.split('?')[0].replace(/(\/allegati\/).*$/, '$1…') };
  }
  return breadcrumb;
}
