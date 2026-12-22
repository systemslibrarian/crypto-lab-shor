"""The Shor Challenge: read simulated measurements and factor N.

Every game takes one of the lab's preset numbers N, a new base a and 12 new measurements
from the same simulated order finding that the page uses. Your program says, for each
measurement, which period r it reveals (or 0), and returns one factor of N.

This file is a separate Python version of the game on the page. It uses only the Python
standard library. It decides whether a measurement reveals r from the peak that the
measurement landed on, not with continued fractions, so it does not contain the part
that you write yourself. For every measurement that a game can produce, both ways give
the same answer.
"""

import math
import secrets
from collections import namedtuple

EXERCISES = ("read-measurements",)
PRESETS = (15, 21, 35, 77, 91, 143, 221)  # the preset buttons on the page
MEASUREMENTS = 12
INFO_LIMIT = 8
WINDOW = 4  # a measurement lands at most 4 places away from its peak, as on the page

Readout = namedtuple("Readout", "N a r Q measurements")
Result = namedtuple("Result", "won title detail")

_random = secrets.SystemRandom()


def register_size(N):
    """L = the number of bits of N - 1, and Q = 2^(2L), as on the page."""
    L = (N - 1).bit_length()
    return L, 2 ** (2 * L)


def order(a, N):
    """The period r: the smallest r >= 1 with a^r = 1 (mod N)."""
    value, r = a % N, 1
    while value != 1:
        value, r = value * a % N, r + 1
    return r


