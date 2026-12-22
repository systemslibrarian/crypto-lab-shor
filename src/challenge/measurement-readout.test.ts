import type { StudentGame } from 'crypto-lab-hidden-bit/experiments';
import { describe, expect, it } from 'vitest';

import fixtureText from '../../python/fixtures/measurement-readout.json?raw';
import pageHtml from '../../index.html?raw';

import { continuedFractionConvergents, gcd, modPow } from '../arithmetic.ts';
import { runShor } from '../shor.ts';
import {
  INFO_LIMIT,
  MEASUREMENTS,
  PRESET_MODULI,
  coprimePeaks,
  createReadoutChallenge,
  drawReadout,
  evaluateReadout,
  explainReadout,
  goodBases,
  labFactors,
  makeReadout,
  peakOf,
  periodOf,
  readAnswer,
  registerSize,
  revealedPeriod,
  type Readout,
  type ReadoutAnswer,
} from './measurement-readout.ts';

interface FixtureGame {
  N: number; a: number; r: number; L: number; Q: number;
  measurements: number[]; peaks_k: number[]; periods: number[];
  convergents_up_to_N: string[][];
  factors: number[]; gcd_half_minus_1: number; gcd_half_plus_1: number;
}

/** Values computed with sympy, and the published Qiskit Textbook example. */
const fixture = JSON.parse(fixtureText) as {
  presets: number[];
  register: Record<string, { L: number; Q: number }>;
  good_base_counts: Record<string, number>;
  good_bases_15: number[];
  good_bases_21: number[];
  coprime_peaks: Record<string, number>;
  games: FixtureGame[];
  qiskit_textbook: { N: number; a: number; Q: number; r: number; measurements: number[]; periods: number[]; convergents_up_to_N: string[][]; factors: number[] };
  denominator_limit: { N: number; a: number; Q: number; m: number; period: number; first_passing_denominator_without_the_limit: number }[];
};

type Info = { N: number; a: number; Q: number; measurements: number[] };
const info = async (game: StudentGame<ReadoutAnswer>): Promise<Info> => await game.oracles.info(null) as unknown as Info;

const fixtureReadout = (game: FixtureGame): Readout => makeReadout(BigInt(game.N), BigInt(game.a), game.measurements);
const rightAnswer = (game: FixtureGame): ReadoutAnswer => ({ periods: game.periods, factor: game.factors[0]! });

/** The worked solution in TypeScript: continued fractions of m/Q, the a^d test, then the gcd step. */
function solve({ N, a, Q, measurements }: Info): ReadoutAnswer {
  const periods = measurements.map((m) => {
    for (const c of continuedFractionConvergents(BigInt(m), BigInt(Q), BigInt(N))) {
      if (c.den >= 2n && modPow(BigInt(a), c.den, BigInt(N)) === 1n) return Number(c.den);
    }
    return 0;
  });
  const r = BigInt(Math.max(...periods));
  return { periods, factor: Number(gcd(modPow(BigInt(a), r / 2n, BigInt(N)) - 1n, BigInt(N))) };
}

/** The control: it finds r with a plain loop and writes it for every measurement, without reading m. */
function control({ N, a }: Info): ReadoutAnswer {
  const r = Number(periodOf(BigInt(a), BigInt(N)));
  return { periods: Array(MEASUREMENTS).fill(r), factor: Number(gcd(modPow(BigInt(a), BigInt(r / 2), BigInt(N)) - 1n, BigInt(N))) };
}

/** A pick() that draws N = 143 and its first base of period 60, the hardest case for chance. */
function pick143(n: number): number {
  if (n === PRESET_MODULI.length) return PRESET_MODULI.indexOf(143n);
  return goodBases(143n).findIndex((a) => periodOf(a, 143n) === 60n);
}

