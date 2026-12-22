/**
 * Challenge game: read simulated order-finding measurements with continued fractions,
 * say which of them reveal the period r, and factor N.
 *
 * Every game draws one of the lab's preset numbers N, a new base a, and 12 measurements
 * from the lab's own QFT sampler. The student's program receives N, a, Q and the
 * measurements. Every N here is below 10,000, so a plain loop finds r, and trial division
 * finds the factors, without any measurement. So the game judges what only the
 * measurements carry: which of them reveal r by the lab's own rule. The factor is checked
 * as well, as a separate condition.
 *
 * The verdict for each measurement is the lab's rule from runShor, built from the lab's own
 * functions: the first convergent denominator d of m/Q, from 2 up to N, with a^d ≡ 1 (mod N),
 * or 0 when there is none. Nothing here re-implements the arithmetic or the sampler.
 */

import {
  createBudgetedGame,
  type KitJudgement,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments';

import { classicalOrderFind, continuedFractionConvergents, gcd, modPow } from '../arithmetic.ts';
import { sampleQFTMeasurement } from '../qft.ts';

/** The N values of the lab's preset buttons. */
export const PRESET_MODULI: readonly bigint[] = [15n, 21n, 35n, 77n, 91n, 143n, 221n];
/** Measurements in one game. */
export const MEASUREMENTS = 12;
/** `oracle.info()` is free and always returns the same values within one game. */
export const INFO_LIMIT = 8;

/** One game: the public values and what the lab's rule makes of each measurement. */
export interface Readout {
  readonly N: bigint;
  readonly a: bigint;
  /** The order of a modulo N. The game keeps it until the end. */
  readonly r: bigint;
  readonly Q: number;
  readonly measurements: readonly number[];
  /** The lab's verdict for each measurement: the period it reveals, or 0. */
  readonly revealed: readonly bigint[];
}

/** The program's answer: one entry per measurement, and one factor of N. */
export interface ReadoutAnswer {
  readonly periods: readonly number[];
  readonly factor: number;
}

export interface ReadoutEvaluation {
  /** Every measurement that reveals r has r in the answer. */
  readonly revealedFound: boolean;
  /** Every measurement that reveals nothing has 0 in the answer. */
  readonly noFalsePeriod: boolean;
  /** 1 < p < N and p divides N. */
  readonly factorFound: boolean;
  readonly won: boolean;
  /** The first measurement that reveals r but has another entry, or -1. */
  readonly firstMissed: number;
  /** The first measurement that reveals nothing but has a nonzero entry, or -1. */
  readonly firstFalse: number;
}

/** The register size the lab uses for N: Q = 2^(2L), with L = ⌈log₂ N⌉. */
export function registerSize(N: bigint): { readonly L: number; readonly Q: number } {
  const L = (N - 1n).toString(2).length;
  return { L, Q: 2 ** (2 * L) };
}

/** The order of a modulo N, found by the lab's own direct search. */
export function periodOf(a: bigint, N: bigint): bigint {
  const r = classicalOrderFind(a, N, 10_000);
  if (r === null) throw new Error(`No order found for a = ${a} modulo ${N}.`);
  return r;
}

const basesCache = new Map<bigint, readonly bigint[]>();

/**
 * The bases a for which a run of the lab factors N once it has r: gcd(a, N) = 1 (no lucky gcd),
 * r even, and a^(r/2) not ≡ −1 (mod N).
 */
export function goodBases(N: bigint): readonly bigint[] {
  const cached = basesCache.get(N);
  if (cached) return cached;
  const bases: bigint[] = [];
  for (let a = 2n; a < N; a += 1n) {
    if (gcd(a, N) !== 1n) continue;
    const r = periodOf(a, N);
    if (r % 2n !== 0n || modPow(a, r / 2n, N) === N - 1n) continue;
    bases.push(a);
  }
  basesCache.set(N, bases);
  return bases;
}

/** The lab's rule: the first convergent denominator d of m/Q, from 2 up to N, with a^d ≡ 1 (mod N), or 0. */
export function revealedPeriod(a: bigint, N: bigint, m: number, Q: number): bigint {
  const convergents = continuedFractionConvergents(BigInt(m), BigInt(Q), N);
  return convergents.find((c) => c.den >= 2n && modPow(a, c.den, N) === 1n)?.den ?? 0n;
}

/** The peak k·Q/r that measurement m lies at or near: k = round(m·r/Q) mod r. It explains, and decides nothing. */
export function peakOf(m: number, r: bigint, Q: number): number {
  return Math.round((m * Number(r)) / Q) % Number(r);
}

/** The public values and the lab's verdicts for one set of measurements. */
export function makeReadout(N: bigint, a: bigint, measurements: readonly number[]): Readout {
  const { Q } = registerSize(N);
  return {
    N,
    a,
    r: periodOf(a, N),
    Q,
    measurements: [...measurements],
    revealed: measurements.map((m) => revealedPeriod(a, N, m, Q)),
  };
}

/** A uniform whole number from 0 to n − 1, from crypto.getRandomValues. */
function secureIndex(n: number): number {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const word = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(word);
    if (word[0]! < limit) return word[0]! % n;
  }
}