def good_bases(N):
    """The bases a that factor N once r is known: no common factor, r even, a^(r/2) not -1."""
    bases = []
    for a in range(2, N):
        if math.gcd(a, N) != 1:
            continue
        r = order(a, N)
        if r % 2 == 0 and pow(a, r // 2, N) != N - 1:
            bases.append(a)
    return bases


def peak(m, r, Q):
    """The peak k*Q/r that m lies at or near: k = round(m*r/Q) mod r."""
    return (2 * m * r + Q) // (2 * Q) % r


def reveals(m, r, Q):
    """True when continued fractions of m/Q find r: the peak k shares no factor with r."""
    return math.gcd(peak(m, r, Q), r) == 1


def coprime_peaks(r):
    return sum(1 for k in range(r) if math.gcd(k, r) == 1)


def _kernel(m, r, Q):
    """The height of the interference pattern at m, the same formula as on the page."""
    M = Q // r
    alpha = m * r / Q
    below = math.sin(math.pi * alpha)
    if abs(below) < 1e-9:
        return M * M / Q
    above = math.sin(math.pi * M * alpha)
    return above * above / (below * below * Q)


def sample_measurement(r, Q):
    """One simulated measurement: a random peak k, then a place within 4 of it, weighted by the pattern."""
    k = _random.randrange(r)
    center = (2 * k * Q + r) // (2 * r)  # round(k*Q/r)
    places = [(center + offset) % Q for offset in range(-WINDOW, WINDOW + 1)]
    weights = [_kernel(m, r, Q) for m in places]
    point = _random.random() * sum(weights)
    total = 0.0
    for m, weight in zip(places, weights):
        total += weight
        if point <= total:
            return m
    return places[-1]


def draw_readout():
    """A new game. When no measurement reveals r, all 12 are drawn again."""
    N = _random.choice(PRESETS)
    a = _random.choice(good_bases(N))
    r = order(a, N)
    _, Q = register_size(N)
    while True:
        measurements = [sample_measurement(r, Q) for _ in range(MEASUREMENTS)]
        if any(reveals(m, r, Q) for m in measurements):
            return Readout(N, a, r, Q, measurements)


def make_readout(N, a, measurements):
    return Readout(N, a, order(a, N), register_size(N)[1], list(measurements))


def lab_periods(readout):
    """What each measurement reveals: r, or 0."""
    return [readout.r if reveals(m, readout.r, readout.Q) else 0 for m in readout.measurements]


def _whole(value):
    if isinstance(value, bool):
        return False
    return isinstance(value, int) or (isinstance(value, float) and value.is_integer())


def read_answer(answer, N):
    """Read `return periods, p` strictly, in the same order and with the same words as the page."""
    if not isinstance(answer, (list, tuple)) or len(answer) != 2 or not isinstance(answer[0], (list, tuple)):
        raise TypeError(
            f"recover(oracle) must return two things: return periods, p. periods is a list of {MEASUREMENTS} whole numbers, and p is one factor of N."
        )
    periods, factor = answer
    if len(periods) != MEASUREMENTS:
        raise ValueError(f"periods must have exactly {MEASUREMENTS} entries, one for each measurement, but it has {len(periods)}.")
    for index, value in enumerate(periods):
        if not _whole(value) or value < 0 or value > N:
            raise ValueError(f"periods[{index}] must be a whole number from 0 to N = {N}. Write 0 when a measurement reveals no period.")
    if not _whole(factor):
        raise TypeError("p must be a whole number: one factor of N.")
    return [int(value) for value in periods], int(factor)


def judge(periods, factor, readout):
    """Name the first thing that went wrong, in the same order as the page."""
    N, a, r, Q, measurements = readout
    truth = lab_periods(readout)
    for i, m in enumerate(measurements):
        if truth[i] and periods[i] != r:
            k = peak(m, r, Q)
            return Result(False, "A revealed period is missing",
                          f"measurements[{i}] = {m} reveals r = {r}: m/Q is close to {k}/{r}, and the denominator {r} "
                          f"passes the test {a}^{r} ≡ 1 (mod {N}). Your periods[{i}] is {periods[i]}.")
    for i, m in enumerate(measurements):
        if not truth[i] and periods[i] != 0:
            k = peak(m, r, Q)
            if k == 0:
                why = "Its peak is k = 0, so m/Q is close to 0 or to 1 and says nothing about r."
            else:
                g = math.gcd(k, r)
                why = (f"Its peak is k = {k}. {k} and {r} share the factor {g}, so m/Q is close to "
                       f"{k}/{r} = {k // g}/{r // g}, and no convergent denominator passes the test a^d ≡ 1 (mod {N}).")
            return Result(False, "A period that the measurement does not reveal",
                          f"measurements[{i}] = {m} reveals no period. {why} Write 0 for it. Your periods[{i}] is {periods[i]}.")
    if not (1 < factor < N and N % factor == 0):
        return Result(False, "Not a factor of N",
                      f"All {MEASUREMENTS} entries of your list are right, but your p is {factor}. p must divide {N}, with 1 < p < {N}. "
                      "Try gcd(a^(r/2) − 1, N).")
    shown = sum(1 for period in truth if period)
    coprime = coprime_peaks(r)
    percent = (200 * coprime + r) // (2 * r)  # round(100 * coprime / r)
    return Result(True, "Periods found and N factored",
                  f"All {MEASUREMENTS} entries are right, and {min(factor, N // factor)} × {max(factor, N // factor)} = {N}. In this game {shown} of the "
                  f"{MEASUREMENTS} measurements revealed r = {r}. For r = {r}, {coprime} of the {r} peaks k share no factor "
                  f"with {r}, so theory expects about {percent}% of the measurements to reveal r.")


class Game:
    """One fresh game. In your program, `oracle.info()` calls the method `info` of this object."""

    def __init__(self, exercise="read-measurements", readout=None):
        if exercise not in EXERCISES:
            raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
        # The game keeps r and the peaks to itself. Your program sees only the public values.
        self._readout = readout or draw_readout()
        self._calls = 0

    def info(self, *arguments):
        """N, the base a, the register size Q and the 12 measurements."""
        self._calls += 1
        if self._calls > INFO_LIMIT:
            raise RuntimeError(f"this game allows at most {INFO_LIMIT} calls to info()")
        if arguments not in ((), (None,), ([],), ((),)):  # an empty argument counts as none, as on the page
            raise TypeError("Call oracle.info() with nothing between the parentheses.")
        N, a, _, Q, measurements = self._readout
        return {"N": N, "a": a, "Q": Q, "measurements": list(measurements)}

    def finish(self, answer):
        periods, factor = read_answer(answer, self._readout.N)
        return judge(periods, factor, self._readout)


def create_game(exercise):
    return Game(exercise)