describe('Measurement readout Challenge', () => {
  it('pins the presets, the limits and the values that info() discloses', async () => {
    expect(PRESET_MODULI.map(Number)).toEqual(fixture.presets);
    expect(MEASUREMENTS).toBe(12);
    expect(INFO_LIMIT).toBe(8);
    // The presets are the lab's own preset buttons.
    expect([...pageHtml.matchAll(/class="preset-btn" data-n="(\d+)"/g)].map((match) => Number(match[1]))).toEqual(fixture.presets);

    const game = fixture.games[5]!;
    const given = await info(createReadoutChallenge({ readout: fixtureReadout(game) }));
    expect(given).toEqual({ N: game.N, a: game.a, Q: game.Q, measurements: game.measurements });
    expect(Object.keys(given).sort()).toEqual(['N', 'Q', 'a', 'measurements']);
  });

  it('reproduces the sympy values and the Qiskit Textbook example', async () => {
    for (const N of fixture.presets) {
      const { L, Q } = registerSize(BigInt(N));
      expect({ L, Q }).toEqual(fixture.register[String(N)]);
      expect(goodBases(BigInt(N)).length).toBe(fixture.good_base_counts[String(N)]);
    }
    expect(goodBases(15n).map(Number)).toEqual(fixture.good_bases_15);
    expect(goodBases(21n).map(Number)).toEqual(fixture.good_bases_21);
    for (const [r, count] of Object.entries(fixture.coprime_peaks)) expect(coprimePeaks(BigInt(r))).toBe(count);

    for (const game of fixture.games) {
      const readout = fixtureReadout(game);
      expect(Number(readout.r)).toBe(game.r);
      expect(readout.Q).toBe(game.Q);
      expect(readout.revealed.map(Number), `N = ${game.N}`).toEqual(game.periods);
      expect(game.measurements.map((m) => peakOf(m, readout.r, readout.Q))).toEqual(game.peaks_k);
      game.measurements.forEach((m, i) => {
        const convergents = continuedFractionConvergents(BigInt(m), BigInt(game.Q), BigInt(game.N));
        expect(convergents.map((c) => `${c.num}/${c.den}`)).toEqual(game.convergents_up_to_N[i]);
      });
      expect(labFactors(readout).map(Number)).toEqual([game.gcd_half_minus_1, game.gcd_half_plus_1]);
      const created = createReadoutChallenge({ readout });
      expect((await created.finish(created.parseResult([game.periods, game.factors[0]]))).won).toBe(true);
    }

    const book = fixture.qiskit_textbook;
    expect(book.measurements.map((m) => Number(revealedPeriod(BigInt(book.a), BigInt(book.N), m, book.Q)))).toEqual(book.periods);
    expect(book.periods).toEqual([0, 4, 4, 0]);
    expect(book.measurements.map((m) => continuedFractionConvergents(BigInt(m), BigInt(book.Q), BigInt(book.N)).map((c) => `${c.num}/${c.den}`)))
      .toEqual(book.convergents_up_to_N);
    expect(Number(periodOf(BigInt(book.a), BigInt(book.N)))).toBe(book.r);
    expect(labFactors(makeReadout(15n, 7n, book.measurements)).map(Number)).toEqual(book.factors);

    // The rule stops before a denominator larger than N. Without that limit these would pass a^d ≡ 1.
    for (const { N, a, Q, m, period, first_passing_denominator_without_the_limit: later } of fixture.denominator_limit) {
      expect(Number(revealedPeriod(BigInt(a), BigInt(N), m, Q))).toBe(period);
      expect(later).toBeGreaterThan(N);
      expect(modPow(BigInt(a), BigInt(later), BigInt(N))).toBe(1n);
    }
  });

  it('applies the same rule and the same register size as the lab’s own run', async () => {
    for (const N of PRESET_MODULI) {
      for (let run = 0; run < 6; run += 1) {
        const result = await runShor(N, () => {});
        let a: bigint | null = null;
        for (const step of result.steps) {
          if (step.label === 'Resource estimate') expect((step.data as { Q: number }).Q).toBe(registerSize(N).Q);
          if (step.label === 'Random base') a = (step.data as { a: bigint }).a;
          // A measurement that the lab measured again had revealed nothing.
          if (step.label === 'QFT measurement') {
            const { measured, Q } = step.data as { measured: number; Q: number };
            expect(revealedPeriod(a!, N, measured, Q)).toBe(0n);
          }
          if (step.label === 'Continued fractions') {
            const { m, Q, chosenR } = step.data as { m: number; Q: bigint; chosenR: bigint | null };
            expect(revealedPeriod(a!, N, m, Number(Q))).toBe(chosenR ?? 0n);
          }
        }
      }
    }
  });

  it('is won by continued fractions in fresh games and never by a period found without the measurements', async () => {
    for (let trial = 0; trial < 20; trial += 1) {
      const game = createReadoutChallenge();
      const outcome = await game.finish(game.parseResult(Object.values(solve(await info(game)))));
      expect(outcome).toMatchObject({ won: true, title: 'Periods found and N factored' });

      const readout = drawReadout();
      const lost = createReadoutChallenge({ readout });
      const answer = control(await info(lost));
      // The control wins only when all 12 measurements reveal r: at most about 1 game in 4,000.
      expect((await lost.finish(answer)).won).toBe(readout.revealed.every((period) => period !== 0n));
    }
    for (const game of fixture.games) {
      const readout = fixtureReadout(game);
      const lost = createReadoutChallenge({ readout });
      expect(await lost.finish(control({ N: game.N, a: game.a, Q: game.Q, measurements: game.measurements })))
        .toMatchObject({ won: false, title: 'A period that the measurement does not reveal' });
    }
  });

  it('is also won by the shortcut that the page describes: r from a loop, then the peak of each measurement', async () => {
    // This uses the measurements but no continued fractions. It is possible only because N is tiny.
    for (let trial = 0; trial < 50; trial += 1) {
      const game = createReadoutChallenge();
      const { N, a, Q, measurements } = await info(game);
      const r = Number(periodOf(BigInt(a), BigInt(N)));
      const periods = measurements.map((m) => (gcd(BigInt(Math.round((m * r) / Q)), BigInt(r)) === 1n ? r : 0));
      expect((await game.finish({ periods, factor: control({ N, a, Q, measurements }).factor })).won).toBe(true);
    }
  });

  it('draws N from the presets, a good base and new measurements for every game, with at least one that reveals r', async () => {
    const readouts = Array.from({ length: 300 }, () => drawReadout());
    expect(new Set(readouts.map(({ N }) => N)).size).toBe(PRESET_MODULI.length);
    for (const readout of readouts) {
      expect(goodBases(readout.N)).toContain(readout.a);
      expect(readout.Q).toBe(registerSize(readout.N).Q);
      expect(readout.measurements).toHaveLength(MEASUREMENTS);
      for (const m of readout.measurements) expect(Number.isInteger(m) && m >= 0 && m < readout.Q).toBe(true);
      expect(readout.revealed.some((period) => period !== 0n)).toBe(true);
    }
    // Every measurement lies within 4 of its own peak k·Q/r, and the 12 measurements of a game are not all alike.
    for (const { r, Q, measurements } of readouts) {
      for (const m of measurements) {
        const distance = Math.abs(m - Math.round((peakOf(m, r, Q) * Q) / Number(r)));
        expect(Math.min(distance, Q - distance)).toBeLessThanOrEqual(4);
      }
    }
    expect(readouts.filter(({ measurements }) => new Set(measurements).size > 1).length).toBeGreaterThan(290);
    // Many bases are used for one N.
    expect(new Set(readouts.filter(({ N }) => N === 221n).map(({ a }) => a)).size).toBeGreaterThan(5);
    // Two games of the same N and a still differ in their measurements.
    const [first, second] = [drawReadout(pick143), drawReadout(pick143)];
    expect(first.a).toBe(second.a);
    expect(first.measurements).not.toEqual(second.measurements);
    // One game shows the same values every time.
    const game = createReadoutChallenge();
    expect(await info(game)).toEqual(await info(game));
  });

  it('draws again when no measurement reveals r', () => {
    // For r = 60, 11 of every 15 measurements reveal nothing; 12 in a row happen in 2.4% of draws.
    // Without the second draw, 400 games would show such a game with probability above 99.99%.
    for (let trial = 0; trial < 400; trial += 1) {
      const readout = drawReadout(pick143);
      expect(readout.r).toBe(60n);
      expect(readout.revealed.some((period) => period !== 0n)).toBe(true);
    }
  });

  it('needs every revealed period, a 0 for every other measurement and a factor, each on its own', () => {
    for (const game of fixture.games) {
      const readout = fixtureReadout(game);
      const conditions = (answer: ReadoutAnswer): unknown => {
        const { revealedFound, noFalsePeriod, factorFound, won } = evaluateReadout(answer, readout);
        return { revealedFound, noFalsePeriod, factorFound, won };
      };
      const all = { revealedFound: true, noFalsePeriod: true, factorFound: true, won: true };
      const right = rightAnswer(game);
      const change = (index: number, value: number): ReadoutAnswer =>
        ({ ...right, periods: right.periods.map((period, i) => (i === index ? value : period)) });
      expect(conditions(right)).toEqual(all);
      expect(conditions({ ...right, factor: game.factors[1]! })).toEqual(all);

      const shows = game.periods.findIndex((period) => period !== 0);
      const silent = game.periods.findIndex((period) => period === 0);
      for (const wrong of [0, game.r / 2, game.r * 2 > game.N ? 1 : game.r * 2]) {
        expect(conditions(change(shows, wrong))).toEqual({ ...all, revealedFound: false, won: false });
      }
      for (const wrong of [game.r, game.r / 2, 1]) {
        expect(conditions(change(silent, wrong))).toEqual({ ...all, noFalsePeriod: false, won: false });
      }
      for (const factor of [1, game.N, 0, -game.factors[0]!, game.N + game.factors[0]!, game.factors[0]! + 1, 2 * game.N]) {
        expect(conditions({ ...right, factor })).toEqual({ ...all, factorFound: false, won: false });
      }
      // The last measurement counts as much as the first.
      const last = MEASUREMENTS - 1;
      const lastWrong = change(last, game.periods[last] === 0 ? game.r : 0);
      expect(evaluateReadout(lastWrong, readout).won).toBe(false);
    }
  });

  it('names the first thing that went wrong in plain words', () => {
    const game = fixture.games[5]!; // N = 143, a = 2, r = 60
    const readout = fixtureReadout(game);
    const right = rightAnswer(game);
    const explain = (answer: ReadoutAnswer): string => {
      const { title, detail } = explainReadout(evaluateReadout(answer, readout), readout, answer);
      return `${title}: ${detail}`;
    };
    const periods = (values: Record<number, number>): number[] => right.periods.map((period, i) => values[i] ?? period);
    expect(explain({ ...right, factor: 13 })).toContain('and 11 × 13 = 143.');
    expect(explain(right)).toBe(
      'Periods found and N factored: All 12 entries are right, and 11 × 13 = 143. In this game 1 of the 12 measurements revealed r = 60. For r = 60, 16 of the 60 peaks k share no factor with 60, so theory expects about 27% of the measurements to reveal r.');
    expect(explain({ ...right, periods: periods({ 1: 0 }) })).toBe(
      'A revealed period is missing: measurements[1] = 1088 reveals r = 60: m/Q is close to 1/60, and the denominator 60 passes the test 2^60 ≡ 1 (mod 143). Your periods[1] is 0.');
    expect(explain({ ...right, periods: periods({ 2: 60 }) })).toBe(
      'A period that the measurement does not reveal: measurements[2] = 50248 reveals no period. Its peak is k = 46. 46 and 60 share the factor 2, so m/Q is close to 46/60 = 23/30, and no convergent denominator passes the test a^d ≡ 1 (mod 143). Write 0 for it. Your periods[2] is 60.');
    expect(explain({ ...right, periods: periods({ 0: 60 }) })).toBe(
      'A period that the measurement does not reveal: measurements[0] = 65534 reveals no period. Its peak is k = 0, so m/Q is close to 0 or to 1 and says nothing about r. Write 0 for it. Your periods[0] is 60.');
    expect(explain({ ...right, factor: 7 })).toBe(
      'Not a factor of N: All 12 entries of your list are right, but your p is 7. p must divide 143, with 1 < p < 143. Try gcd(a^(r/2) − 1, N).');
    // A missing period is named before a false one, and both before the factor.
    expect(explain({ periods: periods({ 1: 0, 2: 60 }), factor: 7 })).toContain('A revealed period is missing');
    expect(explain({ periods: periods({ 2: 60 }), factor: 7 })).toContain('A period that the measurement does not reveal');
  });

  it('stops the game on a wrong return type, a wrong length, a number out of range, an argument to info() or too many calls', async () => {
    const game = fixture.games[5]!;
    const readout = fixtureReadout(game);
    const ok = game.periods;
    expect(readAnswer([ok, 11], 143n)).toEqual({ periods: ok, factor: 11 });
    expect(readAnswer([ok.map((value) => (value === 0 ? -0 : value)), 11], 143n).periods.every((value) => !Object.is(value, -0))).toBe(true);
    for (const wrong of [ok, [11, ok], [ok], [ok, 11, 13], 'periods', null, 7, { periods: ok, p: 11 }, new Uint8Array(2)]) {
      expect(() => readAnswer(wrong, 143n)).toThrow(/must return two things: return periods, p/);
    }
    for (const length of [0, 11, 13]) {
      expect(() => readAnswer([Array(length).fill(0), 11], 143n)).toThrow(`exactly 12 entries, one for each measurement, but it has ${length}`);
    }
    const at = (index: number, value: unknown): unknown[] => ok.map((period, i) => (i === index ? value : period));
    for (const value of [-1, 144, 4.5, '60', true, null, [60], Number.MAX_SAFE_INTEGER]) {
      expect(() => readAnswer([at(3, value), 11], 143n)).toThrow('periods[3] must be a whole number from 0 to N = 143');
    }
    expect(readAnswer([at(3, 143), 11], 143n).periods[3]).toBe(143);
    for (const factor of ['11', true, null, 2.5, [11]]) {
      expect(() => readAnswer([ok, factor], 143n)).toThrow('p must be a whole number: one factor of N');
    }

    const strict = createReadoutChallenge({ readout });
    expect(strict.parseResult([ok, 11])).toEqual({ periods: ok, factor: 11 });
    // A call with nothing between the parentheses arrives as an empty list.
    for (const empty of [[], null, undefined]) expect(await strict.oracles.info(empty)).toMatchObject({ N: 143 });
    for (const argument of ['N', 0, false, [[]], {}, new Uint8Array()]) {
      const fresh = createReadoutChallenge({ readout });
      await expect(fresh.oracles.info(argument)).rejects.toThrow(/nothing between the parentheses/);
      await expect(fresh.oracles.info(null)).rejects.toThrow(/ended/);
    }
    // The call limit comes first, and then the argument, as in the kit.
    for (const ninthCall of [null, 'N']) {
      const busy = createReadoutChallenge({ readout });
      for (let call = 0; call < INFO_LIMIT; call += 1) await busy.oracles.info(null);
      await expect(busy.oracles.info(ninthCall)).rejects.toThrow(/at most 8 calls/);
    }
  });

  it('records the game, the answer and every check after the game', async () => {
    const game = fixture.games[1]!; // N = 21
    const readout = fixtureReadout(game);
    const facts = {
      exercise: 'shor-read-measurements', N: 21, a: game.a, Q: game.Q, period_r: game.r,
      measurements: game.measurements, peaks_k: game.peaks_k, lab_periods: game.periods,
      measurements_revealing_r: game.periods.filter((period) => period !== 0).length,
      peaks_sharing_no_factor_with_r: 2, lab_gcd_factors: [game.gcd_half_minus_1, game.gcd_half_plus_1],
    };
    const won = createReadoutChallenge({ readout });
    expect((await won.finish(won.parseResult([game.periods, 7]))).record).toEqual({
      ...facts, returned_periods: game.periods, returned_factor: 7, revealed_found: true, no_false_period: true, factor_found: true,
    });
    const lost = createReadoutChallenge({ readout });
    const zeros = Array(MEASUREMENTS).fill(0);
    expect((await lost.finish(lost.parseResult([zeros, 1]))).record).toEqual({
      ...facts, returned_periods: zeros, returned_factor: 1, revealed_found: false, no_false_period: true, factor_found: false,
    });
    const loop = createReadoutChallenge({ readout });
    const all = Array(MEASUREMENTS).fill(game.r);
    expect((await loop.finish(loop.parseResult([all, 3]))).record).toEqual({
      ...facts, returned_periods: all, returned_factor: 3, revealed_found: true, no_false_period: false, factor_found: true,
    });
  });
});

