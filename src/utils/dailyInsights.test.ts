import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTrendInsights, getLocalDateKey, pickDailyInsight} from './dailyInsights';
import type {DrawTrendInput} from './trendAnalytics';

const SAMPLE_DRAWS: DrawTrendInput[] = [
  {concurso: 3845, data: '02/12/2026', dezenas: [2, 3, 4, 5, 7, 8, 10, 12, 13, 15, 17, 20, 21, 23, 25]}, // soma 185
  {concurso: 3844, data: '01/12/2026', dezenas: [1, 3, 4, 5, 7, 8, 11, 13, 14, 16, 17, 19, 21, 23, 25]}, // soma 187
  {concurso: 3843, data: '29/11/2026', dezenas: [2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 20, 21, 23, 24]}, // soma 190
  {concurso: 3842, data: '28/11/2026', dezenas: [1, 2, 4, 6, 7, 9, 10, 13, 14, 16, 18, 20, 22, 23, 25]}, // soma 190
  {concurso: 3841, data: '27/11/2026', dezenas: [1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 18, 20, 22, 24, 25]}, // soma 199
];

test('buildTrendInsights computes sum range, moldura, parity, repeats and frequency from recent draws', () => {
  const bundle = buildTrendInsights(SAMPLE_DRAWS);
  assert.equal(bundle.drawsCount, 5);
  assert.equal(bundle.latestConcurso, 3845);
  assert.equal(bundle.oldestConcurso, 3841);
  assert.ok(bundle.insights.length >= 5);

  const sumInsight = bundle.insights.find((i) => i.id === 'soma-semanal');
  assert.ok(sumInsight);
  assert.match(sumInsight.message, /entre 185 e 199/);
});

test('buildTrendInsights handles empty or insufficient draws gracefully', () => {
  const bundle = buildTrendInsights([SAMPLE_DRAWS[0]]);
  assert.equal(bundle.insights.length, 0);
  assert.equal(bundle.drawsCount, 1);
});

test('pickDailyInsight selects deterministically per calendar date and supports cycling offset', () => {
  const bundle = buildTrendInsights(SAMPLE_DRAWS);
  const d1 = new Date(2026, 11, 3, 10, 0, 0);
  const d1Later = new Date(2026, 11, 3, 22, 30, 0);
  const d2 = new Date(2026, 11, 4, 9, 0, 0);

  assert.equal(getLocalDateKey(d1), '2026-12-03');

  const pickA = pickDailyInsight(bundle.insights, d1, 0);
  const pickB = pickDailyInsight(bundle.insights, d1Later, 0);
  assert.equal(pickA.index, pickB.index);
  assert.equal(pickA.insight?.id, pickB.insight?.id);

  const nextDay = pickDailyInsight(bundle.insights, d2, 0);
  assert.notEqual(nextDay.index, pickA.index);

  const cycled = pickDailyInsight(bundle.insights, d1, -1);
  assert.equal(cycled.total, bundle.insights.length);
  assert.notEqual(cycled.index, pickA.index);
});