/**
 * A new game: a preset N, a good base, and 12 measurements from the lab's sampler.
 * When none of the 12 reveals r, all 12 are drawn again, so every game has a period to factor with.
 */
export function drawReadout(pick: (n: number) => number = secureIndex): Readout {
  const N = PRESET_MODULI[pick(PRESET_MODULI.length)]!;
  const bases = goodBases(N);
  const a = bases[pick(bases.length)]!;
  const r = Number(periodOf(a, N));
  const { Q } = registerSize(N);
  for (;;) {
    const readout = makeReadout(N, a, Array.from({ length: MEASUREMENTS }, () => sampleQFTMeasurement(r, Q)));
    if (readout.revealed.some((period) => period !== 0n)) return readout;
  }
}

/** Check one answer and state each win condition separately. */
export function evaluateReadout(answer: ReadoutAnswer, readout: Readout): ReadoutEvaluation {
  const entry = (index: number): bigint => BigInt(answer.periods[index]!);
  const indexes = readout.revealed.map((_, index) => index);
  const firstMissed = indexes.find((i) => readout.revealed[i] !== 0n && entry(i) !== readout.revealed[i]) ?? -1;
  const firstFalse = indexes.find((i) => readout.revealed[i] === 0n && entry(i) !== 0n) ?? -1;
  const p = BigInt(answer.factor);
  const factorFound = p > 1n && p < readout.N && readout.N % p === 0n;
  const revealedFound = firstMissed === -1;
  const noFalsePeriod = firstFalse === -1;
  return {
    revealedFound,
    noFalsePeriod,
    factorFound,
    won: revealedFound && noFalsePeriod && factorFound,
    firstMissed,
    firstFalse,
  };
}

/** The number of peaks k from 0 to r − 1 that share no factor with r. */
export function coprimePeaks(r: bigint): number {
  let count = 0;
  for (let k = 0n; k < r; k += 1n) if (gcd(k, r) === 1n) count += 1;
  return count;
}

/** The factors that the lab's gcd step gives for this base and its period. */
export function labFactors({ N, a, r }: Readout): readonly [bigint, bigint] {
  const half = modPow(a, r / 2n, N);
  return [gcd(half - 1n, N), gcd(half + 1n, N)];
}

