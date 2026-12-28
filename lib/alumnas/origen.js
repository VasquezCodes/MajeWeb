// Se admite la petición directa sin origen de clientes fuera del navegador.
export function mismoOrigen(req) {
  const origen = req.headers.get('origin');
  if (!origen) return true;
  const host = req.headers.get('host') || new URL(req.url).host;
  return URL.canParse(origen) && new URL(origen).host === host && req.headers.get('sec-fetch-site') !== 'cross-site';
}
