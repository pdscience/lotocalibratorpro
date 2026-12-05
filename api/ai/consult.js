// serverless/ai/consult.ts
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

// src/utils/lotofacilMath.ts
var MOLDURA_NUMBERS = [1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25];
var MIOLO_NUMBERS = [7, 8, 9, 12, 13, 14, 17, 18, 19];
var PRIME_NUMBERS = [2, 3, 5, 7, 11, 13, 17, 19, 23];
var MOLDURA_SET = new Set(MOLDURA_NUMBERS);
var MIOLO_SET = new Set(MIOLO_NUMBERS);
var PRIME_SET = new Set(PRIME_NUMBERS);
function formatDezena(n) {
  return String(n).padStart(2, "0");
}
function countIntersection(a, b) {
  const setB = new Set(b);
  let count = 0;
  for (const n of a) {
    if (setB.has(n)) count++;
  }
  return count;
}
function analyzeGame(dezenas, lastDraw) {
  let pares = 0;
  let impares = 0;
  let moldura = 0;
  let miolo = 0;
  let primos = 0;
  let soma = 0;
  for (const n of dezenas) {
    if (n % 2 === 0) pares++;
    else impares++;
    if (MOLDURA_SET.has(n)) moldura++;
    else miolo++;
    if (PRIME_SET.has(n)) primos++;
    soma += n;
  }
  const paridadeStatus = impares === 7 || impares === 8 ? "ideal" : impares === 6 || impares === 9 ? "warning" : "danger";
  const molduraStatus = moldura >= 9 && moldura <= 11 ? "ideal" : moldura === 8 || moldura === 12 ? "warning" : "danger";
  const primosStatus = primos >= 4 && primos <= 6 ? "ideal" : primos === 3 || primos === 7 ? "warning" : "danger";
  const somaStatus = soma >= 180 && soma <= 210 ? "ideal" : soma >= 165 && soma < 180 || soma > 210 && soma <= 225 ? "warning" : "danger";
  const hasValidDraw = Array.isArray(lastDraw) && lastDraw.length === 15;
  const repetidas = hasValidDraw ? countIntersection(dezenas, lastDraw) : null;
  const repetidasStatus = repetidas === null ? null : repetidas >= 8 && repetidas <= 10 ? "ideal" : repetidas === 7 || repetidas === 11 ? "warning" : "danger";
  const statuses = [paridadeStatus, molduraStatus, primosStatus, somaStatus];
  if (repetidasStatus) statuses.push(repetidasStatus);
  const overallStatus = statuses.includes("danger") ? "danger" : statuses.includes("warning") ? "warning" : "ideal";
  const isGoldStandard = paridadeStatus === "ideal" && molduraStatus === "ideal" && primosStatus === "ideal" && somaStatus === "ideal" && (repetidasStatus === null || repetidasStatus === "ideal");
  return {
    pares,
    impares,
    paridadeStatus,
    moldura,
    miolo,
    molduraStatus,
    primos,
    primosStatus,
    soma,
    somaStatus,
    repetidas,
    repetidasStatus,
    overallStatus,
    isGoldStandard
  };
}

// src/utils/trendAnalytics.ts
function computeHistoricalNumberTrends(draws, maxDraws = 10) {
  const orderedDesc = [...draws].filter((d) => Array.isArray(d.dezenas) && d.dezenas.length === 15).sort((a, b) => b.concurso - a.concurso).slice(0, maxDraws);
  const freqMap = /* @__PURE__ */ new Map();
  const delayMap = /* @__PURE__ */ new Map();
  for (let n = 1; n <= 25; n++) {
    freqMap.set(n, 0);
    delayMap.set(n, orderedDesc.length);
  }
  orderedDesc.forEach((draw, idx) => {
    for (const num of draw.dezenas) {
      if (num >= 1 && num <= 25) {
        freqMap.set(num, (freqMap.get(num) ?? 0) + 1);
        if (delayMap.get(num) === orderedDesc.length) {
          delayMap.set(num, idx);
        }
      }
    }
  });
  const allStats = [];
  for (let n = 1; n <= 25; n++) {
    allStats.push({
      dezena: n,
      frequency: freqMap.get(n) ?? 0,
      delay: delayMap.get(n) ?? 0
    });
  }
  const hotNumbers = [...allStats].sort((a, b) => b.frequency - a.frequency || a.delay - b.delay || a.dezena - b.dezena).slice(0, 6);
  const coldNumbers = [...allStats].sort((a, b) => b.delay - a.delay || a.frequency - b.frequency || a.dezena - b.dezena).slice(0, 6);
  return {
    drawsCount: orderedDesc.length,
    latestConcurso: orderedDesc[0]?.concurso ?? null,
    oldestConcurso: orderedDesc[orderedDesc.length - 1]?.concurso ?? null,
    hotNumbers,
    coldNumbers,
    allStats
  };
}

