import {computeHistoricalNumberTrends, type DrawTrendInput} from '../utils/trendAnalytics';

export interface DrawPayload {
  concurso: number;
  data: string;
  dezenas: number[];
  acumulado: boolean;
  valorEstimadoProximoConcurso: number;
  fonte: 'oficial-caixa' | 'api-publica' | 'cache-local';
}

export const REFERENCE_DRAWS: DrawPayload[] = [
  {concurso: 3258, data: '02/12/2026', dezenas: [1, 2, 4, 5, 7, 9, 10, 12, 13, 15, 17, 19, 21, 23, 25], acumulado: false, valorEstimadoProximoConcurso: 1700000, fonte: 'cache-local'},
  {concurso: 3257, data: '01/12/2026', dezenas: [1, 3, 4, 6, 8, 10, 11, 13, 14, 16, 18, 20, 22, 24, 25], acumulado: true, valorEstimadoProximoConcurso: 4500000, fonte: 'cache-local'},
  {concurso: 3256, data: '29/11/2026', dezenas: [2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 19, 21, 22, 24], acumulado: false, valorEstimadoProximoConcurso: 1700000, fonte: 'cache-local'},
  {concurso: 3255, data: '28/11/2026', dezenas: [1, 2, 4, 6, 7, 9, 10, 13, 14, 16, 18, 19, 20, 23, 25], acumulado: false, valorEstimadoProximoConcurso: 1700000, fonte: 'cache-local'},
  {concurso: 3254, data: '27/11/2026', dezenas: [1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17, 20, 21, 22, 24], acumulado: true, valorEstimadoProximoConcurso: 3800000, fonte: 'cache-local'},
  {concurso: 3253, data: '26/11/2026', dezenas: [2, 4, 5, 6, 8, 10, 11, 12, 14, 16, 17, 19, 21, 23, 24], acumulado: false, valorEstimadoProximoConcurso: 1700000, fonte: 'cache-local'},
  {concurso: 3252, data: '25/11/2026', dezenas: [1, 2, 3, 6, 7, 9, 11, 13, 14, 15, 18, 20, 22, 23, 25], acumulado: false, valorEstimadoProximoConcurso: 1700000, fonte: 'cache-local'},
  {concurso: 3251, data: '24/11/2026', dezenas: [2, 3, 4, 5, 8, 9, 10, 12, 14, 16, 17, 18, 21, 24, 25], acumulado: false, valorEstimadoProximoConcurso: 1700000, fonte: 'cache-local'},
  {concurso: 3250, data: '22/11/2026', dezenas: [1, 3, 5, 6, 7, 10, 11, 13, 15, 16, 18, 19, 21, 22, 25], acumulado: true, valorEstimadoProximoConcurso: 4200000, fonte: 'cache-local'},
  {concurso: 3249, data: '21/11/2026', dezenas: [1, 2, 4, 6, 8, 9, 11, 12, 13, 15, 17, 19, 20, 23, 24], acumulado: false, valorEstimadoProximoConcurso: 1700000, fonte: 'cache-local'},
];

function uniqueSortedDezenas(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const nums = value.map((d) => Number(String(d).trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 25);
  const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
  return unique.length === 15 ? unique : null;
}

export function parseDrawFromOfficialPayload(payload: unknown): DrawPayload | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  const concurso = Number(obj.numero ?? obj.concurso);
  const dezenas = uniqueSortedDezenas(obj.listaDezenas ?? obj.dezenas);
  const data = typeof obj.dataApuracao === 'string' ? obj.dataApuracao : typeof obj.data === 'string' ? obj.data : '';
  if (!Number.isInteger(concurso) || concurso <= 0 || !dezenas || !data) return null;
  return {
    concurso,
    data,
    dezenas,
    acumulado: Boolean(obj.acumulado),
    valorEstimadoProximoConcurso: Number(obj.valorEstimadoProximoConcurso ?? 0),
    fonte: 'oficial-caixa',
  };
}

const LOTOQUANT_URL = 'https://lotoquant.com.br/v1/resultados/lotofacil';
const LOTOQUANT_SPECIFIC_URL = `${LOTOQUANT_URL}/{concurso}`;
const EAQUI_URL = 'https://loteriaeaqui.com.br/api/v1/lotofacil';
const EAQUI_SPECIFIC_URL = `${EAQUI_URL}/{concurso}`;

