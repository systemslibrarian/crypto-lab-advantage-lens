def adversary(oracle) -> int:
    # Control: ignore the states, measure along z and read +1 as state 0.
    outcome = oracle.measure([0, 0, 1])
    return 0 if outcome == 1 else 1
