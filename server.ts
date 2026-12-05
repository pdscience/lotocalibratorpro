import 'dotenv/config';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {analyzeGame, formatDezena} from './src/utils/lotofacilMath';
import {computeHistoricalNumberTrends, type DrawTrendInput} from './src/utils/trendAnalytics';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const SYNC_FILE = path.resolve(DATA_DIR, 'synced-bets.json');
const DRAWS_CACHE_FILE = path.resolve(DATA_DIR, 'draws-cache.json');

function ensureSafeDataPath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Caminho de dados inválido');
  }
  return resolved;
}

function initDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
}

interface DrawPayload {
  concurso: number;
  data: string;
  dezenas: number[];
  acumulado: boolean;
  valorEstimadoProximoConcurso: number;
  fonte: 'oficial-caixa' | 'api-publica' | 'cache-local';
}

const REFERENCE_DRAWS: DrawPayload[] = [
  {
    concurso: 3258,
    data: '02/12/2026',
    dezenas: [1, 2, 4, 5, 7, 9, 10, 12, 13, 15, 17, 19, 21, 23, 25],
    acumulado: false,
    valorEstimadoProximoConcurso: 1700000,
    fonte: 'cache-local',
  },
  {
    concurso: 3257,
    data: '01/12/2026',
    dezenas: [1, 3, 4, 6, 8, 10, 11, 13, 14, 16, 18, 20, 22, 24, 25],
    acumulado: true,
    valorEstimadoProximoConcurso: 4500000,
    fonte: 'cache-local',
  },
  {
    concurso: 3256,
    data: '29/11/2026',
    dezenas: [2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 19, 21, 22, 24],
    acumulado: false,
    valorEstimadoProximoConcurso: 1700000,
    fonte: 'cache-local',
  },
  {
    concurso: 3255,
    data: '28/11/2026',
    dezenas: [1, 2, 4, 6, 7, 9, 10, 13, 14, 16, 18, 19, 20, 23, 25],
    acumulado: false,
    valorEstimadoProximoConcurso: 1700000,
    fonte: 'cache-local',
  },
  {
    concurso: 3254,
    data: '27/11/2026',
    dezenas: [1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17, 20, 21, 22, 24],
    acumulado: true,
    valorEstimadoProximoConcurso: 3800000,
    fonte: 'cache-local',
  },
  {
    concurso: 3253,
    data: '26/11/2026',
    dezenas: [2, 4, 5, 6, 8, 10, 11, 12, 14, 16, 17, 19, 21, 23, 24],
    acumulado: false,
    valorEstimadoProximoConcurso: 1700000,
    fonte: 'cache-local',
  },
  {
    concurso: 3252,
    data: '25/11/2026',
    dezenas: [1, 2, 3, 6, 7, 9, 11, 13, 14, 15, 18, 20, 22, 23, 25],
    acumulado: false,
    valorEstimadoProximoConcurso: 1700000,
    fonte: 'cache-local',
  },
  {
    concurso: 3251,
    data: '24/11/2026',
    dezenas: [2, 3, 4, 5, 8, 9, 10, 12, 14, 16, 17, 18, 21, 24, 25],
    acumulado: false,
    valorEstimadoProximoConcurso: 1700000,
    fonte: 'cache-local',
  },
  {
    concurso: 3250,
    data: '22/11/2026',
    dezenas: [1, 3, 5, 6, 7, 10, 11, 13, 15, 16, 18, 19, 21, 22, 25],
    acumulado: true,
    valorEstimadoProximoConcurso: 4200000,
    fonte: 'cache-local',
  },
  {
    concurso: 3249,
    data: '21/11/2026',
    dezenas: [1, 2, 4, 6, 8, 9, 11, 12, 13, 15, 17, 19, 20, 23, 24],
    acumulado: false,
    valorEstimadoProximoConcurso: 1700000,
    fonte: 'cache-local',
  },
];