function normalizeDate(value: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : value.trim();
}

export function parseDrawFromLotoQuantPayload(payload: unknown): DrawPayload | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const obj = (root.dados && typeof root.dados === 'object' ? (root.dados as Record<string, unknown>) : root) as Record<string, unknown>;
  const concurso = Number(obj.concurso ?? obj.numero);
  const dezenas = uniqueSortedDezenas(obj.dezenas ?? obj.listaDezenas);
  const data = typeof obj.data === 'string' ? normalizeDate(obj.data) : '';
  if (!Number.isInteger(concurso) || concurso <= 0 || !dezenas || !data) return null;
  return {
    concurso,
    data,
    dezenas,
    acumulado: Boolean(obj.acumulou),
    valorEstimadoProximoConcurso: Number(obj.premio_estimado_centavos ?? 0) / 100,
    fonte: 'api-publica',
  };
}

export function parseDrawFromEaquiPayload(payload: unknown): DrawPayload | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  const concurso = Number(obj.concurso ?? obj.numero);
  const dezenas = uniqueSortedDezenas(obj.dezenasSorteadasOrdemCrescente ?? obj.dezenasSorteadasOrdemSorteio ?? obj.dezenas);
  const data = typeof obj.dataSorteio === 'string' ? normalizeDate(obj.dataSorteio) : '';
  if (!Number.isInteger(concurso) || concurso <= 0 || !dezenas || !data) return null;
  return {
    concurso,
    data,
    dezenas,
    acumulado: Boolean(obj.acumulado),
    valorEstimadoProximoConcurso: Number(obj.valorEstimadoProximoSorteio ?? 0),
    fonte: 'api-publica',
  };
}

function parseConcursoNumber(raw: unknown): number | null {
  const n = Number(String(raw ?? '').replace(/\D/g, ''));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function parseDrawFromGutoPayload(payload: unknown): DrawPayload | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  const dataObj = (obj.data && typeof obj.data === 'object' ? (obj.data as Record<string, unknown>) : obj) as Record<string, unknown>;
  const concurso = parseConcursoNumber(dataObj.concurso ?? dataObj.numero ?? dataObj.id ?? obj.concurso);
  let dezenasRaw: unknown = dataObj.dezenas ?? dataObj.listaDezenas ?? dataObj.numeros ?? dataObj.bolas;
  if (typeof dezenasRaw === 'string') {
    dezenasRaw = dezenasRaw.replace(/[|;]/g, ',').split(/[\s,.-]+/).map((t) => t.trim()).filter(Boolean);
  }
  const dezenas = uniqueSortedDezenas(dezenasRaw);
  const data = typeof dataObj.data === 'string' ? dataObj.data : typeof dataObj.data_apuracao === 'string' ? dataObj.data_apuracao : typeof dataObj.dataApuracao === 'string' ? dataObj.dataApuracao : '';
  if (!concurso || !dezenas || !data) return null;
  return {concurso, data, dezenas, acumulado: false, valorEstimadoProximoConcurso: 0, fonte: 'api-publica'};
}

export function parseDrawListFromGutoPayload(payload: unknown): DrawPayload[] {
  const root = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  const list = Array.isArray(payload) ? payload : root && Array.isArray(root.data) ? (root.data as unknown[]) : root && Array.isArray(root.concursos) ? (root.concursos as unknown[]) : root && Array.isArray(root.resultados) ? (root.resultados as unknown[]) : null;
  if (!list) return [];
  const parsed: DrawPayload[] = [];
  for (const item of list) { const draw = parseDrawFromGutoPayload(item); if (draw) parsed.push(draw); }
  const seen = new Set<number>();
  return parsed.filter((d) => { if (seen.has(d.concurso)) return false; seen.add(d.concurso); return true; }).sort((a, b) => b.concurso - a.concurso);
}

const API_TIMEOUT_MS = 7000;
async function fetchJsonWithTimeout(url: string, timeoutMs = API_TIMEOUT_MS): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {signal: controller.signal, headers: {Accept: 'application/json'}});
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; } finally { clearTimeout(timer); }
}

