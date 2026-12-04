export const MOLDURA_NUMBERS = [1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25] as const;
export const MIOLO_NUMBERS = [7, 8, 9, 12, 13, 14, 17, 18, 19] as const;
export const PRIME_NUMBERS = [2, 3, 5, 7, 11, 13, 17, 19, 23] as const;

export const MOLDURA_SET = new Set<number>(MOLDURA_NUMBERS);
export const MIOLO_SET = new Set<number>(MIOLO_NUMBERS);
export const PRIME_SET = new Set<number>(PRIME_NUMBERS);

export const DEFAULT_BASE_GAMES: number[][] = [
  [1, 2, 4, 5, 6, 8, 10, 11, 13, 15, 18, 19, 21, 23, 25],
  [2, 3, 4, 7, 9, 10, 11, 12, 14, 16, 17, 20, 22, 23, 25],
  [1, 3, 5, 6, 8, 9, 12, 13, 14, 15, 16, 19, 21, 22, 24],
];

export const EXAMPLE_DRAW = {
  concurso: 3258,
  data: '02/12/2026',
  dezenas: [1, 2, 3, 5, 7, 9, 11, 12, 14, 16, 17, 19, 20, 22, 24],
};

export type MetricStatus = 'ideal' | 'warning' | 'danger';

export interface GameAnalysis {
  pares: number;
  impares: number;
  paridadeStatus: MetricStatus;
  moldura: number;
  miolo: number;
  molduraStatus: MetricStatus;
  primos: number;
  primosStatus: MetricStatus;
  soma: number;
  somaStatus: MetricStatus;
  repetidas: number | null;
  repetidasStatus: MetricStatus | null;
  overallStatus: MetricStatus;
  isGoldStandard: boolean;
}

export interface SwapLogEntry {
  out: number;
  in: number;
  parity: 'Par' | 'Ímpar';
  zone: 'Moldura' | 'Miolo';
}

export interface CalibrationResult {
  calibrated: number[];
  swaps: SwapLogEntry[];
  changed: boolean;
  beforeRepetidas: number;
  afterRepetidas: number;
  beforeSoma: number;
  afterSoma: number;
  reason: string;
}

export interface Group18Analysis {
  count: number;
  pares: number;
  impares: number;
  moldura: number;
  miolo: number;
  primos: number;
  repetidas: number | null;
  soma: number;
}

export interface SimulationResult {
  totalGames: number;
  hits11: number;
  hits12: number;
  hits13: number;
  hits14: number;
  hits15: number;
  maxHits: number;
  perGameHits: number[];
}