// src/server/lotofacil.ts
var REFERENCE_DRAWS = [
  { concurso: 3258, data: "02/12/2026", dezenas: [1, 2, 4, 5, 7, 9, 10, 12, 13, 15, 17, 19, 21, 23, 25], acumulado: false, valorEstimadoProximoConcurso: 17e5, fonte: "cache-local" },
  { concurso: 3257, data: "01/12/2026", dezenas: [1, 3, 4, 6, 8, 10, 11, 13, 14, 16, 18, 20, 22, 24, 25], acumulado: true, valorEstimadoProximoConcurso: 45e5, fonte: "cache-local" },
  { concurso: 3256, data: "29/11/2026", dezenas: [2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 19, 21, 22, 24], acumulado: false, valorEstimadoProximoConcurso: 17e5, fonte: "cache-local" },
  { concurso: 3255, data: "28/11/2026", dezenas: [1, 2, 4, 6, 7, 9, 10, 13, 14, 16, 18, 19, 20, 23, 25], acumulado: false, valorEstimadoProximoConcurso: 17e5, fonte: "cache-local" },
  { concurso: 3254, data: "27/11/2026", dezenas: [1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17, 20, 21, 22, 24], acumulado: true, valorEstimadoProximoConcurso: 38e5, fonte: "cache-local" },
  { concurso: 3253, data: "26/11/2026", dezenas: [2, 4, 5, 6, 8, 10, 11, 12, 14, 16, 17, 19, 21, 23, 24], acumulado: false, valorEstimadoProximoConcurso: 17e5, fonte: "cache-local" },
  { concurso: 3252, data: "25/11/2026", dezenas: [1, 2, 3, 6, 7, 9, 11, 13, 14, 15, 18, 20, 22, 23, 25], acumulado: false, valorEstimadoProximoConcurso: 17e5, fonte: "cache-local" },
  { concurso: 3251, data: "24/11/2026", dezenas: [2, 3, 4, 5, 8, 9, 10, 12, 14, 16, 17, 18, 21, 24, 25], acumulado: false, valorEstimadoProximoConcurso: 17e5, fonte: "cache-local" },
  { concurso: 3250, data: "22/11/2026", dezenas: [1, 3, 5, 6, 7, 10, 11, 13, 15, 16, 18, 19, 21, 22, 25], acumulado: true, valorEstimadoProximoConcurso: 42e5, fonte: "cache-local" },
  { concurso: 3249, data: "21/11/2026", dezenas: [1, 2, 4, 6, 8, 9, 11, 12, 13, 15, 17, 19, 20, 23, 24], acumulado: false, valorEstimadoProximoConcurso: 17e5, fonte: "cache-local" }
];
var LOTOQUANT_URL = "https://lotoquant.com.br/v1/resultados/lotofacil";
var LOTOQUANT_SPECIFIC_URL = `${LOTOQUANT_URL}/{concurso}`;
var EAQUI_URL = "https://loteriaeaqui.com.br/api/v1/lotofacil";
var EAQUI_SPECIFIC_URL = `${EAQUI_URL}/{concurso}`;

