import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import readMeasurementsSolution from '../python/solutions/read_measurements.py?raw';
import readMeasurementsStarter from '../python/starters/read_measurements.py?raw';
import {
  INFO_LIMIT,
  MEASUREMENTS,
  createReadoutChallenge,
  type ReadoutAnswer,
} from './challenge/measurement-readout.ts';

/** The shared panel can also run JavaScript. This lab offers Python only, so this is never shown. */
const UNUSED_JAVASCRIPT = 'async function attack() { return [[], 0]; }';

const API_HINT = `def recover(oracle) -> tuple[list[int], int]. Call oracle.info() with nothing between the parentheses. It returns a dictionary with "N", "a", "Q" and "measurements", a list of ${MEASUREMENTS} whole numbers. Return periods, p: periods[i] is the period that measurements[i] reveals, or 0, and p is one factor of N.`;

/** The shared quick reference says that recover() returns bytes. Here it returns a list and a number. */
export const QUICK_REFERENCE =
  `In this lab, <code>recover(oracle)</code> returns two things: a list of ${MEASUREMENTS} whole numbers and one factor of N, for example <code>return periods, p</code>. <code>periods[i]</code> belongs to <code>measurements[i]</code>. <code>pow(a, d, N)</code> is a<sup>d</sup> mod N, <code>x // y</code> divides whole numbers, and <code>math.gcd(x, y)</code> is their greatest common divisor.`;

const READING = [
  { href: 'https://doi.org/10.1137/S0097539795293172', label: 'Shor (1997), the journal paper on this algorithm' },
];

export const readMeasurements: StudentExercise<ReadoutAnswer> = {
  id: 'shor-read-measurements',
  label: 'Read the measurements and factor N',
  description:
    'Each measurement m lands at or near a peak k·Q/r. Continued fractions turn m/Q back into the fraction k/r in lowest terms. The denominator of that fraction is r only when k and r share no factor, that is, when gcd(k, r) = 1.',
  inputHint:
    `Return two things: a list of ${MEASUREMENTS} whole numbers, one for each measurement in the same order, and one factor p of N. Write return periods, p.`,
  apiHint: API_HINT,
  metric: {
    kind: 'recovery',
    explanation:
      `Success is the share of fresh games you won. A game counts as won only when every measurement that reveals r has r in your list, every other measurement has 0, and your p is a factor of N between 1 and N. The measurements come from this lab's classical simulation, for the small numbers of its preset buttons. The result says nothing about a real quantum computer.`,
  },
  card: {
    construction:
      'This is the lab’s simulated order finding. The period r is the smallest positive r with a^r ≡ 1 (mod N). The register has Q = 2^(2L) values, where L is the number of bits of N − 1. One measurement m lands at or near a peak k·Q/r, with k a random whole number from 0 to r − 1, as in the QFT chart above.',
    game:
      `Every game takes one of the preset numbers N, a new base a and ${MEASUREMENTS} new measurements. For each measurement, expand m/Q as a continued fraction. Take the convergents in order and stop before a denominator larger than N. The first denominator d of at least 2 with a^d ≡ 1 (mod N) is the period that m reveals. Write 0 when no denominator passes. Then return one factor p of N.`,
    budget:
      `Reading the values with oracle.info() is free, up to ${INFO_LIMIT} times per game. Your program does all the arithmetic itself, and it has 4 seconds for each game. You get one answer per game.`,
    predict:
      'Before you run anything, take r = 12. Count the peaks k from 0 to 11 with gcd(k, 12) = 1. What share of the measurements do you expect to reveal r?',
    notes: [
      'You can expand m/Q with whole numbers only: use // and %, as in the Euclidean algorithm for the gcd. For example, 11/16 expands to 0, 1, 2, 5, and its convergents are 0/1, 1/1, 2/3 and 11/16.',
      'Every game has at least one measurement that reveals r.',
      'There is a shortcut for small numbers. A program can find r with a loop first, and then work out the peak k of each measurement. It can win without continued fractions. It is no help against a large N, because there the loop takes far too long. Try to read r from the measurements.',
    ],
    links: READING,
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: readMeasurementsStarter, apiHint: API_HINT },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: readMeasurementsSolution,
    title: 'Expand m/Q, test each denominator, then take a gcd',
    prediction: 'Every fresh game is won: 100% success. On average about 38% of the measurements reveal r.',
    explanation:
      'For each measurement the program builds the convergents of m/Q and tests their denominators in order with a^d ≡ 1 (mod N). A measurement at or near the peak k gives the fraction k/r in lowest terms. When gcd(k, r) = 1, the denominator is r, and it passes the test. When gcd(k, r) = g is larger than 1, the denominator is r/g. It fails the test, because r is the smallest exponent that passes, so the entry is 0. For r = 12 only the peaks 1, 5, 7 and 11 reveal r. With r found, a^(r/2) is a square root of 1 modulo N that is neither 1 nor −1, so gcd(a^(r/2) − 1, N) is a factor of N. Two other programs also do well. Python’s Fraction(m, Q).limit_denominator(N) gives the closest fraction with a denominator up to N. That is usually k/r in lowest terms, but not always, so a program that uses it loses about 3 games in 1,000. And because N is tiny, a loop can find r first. Then k = round(m·r/Q), and m reveals r when gcd(k, r) = 1. That program wins every game, but it needs r before it reads a measurement. For an RSA number with 617 digits the loop would take far too long. Shor’s algorithm gets r from the measurements instead.',
  },
  createGame: () => createReadoutChallenge(),
};