describe('Measurement statistics (no deliberate mistake depends on this)', () => {
  it('a measurement reveals r with probability φ(r)/r, and never reveals another number', () => {
    // 400 games of 12 measurements. Each measurement reveals r with probability φ(r)/r for its own r.
    let revealed = 0;
    let expected = 0;
    let variance = 0;
    for (let trial = 0; trial < 400; trial += 1) {
      const readout = drawReadout();
      const p = coprimePeaks(readout.r) / Number(readout.r);
      for (const period of readout.revealed) expect([0n, readout.r]).toContain(period);
      readout.measurements.forEach((m, i) => {
        const k = peakOf(m, readout.r, readout.Q);
        expect(readout.revealed[i] !== 0n).toBe(gcd(BigInt(k), readout.r) === 1n);
      });
      revealed += readout.revealed.filter((period) => period !== 0n).length;
      // A game with no revealing measurement is drawn again, so count with that condition.
      expected += (MEASUREMENTS * p) / (1 - (1 - p) ** MEASUREMENTS);
      variance += MEASUREMENTS * p * (1 - p);
    }
    expect(revealed).toBeGreaterThan(expected - 5 * Math.sqrt(variance));
    expect(revealed).toBeLessThan(expected + 5 * Math.sqrt(variance));
  });
});