// serverless/ai/consult.ts
function normalizeDezenas(value) {
  if (!Array.isArray(value)) return null;
  const nums = value.map((d) => Number(String(d).trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 25);
  const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
  return unique.length === 15 ? unique : null;
}
async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({ error: "Chave da API Gemini n\xE3o configurada no servidor. Verifique GEMINI_API_KEY nas Environment Variables da Vercel." });
    return;
  }
  const body = req.body ?? {};
  if (body.mode !== "calibrador" && body.mode !== "fechamento") {
    res.status(400).json({ error: "Modo de an\xE1lise inv\xE1lido." });
    return;
  }
  const rawGames = Array.isArray(body.games) ? body.games.slice(0, 24) : [];
  const games = [];
  for (const g of rawGames) {
    const clean = normalizeDezenas(g);
    if (clean) games.push(clean);
  }
  const selected18 = Array.isArray(body.selected18) ? Array.from(new Set(body.selected18.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 25))).sort((a, b) => a - b) : void 0;
  if (body.mode === "calibrador" && games.length === 0) {
    res.status(400).json({ error: "Envie ao menos 1 jogo v\xE1lido de 15 dezenas para an\xE1lise." });
    return;
  }
  if (body.mode === "fechamento" && (!selected18 || selected18.length !== 18) && games.length === 0) {
    res.status(400).json({ error: "Selecione 18 dezenas v\xE1lidas para an\xE1lise do fechamento." });
    return;
  }
  const lastDrawRaw = body.lastDraw && typeof body.lastDraw === "object" ? body.lastDraw : null;
  const lastDrawDezenas = lastDrawRaw ? normalizeDezenas(lastDrawRaw.dezenas) : null;
  const lastDrawConcurso = lastDrawRaw && Number.isInteger(Number(lastDrawRaw.concurso)) ? Number(lastDrawRaw.concurso) : void 0;
  const drawsByConcurso = /* @__PURE__ */ new Map();
  if (Array.isArray(body.recentDraws)) {
    for (const item of body.recentDraws.slice(0, 15)) {
      if (!item || typeof item !== "object") continue;
      const d = item;
      const dez = normalizeDezenas(d.dezenas);
      const conc = Number(d.concurso);
      if (dez && Number.isInteger(conc) && conc > 0) drawsByConcurso.set(conc, { concurso: conc, data: String(d.data ?? ""), dezenas: dez });
    }
  }
  if (drawsByConcurso.size < 10) {
    for (const ref of REFERENCE_DRAWS) {
      if (!drawsByConcurso.has(ref.concurso)) drawsByConcurso.set(ref.concurso, { concurso: ref.concurso, data: ref.data, dezenas: ref.dezenas });
    }
  }
  const historicalDraws = Array.from(drawsByConcurso.values()).sort((a, b) => b.concurso - a.concurso).slice(0, 10);
  const trends = computeHistoricalNumberTrends(historicalDraws, 10);
  const gamesSummary = games.slice(0, 12).map((g, idx) => {
    const stats = analyzeGame(g, lastDrawDezenas ?? void 0);
    return { cartao: `${body.mode === "calibrador" ? "Jogo" : "Cart\xE3o"} ${String(idx + 1).padStart(2, "0")}`, dezenas: g.map(formatDezena).join(", "), paresImpares: `${stats.pares}P/${stats.impares}I`, molduraMiolo: `${stats.moldura}M/${stats.miolo}C`, primos: stats.primos, soma: stats.soma, repetidas: stats.repetidas, padraoOuro: stats.isGoldStandard };
  });
  const strategyText = typeof body.strategyLabel === "string" && body.strategyLabel.trim() ? body.strategyLabel.trim().slice(0, 100) : body.mode === "calibrador" ? "Calibrador & Jogos Base" : "Fechamento de 18 Dezenas";
  const promptPayload = {
    aba: body.mode,
    estrategia: strategyText,
    ultimoConcursoReferencia: lastDrawDezenas ? { concurso: lastDrawConcurso ?? "Manual", dezenas: lastDrawDezenas.map(formatDezena).join(", ") } : null,
    selecao18Dezenas: selected18 ? selected18.map(formatDezena).join(", ") : null,
    totalJogosAnalisados: games.length,
    amostraJogos: gamesSummary,
    tendenciasHistoricasUltimosConcursos: { quantidadeConcursos: trends.drawsCount, faixaConcursos: trends.oldestConcurso && trends.latestConcurso ? `${trends.oldestConcurso} a ${trends.latestConcurso}` : "N/A", dezenasMaisSorteadas: trends.hotNumbers.map((h) => ({ dezena: formatDezena(h.dezena), aparicoes: h.frequency, atrasoAtual: h.delay })), dezenasMaisAtrasadasOuFrias: trends.coldNumbers.map((c) => ({ dezena: formatDezena(c.dezena), aparicoes: c.frequency, atrasoAtual: c.delay })) }
  };
  const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { "User-Agent": "aistudio-build" } } });
  const systemInstruction = "Voc\xEA \xE9 o Consultor IA especialista em an\xE1lise estat\xEDstica e combinat\xF3ria da Lotof\xE1cil (01 a 25) do LotoCalibrador Pro. Responda exclusivamente em Portugu\xEAs (PT-BR), com linguagem clara, objetiva e fundamentada estritamente nos dados recebidos. Considere as metas Padr\xE3o Ouro da Lotof\xE1cil: 7P/8I ou 8P/7I, 9 a 11 na Moldura (01-05,06,10,11,15,16,20,21-25), 4 a 6 Primos (02,03,05,07,11,13,17,19,23), Soma Total entre 180 e 210 e 8 a 10 repetidas do concurso anterior. Ao sugerir trocas concretas (sairDezena / entrarDezena), mantenha a coer\xEAncia de paridade e zona (Moldura/Miolo) sempre que poss\xEDvel, e s\xF3 informe sairDezena/entrarDezena inteiros de 1 a 25 quando a troca fizer sentido direto para os jogos ou para a sele\xE7\xE3o de 18 dezenas.";
  const callGemini = () => ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: "Analise os jogos e as tend\xEAncias hist\xF3ricas de sa\xEDda das dezenas abaixo e forne\xE7a um diagn\xF3stico e sugest\xF5es pr\xE1ticas de ajuste:\n\n" + JSON.stringify(promptPayload, null, 2),
    config: { systemInstruction, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }, responseMimeType: "application/json", responseSchema: { type: Type.OBJECT, properties: { diagnosticoGeral: { type: Type.STRING }, tendenciasHistoricas: { type: Type.STRING }, pontosFortes: { type: Type.ARRAY, items: { type: Type.STRING } }, sugestoesAjustes: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { alvo: { type: Type.STRING }, acao: { type: Type.STRING }, motivo: { type: Type.STRING }, sairDezena: { type: Type.INTEGER }, entrarDezena: { type: Type.INTEGER } }, required: ["alvo", "acao", "motivo"] } }, dezenasQuentes: { type: Type.ARRAY, items: { type: Type.INTEGER } }, dezenasAtrasadas: { type: Type.ARRAY, items: { type: Type.INTEGER } } }, required: ["diagnosticoGeral", "tendenciasHistoricas", "pontosFortes", "sugestoesAjustes", "dezenasQuentes", "dezenasAtrasadas"] } }
  });
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await callGemini();
      const parsed = JSON.parse((response.text ?? "").trim());
      res.status(200).json({ consultation: parsed, trendsSummary: { drawsCount: trends.drawsCount, latestConcurso: trends.latestConcurso, oldestConcurso: trends.oldestConcurso, hotNumbers: trends.hotNumbers, coldNumbers: trends.coldNumbers } });
      return;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("429") || msg.includes("503") || msg.includes("UNAVAILABLE");
      if (attempt === 0 && isTransient) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      break;
    }
  }
  const errMsg = lastError instanceof Error ? lastError.message : String(lastError);
  if (errMsg.includes("PERMISSION_DENIED") || errMsg.includes("API_KEY_INVALID") || errMsg.includes("403")) {
    res.status(403).json({ error: "Permiss\xE3o negada ou chave Gemini inv\xE1lida. Verifique a configura\xE7\xE3o em Settings > Secrets." });
    return;
  }
  if (errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("429")) {
    res.status(429).json({ error: "Limite de requisi\xE7\xF5es da API Gemini atingido no momento. Tente novamente em instantes." });
    return;
  }
  res.status(502).json({ error: "N\xE3o foi poss\xEDvel concluir a an\xE1lise com a API Gemini neste momento. Tente novamente." });
}
export {
  handler as default
};