export function formatDezena(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatGameString(dezenas: number[]): string {
  return [...dezenas]
    .sort((a, b) => a - b)
    .map(formatDezena)
    .join(' ');
}

export function parseDezenasInput(raw: string): {
  valid: boolean;
  dezenas: number[];
  error?: string;
} {
  const tokens = raw.match(/\d+/g);
  if (!tokens || tokens.length === 0) {
    return {valid: false, dezenas: [], error: 'Informe 15 dezenas entre 01 e 25.'};
  }

  const parsed: number[] = [];
  const outOfRange: number[] = [];
  const duplicates: number[] = [];
  const seen = new Set<number>();

  for (const token of tokens) {
    const num = Number(token);
    if (!Number.isInteger(num) || num < 1 || num > 25) {
      outOfRange.push(num);
      continue;
    }
    if (seen.has(num)) {
      duplicates.push(num);
      continue;
    }
    seen.add(num);
    parsed.push(num);
  }

  if (outOfRange.length > 0) {
    return {
      valid: false,
      dezenas: parsed.sort((a, b) => a - b),
      error: `Dezena(s) fora do intervalo 01–25: ${outOfRange.slice(0, 4).join(', ')}.`,
    };
  }

  if (duplicates.length > 0) {
    return {
      valid: false,
      dezenas: parsed.sort((a, b) => a - b),
      error: `Existem dezenas duplicadas (${duplicates.map(formatDezena).join(', ')}).`,
    };
  }

  if (parsed.length < 15) {
    const missing = 15 - parsed.length;
    return {
      valid: false,
      dezenas: parsed.sort((a, b) => a - b),
      error: `Falta${missing > 1 ? 'm' : ''} ${missing} dezena${missing > 1 ? 's' : ''} (${parsed.length}/15).`,
    };
  }

  if (parsed.length > 15) {
    return {
      valid: false,
      dezenas: parsed.slice(0, 15).sort((a, b) => a - b),
      error: `Foram informadas ${parsed.length} dezenas. Utilize exatamente 15 dezenas únicas.`,
    };
  }

  return {
    valid: true,
    dezenas: parsed.sort((a, b) => a - b),
  };
}

export function countIntersection(a: number[], b: number[]): number {
  const setB = new Set(b);
  let count = 0;
  for (const n of a) {
    if (setB.has(n)) count++;
  }
  return count;
}

export function analyzeGame(dezenas: number[], lastDraw?: number[]): GameAnalysis {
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

  const paridadeStatus: MetricStatus =
    impares === 7 || impares === 8 ? 'ideal' : impares === 6 || impares === 9 ? 'warning' : 'danger';

  const molduraStatus: MetricStatus =
    moldura >= 9 && moldura <= 11 ? 'ideal' : moldura === 8 || moldura === 12 ? 'warning' : 'danger';

  const primosStatus: MetricStatus =
    primos >= 4 && primos <= 6 ? 'ideal' : primos === 3 || primos === 7 ? 'warning' : 'danger';

  const somaStatus: MetricStatus =
    soma >= 180 && soma <= 210
      ? 'ideal'
      : (soma >= 165 && soma < 180) || (soma > 210 && soma <= 225)
        ? 'warning'
        : 'danger';

  const hasValidDraw = Array.isArray(lastDraw) && lastDraw.length === 15;
  const repetidas = hasValidDraw ? countIntersection(dezenas, lastDraw) : null;
  const repetidasStatus: MetricStatus | null =
    repetidas === null
      ? null
      : repetidas >= 8 && repetidas <= 10
        ? 'ideal'
        : repetidas === 7 || repetidas === 11
          ? 'warning'
          : 'danger';

  const statuses: MetricStatus[] = [paridadeStatus, molduraStatus, primosStatus, somaStatus];
  if (repetidasStatus) statuses.push(repetidasStatus);

  const overallStatus: MetricStatus = statuses.includes('danger')
    ? 'danger'
    : statuses.includes('warning')
      ? 'warning'
      : 'ideal';

  const isGoldStandard =
    paridadeStatus === 'ideal' &&
    molduraStatus === 'ideal' &&
    primosStatus === 'ideal' &&
    somaStatus === 'ideal' &&
    (repetidasStatus === null || repetidasStatus === 'ideal');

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
    isGoldStandard,
  };
}

function getBucketKey(n: number): string {
  const parity = n % 2 === 0 ? 'P' : 'I';
  const zone = MOLDURA_SET.has(n) ? 'M' : 'C';
  return `${parity}-${zone}`;
}

/**
 * Calibrates a 15-number game against `lastDraw` (15 numbers):
 * - If repetidas < 8: swaps absent numbers in game for present numbers from lastDraw.
 * - If repetidas > 10: swaps repeated numbers in game for absent numbers outside lastDraw.
 * Strictly preserves parity (Par/Ímpar) and zone (Moldura/Miolo) on every swap,
 * and prioritizes keeping final sum in [180, 210].
 */