function readDrawsCache(): Record<string, DrawPayload> {
  try {
    initDataDir();
    const safePath = ensureSafeDataPath(DRAWS_CACHE_FILE);
    if (!fs.existsSync(safePath)) return {};
    const raw = fs.readFileSync(safePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeDrawsCache(cache: Record<string, DrawPayload>) {
  try {
    initDataDir();
    const safePath = ensureSafeDataPath(DRAWS_CACHE_FILE);
    fs.writeFileSync(safePath, JSON.stringify(cache, null, 2), 'utf-8');
  } catch {
    // Non-fatal cache write failure
  }
}

function normalizeDezenas(rawList: unknown): number[] | null {
  if (!Array.isArray(rawList)) return null;
  const nums = rawList
    .map((item) => Number(String(item).trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 25);
  const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
  return unique.length === 15 ? unique : null;
}

async function fetchExternalLotofacil(concurso?: number): Promise<DrawPayload | null> {
  const endpoints: Array<{url: string; fonte: 'oficial-caixa' | 'api-publica'}> = [
    {
      url: concurso
        ? `https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil/${concurso}`
        : 'https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil',
      fonte: 'oficial-caixa',
    },
    {
      url: concurso
        ? `https://loteriascaixa-api.herokuapp.com/api/lotofacil/${concurso}`
        : 'https://loteriascaixa-api.herokuapp.com/api/lotofacil/latest',
      fonte: 'api-publica',
    },
  ];

  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(endpoint.url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'LotoCalibradorPro/1.0',
        },
      });
      clearTimeout(timer);
      if (!response.ok) continue;
      const data = (await response.json()) as Record<string, unknown>;
      const dezenas = normalizeDezenas(data.listaDezenas ?? data.dezenas);
      const numero = Number(data.numero ?? data.concurso);
      if (!dezenas || !Number.isInteger(numero) || numero <= 0) continue;

      return {
        concurso: numero,
        data: String(data.dataApuracao ?? data.data ?? ''),
        dezenas,
        acumulado: Boolean(data.acumulado),
        valorEstimadoProximoConcurso: Number(data.valorEstimadoProximoConcurso ?? data.valorEstimado ?? 0) || 1700000,
        fonte: endpoint.fonte,
      };
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

interface SyncedBetBatch {
  id: string;
  label: string;
  source: 'Calibrador' | 'Fechamento';
  concursoAlvo?: number;
  games: number[][];
  costPerGame: number;
  totalCost: number;
  createdAt: string;
  syncedAt?: string;
}

function validateBetBatch(item: unknown): SyncedBetBatch | null {
  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.length === 0 || obj.id.length > 100) return null;
  if (typeof obj.label !== 'string' || obj.label.length === 0 || obj.label.length > 140) return null;
  if (obj.source !== 'Calibrador' && obj.source !== 'Fechamento') return null;
  if (!Array.isArray(obj.games) || obj.games.length === 0 || obj.games.length > 1000) return null;

  const validatedGames: number[][] = [];
  for (const g of obj.games) {
    const clean = normalizeDezenas(g);
    if (!clean) return null;
    validatedGames.push(clean);
  }

  const costPerGame = Number(obj.costPerGame);
  const totalCost = Number(obj.totalCost);
  if (!Number.isFinite(costPerGame) || costPerGame < 0 || costPerGame > 1000) return null;
  if (!Number.isFinite(totalCost) || totalCost < 0 || totalCost > 1000000) return null;

  return {
    id: obj.id,
    label: obj.label,
    source: obj.source,
    concursoAlvo: typeof obj.concursoAlvo === 'number' && Number.isInteger(obj.concursoAlvo) ? obj.concursoAlvo : undefined,
    games: validatedGames,
    costPerGame,
    totalCost,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
  };
}

function readSyncedBets(): SyncedBetBatch[] {
  try {
    initDataDir();
    const safePath = ensureSafeDataPath(SYNC_FILE);
    if (!fs.existsSync(safePath)) return [];
    const raw = fs.readFileSync(safePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSyncedBets(items: SyncedBetBatch[]) {
  initDataDir();
  const safePath = ensureSafeDataPath(SYNC_FILE);
  fs.writeFileSync(safePath, JSON.stringify(items, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, timestamp: new Date().toISOString()});
  });

  app.get('/api/lotofacil/latest', async (_req, res) => {
    const live = await fetchExternalLotofacil();
    if (live) {
      const cache = readDrawsCache();
      cache[String(live.concurso)] = live;
      cache['latest'] = live;
      writeDrawsCache(cache);
      return res.json(live);
    }

    const cache = readDrawsCache();
    if (cache['latest']) {
      return res.json({...cache['latest'], fonte: 'cache-local'});
    }

    return res.json(REFERENCE_DRAWS[0]);
  });

  app.get('/api/lotofacil/recent', async (req, res) => {
    const rawLimit = Number(req.query.limit ?? 10);
    const limit = Number.isInteger(rawLimit) ? Math.min(15, Math.max(2, rawLimit)) : 10;

    const cache = readDrawsCache();
    const byConcurso = new Map<number, DrawPayload>();

    const liveLatest = await fetchExternalLotofacil();
    if (liveLatest) {
      cache[String(liveLatest.concurso)] = liveLatest;
      cache['latest'] = liveLatest;
      byConcurso.set(liveLatest.concurso, liveLatest);

      const targetNumbers: number[] = [];
      for (let i = 1; i < limit; i++) {
        const num = liveLatest.concurso - i;
        if (num > 0) targetNumbers.push(num);
      }

      const prevDraws = await Promise.all(
        targetNumbers.map(async (num) => {
          if (cache[String(num)]) return cache[String(num)];
          const fetched = await fetchExternalLotofacil(num);
          if (fetched) cache[String(fetched.concurso)] = fetched;
          return fetched;
        }),
      );

      for (const d of prevDraws) {
        if (d) byConcurso.set(d.concurso, d);
      }
      writeDrawsCache(cache);
    }

    if (byConcurso.size < limit) {
      for (const [key, val] of Object.entries(cache)) {
        if (key !== 'latest' && val && typeof val.concurso === 'number' && !byConcurso.has(val.concurso)) {
          byConcurso.set(val.concurso, {...val, fonte: 'cache-local'});
        }
      }
      for (const ref of REFERENCE_DRAWS) {
        if (!byConcurso.has(ref.concurso)) {
          byConcurso.set(ref.concurso, ref);
        }
      }
    }

    const draws = Array.from(byConcurso.values())
      .sort((a, b) => b.concurso - a.concurso)
      .slice(0, limit);

    return res.json({draws});
  });

  app.get('/api/lotofacil/:concurso', async (req, res) => {
    const concursoNum = Number(req.params.concurso);
    if (!Number.isInteger(concursoNum) || concursoNum < 1 || concursoNum > 99999) {
      return res.status(400).json({error: 'Número de concurso inválido. Informe um inteiro entre 1 e 99999.'});
    }

    const cache = readDrawsCache();
    if (cache[String(concursoNum)]) {
      return res.json(cache[String(concursoNum)]);
    }

    const live = await fetchExternalLotofacil(concursoNum);
    if (live) {
      cache[String(live.concurso)] = live;
      writeDrawsCache(cache);
      return res.json(live);
    }

    const fallback = REFERENCE_DRAWS.find((d) => d.concurso === concursoNum);
    if (fallback) {
      return res.json(fallback);
    }

    return res.status(404).json({
      error: `Concurso ${concursoNum} não encontrado na API oficial nem no cache offline.`,
    });
  });

  app.get('/api/sync/bets', (_req, res) => {
    const bets = readSyncedBets();
    res.json({bets});
  });

  app.post('/api/sync/bets', (req, res) => {
    const body = req.body as {batches?: unknown[]};
    if (!body || !Array.isArray(body.batches)) {
      return res.status(400).json({error: 'Payload inválido: esperado array batches.'});
    }

    const existing = readSyncedBets();
    const byId = new Map<string, SyncedBetBatch>();
    for (const item of existing) {
      byId.set(item.id, item);
    }

    const syncedIds: string[] = [];
    const syncedAt = new Date().toISOString();

    for (const rawItem of body.batches) {
      const valid = validateBetBatch(rawItem);
      if (!valid) continue;
      valid.syncedAt = syncedAt;
      byId.set(valid.id, valid);
      syncedIds.push(valid.id);
    }

    const updated = Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    writeSyncedBets(updated);

    return res.json({syncedIds, syncedAt, totalStored: updated.length});
  });

  app.post('/api/ai/consult', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error:
          'Chave da API Gemini não configurada no servidor. Verifique GEMINI_API_KEY em Settings > Secrets.',
      });
    }

    const body = req.body as {
      mode?: unknown;
      games?: unknown;
      selected18?: unknown;
      strategyLabel?: unknown;
      lastDraw?: unknown;
      recentDraws?: unknown;
    };

    if (!body || (body.mode !== 'calibrador' && body.mode !== 'fechamento')) {
      return res.status(400).json({error: 'Modo de análise inválido.'});
    }

    const rawGames = Array.isArray(body.games) ? body.games.slice(0, 24) : [];
    const games: number[][] = [];
    for (const g of rawGames) {
      const clean = normalizeDezenas(g);
      if (clean) games.push(clean);
    }

    const selected18 = Array.isArray(body.selected18)
      ? Array.from(
          new Set(
            body.selected18
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 25),
          ),
        ).sort((a, b) => a - b)
      : undefined;

    if (body.mode === 'calibrador' && games.length === 0) {
      return res.status(400).json({error: 'Envie ao menos 1 jogo válido de 15 dezenas para análise.'});
    }
    if (body.mode === 'fechamento' && (!selected18 || selected18.length !== 18) && games.length === 0) {
      return res.status(400).json({error: 'Selecione 18 dezenas válidas para análise do fechamento.'});
    }

    const lastDrawRaw =
      body.lastDraw && typeof body.lastDraw === 'object'
        ? (body.lastDraw as Record<string, unknown>)
        : null;
    const lastDrawDezenas = lastDrawRaw ? normalizeDezenas(lastDrawRaw.dezenas) : null;
    const lastDrawConcurso =
      lastDrawRaw && Number.isInteger(Number(lastDrawRaw.concurso))
        ? Number(lastDrawRaw.concurso)
        : undefined;

    // Merge recent draws from client + disk cache + reference draws for accurate historical trends
    const drawsByConcurso = new Map<number, DrawTrendInput>();
    if (Array.isArray(body.recentDraws)) {
      for (const item of body.recentDraws.slice(0, 15)) {
        if (!item || typeof item !== 'object') continue;
        const d = item as Record<string, unknown>;
        const dez = normalizeDezenas(d.dezenas);
        const conc = Number(d.concurso);
        if (dez && Number.isInteger(conc) && conc > 0) {
          drawsByConcurso.set(conc, {
            concurso: conc,
            data: String(d.data ?? ''),
            dezenas: dez,
          });
        }
      }
    }

    const diskCache = readDrawsCache();
    for (const [key, val] of Object.entries(diskCache)) {
      if (key !== 'latest' && val && typeof val.concurso === 'number' && !drawsByConcurso.has(val.concurso)) {
        drawsByConcurso.set(val.concurso, {
          concurso: val.concurso,
          data: val.data,
          dezenas: val.dezenas,
        });
      }
    }
    if (drawsByConcurso.size < 10) {
      for (const ref of REFERENCE_DRAWS) {
        if (!drawsByConcurso.has(ref.concurso)) {
          drawsByConcurso.set(ref.concurso, {
            concurso: ref.concurso,
            data: ref.data,
            dezenas: ref.dezenas,
          });
        }
      }
    }

    const historicalDraws = Array.from(drawsByConcurso.values())
      .sort((a, b) => b.concurso - a.concurso)
      .slice(0, 10);
    const trends = computeHistoricalNumberTrends(historicalDraws, 10);

    const gamesSummary = games.slice(0, 12).map((g, idx) => {
      const stats = analyzeGame(g, lastDrawDezenas ?? undefined);
      return {
        cartao: `${body.mode === 'calibrador' ? 'Jogo' : 'Cartão'} ${String(idx + 1).padStart(2, '0')}`,
        dezenas: g.map(formatDezena).join(', '),
        paresImpares: `${stats.pares}P/${stats.impares}I`,
        molduraMiolo: `${stats.moldura}M/${stats.miolo}C`,
        primos: stats.primos,
        soma: stats.soma,
        repetidas: stats.repetidas,
        padraoOuro: stats.isGoldStandard,
      };
    });

    const strategyText =
      typeof body.strategyLabel === 'string' && body.strategyLabel.trim()
        ? body.strategyLabel.trim().slice(0, 100)
        : body.mode === 'calibrador'
          ? 'Calibrador & Jogos Base'
          : 'Fechamento de 18 Dezenas';

    const promptPayload = {
      aba: body.mode,
      estrategia: strategyText,
      ultimoConcursoReferencia: lastDrawDezenas
        ? {
            concurso: lastDrawConcurso ?? 'Manual',
            dezenas: lastDrawDezenas.map(formatDezena).join(', '),
          }
        : null,
      selecao18Dezenas: selected18 ? selected18.map(formatDezena).join(', ') : null,
      totalJogosAnalisados: games.length,
      amostraJogos: gamesSummary,
      tendenciasHistoricasUltimosConcursos: {
        quantidadeConcursos: trends.drawsCount,
        faixaConcursos:
          trends.oldestConcurso && trends.latestConcurso
            ? `${trends.oldestConcurso} a ${trends.latestConcurso}`
            : 'N/A',
        dezenasMaisSorteadas: trends.hotNumbers.map((h) => ({
          dezena: formatDezena(h.dezena),
          aparicoes: h.frequency,
          atrasoAtual: h.delay,
        })),
        dezenasMaisAtrasadasOuFrias: trends.coldNumbers.map((c) => ({
          dezena: formatDezena(c.dezena),
          aparicoes: c.frequency,
          atrasoAtual: c.delay,
        })),
      },
    };

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction =
      'Você é o Consultor IA especialista em análise estatística e combinatória da Lotofácil (01 a 25) do LotoCalibrador Pro. ' +
      'Responda exclusivamente em Português (PT-BR), com linguagem clara, objetiva e fundamentada estritamente nos dados recebidos. ' +
      'Considere as metas Padrão Ouro da Lotofácil: 7P/8I ou 8P/7I, 9 a 11 na Moldura (01-05,06,10,11,15,16,20,21-25), 4 a 6 Primos (02,03,05,07,11,13,17,19,23), Soma Total entre 180 e 210 e 8 a 10 repetidas do concurso anterior. ' +
      'Ao sugerir trocas concretas (sairDezena / entrarDezena), mantenha a coerência de paridade e zona (Moldura/Miolo) sempre que possível, e só informe sairDezena/entrarDezena inteiros de 1 a 25 quando a troca fizer sentido direto para os jogos ou para a seleção de 18 dezenas.';

    const callGemini = () =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents:
          'Analise os jogos e as tendências históricas de saída das dezenas abaixo e forneça um diagnóstico e sugestões práticas de ajuste:\n\n' +
          JSON.stringify(promptPayload, null, 2),
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnosticoGeral: {
                type: Type.STRING,
                description: 'Resumo claro (2-3 frases) avaliando os jogos atuais e o alinhamento estatístico.',
              },
              tendenciasHistoricas: {
                type: Type.STRING,
                description:
                  'Análise das tendências recentes (quentes e atrasadas) nos últimos concursos e como impactam a escolha.',
              },
              pontosFortes: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
                description: 'Lista de 2 a 4 pontos fortes observados nos jogos atuais.',
              },
              sugestoesAjustes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    alvo: {
                      type: Type.STRING,
                      description: 'Ex: Jogo 01, Jogo 02 ou Seleção de 18 Dezenas.',
                    },
                    acao: {
                      type: Type.STRING,
                      description: 'Título curto da ação sugerida.',
                    },
                    motivo: {
                      type: Type.STRING,
                      description: 'Justificativa estatística e de tendência histórica.',
                    },
                    sairDezena: {
                      type: Type.INTEGER,
                      description: 'Opcional: dezena (1-25) presente no alvo que pode sair.',
                    },
                    entrarDezena: {
                      type: Type.INTEGER,
                      description: 'Opcional: dezena (1-25) ausente no alvo que pode entrar.',
                    },
                  },
                  required: ['alvo', 'acao', 'motivo'],
                },
                description: 'De 2 a 4 sugestões práticas de ajuste.',
              },
              dezenasQuentes: {
                type: Type.ARRAY,
                items: {type: Type.INTEGER},
                description: 'Lista das 4 a 6 dezenas em alta nos concursos recentes.',
              },
              dezenasAtrasadas: {
                type: Type.ARRAY,
                items: {type: Type.INTEGER},
                description: 'Lista das 4 a 6 dezenas com maior atraso ou baixa frequência recente.',
              },
            },
            required: [
              'diagnosticoGeral',
              'tendenciasHistoricas',
              'pontosFortes',
              'sugestoesAjustes',
              'dezenasQuentes',
              'dezenasAtrasadas',
            ],
          },
        },
      });

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await callGemini();
        const rawText = (response.text ?? '').trim();
        const parsed = JSON.parse(rawText);
        return res.json({
          consultation: parsed,
          trendsSummary: {
            drawsCount: trends.drawsCount,
            latestConcurso: trends.latestConcurso,
            oldestConcurso: trends.oldestConcurso,
            hotNumbers: trends.hotNumbers,
            coldNumbers: trends.coldNumbers,
          },
        });
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE');
        if (attempt === 0 && isTransient) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        break;
      }
    }

    const errMsg = lastError instanceof Error ? lastError.message : String(lastError);
    if (errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID') || errMsg.includes('403')) {
      return res.status(403).json({
        error:
          'Permissão negada ou chave Gemini inválida. Verifique a configuração em Settings > Secrets.',
      });
    }
    if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
      return res.status(429).json({
        error: 'Limite de requisições da API Gemini atingido no momento. Tente novamente em instantes.',
      });
    }
    return res.status(502).json({
      error: 'Não foi possível concluir a análise com a API Gemini neste momento. Tente novamente.',
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      plugins: hmrDisabled
        ? [
            {
              name: 'disable-hmr-client-ws',
              enforce: 'post',
              transform(code, id) {
                if (id.includes('vite/dist/client/client.mjs') || id.includes('vite\\dist\\client\\client.mjs')) {
                  return code
                    .replace('await wsTransport.connect(handlers);', 'return;')
                    .replace('await wsTransport.disconnect();', 'return;')
                    .replace('wsTransport.send(data);', 'return;');
                }
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : true,
        ws: hmrDisabled ? false : {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LotoCalibrador Pro server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
