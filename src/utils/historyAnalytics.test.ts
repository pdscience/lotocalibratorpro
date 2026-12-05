import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPerformanceScatterSeries,
  classifyBatchStrategy,
  computeStrategyRankings,
  normalizeOrderedDraws,
} from './historyAnalytics';
import type {DrawRecord, SavedBetBatch} from './localDb';

const sampleDraws: DrawRecord[] = [
  {
    concurso: 3258,
    data: '02/12/2026',
    dezenas: [1, 2, 4, 5, 7, 9, 10, 12, 13, 15, 17, 19, 21, 23, 25],
    fetchedAt: '2026-12-02T20:00:00Z',
  },
  {
    concurso: 3257,
    data: '01/12/2026',
    dezenas: [1, 3, 4, 6, 8, 10, 11, 13, 14, 16, 18, 20, 22, 24, 25],
    fetchedAt: '2026-12-01T20:00:00Z',
  },
];

const calibratedBatch: SavedBetBatch = {
  id: 'b-cal',
  label: 'Jogos Base Calibrados (Ref. Conc. 3257)',
  source: 'Calibrador',
  strategyLabel: 'Calibrado Automático',
  games: [
    [1, 2, 4, 5, 7, 9, 10, 12, 13, 15, 17, 19, 21, 23, 25], // 15 pts in 3258
  ],
  costPerGame: 3.5,
  totalCost: 3.5,
  createdAt: '2026-12-02T10:00:00Z',
  syncStatus: 'synced',
};

const matrix14Batch: SavedBetBatch = {
  id: 'b-m14',
  label: 'Fechamento 18 Dez. · Matriz 14 pts (24 jogos)',
  source: 'Fechamento',
  strategyLabel: 'Matriz 14 pts (24 jogos)',
  games: [
    [2, 3, 6, 8, 9, 11, 12, 14, 16, 17, 18, 20, 22, 23, 24],
    [1, 3, 5, 6, 8, 10, 11, 13, 14, 16, 18, 20, 22, 24, 25], // 14 pts in 3257
  ],
  costPerGame: 3.5,
  totalCost: 7,
  createdAt: '2026-12-02T11:00:00Z',
  syncStatus: 'pending',
};

test('classifyBatchStrategy maps saved batch metadata to canonical strategy keys', () => {
  assert.equal(classifyBatchStrategy(calibratedBatch), 'calibrado_auto');
  assert.equal(classifyBatchStrategy(matrix14Batch), 'matriz_14');
  assert.equal(
    classifyBatchStrategy({
      ...matrix14Batch,
      strategyLabel: 'Matriz 13 pts (12 jogos)',
      label: 'Fechamento 18 Dez.',
    }),
    'matriz_13',
  );
  assert.equal(
    classifyBatchStrategy({
      ...matrix14Batch,
      strategyLabel: 'Completo Filtrado (19 jogos)',
    }),
    'completo_filtrado',
  );
});

test('normalizeOrderedDraws deduplicates and orders contests chronologically ascending', () => {
  const ordered = normalizeOrderedDraws(sampleDraws, sampleDraws[0], 10);
  assert.deepEqual(
    ordered.map((d) => d.concurso),
    [3257, 3258],
  );
});

test('buildPerformanceScatterSeries generates grouped scatter series across max, avg, and cards modes', () => {
  const maxResult = buildPerformanceScatterSeries([calibratedBatch, matrix14Batch], sampleDraws, 'max');
  assert.deepEqual(maxResult.concursos, [3257, 3258]);
  assert.equal(maxResult.series.length, 2);

  const calSeries = maxResult.series.find((s) => s.key === 'calibrado_auto');
  assert.ok(calSeries);
  assert.equal(calSeries.points.length, 2);
  assert.equal(calSeries.points[1].concurso, 3258);
  assert.equal(calSeries.points[1].y, 15);
  assert.ok(Math.abs(calSeries.points[1].x - 1) <= 0.35);

  const cardsResult = buildPerformanceScatterSeries([calibratedBatch, matrix14Batch], sampleDraws, 'cards');
  const m14Cards = cardsResult.series.find((s) => s.key === 'matriz_14');
  assert.ok(m14Cards);
  assert.equal(m14Cards.points.length, 4); // 2 games * 2 draws
});

test('computeStrategyRankings identifies best-performing strategy by average hits and win rate', () => {
  const rankings = computeStrategyRankings([calibratedBatch, matrix14Batch], sampleDraws);
  assert.equal(rankings.length, 2);
  assert.equal(rankings[0].key, 'calibrado_auto');
  assert.equal(rankings[0].bestHit, 15);
  assert.equal(rankings[0].winningCardsCount, 1);
  assert.equal(rankings[0].winRatePct, 50);
  assert.ok(rankings[0].avgHits >= rankings[1].avgHits);
});
