import {analyzeGame, formatDezena} from './lotofacilMath';
import {computeHistoricalNumberTrends, type DrawTrendInput} from './trendAnalytics';

export interface DailyInsight {
  id: string;
  category: string;
  message: string;
  metricHint: string;
}

export interface TrendInsightsBundle {
  insights: DailyInsight[];
  drawsCount: number;
  latestConcurso: number | null;
  oldestConcurso: number | null;
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDatePT(date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export function buildTrendInsights(draws: DrawTrendInput[]): TrendInsightsBundle {
  const byConcurso = new Map<number, DrawTrendInput>();
  for (const d of draws) {
    if (
      d &&
      Number.isInteger(d.concurso) &&
      d.concurso > 0 &&
      Array.isArray(d.dezenas) &&
      d.dezenas.length === 15
    ) {
      byConcurso.set(d.concurso, d);
    }
  }

  const orderedDesc = Array.from(byConcurso.values())
    .sort((a, b) => b.concurso - a.concurso)
    .slice(0, 10);

  if (orderedDesc.length < 2) {
    return {
      insights: [],
      drawsCount: orderedDesc.length,
      latestConcurso: orderedDesc[0]?.concurso ?? null,
      oldestConcurso: orderedDesc[orderedDesc.length - 1]?.concurso ?? null,
    };
  }

  const latestConcurso = orderedDesc[0].concurso;
  const oldestConcurso = orderedDesc[orderedDesc.length - 1].concurso;
  const recentWindow = orderedDesc.slice(0, Math.min(5, orderedDesc.length));
  const analyses = recentWindow.map((d) => analyzeGame(d.dezenas));

  const sums = analyses.map((a) => a.soma);
  const minSum = Math.min(...sums);
  const maxSum = Math.max(...sums);
  const avgSum = Math.round(sums.reduce((acc, v) => acc + v, 0) / sums.length);

  const molduras = analyses.map((a) => a.moldura);
  const minMoldura = Math.min(...molduras);
  const maxMoldura = Math.max(...molduras);
  const avgMoldura = (
    molduras.reduce((acc, v) => acc + v, 0) / molduras.length
  ).toFixed(1).replace('.', ',');

  const avgPares = (
    analyses.reduce((acc, a) => acc + a.pares, 0) / analyses.length
  ).toFixed(1).replace('.', ',');
  const avgImpares = (
    analyses.reduce((acc, a) => acc + a.impares, 0) / analyses.length
  ).toFixed(1).replace('.', ',');

  const trends = computeHistoricalNumberTrends(orderedDesc, 10);
  const topHot = trends.hotNumbers.slice(0, 3);
  const hotFreqMin = Math.min(...topHot.map((h) => h.frequency));
  const hotFreqMax = Math.max(...topHot.map((h) => h.frequency));
  const hotFreqText =
    hotFreqMin === hotFreqMax
      ? `${hotFreqMax} aparições`
      : `${hotFreqMin} a ${hotFreqMax} aparições`;

  const topCold = trends.coldNumbers.slice(0, 2);

  const repeatCounts: number[] = [];
  for (let i = 0; i < Math.min(5, orderedDesc.length - 1); i++) {
    const prevSet = new Set(orderedDesc[i + 1].dezenas);
    const hits = orderedDesc[i].dezenas.filter((n) => prevSet.has(n)).length;
    repeatCounts.push(hits);
  }

  const insights: DailyInsight[] = [
    {
      id: 'soma-semanal',
      category: 'Soma das Dezenas',
      message: `Esta semana, a soma das dezenas tem variado entre ${minSum} e ${maxSum} (média ${avgSum} nos últimos ${recentWindow.length} concursos).`,
      metricHint: `Conc. ${recentWindow[recentWindow.length - 1].concurso}–${latestConcurso}`,
    },
    {
      id: 'moldura-recente',
      category: 'Moldura & Miolo',
      message:
        minMoldura === maxMoldura
          ? `Nos últimos ${recentWindow.length} concursos, a Moldura manteve exatas ${minMoldura} dezenas por sorteio.`
          : `Esta semana, a Moldura concentrou entre ${minMoldura} e ${maxMoldura} dezenas por sorteio (média ${avgMoldura}).`,
      metricHint: 'Meta ideal: 9–11 na Moldura',
    },
    {
      id: 'dezenas-quentes',
      category: 'Tendência de Saída',
      message: `Nos últimos ${orderedDesc.length} concursos, as dezenas ${topHot.map((h) => formatDezena(h.dezena)).join(', ')} lideram em frequência com ${hotFreqText}.`,
      metricHint: `Conc. ${oldestConcurso}–${latestConcurso}`,
    },
    {
      id: 'paridade-semanal',
      category: 'Paridade',
      message: `Nos últimos ${recentWindow.length} sorteios, o equilíbrio ficou em média de ${avgPares} Pares e ${avgImpares} Ímpares por concurso.`,
      metricHint: 'Meta ideal: 7P/8I ou 8P/7I',
    },
  ];

  if (repeatCounts.length > 0) {
    const minRep = Math.min(...repeatCounts);
    const maxRep = Math.max(...repeatCounts);
    const avgRep = (
      repeatCounts.reduce((acc, v) => acc + v, 0) / repeatCounts.length
    ).toFixed(1).replace('.', ',');
    insights.push({
      id: 'repetidas-recentes',
      category: 'Repetidas do Anterior',
      message:
        minRep === maxRep
          ? `Entre os últimos concursos, exatamente ${minRep} dezenas se repetiram do sorteio anterior.`
          : `Nos últimos sorteios, as repetidas do concurso anterior variaram entre ${minRep} e ${maxRep} dezenas (média ${avgRep}).`,
      metricHint: 'Meta ideal: 8–10 repetidas',
    });
  }

  if (topCold.length >= 2) {
    insights.push({
      id: 'dezenas-atrasadas',
      category: 'Atraso & Retorno',
      message:
        topCold[0].delay >= 2
          ? `Dezenas com maior atraso recente: ${formatDezena(topCold[0].dezena)} está há ${topCold[0].delay} concursos sem sair e ${formatDezena(topCold[1].dezena)} há ${topCold[1].delay}.`
          : `Distribuição equilibrada: até as dezenas menos frequentes (${formatDezena(topCold[0].dezena)} e ${formatDezena(topCold[1].dezena)}) pontuaram recentemente.`,
      metricHint: `Base: ${orderedDesc.length} concursos`,
    });
  }

  return {
    insights,
    drawsCount: orderedDesc.length,
    latestConcurso,
    oldestConcurso,
  };
}

export function pickDailyInsight(
  insights: DailyInsight[],
  date = new Date(),
  manualOffset = 0,
): {insight: DailyInsight | null; index: number; total: number} {
  if (insights.length === 0) {
    return {insight: null, index: 0, total: 0};
  }
  const utcDay = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
  const total = insights.length;
  const index = (((utcDay + manualOffset) % total) + total) % total;
  return {
    insight: insights[index],
    index,
    total,
  };
}
