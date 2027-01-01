# Advantage Lens — Python kit

Distinguish two qubit states from one copy, in plain Python.

```bash
python run_game.py starters/adversary.py --exercise pure-pair
python run_game.py solutions/worked.py --exercise tilted-prior --trials 1000
python -m unittest discover -s tests -v
```

Your program defines `def adversary(oracle) -> int:`. It may call `oracle.setup()`
(at most 4 times) for `{"r0": [x, y, z], "r1": [x, y, z], "p0": float}`, the
public description; it may call `oracle.measure([x, y, z])` once, which measures
its one copy along that axis and returns `1` or `-1`; and it returns `0` or `1`.
You win when the guess names the prepared state.

As on the page, your program runs in a separate Python process. It receives an
oracle with the methods `setup` and `measure` and nothing else. A second
measurement, a bad axis, a malformed answer, an exception or more than 4
seconds ends the whole run.

## Exercises

- `pure-pair`: |0⟩ and |+i⟩, equal priors — best 0.853553.
- `mixed-pair`: [0, 0.6, 0] and [0, 0, −0.8], equal priors — best 0.75.
- `tilted-prior`: |0⟩ and |+⟩, p0 = 0.75 — best 0.895285.
- `prior-wins`: [0, 0, 0.3] and [0, 0, −0.3], p0 = 0.9 — best 0.9, without measuring.
- `identical`: [0.6, 0, 0.8] for both bits — best 0.5.

## Files

- `labkit/game.py` — the game, an independent implementation: density matrices
  from the Pauli operators with Python complex numbers, Born probabilities by
  explicit matrix products.
- `fixtures/cases.json` — 30 games the page played (tape, axis, probability,
  outcome, guess, result); the tests replay them here.
- `starters/adversary.py` — measure along x and read +1 as state 0.
- `solutions/worked.py` — the Helstrom measurement: project onto the positive
  part of p0ρ0 − p1ρ1.
- `solutions/control.py` — always measure along z.
