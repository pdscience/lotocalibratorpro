export interface DrawTrendInput {
  concurso: number;
  data: string;
  dezenas: number[];
}

export interface NumberTrendStat {
  dezena: number;
  frequency: number;
  delay: number;
}

export interface HistoricalTrendsSummary {
  drawsCount: number;
  latestConcurso: number | null;
  oldestConcurso: number | null;
  hotNumbers: NumberTrendStat[];
  coldNumbers: NumberTrendStat[];
  allStats: NumberTrendStat[];
}

export function computeHistoricalNumberTrends(
  draws: DrawTrendInput[],
  maxDraws = 10,
): HistoricalTrendsSummary {
  const orderedDesc = [...draws]
    .filter((d) => Array.isArray(d.dezenas) && d.dezenas.length === 15)
    .sort((a, b) => b.concurso - a.concurso)
    .slice(0, maxDraws);

  const freqMap = new Map<number, number>();
  const delayMap = new Map<number, number>();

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

  const allStats: NumberTrendStat[] = [];
  for (let n = 1; n <= 25; n++) {
    allStats.push({
      dezena: n,
      frequency: freqMap.get(n) ?? 0,
      delay: delayMap.get(n) ?? 0,
    });
  }

  const hotNumbers = [...allStats]
    .sort((a, b) => b.frequency - a.frequency || a.delay - b.delay || a.dezena - b.dezena)
    .slice(0, 6);

  const coldNumbers = [...allStats]
    .sort((a, b) => b.delay - a.delay || a.frequency - b.frequency || a.dezena - b.dezena)
    .slice(0, 6);

  return {
    drawsCount: orderedDesc.length,
    latestConcurso: orderedDesc[0]?.concurso ?? null,
    oldestConcurso: orderedDesc[orderedDesc.length - 1]?.concurso ?? null,
    hotNumbers,
    coldNumbers,
    allStats,
  };
}
