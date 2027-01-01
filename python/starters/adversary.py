def adversary(oracle) -> int:
    s = oracle.setup()
    # s["r0"], s["r1"]: the Bloch vectors [x, y, z] of state 0 and state 1.
    # s["p0"]: the prior of state 0; state 1 has 1 - p0.
    # oracle.measure([x, y, z]) measures your ONE copy along that axis
    # and returns +1 or -1. You may call it once per game.
    # TODO: choose the axis and the guess rule. This measures along x
    # and reads +1 as state 0.
    outcome = oracle.measure([1, 0, 0])
    return 0 if outcome == 1 else 1
