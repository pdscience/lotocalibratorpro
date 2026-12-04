import {analyzeGame, simulateHits} from './lotofacilMath';
import type {DrawRecord, SavedBetBatch} from './localDb';

export type StrategyKey =
  | 'calibrado_auto'
  | 'padrao_ouro'
  | 'matriz_14'
  | 'matriz_13'
  | 'completo_filtrado'
  | 'base_manual';

export interface StrategyMeta {
  key: StrategyKey;
  label: string;
  shortLabel: string;
  color: string;
}

export const STRATEGY_META: Record<StrategyKey, StrategyMeta> = {
  calibrado_auto: {
    key: 'calibrado_auto',
    label: 'Calibrado Automático',
    shortLabel: 'Calibrado Auto',
    color: '#10B981',
  },
  padrao_ouro: {
    key: 'padrao_ouro',
    label: 'Padrão Ouro (Base)',
    shortLabel: 'Padrão Ouro',
    color: '#8B5CF6',
  },
  matriz_14: {
    key: 'matriz_14',
    label: 'Matriz 14 pts (24 jogos)',
    shortLabel: 'Matriz 14 pts',
    color: '#38BDF8',
  },
  matriz_13: {
    key: 'matriz_13',
    label: 'Matriz 13 pts (12 jogos)',
    shortLabel: 'Matriz 13 pts',
    color: '#F59E0B',
  },
  completo_filtrado: {
    key: 'completo_filtrado',
    label: 'Completo Filtrado',
    shortLabel: 'Filtrado Ouro',
    color: '#EC4899',
  },
  base_manual: {
    key: 'base_manual',
    label: 'Base / Manual',
    shortLabel: 'Base Manual',
    color: '#94A3B8',
  },
};

export const STRATEGY_ORDER: StrategyKey[] = [
  'calibrado_auto',
  'padrao_ouro',
  'matriz_14',
  'matriz_13',
  'completo_filtrado',
  'base_manual',
];

export function classifyBatchStrategy(batch: SavedBetBatch): StrategyKey {
  const strat = (batch.strategyLabel ?? '').toLowerCase();
  const label = (batch.label ?? '').toLowerCase();

  if (strat) {
    if (strat.includes('14 pts')) return 'matriz_14';
    if (strat.includes('13 pts')) return 'matriz_13';
    if (strat.includes('filtrado')) return 'completo_filtrado';
    if (strat.includes('calibrado')) return 'calibrado_auto';
    if (strat.includes('padrão ouro') || strat.includes('padrao ouro')) return 'padrao_ouro';
  }

  if (label.includes('matriz 14')) return 'matriz_14';
  if (label.includes('matriz 13')) return 'matriz_13';
  if (label.includes('completo filtrado')) return 'completo_filtrado';
  if (label.includes('calibrad')) return 'calibrado_auto';

  if (batch.source === 'Fechamento') {
    return 'completo_filtrado';
  }
  if (batch.games.length > 0 && batch.games.every((g) => analyzeGame(g).isGoldStandard)) {
    return 'padrao_ouro';
  }
  return 'base_manual';
}

export type ScatterMode = 'max' | 'avg' | 'cards';

export interface PerformanceScatterPoint {
  x: number;
  y: number;
  z: number;
  concurso: number;
  data: string;
  strategyKey: StrategyKey;
  strategyName: string;
  batchId: string;
  batchLabel: string;
  cardIndex?: number;
  maxHits: number;
  avgHits: number;
  winningCards: number;
  totalCards: number;
}

export interface StrategyScatterSeries {
  key: StrategyKey;
  label: string;
  color: string;
  points: PerformanceScatterPoint[];
}

export interface StrategyRanking {
  key: StrategyKey;
  label: string;
  color: string;
  batchesCount: number;
  evaluationsCount: number;
  avgHits: number;
  bestHit: number;
  winningCardsCount: number;
  winRatePct: number;
}

export function normalizeOrderedDraws(
  cachedDraws: DrawRecord[],
  activeLastDraw: DrawRecord | null,
  maxDraws = 12,
): DrawRecord[] {
  const byConcurso = new Map<number, DrawRecord>();

  for (const d of cachedDraws) {
    if (d.concurso > 0 && d.dezenas.length === 15) {
      byConcurso.set(d.concurso, d);
    }
  }
  if (activeLastDraw && activeLastDraw.concurso > 0 && activeLastDraw.dezenas.length === 15) {
    byConcurso.set(activeLastDraw.concurso, activeLastDraw);
  }

  const orderedDesc = Array.from(byConcurso.values()).sort((a, b) => b.concurso - a.concurso);
  return orderedDesc.slice(0, maxDraws).reverse();
}

function deterministicJitter(index: number, total: number, maxSpread = 0.24): number {
  if (total <= 1) return 0;
  const normalized = index / (total - 1) - 0.5;
  return Number((normalized * 2 * maxSpread).toFixed(3));
}

