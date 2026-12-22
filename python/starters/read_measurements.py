def recover(oracle) -> tuple[list[int], int]:
    info = oracle.info()
    N, a, Q = info["N"], info["a"], info["Q"]
    measurements = info["measurements"]  # 12 whole numbers, each from 0 to Q - 1

    print("N =", N, "  a =", a, "  Q =", Q)
    print("measurements:", measurements)

    # TODO: for each measurement m, find the period r that m/Q reveals, or 0 when it reveals none.
    # Then use r to find one factor p of N.
    # For now every entry is 0 and p is 1, so this program wins no games.
    periods = [0] * len(measurements)
    p = 1

    # periods[i] belongs to measurements[i].
    return periods, p
