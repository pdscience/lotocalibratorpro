function withTimeout(ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return {signal: controller.signal, done: () => clearTimeout(timer)};
}

async function probe(url: string, accept = 'application/json') {
  const start = Date.now();
  const {signal, done} = withTimeout(8000);
  try {
    const response = await fetch(url, {
      signal,
      headers: {Accept: accept, 'User-Agent': 'Mozilla/5.0 LotoCalibradorPro'},
    });
    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      ms: Date.now() - start,
      snippet: text.slice(0, 180),
    };
  } catch (error) {
    const err = error as {message?: string; cause?: unknown};
    return {
      ok: false,
      error: String(err?.message ?? error),
      cause: String(err?.cause ?? ''),
      ms: Date.now() - start,
    };
  } finally {
    done();
  }
}

export default async function handler(_req: any, res: any) {
  const [caixa, caixaConcurso, guidiUltimo, guidiLista] = await Promise.all([
    probe('https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil'),
    probe('https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil/3845'),
    probe('https://api.guidi.dev.br/loteria/lotofacil/ultimo'),
    probe('https://api.guidi.dev.br/loteria/lotofacil/resultados?limite=3'),
  ]);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({node: process.version, hasFetch: typeof fetch, caixa, caixaConcurso, guidiUltimo, guidiLista});
}
