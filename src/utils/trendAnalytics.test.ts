import test from 'node:test';
import assert from 'node:assert/strict';
import {computeHistoricalNumberTrends} from './trendAnalytics';

test('computeHistoricalNumberTrends computes frequency and delay accurately across recent draws', () => {
  const draws = [
    {
      concurso: 3258,
      data: '02/12/2026',
      dezenas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    },
    {
      concurso: 3257,
      data: '01/12/2026',
      dezenas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16, 17, 18, 19, 20],
    },
    {
      concurso: 3256,
      data: '29/11/2026',
      dezenas: [1, 2, 3, 4, 5, 11, 12, 13, 14, 15, 21, 22, 23, 24, 25],
    },
  ];

  const summary = computeHistoricalNumberTrends(draws, 10);
  assert.equal(summary.drawsCount, 3);
  assert.equal(summary.latestConcurso, 3258);
  assert.equal(summary.oldestConcurso, 3256);

  const stat1 = summary.allStats.find((s) => s.dezena === 1);
  assert.deepEqual(stat1, {dezena: 1, frequency: 3, delay: 0});

  const stat25 = summary.allStats.find((s) => s.dezena === 25);
  assert.deepEqual(stat25, {dezena: 25, frequency: 1, delay: 2});

  assert.ok(summary.hotNumbers.some((h) => h.dezena === 1));
  assert.ok(summary.coldNumbers.some((c) => c.dezena === 25));
});
