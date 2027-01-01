import io
import json
import math
import re
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import run_game  # noqa: E402
from labkit import game as game_module  # noqa: E402
from labkit.game import (  # noqa: E402
    CLOSED_MESSAGE,
    EXERCISES,
    GAME_BYTES,
    MEASURE_MESSAGE,
    ONCE_MESSAGE,
    RETURN_MESSAGE,
    SETUP_LIMIT_MESSAGE,
    SETUP_MESSAGE,
    DistinguishGame,
    GameError,
    born_plus,
    density,
    parse_axis,
)

WORKED = (ROOT / "solutions" / "worked.py").read_text(encoding="utf-8")
CONTROL = (ROOT / "solutions" / "control.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "adversary.py").read_text(encoding="utf-8")
# Derived from the closed forms before implementation (docs/brief.md, ACCEPTANCE CHECKS).
EXPECTED_WORKED = {"pure-pair": 0.853553390593274, "mixed-pair": 0.75, "tilted-prior": 0.895284707521047, "prior-wins": 0.9, "identical": 0.5}
EXPECTED_CONTROL = {"pure-pair": 0.75, "mixed-pair": 0.7, "tilted-prior": 0.875, "prior-wins": 0.65, "identical": 0.5}
S = math.sqrt(0.5)


def tape(u1, u2):
    return lambda n: int(u1 * 2 ** 32).to_bytes(4, "big") + int(u2 * 2 ** 32).to_bytes(4, "big")


def play(source, exercise="pure-pair", u1=0.2, u2=0.2):
    return run_game.play(source, exercise, DistinguishGame(exercise, tape(u1, u2)))


def load(source):
    namespace = {"__name__": "program"}
    exec(source, namespace)
    return namespace["adversary"]


class Fixed:
    """An oracle that answers setup truthfully and every measurement with one fixed outcome."""

    def __init__(self, exercise, outcome):
        self.ex = EXERCISES[exercise]
        self.outcome = outcome
        self.axis = None

    def setup(self, *arguments):
        return {"r0": list(self.ex["r0"]), "r1": list(self.ex["r1"]), "p0": self.ex["p0"]}

    def measure(self, axis):
        length = math.sqrt(sum(x * x for x in axis))
        self.axis = [x / length for x in axis]
        return self.outcome


def exact_success(program, exercise):
    """sum over b, o of p_b * Pr[o | b] * [program says b], with this kit's own Born rule."""
    ex = EXERCISES[exercise]
    total = 0.0
    for bit, prior in ((0, ex["p0"]), (1, 1 - ex["p0"])):
        rho = density(ex["r0"] if bit == 0 else ex["r1"])
        for outcome in (1, -1):
            oracle = Fixed(exercise, outcome)
            guess = program(oracle)
            if oracle.axis is None:
                weight = 0.5  # no measurement: both branches give the same guess
            else:
                plus = born_plus(rho, oracle.axis)
                weight = plus if outcome == 1 else 1 - plus
            total += prior * weight * (guess == bit)
    return total


class PhysicsTests(unittest.TestCase):
    def test_density_and_born_rule_known_answers(self):
        plus_i = density([0, 1, 0])
        # rho(|+i>) = 1/2 [[1, -i], [i, 1]]
        self.assertAlmostEqual(plus_i[0][1], -0.5j, places=15)
        self.assertAlmostEqual(plus_i[1][0], 0.5j, places=15)
        ket = [S, S * 1j]
        outer = [[ket[i] * ket[j].conjugate() for j in range(2)] for i in range(2)]
        for i in range(2):
            for j in range(2):
                self.assertAlmostEqual(outer[i][j], plus_i[i][j], places=15)
        self.assertAlmostEqual(born_plus(density([0, 0, 1]), [0, 0, 1]), 1.0, places=15)
        self.assertAlmostEqual(born_plus(plus_i, [0, 0, 1]), 0.5, places=15)
        self.assertAlmostEqual(born_plus(plus_i, [0, 1, 0]), 1.0, places=15)
        self.assertAlmostEqual(born_plus(density([0, 0.6, 0]), [0, 1, 0]), 0.8, places=15)

    def test_worked_and_control_meet_their_predicted_success_exactly(self):
        worked, control = load(WORKED), load(CONTROL)
        for exercise in EXERCISES:
            self.assertAlmostEqual(exact_success(worked, exercise), EXPECTED_WORKED[exercise], places=12, msg=exercise)
            self.assertAlmostEqual(exact_success(control, exercise), EXPECTED_CONTROL[exercise], places=12, msg=exercise)

    def test_no_axis_beats_the_worked_program(self):
        # A dense sweep of axes on the sphere, each with its best guess rule, never exceeds the Helstrom value.
        golden = math.pi * (3 - math.sqrt(5))
        for exercise, ceiling in EXPECTED_WORKED.items():
            ex = EXERCISES[exercise]
            rho = [density(ex["r0"]), density(ex["r1"])]
            p = [ex["p0"], 1 - ex["p0"]]
            best = max(p)
            for i in range(4000):
                z = 1 - 2 * (i + 0.5) / 4000
                r = math.sqrt(1 - z * z)
                axis = [r * math.cos(golden * i), r * math.sin(golden * i), z]
                q = [born_plus(rho[0], axis), born_plus(rho[1], axis)]
                best = max(best, p[0] * q[0] + p[1] * (1 - q[1]), p[0] * (1 - q[0]) + p[1] * q[1])
            self.assertLessEqual(best, ceiling + 1e-12, exercise)
            self.assertLess(ceiling - best, 2e-3, exercise)


class KitTests(unittest.TestCase):
    def test_shared_browser_python_fixtures(self):
        data = json.loads((ROOT / "fixtures" / "cases.json").read_text(encoding="utf-8"))
        self.assertEqual(len(data["cases"]), 30)
        programs = {"worked": load(WORKED), "control": load(CONTROL)}
        for case in data["cases"]:
            raw = bytes.fromhex(case["bytes"])
            ex = EXERCISES[case["exercise"]]
            for name, program in programs.items():
                recorded = case[name]
                if recorded["axis"] is not None:
                    # This kit's own Born rule gives the page's probabilities.
                    for bit in (0, 1):
                        rho = density(ex["r0"] if bit == 0 else ex["r1"])
                        self.assertAlmostEqual(born_plus(rho, recorded["axis"]), recorded["pPlus"][bit], places=12)
                # The same tape through this kit's game and program gives the page's game.
                game = DistinguishGame(case["exercise"], lambda n, raw=raw: raw)
                self.assertEqual(game._bit, case["bit"])
                seen = {}

                class Spy:
                    def setup(self, *arguments):
                        return game.setup(list(arguments))

                    def measure(self, axis):
                        seen["outcome"] = game.measure(axis)
                        return seen["outcome"]

                guess = program(Spy())
                self.assertEqual(guess, recorded["guess"], case["exercise"])
                self.assertEqual(seen.get("outcome"), recorded["outcome"], case["exercise"])
                self.assertEqual(game.finish(guess), recorded["won"])

    def test_arguments_budget_and_sticky_failure(self):
        twice = DistinguishGame("pure-pair", tape(0.2, 0.2))
        twice.measure([0, 0, 1])
        with self.assertRaisesRegex(GameError, re.escape(ONCE_MESSAGE)):
            twice.measure([0, 0, 1])
        with self.assertRaisesRegex(GameError, re.escape(ONCE_MESSAGE)):
            twice.finish(0)
        for bad in ([0, 0, 0], [0, 0], [0, 0, 1, 0], [float("nan"), 0, 1], [float("inf"), 0, 0], ["0", 0, 1], [True, 0, 1], 1, None, {"x": 1}):
            g = DistinguishGame("mixed-pair", tape(0.2, 0.2))
            with self.assertRaisesRegex(GameError, re.escape(MEASURE_MESSAGE), msg=repr(bad)):
                g.measure(bad)
            with self.assertRaisesRegex(GameError, re.escape(MEASURE_MESSAGE)):
                g.measure([0, 0, 1])
        for bad in (1, [1], "x"):
            with self.assertRaisesRegex(GameError, re.escape(SETUP_MESSAGE)):
                DistinguishGame("identical", tape(0.2, 0.2)).setup(bad)
        many = DistinguishGame("identical", tape(0.2, 0.2))
        for _ in range(4):
            many.setup([])
        with self.assertRaisesRegex(GameError, re.escape(SETUP_LIMIT_MESSAGE)):
            many.setup([])
        for answer in (2, -1, 0.5, "0", None, [0]):
            with self.assertRaisesRegex(GameError, re.escape(RETURN_MESSAGE), msg=repr(answer)):
                DistinguishGame("identical", tape(0.2, 0.2)).finish(answer)
        self.assertTrue(DistinguishGame("identical", tape(0.2, 0.2)).finish(False))
        done = DistinguishGame("identical", tape(0.2, 0.2))
        done.finish(0)
        with self.assertRaisesRegex(GameError, CLOSED_MESSAGE):
            done.measure([0, 0, 1])
        with self.assertRaisesRegex(GameError, "Unknown construction"):
            DistinguishGame("three-states", tape(0.2, 0.2))

    def test_a2_extreme_axes_are_scaled_first_as_on_the_page(self):
        # Review A2: three coordinates near 1.8e308 once gave length inf and the axis [0, 0, 0].
        big = sys.float_info.max
        r3, r2 = 1 / math.sqrt(3), math.sqrt(0.5)
        cases = [
            ([big, big, big], [r3, r3, r3]),
            ([big, -big, 0], [r2, -r2, 0]),
            ([-big, 0, 0], [-1, 0, 0]),
            ([5e-324, 0, 0], [1, 0, 0]),
            ([0, -5e-324, 5e-324], [0, -r2, r2]),
            ([1e-200, 1e-200, 1e-200], [r3, r3, r3]),  # x * x underflows to 0.0 without scaling
            ([1e-13, 0, 0], [1, 0, 0]),
            ([10 ** 300, 0, 0], [1, 0, 0]),
            ([0, 0, 5], [0, 0, 1]),
            ([3, 4, 0], [0.6, 0.8, 0]),
            ([1, 2, 2], [1 / 3, 2 / 3, 2 / 3]),
        ]
        for value, want in cases:
            axis = parse_axis(value)
            self.assertIsNotNone(axis, repr(value))
            self.assertLess(abs(math.sqrt(sum(x * x for x in axis)) - 1), 1e-12, repr(value))
            for got, expected in zip(axis, want):
                self.assertAlmostEqual(got, expected, places=14, msg=repr(value))
        # Through the game: state 0 of mixed-pair along [big, big, big] gives +1 with probability 0.6732...
        for u, outcome in ((0.6, 1), (0.673, 1), (0.674, -1)):
            self.assertEqual(DistinguishGame("mixed-pair", tape(0.2, u)).measure([big, big, big]), outcome, u)

    def test_a2_zero_nan_infinite_and_oversized_axes_fail_closed(self):
        big = sys.float_info.max
        for bad in ([0, 0, 0], [-0.0, 0, -0.0], [float("nan"), 0, 0], [float("inf"), 0, 0], [float("-inf"), 1, 1], [big, float("inf"), 0], [10 ** 400, 0, 0], [True, 0, 0]):
            self.assertIsNone(parse_axis(bad), repr(bad))
            g = DistinguishGame("pure-pair", tape(0.2, 0.2))
            with self.assertRaisesRegex(GameError, re.escape(MEASURE_MESSAGE), msg=repr(bad)):
                g.measure(bad)
            with self.assertRaisesRegex(GameError, re.escape(MEASURE_MESSAGE)):
                g.finish(0)

    def test_the_hidden_bit_follows_the_prior(self):
        self.assertEqual(DistinguishGame("tilted-prior", tape(0.749, 0.5))._bit, 0)
        self.assertEqual(DistinguishGame("tilted-prior", tape(0.751, 0.5))._bit, 1)

    def test_secrets_come_from_the_secrets_module(self):
        with mock.patch.object(game_module.secrets, "token_bytes", wraps=game_module.secrets.token_bytes) as source:
            DistinguishGame("pure-pair")
        source.assert_called_once_with(GAME_BYTES)
        self.assertEqual(GAME_BYTES, 8)

    def test_oracle_offers_two_methods_and_nothing_else(self):
        probe = (
            "def adversary(oracle):\n"
            "    assert dir(oracle) == ['measure', 'setup'], dir(oracle)\n"
            "    assert repr(oracle) == '<oracle: setup, measure>', repr(oracle)\n"
            "    for name in ('_bit', '_data', 'finish', '_closed', 'game', '__dict__'):\n"
            "        try:\n"
            "            getattr(oracle, name)\n"
            "        except AttributeError:\n"
            "            pass\n"
            "        else:\n"
            "            raise RuntimeError('the oracle has ' + name)\n"
            "    oracle.setup()\n"
            "    return 0\n"
        )
        self.assertTrue(play(probe, "identical", u1=0.2)[0])

    def test_the_game_is_not_in_the_program_process(self):
        search = (
            "import gc, sys\n"
            "def is_game(value):\n"
            "    if type(value).__name__ == 'DistinguishGame':\n"
            "        return True\n"
            "    # The game's state: _data is 8 bytes and _bit is 0 or 1. (Python 3.14 keeps a dict of\n"
            "    # interned names, '_bit' -> '_bit', which a test on the keys alone mistakes for the game.)\n"
            "    if type(value) is not dict:\n"
            "        return False\n"
            "    d, b = value.get('_data'), value.get('_bit')\n"
            "    return type(d) is bytes and len(d) == 8 and type(b) is int\n"
            "def adversary(oracle):\n"
            "    if any(is_game(value) for value in gc.get_objects()):\n"
            "        raise RuntimeError('found the game with gc')\n"
            "    frame = sys._getframe()\n"
            "    while frame is not None:\n"
            "        if any(is_game(value) for value in frame.f_locals.values()):\n"
            "            raise RuntimeError('found the game on the call stack')\n"
            "        frame = frame.f_back\n"
            "    oracle.setup()\n"
            "    return 0\n"
        )
        self.assertTrue(play(search, "identical", u1=0.2)[0])
        namespace = {"__name__": "search"}
        exec(search, namespace)
        game = DistinguishGame("identical", tape(0.2, 0.2))
        with self.assertRaisesRegex(RuntimeError, "found the game"):
            namespace["adversary"](game)
        self.assertIsNotNone(game)

    def test_reading_or_changing_the_game_is_an_error_not_a_win(self):
        for source, message in (
            ("def adversary(oracle):\n    return oracle._bit\n", "The oracle has no method '_bit'. This game offers: setup, measure."),
            ("def adversary(oracle):\n    oracle.measured = None\n    return 0\n", "The oracle is read-only."),
            ("def adversary(oracle):\n    return oracle.finish(0)\n", "The oracle has no method 'finish'. This game offers: setup, measure."),
        ):
            with self.assertRaisesRegex(run_game.GameStopped, re.escape(message), msg=source):
                play(source)

    def test_caught_misuse_still_ends_the_game(self):
        caught = "def adversary(oracle):\n{before}    try:\n        {call}\n    except Exception:\n        pass\n    return 0\n"
        for before, call, message in (
            ("", "oracle.measure([0, 0, 0])", MEASURE_MESSAGE),
            ("    oracle.measure([0, 0, 1])\n", "oracle.measure([0, 0, 1])", ONCE_MESSAGE),
            ("", "oracle.setup(1)", SETUP_MESSAGE),
        ):
            source = caught.format(before=before, call=call)
            game = DistinguishGame("pure-pair", tape(0.2, 0.2))
            with self.assertRaisesRegex(GameError, re.escape(message), msg=source):
                run_game.play(source, "pure-pair", game)
            with self.assertRaises(GameError):
                game.finish(0)

    def test_answers_travel_as_on_the_page(self):
        self.assertTrue(play("def adversary(oracle):\n    return True\n", "identical", u1=0.9)[0])
        for answer, message in (("2", "must return the number 0 or 1"), ("'0'", "must return the number 0 or 1"),
                                ("0.0", "must return the number 0 or 1"), ("[0]", "must return the number 0 or 1"),
                                ("None", "without returning anything")):
            with self.assertRaisesRegex(GameError, re.escape(message), msg=answer):
                play(f"def adversary(oracle):\n    oracle.setup()\n    return {answer}\n")

    def test_async_programs_must_await(self):
        awaited = "async def adversary(oracle):\n    s = await oracle.setup()\n    return 0 if (await oracle.measure([0, 0, 1])) == 1 else 1\n"
        forgotten = "async def adversary(oracle):\n    await oracle.setup()\n    oracle.measure([0, 0, 1])\n    return 0\n"
        self.assertTrue(play(awaited, "pure-pair", u1=0.2, u2=0.5)[0])
        with self.assertRaisesRegex(GameError, "Await every oracle call"):
            play(forgotten)

    def test_exit_is_an_error(self):
        with self.assertRaisesRegex(GameError, "exit"):
            play("def adversary(oracle):\n    raise SystemExit(0)\n")
        with self.assertRaisesRegex(GameError, "ended its Python process"):
            play("import os\ndef adversary(oracle):\n    os._exit(0)\n")

    def test_a_game_has_a_time_limit(self):
        self.assertEqual(run_game.TIME_LIMIT, 4.0)
        with self.assertRaisesRegex(GameError, "took longer than 0.5 seconds"):
            run_game.play("import time\ndef adversary(oracle):\n    time.sleep(3)\n    return 0\n", "pure-pair", DistinguishGame("pure-pair", tape(0.2, 0.2)), time_limit=0.5)

    def test_run_game_command(self):
        def command(*arguments):
            return subprocess.run([sys.executable, "run_game.py", *arguments], cwd=ROOT, capture_output=True, text=True, timeout=120)

        done = command("solutions/worked.py", "--exercise", "prior-wins", "--trials", "5")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("prior-wins: ", done.stdout)
        self.assertIn("Wilson 95% interval for success", done.stdout)
        with tempfile.TemporaryDirectory() as folder:
            cheat = Path(folder) / "cheat.py"
            cheat.write_text("def adversary(oracle) -> int:\n    return oracle._bit\n", encoding="utf-8")
            refused = command(str(cheat), "--exercise", "pure-pair", "--trials", "5")
        self.assertEqual(refused.returncode, 1)
        self.assertIn("game 1: error: The oracle has no method '_bit'", refused.stdout)
        self.assertIn("gives no success rate", refused.stdout)
        out = io.StringIO()
        with redirect_stdout(out):
            self.assertEqual(run_game.main([str(ROOT / "starters" / "adversary.py"), "--trials", "3"]), 0)
        self.assertEqual(len([line for line in out.getvalue().splitlines() if line.startswith("game ")]), 3)
        self.assertEqual(sorted(EXERCISES), ["identical", "mixed-pair", "prior-wins", "pure-pair", "tilted-prior"])


if __name__ == "__main__":
    unittest.main()
