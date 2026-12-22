from math import gcd


def convergents(m, Q):
    """The convergents of the fraction m/Q, in order, as (numerator, denominator)."""
    num, num_before = 1, 0
    den, den_before = 0, 1
    x, y = m, Q
    while y != 0:
        q = x // y  # the next term of the continued fraction
        num, num_before = q * num + num_before, num
        den, den_before = q * den + den_before, den
        yield num, den
        x, y = y, x % y


def revealed_period(m, Q, N, a):
    """The first convergent denominator d from 2 up to N with a^d = 1 (mod N), or 0."""
    for _, d in convergents(m, Q):
        if d > N:
            return 0  # the denominators only grow from here
        if d >= 2 and pow(a, d, N) == 1:
            return d
    return 0


def recover(oracle) -> tuple[list[int], int]:
    info = oracle.info()
    N, a, Q = info["N"], info["a"], info["Q"]

    # Each m/Q is close to k/r for some peak k. Continued fractions find k/r in
    # lowest terms, so the denominator is r only when k and r share no factor.
    periods = [revealed_period(m, Q, N, a) for m in info["measurements"]]

    # Every nonzero entry is the same r. Then half = a^(r/2) is a square root of 1
    # modulo N that is neither 1 nor -1, so half - 1 shares a factor with N.
    r = max(periods)
    half = pow(a, r // 2, N)
    return periods, gcd(half - 1, N)
