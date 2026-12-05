import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import {analyzeGame, formatDezena} from '../../src/utils/lotofacilMath';
import {computeHistoricalNumberTrends, type DrawTrendInput} from '../../src/utils/trendAnalytics';
import {REFERENCE_DRAWS} from '../../src/server/lotofacil';

function normalizeDezenas(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const nums = value.map((d) => Number(String(d).trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 25);
  const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
  return unique.length === 15 ? unique : null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') { res.status(405).json({error: 'Method not allowed'}); return; }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) { res.status(503).json({error: 'Chave da API Gemini não configurada no servidor. Verifique GEMINI_API_KEY nas Environment Variables da Vercel.'}); return; }

  const body = (req.body ?? {}) as any;
  if (body.mode !== 'calibrador' && body.mode !== 'fechamento') { res.status(400).json({error: 'Modo de análise inválido.'}); return; }

  const rawGames = Array.isArray(body.games) ? body.games.slice(0, 24) : [];
  const games: number[][] = [];
  for (const g of rawGames) { const clean = normalizeDezenas(g); if (clean) games.push(clean); }

  const selected18 = Array.isArray(body.selected18) ? Array.from(new Set(body.selected18.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 25))).sort((a: number,b: number)=>a-b) : undefined;
  if (body.mode === 'calibrador' && games.length === 0) { res.status(400).json({error: 'Envie ao menos 1 jogo válido de 15 dezenas para análise.'}); return; }
  if (body.mode === 'fechamento' && (!selected18 || selected18.length !== 18) && games.length === 0) { res.status(400).json({error: 'Selecione 18 dezenas válidas para análise do fechamento.'}); return; }

  const lastDrawRaw = body.lastDraw && typeof body.lastDraw === 'object' ? body.lastDraw : null;
  const lastDrawDezenas = lastDrawRaw ? normalizeDezenas(lastDrawRaw.dezenas) : null;
  const lastDrawConcurso = lastDrawRaw && Number.isInteger(Number(lastDrawRaw.concurso)) ? Number(lastDrawRaw.concurso) : undefined;

  const drawsByConcurso = new Map<number, DrawTrendInput>();
  if (Array.isArray(body.recentDraws)) {
    for (const item of body.recentDraws.slice(0, 15)) {
      if (!item || typeof item !== 'object') continue;
      const d = item as Record<string, unknown>;
      const dez = normalizeDezenas(d.dezenas);
      const conc = Number(d.concurso);
      if (dez && Number.isInteger(conc) && conc > 0) drawsByConcurso.set(conc, {concurso: conc, data: String(d.data ?? ''), dezenas: dez});
    }
  }
  if (drawsByConcurso.size < 10) {
    for (const ref of REFERENCE_DRAWS) { if (!drawsByConcurso.has(ref.concurso)) drawsByConcurso.set(ref.concurso, {concurso: ref.concurso, data: ref.data, dezenas: ref.dezenas}); }
  }
  const historicalDraws = Array.from(drawsByConcurso.values()).sort((a,b)=>b.concurso-a.concurso).slice(0,10);
  const trends = computeHistoricalNumberTrends(historicalDraws, 10);

  const gamesSummary = games.slice(0, 12).map((g, idx) => {
    const stats = analyzeGame(g, lastDrawDezenas ?? undefined);
    return {cartao: `${body.mode === 'calibrador' ? 'Jogo' : 'Cartão'} ${String(idx + 1).padStart(2, '0')}`, dezenas: g.map(formatDezena).join(', '), paresImpares: `${stats.pares}P/${stats.impares}I`, molduraMiolo: `${stats.moldura}M/${stats.miolo}C`, primos: stats.primos, soma: stats.soma, repetidas: stats.repetidas, padraoOuro: stats.isGoldStandard};
  });

  const strategyText = typeof body.strategyLabel === 'string' && body.strategyLabel.trim() ? body.strategyLabel.trim().slice(0, 100) : (body.mode === 'calibrador' ? 'Calibrador & Jogos Base' : 'Fechamento de 18 Dezenas');
  const promptPayload = {
    aba: body.mode, estrategia: strategyText,
    ultimoConcursoReferencia: lastDrawDezenas ? {concurso: lastDrawConcurso ?? 'Manual', dezenas: lastDrawDezenas.map(formatDezena).join(', ')} : null,
    selecao18Dezenas: selected18 ? selected18.map(formatDezena).join(', ') : null,
    totalJogosAnalisados: games.length, amostraJogos: gamesSummary,
    tendenciasHistoricasUltimosConcursos: {quantidadeConcursos: trends.drawsCount, faixaConcursos: trends.oldestConcurso && trends.latestConcurso ? `${trends.oldestConcurso} a ${trends.latestConcurso}` : 'N/A', dezenasMaisSorteadas: trends.hotNumbers.map((h) => ({dezena: formatDezena(h.dezena), aparicoes: h.frequency, atrasoAtual: h.delay})), dezenasMaisAtrasadasOuFrias: trends.coldNumbers.map((c) => ({dezena: formatDezena(c.dezena), aparicoes: c.frequency, atrasoAtual: c.delay}))},
  };

  const ai = new GoogleGenAI({apiKey, httpOptions: {headers: {'User-Agent': 'aistudio-build'}}});
  const systemInstruction = 'Você é o Consultor IA especialista em análise estatística e combinatória da Lotofácil (01 a 25) do LotoCalibrador Pro. Responda exclusivamente em Português (PT-BR), com linguagem clara, objetiva e fundamentada estritamente nos dados recebidos. Considere as metas Padrão Ouro da Lotofácil: 7P/8I ou 8P/7I, 9 a 11 na Moldura (01-05,06,10,11,15,16,20,21-25), 4 a 6 Primos (02,03,05,07,11,13,17,19,23), Soma Total entre 180 e 210 e 8 a 10 repetidas do concurso anterior. Ao sugerir trocas concretas (sairDezena / entrarDezena), mantenha a coerência de paridade e zona (Moldura/Miolo) sempre que possível, e só informe sairDezena/entrarDezena inteiros de 1 a 25 quando a troca fizer sentido direto para os jogos ou para a seleção de 18 dezenas.';

  const callGemini = () => ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: 'Analise os jogos e as tendências históricas de saída das dezenas abaixo e forneça um diagnóstico e sugestões práticas de ajuste:\n\n' + JSON.stringify(promptPayload, null, 2),
    config: {systemInstruction, thinkingConfig: {thinkingLevel: ThinkingLevel.LOW}, responseMimeType: 'application/json', responseSchema: {type: Type.OBJECT, properties: {diagnosticoGeral: {type: Type.STRING}, tendenciasHistoricas: {type: Type.STRING}, pontosFortes: {type: Type.ARRAY, items: {type: Type.STRING}}, sugestoesAjustes: {type: Type.ARRAY, items: {type: Type.OBJECT, properties: {alvo: {type: Type.STRING}, acao: {type: Type.STRING}, motivo: {type: Type.STRING}, sairDezena: {type: Type.INTEGER}, entrarDezena: {type: Type.INTEGER}}, required: ['alvo','acao','motivo']}}, dezenasQuentes: {type: Type.ARRAY, items: {type: Type.INTEGER}}, dezenasAtrasadas: {type: Type.ARRAY, items: {type: Type.INTEGER}}}, required: ['diagnosticoGeral','tendenciasHistoricas','pontosFortes','sugestoesAjustes','dezenasQuentes','dezenasAtrasadas']}},
  });

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await callGemini();
      const parsed = JSON.parse((response.text ?? '').trim());
      res.status(200).json({consultation: parsed, trendsSummary: {drawsCount: trends.drawsCount, latestConcurso: trends.latestConcurso, oldestConcurso: trends.oldestConcurso, hotNumbers: trends.hotNumbers, coldNumbers: trends.coldNumbers}});
      return;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE');
      if (attempt === 0 && isTransient) { await new Promise((r) => setTimeout(r, 600)); continue; }
      break;
    }
  }
  const errMsg = lastError instanceof Error ? lastError.message : String(lastError);
  if (errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID') || errMsg.includes('403')) { res.status(403).json({error: 'Permissão negada ou chave Gemini inválida. Verifique a configuração em Settings > Secrets.'}); return; }
  if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) { res.status(429).json({error: 'Limite de requisições da API Gemini atingido no momento. Tente novamente em instantes.'}); return; }
  res.status(502).json({error: 'Não foi possível concluir a análise com a API Gemini neste momento. Tente novamente.'});
}