async function fetchPublicLatestDraw(): Promise<DrawPayload | null> {
  const lotoquant = parseDrawFromLotoQuantPayload(await fetchJsonWithTimeout(LOTOQUANT_URL));
  if (lotoquant) return lotoquant;
  return parseDrawFromEaquiPayload(await fetchJsonWithTimeout(EAQUI_URL));
}

async function fetchPublicDrawByConcurso(concurso: number): Promise<DrawPayload | null> {
  const lotoquant = parseDrawFromLotoQuantPayload(await fetchJsonWithTimeout(LOTOQUANT_SPECIFIC_URL.replace('{concurso}', String(concurso))));
  if (lotoquant) return lotoquant;
  return parseDrawFromEaquiPayload(await fetchJsonWithTimeout(EAQUI_SPECIFIC_URL.replace('{concurso}', String(concurso))));
}

export async function fetchLatestOfficialDraw(): Promise<DrawPayload | null> {
  const publicDraw = await fetchPublicLatestDraw();
  if (publicDraw) return publicDraw;
  const official = parseDrawFromOfficialPayload(await fetchJsonWithTimeout('https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil'));
  if (official) return official;
  const guto = parseDrawFromGutoPayload(await fetchJsonWithTimeout('https://api.guidi.dev.br/loteria/lotofacil/ultimo'));
  if (guto) return guto;
  const gutoList = parseDrawListFromGutoPayload(await fetchJsonWithTimeout('https://api.guidi.dev.br/loteria/lotofacil/resultados?limite=1'));
  return gutoList[0] ?? null;
}

export async function fetchOfficialDrawByConcurso(concurso: number): Promise<DrawPayload | null> {
  const publicDraw = await fetchPublicDrawByConcurso(concurso);
  if (publicDraw) return publicDraw;
  const official = parseDrawFromOfficialPayload(await fetchJsonWithTimeout(`https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil/${concurso}`));
  if (official) return official;
  const guto = parseDrawFromGutoPayload(await fetchJsonWithTimeout(`https://api.guidi.dev.br/loteria/lotofacil/resultado/${concurso}`));
  if (guto) return guto;
  const gutoList = parseDrawListFromGutoPayload(await fetchJsonWithTimeout('https://api.guidi.dev.br/loteria/lotofacil/resultados?limite=200'));
  return gutoList.find((d) => d.concurso === concurso) ?? null;
}

export async function fetchRecentOfficialDraws(limit = 10): Promise<DrawPayload[]> {
  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const latest = await fetchPublicLatestDraw();
  if (latest) {
    const previousConcursos = Array.from({length: safeLimit - 1}, (_, i) => latest.concurso - 1 - i);
    const previous = await Promise.all(previousConcursos.map((concurso) => fetchPublicDrawByConcurso(concurso)));
    const draws = [latest, ...previous.filter((draw): draw is DrawPayload => draw !== null)];
    if (draws.length > 0) return draws.sort((a, b) => b.concurso - a.concurso);
  }
  const gutoRecent = parseDrawListFromGutoPayload(await fetchJsonWithTimeout(`https://api.guidi.dev.br/loteria/lotofacil/resultados?limite=${safeLimit}`, 9000)).slice(0, safeLimit);
  if (gutoRecent.length > 0) return gutoRecent;
  const officialLatest = await fetchLatestOfficialDraw();
  if (!officialLatest) return [];
  const draws: DrawPayload[] = [officialLatest];
  for (let i = 1; i < safeLimit; i++) {
    const prev = await fetchOfficialDrawByConcurso(officialLatest.concurso - i);
    if (prev) draws.push(prev);
  }
  return draws.sort((a, b) => b.concurso - a.concurso);
}

export function getCachedLatest(): DrawPayload { return REFERENCE_DRAWS[0]; }
export function getCachedRecent(limit = 10): DrawPayload[] { return [...REFERENCE_DRAWS].sort((a,b)=>b.concurso-a.concurso).slice(0, limit); }
export function getCachedByConcurso(concurso: number): DrawPayload | undefined { return REFERENCE_DRAWS.find((d) => d.concurso === concurso); }