export function mountShorChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace');
  return mountStudentWorkspace(panel, {
    exercises: [readMeasurements],
    kind: 'Recover',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: `Read ${MEASUREMENTS} simulated measurements with continued fractions, find which of them reveal the period r, and factor N.`,
    intro:
      `Above, the lab runs the whole algorithm for you. Here the simulated quantum step gives your program only N, the base a, the register size Q and ${MEASUREMENTS} measurements, and your Python does the classical part. N is so small that a loop could find r or the factors without any measurement. So the game judges what only the measurements can tell you: which of them reveal r.`,
    rules:
      `Every game takes one of the lab’s preset numbers N, a new base a that leads to a factor, and ${MEASUREMENTS} new measurements, and at least one of them reveals r. You win a game when every measurement that reveals r has r in your list, every other measurement has 0, and your p is a factor of N with 1 < p < N. An exception, a wrong return type or a timeout stops the run as an error. It is never counted as a win.`,
    runtimeHint:
      'Every game starts your program again from the beginning, with new measurements. Your Python runs inside this page, in a separate worker. A program that needs more than 4 seconds is stopped, and the next run starts clean.',
    traceHint:
      'This shows what your program received: N, a, Q and the measurements. Your program never receives the period r or the peaks k. The result text can name them after the game.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Before you run anything, work out what share of the peaks k reveal r, for r = 4, r = 6 and r = 12.',
        'Run the starter. Read the result text for the last game and explain why the measurement it names reveals r.',
        'Write the continued-fraction step. For one game, print each m/Q and the fraction k/r that your program finds for it.',
        'Play 20 games with your finished program and the Python kit. The kit prints how many of the 12 measurements revealed r in each game. Add these numbers up and divide by 240. Theory expects about 38% on average over all games.',
        'Explain why a loop over every d from 2 to N would find r here, but not for an RSA number with 617 digits.',
      ],
      handIn: 'Hand in your program, the exported result of your last run and your answers to the first and the last step.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: { href: 'shor-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'shor-challenge.json',
    onMount: (mounted) => {
      // The shared quick reference says that recover() returns bytes. In this lab it returns a list and a number.
      for (const item of mounted.querySelectorAll('#student-python-reference li')) {
        const text = item.textContent ?? '';
        if (text.includes('serialized bytes')) item.innerHTML = QUICK_REFERENCE;
        else if (text.includes('byte format on the card')) item.remove();
      }
    },
  });
}