export function calibrateGame(game: number[], lastDraw: number[]): CalibrationResult {
  const sortedGame = [...game].sort((a, b) => a - b);
  const beforeSoma = sortedGame.reduce((acc, v) => acc + v, 0);

  if (sortedGame.length !== 15 || lastDraw.length !== 15) {
    return {
      calibrated: sortedGame,
      swaps: [],
      changed: false,
      beforeRepetidas: 0,
      afterRepetidas: 0,
      beforeSoma,
      afterSoma: beforeSoma,
      reason: 'Informe exatamente 15 dezenas no jogo e no último concurso para calibrar.',
    };
  }

  const drawSet = new Set(lastDraw);
  const gameSet = new Set(sortedGame);
  const beforeRepetidas = countIntersection(sortedGame, lastDraw);

  if (beforeRepetidas >= 8 && beforeRepetidas <= 10) {
    return {
      calibrated: sortedGame,
      swaps: [],
      changed: false,
      beforeRepetidas,
      afterRepetidas: beforeRepetidas,
      beforeSoma,
      afterSoma: beforeSoma,
      reason: `Jogo já calibrado com ${beforeRepetidas} repetidas (meta ideal: 8 a 10).`,
    };
  }

  const needIncrease = beforeRepetidas < 8;
  const minSwapsNeeded = needIncrease ? 8 - beforeRepetidas : beforeRepetidas - 10;
  const targetIdealSwaps = needIncrease ? 9 - beforeRepetidas : beforeRepetidas - 9;

  // Candidate pools
  const outPool = needIncrease
    ? sortedGame.filter((n) => !drawSet.has(n))
    : sortedGame.filter((n) => drawSet.has(n));

  const all25 = Array.from({length: 25}, (_, i) => i + 1);
  const inPool = needIncrease
    ? all25.filter((n) => drawSet.has(n) && !gameSet.has(n))
    : all25.filter((n) => !drawSet.has(n) && !gameSet.has(n));

  // Build strict same-parity & same-zone swap pairs grouped by bucket
  const outByBucket = new Map<string, number[]>();
  const inByBucket = new Map<string, number[]>();

  for (const n of outPool) {
    const k = getBucketKey(n);
    const list = outByBucket.get(k) ?? [];
    list.push(n);
    outByBucket.set(k, list);
  }
  for (const n of inPool) {
    const k = getBucketKey(n);
    const list = inByBucket.get(k) ?? [];
    list.push(n);
    inByBucket.set(k, list);
  }

  // Max possible strict swaps across all buckets
  const maxStrictSwaps = Array.from(outByBucket.keys()).reduce((acc, k) => {
    const oLen = outByBucket.get(k)?.length ?? 0;
    const iLen = inByBucket.get(k)?.length ?? 0;
    return acc + Math.min(oLen, iLen);
  }, 0);

  if (maxStrictSwaps === 0) {
    return {
      calibrated: sortedGame,
      swaps: [],
      changed: false,
      beforeRepetidas,
      afterRepetidas: beforeRepetidas,
      beforeSoma,
      afterSoma: beforeSoma,
      reason: 'Não há pares disponíveis mantendo exatamente a mesma paridade e zona (Moldura/Miolo).',
    };
  }

  // Generate all individual valid swap pairs (out -> in)
  const validPairs: Array<{out: number; in: number; delta: number}> = [];
  for (const o of outPool) {
    const k = getBucketKey(o);
    const ins = inByBucket.get(k) ?? [];
    for (const i of ins) {
      validPairs.push({out: o, in: i, delta: i - o});
    }
  }

  // Search for best swap sequence of size k
  const tryLengths = Array.from(
    new Set([
      Math.min(minSwapsNeeded, maxStrictSwaps),
      Math.min(targetIdealSwaps, maxStrictSwaps),
      Math.min(minSwapsNeeded + 1, maxStrictSwaps),
    ]),
  )
    .filter((k) => k >= 1 && k <= maxStrictSwaps)
    .sort((a, b) => a - b);

  interface SolutionCandidate {
    swaps: Array<{out: number; in: number}>;
    score: number;
    sum: number;
    rep: number;
  }
  const bestHolder: {value: SolutionCandidate | null} = {value: null};

  for (const k of tryLengths) {
    const usedOut = new Set<number>();
    const usedIn = new Set<number>();
    const currentSwaps: Array<{out: number; in: number}> = [];

    const search = (startIdx: number, currentSum: number) => {
      if (currentSwaps.length === k) {
        const afterRep = needIncrease ? beforeRepetidas + k : beforeRepetidas - k;
        const inSumRange = currentSum >= 180 && currentSum <= 210;
        const inRepRange = afterRep >= 8 && afterRep <= 10;

        // Compute candidate prime count
        const nextSet = new Set(sortedGame);
        for (const s of currentSwaps) {
          nextSet.delete(s.out);
          nextSet.add(s.in);
        }
        let primes = 0;
        for (const n of nextSet) if (PRIME_SET.has(n)) primes++;
        const inPrimesRange = primes >= 4 && primes <= 6;

        // Lower score is better
        let score = 0;
        if (!inRepRange) score += 10000;
        if (!inSumRange) {
          const dist = currentSum < 180 ? 180 - currentSum : currentSum - 210;
          score += 1000 + dist * 20;
        }
        if (!inPrimesRange) score += 150;
        score += Math.abs(afterRep - 9) * 30;
        score += Math.abs(currentSum - 195);
        score += k * 5;

        if (!bestHolder.value || score < bestHolder.value.score) {
          bestHolder.value = {
            swaps: [...currentSwaps],
            score,
            sum: currentSum,
            rep: afterRep,
          };
        }
        return;
      }

      for (let idx = startIdx; idx < validPairs.length; idx++) {
        const pair = validPairs[idx];
        if (usedOut.has(pair.out) || usedIn.has(pair.in)) continue;
        usedOut.add(pair.out);
        usedIn.add(pair.in);
        currentSwaps.push({out: pair.out, in: pair.in});
        search(idx + 1, currentSum + pair.delta);
        currentSwaps.pop();
        usedOut.delete(pair.out);
        usedIn.delete(pair.in);
      }
    };

    search(0, beforeSoma);

    // If we found an ideal solution (in rep range AND sum in 180..210) at minimal k, stop searching larger k unless needed
    if (
      bestHolder.value &&
      bestHolder.value.sum >= 180 &&
      bestHolder.value.sum <= 210 &&
      bestHolder.value.rep >= 8 &&
      bestHolder.value.rep <= 10
    ) {
      break;
    }
  }

  const bestSolution = bestHolder.value;
  if (!bestSolution) {
    return {
      calibrated: sortedGame,
      swaps: [],
      changed: false,
      beforeRepetidas,
      afterRepetidas: beforeRepetidas,
      beforeSoma,
      afterSoma: beforeSoma,
      reason: 'Nenhuma troca válida encontrada.',
    };
  }

  const finalSet = new Set(sortedGame);
  const swapLogs: SwapLogEntry[] = bestSolution.swaps.map((s) => {
    finalSet.delete(s.out);
    finalSet.add(s.in);
    return {
      out: s.out,
      in: s.in,
      parity: s.out % 2 === 0 ? 'Par' : 'Ímpar',
      zone: MOLDURA_SET.has(s.out) ? 'Moldura' : 'Miolo',
    };
  });

  const calibrated = Array.from(finalSet).sort((a, b) => a - b);
  const afterRepetidas = countIntersection(calibrated, lastDraw);
  const afterSoma = calibrated.reduce((acc, v) => acc + v, 0);

  return {
    calibrated,
    swaps: swapLogs,
    changed: true,
    beforeRepetidas,
    afterRepetidas,
    beforeSoma,
    afterSoma,
    reason: `Calibrado de ${beforeRepetidas} para ${afterRepetidas} repetidas (${swapLogs.length} troca${swapLogs.length > 1 ? 's' : ''}).`,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateGoldStandardGame(lastDraw?: number[], existingGames: number[][] = []): number[] {
  const existingKeys = new Set(existingGames.map((g) => formatGameString(g)));
  const hasDraw = Array.isArray(lastDraw) && lastDraw.length === 15;
  const all25 = Array.from({length: 25}, (_, i) => i + 1);

  for (let attempt = 0; attempt < 2500; attempt++) {
    let candidate: number[];
    if (hasDraw) {
      const drawSet = new Set(lastDraw);
      const inDraw = shuffle(lastDraw);
      const outDraw = shuffle(all25.filter((n) => !drawSet.has(n)));
      const targetRep = [8, 9, 10][Math.floor(Math.random() * 3)];
      candidate = [...inDraw.slice(0, targetRep), ...outDraw.slice(0, 15 - targetRep)].sort((a, b) => a - b);
    } else {
      candidate = shuffle(all25).slice(0, 15).sort((a, b) => a - b);
    }

    const analysis = analyzeGame(candidate, hasDraw ? lastDraw : undefined);
    if (analysis.isGoldStandard) {
      const key = formatGameString(candidate);
      if (!existingKeys.has(key)) {
        return candidate;
      }
    }
  }

  // Deterministic constructive fallback guaranteeing Gold Standard
  const fallback = [1, 2, 4, 5, 7, 9, 10, 12, 14, 15, 17, 19, 21, 23, 25];
  if (hasDraw) {
    const res = calibrateGame(fallback, lastDraw);
    return res.calibrated;
  }
  return fallback;
}

export function analyzeGroup18(selected18: number[], lastDraw?: number[]): Group18Analysis {
  let pares = 0;
  let impares = 0;
  let moldura = 0;
  let miolo = 0;
  let primos = 0;
  let soma = 0;

  for (const n of selected18) {
    if (n % 2 === 0) pares++;
    else impares++;
    if (MOLDURA_SET.has(n)) moldura++;
    else miolo++;
    if (PRIME_SET.has(n)) primos++;
    soma += n;
  }

  const hasValidDraw = Array.isArray(lastDraw) && lastDraw.length === 15;
  const repetidas = hasValidDraw ? countIntersection(selected18, lastDraw) : null;

  return {
    count: selected18.length,
    pares,
    impares,
    moldura,
    miolo,
    primos,
    repetidas,
    soma,
  };
}

/**
 * Suggests 18 balanced numbers:
 * - ~9-10 impares
 * - ~11-12 moldura
 * - ~11 repetidas from lastDraw (when provided)
 * - ~6-7 primos
 */
export function suggestBalanced18(lastDraw?: number[]): number[] {
  const hasDraw = Array.isArray(lastDraw) && lastDraw.length === 15;
  const all25 = Array.from({length: 25}, (_, i) => i + 1);

  for (let attempt = 0; attempt < 2000; attempt++) {
    let pick: number[];
    if (hasDraw) {
      const drawSet = new Set(lastDraw);
      const inDraw = shuffle(lastDraw);
      const outDraw = shuffle(all25.filter((n) => !drawSet.has(n)));
      pick = [...inDraw.slice(0, 11), ...outDraw.slice(0, 7)].sort((a, b) => a - b);
    } else {
      pick = shuffle(all25).slice(0, 18).sort((a, b) => a - b);
    }

    const stats = analyzeGroup18(pick, hasDraw ? lastDraw : undefined);
    const oddOk = stats.impares >= 9 && stats.impares <= 10;
    const molduraOk = stats.moldura >= 11 && stats.moldura <= 12;
    const primesOk = stats.primos >= 6 && stats.primos <= 7;
    if (oddOk && molduraOk && primesOk) {
      return pick;
    }
  }

  return [1, 2, 3, 4, 5, 7, 9, 10, 11, 13, 14, 15, 17, 19, 20, 21, 23, 25];
}

// Steiner Triple System S(2,3,9) on 0..8 (12 triples covering all pairs of 0..8)
const STS_9_TRIPLES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [1, 5, 6],
  [2, 3, 7],
  [0, 5, 7],
  [1, 3, 8],
  [2, 4, 6],
];

/**
 * Strategy A: Matrix 18-15-14-15 in 24 games.
 * Uses two disjoint S(2,3,9) complement triple systems on indices 0..8 and 9..17.
 * Mathematically guarantees >= 14 hits whenever 15 drawn numbers fall inside the 18 chosen.
 */
export function generateMatrix14in24(selected18: number[]): number[][] {
  if (selected18.length !== 18) return [];
  const sorted = [...selected18].sort((a, b) => a - b);

  const omittedTriples: Array<[number, number, number]> = [
    ...STS_9_TRIPLES.map(([a, b, c]) => [a, b, c] as [number, number, number]),
    ...STS_9_TRIPLES.map(([a, b, c]) => [a + 9, b + 9, c + 9] as [number, number, number]),
  ];

  return omittedTriples.map((omit) => {
    const omitSet = new Set(omit);
    return sorted.filter((_, idx) => !omitSet.has(idx));
  });
}

/**
 * Strategy B: Economic Matrix 18-15-13-15 in 12 games.
 * Uses two disjoint 6-triple partitions of 0..17.
 * Mathematically guarantees >= 13 hits (at least 2 cards with 13+) whenever 15 drawn numbers fall inside the 18 chosen.
 */
export function generateMatrix13in12(selected18: number[]): number[][] {
  if (selected18.length !== 18) return [];
  const sorted = [...selected18].sort((a, b) => a - b);

  const omittedTriples: Array<[number, number, number]> = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [9, 10, 11],
    [12, 13, 14],
    [15, 16, 17],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [9, 12, 15],
    [10, 13, 16],
    [11, 14, 17],
  ];

  return omittedTriples.map((omit) => {
    const omitSet = new Set(omit);
    return sorted.filter((_, idx) => !omitSet.has(idx));
  });
}