export function buildPerformanceScatterSeries(
  savedBets: SavedBetBatch[],
  draws: DrawRecord[],
  mode: ScatterMode = 'max',
): {
  series: StrategyScatterSeries[];
  concursos: number[];
} {
  const orderedDraws = [...draws]
    .filter((d) => d.concurso > 0 && d.dezenas.length === 15)
    .sort((a, b) => a.concurso - b.concurso);

  const concursos = orderedDraws.map((d) => d.concurso);
  if (savedBets.length === 0 || orderedDraws.length === 0) {
    return {series: [], concursos};
  }

  const grouped = new Map<StrategyKey, PerformanceScatterPoint[]>();

  for (let dIdx = 0; dIdx < orderedDraws.length; dIdx++) {
    const draw = orderedDraws[dIdx];
    const batchCount = savedBets.length;
    savedBets.forEach((batch, bIdx) => {
      if (batch.games.length === 0) return;
      const strategyKey = classifyBatchStrategy(batch);
      const meta = STRATEGY_META[strategyKey];
      const sim = simulateHits(batch.games, draw.dezenas);
      const totalHits = sim.perGameHits.reduce((acc, h) => acc + h, 0);
      const avgHits = Number((totalHits / batch.games.length).toFixed(2));
      const winningCards = sim.hits11 + sim.hits12 + sim.hits13 + sim.hits14 + sim.hits15;

      const list = grouped.get(strategyKey) ?? [];
      const baseJitter = deterministicJitter(bIdx, batchCount, 0.24);

      if (mode === 'cards') {
        const cardLimit = batch.games.length;
        sim.perGameHits.forEach((hits, cIdx) => {
          const cardJitter = deterministicJitter(cIdx, cardLimit, 0.14);
          list.push({
            x: Number((dIdx + baseJitter * 0.65 + cardJitter).toFixed(3)),
            y: hits,
            z: hits >= 11 ? 110 : 55,
            concurso: draw.concurso,
            data: draw.data,
            strategyKey,
            strategyName: meta.label,
            batchId: batch.id,
            batchLabel: batch.label,
            cardIndex: cIdx + 1,
            maxHits: sim.maxHits,
            avgHits,
            winningCards,
            totalCards: batch.games.length,
          });
        });
      } else {
        const yVal = mode === 'max' ? sim.maxHits : avgHits;
        list.push({
          x: Number((dIdx + baseJitter).toFixed(3)),
          y: yVal,
          z: Math.min(160, 60 + winningCards * 12),
          concurso: draw.concurso,
          data: draw.data,
          strategyKey,
          strategyName: meta.label,
          batchId: batch.id,
          batchLabel: batch.label,
          maxHits: sim.maxHits,
          avgHits,
          winningCards,
          totalCards: batch.games.length,
        });
      }

      grouped.set(strategyKey, list);
    });
  }

  const series: StrategyScatterSeries[] = STRATEGY_ORDER.filter((key) => grouped.has(key)).map(
    (key) => ({
      key,
      label: STRATEGY_META[key].label,
      color: STRATEGY_META[key].color,
      points: grouped.get(key)!,
    }),
  );

  return {series, concursos};
}

export function computeStrategyRankings(
  savedBets: SavedBetBatch[],
  draws: DrawRecord[],
): StrategyRanking[] {
  const validDraws = draws.filter((d) => d.concurso > 0 && d.dezenas.length === 15);
  if (savedBets.length === 0 || validDraws.length === 0) return [];

  const acc = new Map<
    StrategyKey,
    {
      batchIds: Set<string>;
      evaluationsCount: number;
      sumHits: number;
      bestHit: number;
      winningCardsCount: number;
    }
  >();

  for (const batch of savedBets) {
    if (batch.games.length === 0) continue;
    const key = classifyBatchStrategy(batch);
    const entry = acc.get(key) ?? {
      batchIds: new Set<string>(),
      evaluationsCount: 0,
      sumHits: 0,
      bestHit: 0,
      winningCardsCount: 0,
    };
    entry.batchIds.add(batch.id);

    for (const draw of validDraws) {
      const sim = simulateHits(batch.games, draw.dezenas);
      entry.evaluationsCount += sim.perGameHits.length;
      for (const h of sim.perGameHits) {
        entry.sumHits += h;
        if (h > entry.bestHit) entry.bestHit = h;
        if (h >= 11) entry.winningCardsCount += 1;
      }
    }

    acc.set(key, entry);
  }

  const rankings: StrategyRanking[] = [];
  for (const [key, data] of acc.entries()) {
    if (data.evaluationsCount === 0) continue;
    const meta = STRATEGY_META[key];
    rankings.push({
      key,
      label: meta.label,
      color: meta.color,
      batchesCount: data.batchIds.size,
      evaluationsCount: data.evaluationsCount,
      avgHits: Number((data.sumHits / data.evaluationsCount).toFixed(2)),
      bestHit: data.bestHit,
      winningCardsCount: data.winningCardsCount,
      winRatePct: Number(((data.winningCardsCount / data.evaluationsCount) * 100).toFixed(1)),
    });
  }

  rankings.sort(
    (a, b) =>
      b.avgHits - a.avgHits ||
      b.winRatePct - a.winRatePct ||
      b.bestHit - a.bestHit,
  );

  return rankings;
}
