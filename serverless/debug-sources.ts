function withTimeout(ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return {signal: controller.signal, done: () => clearTimeout(timer)};
}

function summarize(value: any) {
  const data = Array.isArray(value) ? value[0] : value?.dados ?? value;
  if (!data || typeof data !== 'object') return value;
  const dezenas = data.dezenas ?? data.listaDezenas ?? data.dezenasSorteadasOrdemSorteio;
  return {
    keys: Object.keys(data).slice(0, 20),
    concurso: data.concurso ?? data.numero ?? data.id,
    data: data.data ?? data.dataSorteio ?? data.dataApuracao,
    dezenas: Array.isArray(dezenas) ? dezenas.slice(0, 18) : dezenas,
  };
}

async function probe(url: string) {
  const start = Date.now();
  const {signal, done} = withTimeout(8000);
  try {
    const response = await fetch(url, {
      signal,
      headers: {Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 LotoCalibradorPro'},
    });
    const text = await response.text();
    let summary: unknown = text.slice(0, 160);
    try {
      summary = summarize(JSON.parse(text));
    } catch {
      // keep snippet
    }
    return {ok: response.ok, status: response.status, ms: Date.now() - start, summary};
  } catch (error) {
    const err = error as {message?: string; cause?: unknown};
    return {ok: false, error: String(err?.message ?? error), cause: String(err?.cause ?? ''), ms: Date.now() - start};
  } finally {
    done();
  }
}

export default async function handler(_req: any, res: any) {
  const [lotoquantLatest, lotoquantSpecific, eaquiLatest, eaquiSpecific] = await Promise.all([
    probe('https://lotoquant.com.br/v1/resultados/lotofacil'),
    probe('https://lotoquant.com.br/v1/resultados/lotofacil/3845'),
    probe('https://loteriaeaqui.com.br/api/v1/lotofacil'),
    probe('https://loteriaeaqui.com.br/api/v1/lotofacil/3845'),
  ]);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({node: process.version, hasFetch: typeof fetch, lotoquantLatest, lotoquantSpecific, eaquiLatest, eaquiSpecific});
}
