# Shor Python kit

This kit plays the same game as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-shor/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/read_measurements.py` and read it. It already reads and prints the values.
2. Run it. It writes 0 for every measurement, so it wins no games yet.

   ```sh
   python3 run_game.py starters/read_measurements.py
   ```

3. Change the program until it wins.

On Windows, type `py` instead of `python3`.

## The exercise

Every game takes one of the page's preset numbers N (15, 21, 35, 77, 91, 143 or 221), a new base a,
and 12 new simulated measurements. `oracle.info()` returns a dictionary with `"N"`, `"a"`, `"Q"`
and `"measurements"`, a list of 12 whole numbers. Q = 2^(2L), where L is the number of bits of N - 1.

Each measurement m lands at or near a peak k·Q/r, where r is the period of a modulo N and k is a random
whole number from 0 to r - 1. A measurement reveals r when continued fractions find it: take the
convergents of m/Q in order, stop before a denominator larger than N, and the first denominator d of
at least 2 with a^d = 1 (mod N) is the period that m reveals. When no denominator passes, the entry
is 0. Every game has at least one measurement that reveals r.

Return two things: `return periods, p`. `periods[i]` is the period that `measurements[i]` reveals,
or 0. `p` is a factor of N. You win when every entry is right and 1 < p < N and p divides N. You may
call `oracle.info()` up to 8 times per game, and you return one answer.

N is so small that a loop could find r, or the factors, without any measurement. That is why the
game judges the list: only the measurements tell you which of them reveal r.

There is a shortcut for small numbers. A program can find r with a loop first, and then work out the
peak k of each measurement. It can win without continued fractions. It is no help against a large N,
because there the loop takes far too long. Try to read r from the measurements.

Python also has `Fraction(m, Q).limit_denominator(N)`. It gives the closest fraction with a denominator
up to N. That is usually k/r in lowest terms, but not always, so a program that uses it loses about 3
games in 1,000.

`run_game.py` prints what happened in each game, then your success rate with a 95% interval.
Add `--trials 20` to play more games. Each won game also says how many of its 12 measurements revealed
r, and what share theory expects: the share of the peaks k with gcd(k, r) = 1.

As on the page, your program runs in its own Python process and gets only the methods of the oracle.
The secret values stay in the other process. Your program may use 4 seconds for each game. An error, a
broken rule or more time than that ends the whole run, and the stopped game is not a win and not a loss.

## What is in the kit

- `starters/`: the program for you to finish.
- `solutions/`: one worked answer. Try it yourself first.
- `oracle.py`: the simulated measurements and the rules of the game. It checks each measurement with
  the peak k that it landed on, not with continued fractions, so it does not contain your part.
- `run_game.py`: plays the games and counts the wins.
- `labkit/separate_process.py`: runs your program in its own process.
- `labkit/`: small helper functions. You do not need to read it.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

The quantum step here is a classical simulation of the measurement pattern. It is not a quantum
computer, and these numbers are far too small to protect anything.
