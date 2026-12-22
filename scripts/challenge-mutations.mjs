/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/measurement-readout.ts';
export const testFile = 'src/challenge/measurement-readout.test.ts';

const contract = 'pins the presets, the limits and the values that info() discloses';
const published = 'reproduces the sympy values and the Qiskit Textbook example';
const newGame = 'draws N from the presets, a good base and new measurements for every game, with at least one that reveals r';
const redraw = 'draws again when no measurement reveals r';
const conditions = 'needs every revealed period, a 0 for every other measurement and a factor, each on its own';
const texts = 'names the first thing that went wrong in plain words';
const errors = 'stops the game on a wrong return type, a wrong length, a number out of range, an argument to info() or too many calls';
const record = 'records the game, the answer and every check after the game';

const WON = 'won: revealedFound && noFalsePeriod && factorFound,';
const WHOLE = "const isWhole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);";
const FACTOR = 'const factorFound = p > 1n && p < readout.N && readout.N % p === 0n;';

export const mutations = [
  // The win conditions, each loosened or removed on its own.
  { name: 'a wrong nonzero period counts as found', owner: conditions,
    before: 'const firstMissed = indexes.find((i) => readout.revealed[i] !== 0n && entry(i) !== readout.revealed[i]) ?? -1;',
    after: 'const firstMissed = indexes.find((i) => readout.revealed[i] !== 0n && entry(i) === 0n) ?? -1;' },
  { name: 'a period on a measurement that reveals none is accepted', owner: conditions,
    before: 'const firstFalse = indexes.find((i) => readout.revealed[i] === 0n && entry(i) !== 0n) ?? -1;',
    after: 'const firstFalse = indexes.find((i) => readout.revealed[i] === 0n && entry(i) > readout.N) ?? -1;' },
  { name: 'the last measurement is never checked', owner: conditions,
    before: 'const indexes = readout.revealed.map((_, index) => index);',
    after: 'const indexes = readout.revealed.map((_, index) => index).slice(0, -1);' },
  { name: 'the factor may be 1', owner: conditions,
    before: FACTOR, after: 'const factorFound = p >= 1n && p < readout.N && readout.N % p === 0n;' },
  { name: 'the factor may be negative', owner: conditions,
    before: FACTOR, after: 'const factorFound = p !== 0n && p !== 1n && p < readout.N && readout.N % p === 0n;' },
  { name: 'the factor may be N itself', owner: conditions,
    before: FACTOR, after: 'const factorFound = p > 1n && p <= readout.N && readout.N % p === 0n;' },
  { name: 'the factor need not divide N', owner: conditions,
    before: FACTOR, after: 'const factorFound = p > 1n && p < readout.N;' },
  { name: 'the revealed periods are dropped from the win', owner: conditions,
    before: WON, after: 'won: noFalsePeriod && factorFound,' },
  { name: 'the zeros are dropped from the win', owner: conditions,
    before: WON, after: 'won: revealedFound && factorFound,' },
  { name: 'the factor is dropped from the win', owner: conditions,
    before: WON, after: 'won: revealedFound && noFalsePeriod,' },

  // The lab's rule for one measurement, and the register size.
  { name: 'the a^d test is skipped', owner: published,
    before: 'return convergents.find((c) => c.den >= 2n && modPow(a, c.den, N) === 1n)?.den ?? 0n;',
    after: 'return convergents.find((c) => c.den >= 2n)?.den ?? 0n;' },
  { name: 'convergents with a denominator above N are used', owner: published,
    before: 'const convergents = continuedFractionConvergents(BigInt(m), BigInt(Q), N);',
    after: 'const convergents = continuedFractionConvergents(BigInt(m), BigInt(Q), N * N);' },
  { name: 'the register is 2^L instead of 2^(2L)', owner: published,
    before: 'return { L, Q: 2 ** (2 * L) };',
    after: 'return { L, Q: 2 ** L };' },

  // Which bases a game may use.
  { name: 'a base may share a factor with N', owner: published,
    before: 'if (gcd(a, N) !== 1n) continue;',
    after: 'if (a === 0n) continue;' },
  { name: 'a base may have an odd period', owner: published,
    before: 'if (r % 2n !== 0n || modPow(a, r / 2n, N) === N - 1n) continue;',
    after: 'if (modPow(a, r / 2n, N) === N - 1n) continue;' },
  { name: 'a base may have a^(r/2) = -1', owner: published,
    before: 'if (r % 2n !== 0n || modPow(a, r / 2n, N) === N - 1n) continue;',
    after: 'if (r % 2n !== 0n) continue;' },

  // What is fresh in every game.
  { name: 'every game uses the first preset', owner: newGame,
    before: 'const N = PRESET_MODULI[pick(PRESET_MODULI.length)]!;',
    after: 'const N = PRESET_MODULI[0]!;' },
  { name: 'every game of one N uses the same base', owner: newGame,
    before: 'const a = bases[pick(bases.length)]!;',
    after: 'const a = bases[0]!;' },
  { name: 'the last choice is never drawn', owner: newGame,
    before: 'if (word[0]! < limit) return word[0]! % n;',
    after: 'if (word[0]! < limit) return word[0]! % Math.max(1, n - 1);' },
  { name: 'one measurement is copied twelve times', owner: newGame,
    before: 'const readout = makeReadout(N, a, Array.from({ length: MEASUREMENTS }, () => sampleQFTMeasurement(r, Q)));',
    after: 'const readout = makeReadout(N, a, Array(MEASUREMENTS).fill(sampleQFTMeasurement(r, Q)));' },
  { name: 'the measurements come from the wrong period', owner: newGame,
    before: 'const readout = makeReadout(N, a, Array.from({ length: MEASUREMENTS }, () => sampleQFTMeasurement(r, Q)));',
    after: 'const readout = makeReadout(N, a, Array.from({ length: MEASUREMENTS }, () => sampleQFTMeasurement(2 * r, Q)));' },
  { name: 'the measurements are plain random numbers', owner: newGame,
    before: 'const readout = makeReadout(N, a, Array.from({ length: MEASUREMENTS }, () => sampleQFTMeasurement(r, Q)));',
    after: 'const readout = makeReadout(N, a, Array.from({ length: MEASUREMENTS }, () => pick(Q)));' },
  { name: 'no second draw when no measurement reveals r', owner: redraw,
    before: 'if (readout.revealed.some((period) => period !== 0n)) return readout;',
    after: 'return readout;' },

  // What info() discloses, and its limits.
  { name: 'one preset of the page is missing', owner: contract,
    before: '[15n, 21n, 35n, 77n, 91n, 143n, 221n]', after: '[15n, 21n, 35n, 77n, 91n, 143n]' },
  { name: 'the limit on calls to info() is not applied', owner: errors,
    before: 'publicLimit: INFO_LIMIT,', after: 'publicLimit: 256,' },
  { name: 'info() shows the wrong base', owner: contract,
    before: 'const info: WireValue = { N: Number(N), a: Number(a), Q, measurements: [...measurements] };',
    after: 'const info: WireValue = { N: Number(N), a: Number(a) + 1, Q, measurements: [...measurements] };' },
  { name: 'info() also discloses r', owner: contract,
    before: 'const info: WireValue = { N: Number(N), a: Number(a), Q, measurements: [...measurements] };',
    after: 'const info: WireValue = { N: Number(N), a: Number(a), Q, r: Number(r), measurements: [...measurements] };' },
  { name: 'info() sorts the measurements', owner: contract,
    before: 'const info: WireValue = { N: Number(N), a: Number(a), Q, measurements: [...measurements] };',
    after: 'const info: WireValue = { N: Number(N), a: Number(a), Q, measurements: [...measurements].sort((x, y) => x - y) };' },
  { name: 'more free calls than the page says', owner: contract,
    before: 'export const INFO_LIMIT = 8;', after: 'export const INFO_LIMIT = 9;' },
  { name: 'fewer measurements than the page says', owner: contract,
    before: 'export const MEASUREMENTS = 12;', after: 'export const MEASUREMENTS = 11;' },
  { name: 'info() accepts an argument', owner: errors,
    before: "if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.');",
    after: 'void empty;' },

  // Reading the answer.
  { name: 'a pair need not start with a list', owner: errors,
    before: 'if (!Array.isArray(raw) || raw.length !== 2 || !Array.isArray(raw[0])) {',
    after: 'if (!Array.isArray(raw) || raw.length !== 2) {' },
  { name: 'an answer with three parts is accepted', owner: errors,
    before: 'if (!Array.isArray(raw) || raw.length !== 2 || !Array.isArray(raw[0])) {',
    after: 'if (!Array.isArray(raw) || raw.length < 2 || !Array.isArray(raw[0])) {' },
  { name: 'a short list is accepted', owner: errors,
    before: 'if (periods.length !== MEASUREMENTS) {', after: 'if (periods.length > MEASUREMENTS) {' },
  { name: 'true counts as a whole number', owner: errors,
    before: WHOLE,
    after: "const isWhole = (value: unknown): value is number => (typeof value === 'number' || typeof value === 'boolean') && Number.isInteger(Number(value));" },
  { name: 'a fraction counts as a whole number', owner: errors,
    before: WHOLE,
    after: "const isWhole = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);" },
  { name: 'a negative period is accepted', owner: errors,
    before: 'if (!isWhole(value) || value < 0 || value > Number(N)) {', after: 'if (!isWhole(value) || value > Number(N)) {' },
  { name: 'a period above N is accepted', owner: errors,
    before: 'if (!isWhole(value) || value < 0 || value > Number(N)) {', after: 'if (!isWhole(value) || value < 0 || value > Number(N) + 1) {' },
  { name: 'the factor may be text', owner: errors,
    before: "if (!isWhole(factor)) throw new Error('p must be a whole number: one factor of N.');",
    after: "if (factor === undefined) throw new Error('p must be a whole number: one factor of N.');" },

  // What the student reads, and the peak and theory behind it.
  { name: 'the peak uses floor instead of round', owner: published,
    before: 'return Math.round((m * Number(r)) / Q) % Number(r);', after: 'return Math.floor((m * Number(r)) / Q) % Number(r);' },
  { name: 'the peak is not taken modulo r', owner: published,
    before: 'return Math.round((m * Number(r)) / Q) % Number(r);', after: 'return Math.round((m * Number(r)) / Q);' },
  { name: 'theory counts every peak', owner: published,
    before: 'for (let k = 0n; k < r; k += 1n) if (gcd(k, r) === 1n) count += 1;', after: 'for (let k = 0n; k < r; k += 1n) count += 1;' },
  { name: 'the gcd step uses a^(r/2) instead of a^(r/2) + 1', owner: published,
    before: 'return [gcd(half - 1n, N), gcd(half + 1n, N)];', after: 'return [gcd(half - 1n, N), gcd(half, N)];' },
  { name: 'a false period is named before a missing one', owner: texts,
    before: 'if (!result.revealedFound) {', after: 'if (!result.revealedFound && result.noFalsePeriod) {' },
  { name: 'the text hides the shared factor', owner: texts,
    before: 'share the factor ${g}, so', after: 'share a factor, so' },
  { name: 'the won text gives the measured share as theory', owner: texts,
    before: 'theory expects about ${Math.round((100 * coprime) / Number(r))}%', after: 'theory expects about ${Math.round((100 * shown) / MEASUREMENTS)}%' },

  // The record after the game.
  { name: 'the record forgets the returned periods', owner: record,
    before: 'returned_periods: [...answer.periods],', after: 'returned_periods: [],' },
  { name: 'the record always says every revealed period was found', owner: record,
    before: 'revealed_found: result.revealedFound,', after: 'revealed_found: true,' },
  { name: 'the record never shows a false period', owner: record,
    before: 'no_false_period: result.noFalsePeriod,', after: 'no_false_period: true,' },
  { name: 'the record always says the factor was found', owner: record,
    before: 'factor_found: result.factorFound,', after: 'factor_found: true,' },
];
