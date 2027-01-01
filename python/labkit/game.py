"""Native mirror of the Advantage Lens Challenge: which state did the challenger prepare?

For this classroom game only. Each game draws a hidden bit b with
Pr[b = 0] = p0 and prepares one qubit in state rho_b. Your program may read the
public description of the experiment (setup), measure its one copy once along
an axis of its choice (measure), and return its guess 0 or 1.

This kit is an independent implementation of the page's challenger
(src/challenge/distinguish-game.ts): it builds each density matrix from its
Bloch vector with Python's own complex numbers, forms the projector
(I + n.sigma)/2 for the axis, and takes the Born probability Tr(P rho) by
explicit matrix multiplication. python/fixtures/cases.json pins its
probabilities and its games against the page's.
"""

import math
import secrets

GAME_BYTES = 8
SETUP_LIMIT = 4

EXERCISES = {
    "pure-pair": {"r0": [0, 0, 1], "r1": [0, 1, 0], "p0": 0.5},
    "mixed-pair": {"r0": [0, 0.6, 0], "r1": [0, 0, -0.8], "p0": 0.5},
    "tilted-prior": {"r0": [0, 0, 1], "r1": [1, 0, 0], "p0": 0.75},
    "prior-wins": {"r0": [0, 0, 0.3], "r1": [0, 0, -0.3], "p0": 0.9},
    "identical": {"r0": [0.6, 0, 0.8], "r1": [0.6, 0, 0.8], "p0": 0.5},
}

# The same refusal texts as the page (src/challenge/distinguish-game.ts).
SETUP_MESSAGE = "setup takes no arguments."
SETUP_LIMIT_MESSAGE = f"setup may be called at most {SETUP_LIMIT} times in one game."
MEASURE_MESSAGE = "measure takes one axis [x, y, z]: three finite numbers, not all zero."
ONCE_MESSAGE = "Your copy has been measured already: one copy, one measurement."
RETURN_MESSAGE = "Return your guess: 0 or 1."
CLOSED_MESSAGE = "This game is already closed."


class GameError(Exception):
    """A fail-closed game contract violation."""


PAULI = (
    ((0, 1), (1, 0)),
    ((0, -1j), (1j, 0)),
    ((1, 0), (0, -1)),
)


def density(r):
    """rho = (I + x X + y Y + z Z) / 2 as a 2x2 list of complex numbers."""
    m = [[complex(i == j) for j in range(2)] for i in range(2)]
    for k, sigma in enumerate(PAULI):
        for i in range(2):
            for j in range(2):
                m[i][j] += r[k] * sigma[i][j]
    return [[m[i][j] / 2 for j in range(2)] for i in range(2)]


def born_plus(rho, n):
    """Tr(P rho) with P = (I + n.sigma)/2, by explicit matrix multiplication."""
    p = density(n)
    total = sum(p[i][k] * rho[k][i] for i in range(2) for k in range(2))
    return min(1.0, max(0.0, total.real))


def uniform(data, offset):
    return int.from_bytes(data[offset:offset + 4], "big") / 2 ** 32


def parse_axis(value):
    """A unit axis, or None unless value is three finite numbers, not all zero.

    The page's parseAxis contract: divide by the largest absolute component
    first, so the length lies in [1, sqrt(3)] and can neither overflow (three
    coordinates near 1.8e308 once gave length inf and the axis [0, 0, 0]) nor
    underflow (x * x of 1e-200 is 0.0). An int too large for a float is not a
    finite number here: it is refused, not raised as OverflowError.
    """
    if type(value) is not list or len(value) != 3:
        return None
    if not all(type(x) in (int, float) for x in value):
        return None
    try:
        xs = [float(x) for x in value]
    except OverflowError:
        return None
    if not all(math.isfinite(x) for x in xs):
        return None
    m = max(abs(x) for x in xs)
    if not m > 0:
        return None
    u = [x / m for x in xs]
    length = math.sqrt(sum(x * x for x in u))
    return [x / length for x in u]


class DistinguishGame:
    """One game with a sticky-failure oracle.

    Your program never receives this object: run_game.py gives it an oracle
    with the methods setup and measure and nothing else, as the page does.
    """

    def __init__(self, exercise="pure-pair", random_bytes=None):
        if exercise not in EXERCISES:
            raise GameError("Unknown construction.")
        data = (random_bytes or secrets.token_bytes)(GAME_BYTES)
        if not isinstance(data, (bytes, bytearray)) or len(data) != GAME_BYTES:
            raise GameError("Random source returned an invalid byte string.")
        self._exercise = exercise
        self._data = bytes(data)
        ex = EXERCISES[exercise]
        self._bit = 0 if uniform(self._data, 0) < ex["p0"] else 1
        self._setups = 0
        self._measured = None
        self._closed = False
        self._failure = None
        self.calls = 0

    def _fail(self, error):
        if self._failure is None:
            self._failure = error if isinstance(error, GameError) else GameError(str(error))
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED_MESSAGE)

    def setup(self, argument=None):
        """setup() -> dict: the public description, {"r0", "r1", "p0"}."""
        self._check_open()
        if not (argument is None or argument == []):
            self._fail(GameError(SETUP_MESSAGE))
        if self._setups >= SETUP_LIMIT:
            self._fail(GameError(SETUP_LIMIT_MESSAGE))
        self._setups += 1
        self.calls += 1
        ex = EXERCISES[self._exercise]
        return {"r0": list(ex["r0"]), "r1": list(ex["r1"]), "p0": ex["p0"]}

    def measure(self, argument=None):
        """measure([x, y, z]) -> 1 or -1: your one copy, measured once along that axis."""
        self._check_open()
        if self._measured is not None:
            self._fail(GameError(ONCE_MESSAGE))
        axis = parse_axis(argument)
        if axis is None:
            self._fail(GameError(MEASURE_MESSAGE))
        ex = EXERCISES[self._exercise]
        rho = density(ex["r0"] if self._bit == 0 else ex["r1"])
        outcome = 1 if uniform(self._data, 4) < born_plus(rho, axis) else -1
        self._measured = (axis, outcome)
        self.calls += 1
        return outcome

    def finish(self, answer):
        """Score once: True when the guess names the prepared state."""
        self._check_open()
        if answer is True or answer is False:
            answer = int(answer)
        if type(answer) is not int or answer not in (0, 1):
            self._fail(GameError(RETURN_MESSAGE))
        self._closed = True
        return answer == self._bit