/** Say what happened in plain words, naming the first condition that failed. */
export function explainReadout(
  result: ReadoutEvaluation,
  readout: Readout,
  answer: ReadoutAnswer,
): { readonly title: string; readonly detail: string } {
  const { N, a, r, Q, measurements } = readout;
  if (!result.revealedFound) {
    const i = result.firstMissed;
    const m = measurements[i]!;
    const period = readout.revealed[i]!;
    const hit = continuedFractionConvergents(BigInt(m), BigInt(Q), N).find((c) => c.den === period)!;
    return {
      title: 'A revealed period is missing',
      detail: `measurements[${i}] = ${m} reveals r = ${period}: m/Q is close to ${hit.num}/${hit.den}, and the denominator ${period} passes the test ${a}^${period} ≡ 1 (mod ${N}). Your periods[${i}] is ${answer.periods[i]}.`,
    };
  }
  if (!result.noFalsePeriod) {
    const i = result.firstFalse;
    const m = measurements[i]!;
    const k = peakOf(m, r, Q);
    const g = gcd(BigInt(k), r);
    const why = k === 0
      ? 'Its peak is k = 0, so m/Q is close to 0 or to 1 and says nothing about r.'
      : `Its peak is k = ${k}. ${k} and ${r} share the factor ${g}, so m/Q is close to ${k}/${r} = ${BigInt(k) / g}/${r / g}, and no convergent denominator passes the test a^d ≡ 1 (mod ${N}).`;
    return {
      title: 'A period that the measurement does not reveal',
      detail: `measurements[${i}] = ${m} reveals no period. ${why} Write 0 for it. Your periods[${i}] is ${answer.periods[i]}.`,
    };
  }
  if (!result.factorFound) {
    return {
      title: 'Not a factor of N',
      detail: `All ${MEASUREMENTS} entries of your list are right, but your p is ${answer.factor}. p must divide ${N}, with 1 < p < ${N}. Try gcd(a^(r/2) − 1, N).`,
    };
  }
  const shown = readout.revealed.filter((period) => period !== 0n).length;
  const coprime = coprimePeaks(r);
  const p = BigInt(answer.factor);
  const [small, large] = p < N / p ? [p, N / p] : [N / p, p];
  return {
    title: 'Periods found and N factored',
    detail: `All ${MEASUREMENTS} entries are right, and ${small} × ${large} = ${N}. In this game ${shown} of the ${MEASUREMENTS} measurements revealed r = ${r}. For r = ${r}, ${coprime} of the ${r} peaks k share no factor with ${r}, so theory expects about ${Math.round((100 * coprime) / Number(r))}% of the measurements to reveal r.`,
  };
}

const isWhole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

/** Read `return periods, p` strictly. An answer that does not follow a rule ends the game as an error. */
export function readAnswer(raw: unknown, N: bigint): ReadoutAnswer {
  if (!Array.isArray(raw) || raw.length !== 2 || !Array.isArray(raw[0])) {
    throw new Error(`recover(oracle) must return two things: return periods, p. periods is a list of ${MEASUREMENTS} whole numbers, and p is one factor of N.`);
  }
  const [periods, factor] = raw as [unknown[], unknown];
  if (periods.length !== MEASUREMENTS) {
    throw new Error(`periods must have exactly ${MEASUREMENTS} entries, one for each measurement, but it has ${periods.length}.`);
  }
  periods.forEach((value, index) => {
    if (!isWhole(value) || value < 0 || value > Number(N)) {
      throw new Error(`periods[${index}] must be a whole number from 0 to N = ${N}. Write 0 when a measurement reveals no period.`);
    }
  });
  if (!isWhole(factor)) throw new Error('p must be a whole number: one factor of N.');
  return { periods: periods.map((value) => Number(value) + 0), factor };
}

export interface ReadoutChallengeOptions {
  /** A fixed game for tests. Real games always draw a new one. */
  readonly readout?: Readout;
}

/** One fresh game for the browser Challenge. */
export function createReadoutChallenge(options: ReadoutChallengeOptions = {}): StudentGame<ReadoutAnswer> {
  const readout = options.readout ?? drawReadout();
  const { N, a, r, Q, measurements } = readout;
  const info: WireValue = { N: Number(N), a: Number(a), Q, measurements: [...measurements] };

  return createBudgetedGame<ReadoutAnswer>({
    budget: 0,
    publicLimit: INFO_LIMIT,
    methods: {
      info: {
        counted: false,
        run(argument: unknown): WireValue {
          const empty = argument === null || argument === undefined || (Array.isArray(argument) && argument.length === 0);
          if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.');
          return info;
        },
      },
    },
    parseResult: (raw) => readAnswer(raw, N),
    judge(answer: ReadoutAnswer): KitJudgement {
      const result = evaluateReadout(answer, readout);
      const [p, q] = labFactors(readout);
      return {
        won: result.won,
        ...explainReadout(result, readout, answer),
        record: {
          exercise: 'shor-read-measurements',
          N: Number(N),
          a: Number(a),
          Q,
          period_r: Number(r),
          measurements: [...measurements],
          peaks_k: measurements.map((m) => peakOf(m, r, Q)),
          lab_periods: readout.revealed.map(Number),
          returned_periods: [...answer.periods],
          returned_factor: answer.factor,
          revealed_found: result.revealedFound,
          no_false_period: result.noFalsePeriod,
          factor_found: result.factorFound,
          measurements_revealing_r: readout.revealed.filter((period) => period !== 0n).length,
          peaks_sharing_no_factor_with_r: coprimePeaks(r),
          lab_gcd_factors: [Number(p), Number(q)],
        },
      };
    },
  });
}