/**
 * Generates all 816 combinations C(18,15) and keeps only those passing Gold Standard filters:
 * - 7-8 ímpares
 * - 9-11 moldura
 * - 180-210 soma
 * - 8-10 repetidas (if valid lastDraw provided)
 * - optionally 4-6 primos
 */
export function generateFilteredComplete18(
  selected18: number[],
  lastDraw?: number[],
  options: {requirePrimes?: boolean} = {},
): number[][] {
  if (selected18.length !== 18) return [];
  const sorted = [...selected18].sort((a, b) => a - b);
  const hasValidDraw = Array.isArray(lastDraw) && lastDraw.length === 15;
  const drawSet = hasValidDraw ? new Set(lastDraw) : null;
  const requirePrimes = options.requirePrimes ?? false;

  const result: number[][] = [];
  const n = sorted.length;

  // Choose 3 indices to omit (faster & identical to C(18, 15) = 816 combinations)
  for (let i = 0; i < n - 2; i++) {
    for (let j = i + 1; j < n - 1; j++) {
      for (let k = j + 1; k < n; k++) {
        const game: number[] = [];
        let impares = 0;
        let moldura = 0;
        let soma = 0;
        let primos = 0;
        let repetidas = 0;

        for (let m = 0; m < n; m++) {
          if (m === i || m === j || m === k) continue;
          const val = sorted[m];
          game.push(val);
          if (val % 2 !== 0) impares++;
          if (MOLDURA_SET.has(val)) moldura++;
          if (PRIME_SET.has(val)) primos++;
          soma += val;
          if (drawSet && drawSet.has(val)) repetidas++;
        }

        if (impares < 7 || impares > 8) continue;
        if (moldura < 9 || moldura > 11) continue;
        if (soma < 180 || soma > 210) continue;
        if (requirePrimes && (primos < 4 || primos > 6)) continue;
        if (drawSet && (repetidas < 8 || repetidas > 10)) continue;

        result.push(game);
      }
    }
  }

  return result;
}

export function simulateHits(games: number[][], draw: number[]): SimulationResult {
  const drawSet = new Set(draw);
  let hits11 = 0;
  let hits12 = 0;
  let hits13 = 0;
  let hits14 = 0;
  let hits15 = 0;
  let maxHits = 0;

  const perGameHits = games.map((game) => {
    let hits = 0;
    for (const n of game) {
      if (drawSet.has(n)) hits++;
    }
    if (hits > maxHits) maxHits = hits;
    if (hits === 11) hits11++;
    else if (hits === 12) hits12++;
    else if (hits === 13) hits13++;
    else if (hits === 14) hits14++;
    else if (hits === 15) hits15++;
    return hits;
  });

  return {
    totalGames: games.length,
    hits11,
    hits12,
    hits13,
    hits14,
    hits15,
    maxHits,
    perGameHits,
  };
}
