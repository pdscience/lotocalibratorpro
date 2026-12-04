import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BASE_GAMES,
  EXAMPLE_DRAW,
  MOLDURA_SET,
  analyzeGame,
  calibrateGame,
  countIntersection,
  generateFilteredComplete18,
  generateGoldStandardGame,
  generateMatrix13in12,
  generateMatrix14in24,
  parseDezenasInput,
  simulateHits,
  suggestBalanced18,
} from './lotofacilMath';

test('parseDezenasInput handles spaces, commas, dashes, newlines and validates uniqueness/bounds', () => {
  const ok = parseDezenasInput('01, 02-03\n04 05 06 07 08 09 10 11 12 13 14 15');
  assert.equal(ok.valid, true);
  assert.equal(ok.dezenas.length, 15);
  assert.deepEqual(ok.dezenas, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);

  const dup = parseDezenasInput('1 1 2 3 4 5 6 7 8 9 10 11 12 13 14');
  assert.equal(dup.valid, false);
  assert.match(dup.error ?? '', /duplicadas/i);

  const outOfRange = parseDezenasInput('0 1 2 3 4 5 6 7 8 9 10 11 12 13 26');
  assert.equal(outOfRange.valid, false);

  const missing = parseDezenasInput('1 2 3 4 5');
  assert.equal(missing.valid, false);
});

test('analyzeGame computes parity, moldura, primes, sum and repetidas accurately', () => {
  const analysis = analyzeGame(EXAMPLE_DRAW.dezenas, EXAMPLE_DRAW.dezenas);
  assert.equal(analysis.impares, 8);
  assert.equal(analysis.pares, 7);
  assert.equal(analysis.paridadeStatus, 'ideal');
  assert.equal(analysis.moldura, 9);
  assert.equal(analysis.miolo, 6);
  assert.equal(analysis.molduraStatus, 'ideal');
  assert.equal(analysis.soma, 182);
  assert.equal(analysis.somaStatus, 'ideal');
  assert.equal(analysis.repetidas, 15);
  assert.equal(analysis.repetidasStatus, 'danger');
});

test('calibrateGame increases < 8 repetidas and decreases > 10 repetidas preserving parity and moldura', () => {
  // Game 1 has 5 repetidas vs EXAMPLE_DRAW
  const resLow = calibrateGame(DEFAULT_BASE_GAMES[0], EXAMPLE_DRAW.dezenas);
  assert.equal(resLow.changed, true);
  assert.equal(resLow.calibrated.length, 15);
  assert.equal(new Set(resLow.calibrated).size, 15);
  assert.ok(resLow.afterRepetidas >= 8 && resLow.afterRepetidas <= 10);
  for (const s of resLow.swaps) {
    assert.equal(s.out % 2, s.in % 2, 'Parity must match');
    assert.equal(MOLDURA_SET.has(s.out), MOLDURA_SET.has(s.in), 'Moldura/Miolo zone must match');
  }

  // Game 2 has 11 repetidas vs EXAMPLE_DRAW
  const resHigh = calibrateGame(DEFAULT_BASE_GAMES[1], EXAMPLE_DRAW.dezenas);
  assert.equal(resHigh.changed, true);
  assert.ok(resHigh.afterRepetidas >= 8 && resHigh.afterRepetidas <= 10);
  assert.ok(resHigh.afterSoma >= 180 && resHigh.afterSoma <= 210);
  for (const s of resHigh.swaps) {
    assert.equal(s.out % 2, s.in % 2, 'Parity must match');
    assert.equal(MOLDURA_SET.has(s.out), MOLDURA_SET.has(s.in), 'Moldura/Miolo zone must match');
  }
});

test('generateGoldStandardGame produces valid 15-number Gold Standard game', () => {
  const g = generateGoldStandardGame(EXAMPLE_DRAW.dezenas, DEFAULT_BASE_GAMES);
  assert.equal(g.length, 15);
  assert.equal(new Set(g).size, 15);
  const stats = analyzeGame(g, EXAMPLE_DRAW.dezenas);
  assert.equal(stats.isGoldStandard, true);
});

test('Matrix 18-15-14-15 (24 games) mathematically guarantees >= 14 points for ALL 816 draws inside 18 numbers', () => {
  const base18 = suggestBalanced18(EXAMPLE_DRAW.dezenas);
  assert.equal(base18.length, 18);
  const matrix24 = generateMatrix14in24(base18);
  assert.equal(matrix24.length, 24);
  for (const g of matrix24) {
    assert.equal(g.length, 15);
    assert.equal(new Set(g).size, 15);
  }

  // Exhaustively test all C(18,15) = 816 combinations
  let totalChecked = 0;
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 17; j++) {
      for (let k = j + 1; k < 18; k++) {
        const draw15 = base18.filter((_, idx) => idx !== i && idx !== j && idx !== k);
        const sim = simulateHits(matrix24, draw15);
        assert.ok(sim.maxHits >= 14, `Expected >= 14 hits for omitted (${i},${j},${k}), got ${sim.maxHits}`);
        totalChecked++;
      }
    }
  }
  assert.equal(totalChecked, 816);
});

test('Matrix 18-15-13-15 (12 games) mathematically guarantees >= 13 points for ALL 816 draws inside 18 numbers', () => {
  const base18 = suggestBalanced18(EXAMPLE_DRAW.dezenas);
  const matrix12 = generateMatrix13in12(base18);
  assert.equal(matrix12.length, 12);

  let totalChecked = 0;
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 17; j++) {
      for (let k = j + 1; k < 18; k++) {
        const draw15 = base18.filter((_, idx) => idx !== i && idx !== j && idx !== k);
        const sim = simulateHits(matrix12, draw15);
        assert.ok(sim.maxHits >= 13, `Expected >= 13 hits for omitted (${i},${j},${k}), got ${sim.maxHits}`);
        totalChecked++;
      }
    }
  }
  assert.equal(totalChecked, 816);
});

test('generateFilteredComplete18 returns only games passing Gold Standard statistical criteria', () => {
  const base18 = suggestBalanced18(EXAMPLE_DRAW.dezenas);
  const filtered = generateFilteredComplete18(base18, EXAMPLE_DRAW.dezenas, {requirePrimes: true});
  assert.ok(filtered.length > 0, 'Should produce at least 1 filtered Gold Standard game');
  for (const g of filtered) {
    const stats = analyzeGame(g, EXAMPLE_DRAW.dezenas);
    assert.equal(stats.paridadeStatus, 'ideal');
    assert.equal(stats.molduraStatus, 'ideal');
    assert.equal(stats.somaStatus, 'ideal');
    assert.equal(stats.primosStatus, 'ideal');
    assert.equal(stats.repetidasStatus, 'ideal');
    assert.equal(countIntersection(g, EXAMPLE_DRAW.dezenas), stats.repetidas);
  }
});
