"""Checks for the take-home kit. Run from this folder's parent: python3 -m unittest discover -s tests"""

import contextlib
import io
import json
import math
import subprocess
import sys
import unittest
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import oracle  # noqa: E402
import run_game  # noqa: E402

FIXTURE = json.loads((ROOT / "fixtures" / "measurement-readout.json").read_text(encoding="utf-8"))
GAMES = FIXTURE["games"]


def readout(game):
    return oracle.make_readout(game["N"], game["a"], game["measurements"])


def cf_period(a, N, m, Q):
    """The page's rule, written out here with Fraction: the first convergent denominator from 2 up to N with a^d = 1."""
    x = Fraction(m, Q)
    num, num_before, den, den_before = 1, 0, 0, 1
    while True:
        q = math.floor(x)
        num, num_before = q * num + num_before, num
        den, den_before = q * den + den_before, den
        if den > N:
            return 0
        if den >= 2 and pow(a, den, N) == 1:
            return den
        if x == q:
            return 0
        x = 1 / (x - q)


def control(info):
    """Finds r with a plain loop and writes it for every measurement, without reading m."""
    N, a = info["N"], info["a"]
    r = oracle.order(a, N)
    return [r] * oracle.MEASUREMENTS, math.gcd(pow(a, r // 2, N) - 1, N)


class FixtureTests(unittest.TestCase):
    def test_sympy_values_are_reproduced(self):
        self.assertEqual(list(oracle.PRESETS), FIXTURE["presets"])
        for N in oracle.PRESETS:
            L, Q = oracle.register_size(N)
            self.assertEqual({"L": L, "Q": Q}, FIXTURE["register"][str(N)])
            self.assertEqual(len(oracle.good_bases(N)), FIXTURE["good_base_counts"][str(N)])
        self.assertEqual(oracle.good_bases(15), FIXTURE["good_bases_15"])
        self.assertEqual(oracle.good_bases(21), FIXTURE["good_bases_21"])
        for r, count in FIXTURE["coprime_peaks"].items():
            self.assertEqual(oracle.coprime_peaks(int(r)), count)
        for game in GAMES:
            game_readout = readout(game)
            self.assertEqual(game_readout.r, game["r"])
            self.assertEqual(oracle.lab_periods(game_readout), game["periods"], game["N"])
            self.assertEqual([oracle.peak(m, game["r"], game["Q"]) for m in game["measurements"]], game["peaks_k"])
            self.assertEqual([cf_period(game["a"], game["N"], m, game["Q"]) for m in game["measurements"]], game["periods"])
            self.assertEqual(sorted({game["gcd_half_minus_1"], game["gcd_half_plus_1"]}), game["factors"])

    def test_the_qiskit_textbook_example(self):
        book = FIXTURE["qiskit_textbook"]
        book_readout = oracle.make_readout(book["N"], book["a"], book["measurements"])
        self.assertEqual(book_readout.r, book["r"])
        self.assertEqual(oracle.lab_periods(book_readout), book["periods"])
        self.assertEqual(book["periods"], [0, 4, 4, 0])
        guesses = [Fraction(m, book["Q"]).limit_denominator(15).denominator for m in book["measurements"]]
        self.assertEqual(guesses, book["textbook_guesses_for_r"])

    def test_the_limit_on_denominators(self):
        for case in FIXTURE["denominator_limit"]:
            self.assertEqual(cf_period(case["a"], case["N"], case["m"], case["Q"]), case["period"])
            r = oracle.order(case["a"], case["N"])
            self.assertEqual(r if oracle.reveals(case["m"], r, case["Q"]) else 0, case["period"])
            self.assertEqual(pow(case["a"], case["first_passing_denominator_without_the_limit"], case["N"]), 1)

    def test_the_peak_rule_and_continued_fractions_agree_on_every_possible_measurement(self):
        checked = 0
        for N in oracle.PRESETS:
            _, Q = oracle.register_size(N)
            for a in oracle.good_bases(N):
                r = oracle.order(a, N)
                for k in range(r):
                    center = (2 * k * Q + r) // (2 * r)
                    for offset in range(-oracle.WINDOW, oracle.WINDOW + 1):
                        m = (center + offset) % Q
                        self.assertEqual(oracle.peak(m, r, Q), k)
                        self.assertEqual(r if oracle.reveals(m, r, Q) else 0, cf_period(a, N, m, Q), (N, a, m))
                        checked += 1
        self.assertEqual(checked, 80532)


class GameTests(unittest.TestCase):
    def test_fixture_answers_win_and_the_control_loses(self):
        for game in GAMES:
            won = oracle.Game(readout=readout(game)).finish((game["periods"], game["factors"][0]))
            self.assertTrue(won.won, game["N"])
            lost = oracle.Game(readout=readout(game)).finish(control(game))
            self.assertEqual(lost.title, "A period that the measurement does not reveal")

    def test_each_win_condition_matters_on_its_own(self):
        for game in GAMES:
            game_readout = readout(game)
            right, p = game["periods"], game["factors"][0]

            def title(periods, factor=p):
                return oracle.judge(periods, factor, game_readout).title

            def change(index, value):
                return [value if i == index else period for i, period in enumerate(right)]

            self.assertEqual(title(right), "Periods found and N factored")
            self.assertEqual(title(right, game["factors"][1]), "Periods found and N factored")
            shows = next(i for i, period in enumerate(right) if period)
            silent = next(i for i, period in enumerate(right) if not period)
            for wrong in (0, game["r"] // 2):
                self.assertEqual(title(change(shows, wrong)), "A revealed period is missing")
            for wrong in (game["r"], 1):
                self.assertEqual(title(change(silent, wrong)), "A period that the measurement does not reveal")
            for factor in (1, game["N"], 0, -p, p + 1, game["N"] + p):
                self.assertEqual(title(right, factor), "Not a factor of N")

    def test_the_texts_match_the_page(self):
        game = GAMES[5]  # N = 143, a = 2, r = 60
        game_readout = readout(game)
        right = game["periods"]
        self.assertEqual(oracle.judge(right, 11, game_readout).detail,
                         "All 12 entries are right, and 11 × 13 = 143. In this game 1 of the 12 measurements revealed r = 60. "
                         "For r = 60, 16 of the 60 peaks k share no factor with 60, so theory expects about 27% of the measurements to reveal r.")
        self.assertIn("and 11 × 13 = 143.", oracle.judge(right, 13, game_readout).detail)
        missed = [0 if i == 1 else period for i, period in enumerate(right)]
        self.assertEqual(oracle.judge(missed, 11, game_readout).detail,
                         "measurements[1] = 1088 reveals r = 60: m/Q is close to 1/60, and the denominator 60 passes the test 2^60 ≡ 1 (mod 143). "
                         "Your periods[1] is 0.")
        false = [60 if i == 2 else period for i, period in enumerate(right)]
        self.assertEqual(oracle.judge(false, 11, game_readout).detail,
                         "measurements[2] = 50248 reveals no period. Its peak is k = 46. 46 and 60 share the factor 2, "
                         "so m/Q is close to 46/60 = 23/30, and no convergent denominator passes the test a^d ≡ 1 (mod 143). "
                         "Write 0 for it. Your periods[2] is 60.")
        zero = [60 if i == 0 else period for i, period in enumerate(right)]
        self.assertIn("measurements[0] = 65534 reveals no period. Its peak is k = 0, so m/Q is close to 0 or to 1", oracle.judge(zero, 11, game_readout).detail)
        self.assertEqual(oracle.judge(right, 7, game_readout).detail,
                         "All 12 entries of your list are right, but your p is 7. p must divide 143, with 1 < p < 143. "
                         "Try gcd(a^(r/2) − 1, N).")

    def test_every_game_is_new_and_shows_public_values_only(self):
        games = [oracle.draw_readout() for _ in range(200)]
        self.assertEqual({game.N for game in games}, set(oracle.PRESETS))
        for game in games:
            self.assertIn(game.a, oracle.good_bases(game.N))
            self.assertEqual(len(game.measurements), oracle.MEASUREMENTS)
            self.assertTrue(any(oracle.lab_periods(game)))
            for m in game.measurements:
                k = oracle.peak(m, game.r, game.Q)
                distance = abs(m - (2 * k * game.Q + game.r) // (2 * game.r))
                self.assertLessEqual(min(distance, game.Q - distance), oracle.WINDOW)
        first, second = oracle.create_game("read-measurements"), oracle.create_game("read-measurements")
        facts = first.info()
        self.assertEqual(set(facts), {"N", "a", "Q", "measurements"})
        self.assertEqual(facts, first.info())
        self.assertNotEqual(facts["measurements"], second.info()["measurements"])

    def test_a_measurement_reveals_r_as_often_as_theory_says(self):
        # 300 games: the share of revealing measurements must be close to phi(r)/r for each game's r.
        revealed = expected = variance = 0
        for _ in range(300):
            game = oracle.draw_readout()
            p = oracle.coprime_peaks(game.r) / game.r
            revealed += sum(1 for period in oracle.lab_periods(game) if period)
            expected += oracle.MEASUREMENTS * p / (1 - (1 - p) ** oracle.MEASUREMENTS)
            variance += oracle.MEASUREMENTS * p * (1 - p)
        self.assertLess(abs(revealed - expected), 5 * math.sqrt(variance))

    def test_wrong_answers_arguments_and_extra_calls_stop_the_game(self):
        game_readout = readout(GAMES[5])
        right = GAMES[5]["periods"]
        self.assertTrue(oracle.Game(readout=game_readout).finish([right, 11.0]).won)
        self.assertTrue(oracle.Game(readout=game_readout).finish((tuple(float(v) for v in right), 11)).won)
        shape = "must return two things: return periods, p"
        for wrong in (right, (11, right), (right,), (right, 11, 13), "periods", None, 7, {"periods": right, "p": 11}, bytes(2)):
            with self.assertRaisesRegex(TypeError, shape):
                oracle.Game(readout=game_readout).finish(wrong)
        for length in (0, 11, 13):
            with self.assertRaisesRegex(ValueError, f"exactly 12 entries, one for each measurement, but it has {length}"):
                oracle.Game(readout=game_readout).finish(([0] * length, 11))
        for value in (-1, 144, 4.5, "60", True, None, [60]):
            periods = [value if i == 3 else period for i, period in enumerate(right)]
            with self.assertRaisesRegex(ValueError, r"periods\[3\] must be a whole number from 0 to N = 143"):
                oracle.Game(readout=game_readout).finish((periods, 11))
        for factor in ("11", True, None, 2.5, [11]):
            with self.assertRaisesRegex(TypeError, "p must be a whole number: one factor of N"):
                oracle.Game(readout=game_readout).finish((right, factor))
        for empty in ((), (None,), ([],), ((),)):
            self.assertEqual(oracle.Game(readout=game_readout).info(*empty)["N"], 143)
        with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
            oracle.Game(readout=game_readout).info("N")
        busy = oracle.Game(readout=game_readout)
        for _ in range(oracle.INFO_LIMIT):
            busy.info()
        with self.assertRaisesRegex(RuntimeError, "at most 8 calls"):
            busy.info("N")


class ProgramTests(unittest.TestCase):
    def test_the_solution_wins_fresh_games_and_the_starter_does_not(self):
        solution = run_game.load_program(ROOT / "solutions" / "read_measurements.py")
        starter = run_game.load_program(ROOT / "starters" / "read_measurements.py")
        for _ in range(20):
            self.assertTrue(run_game.play(solution(), "read-measurements").won)
        with contextlib.redirect_stdout(io.StringIO()):  # the starter prints what it received
            self.assertFalse(run_game.play(starter(), "read-measurements").won)

    def test_the_shortcut_wins_and_the_closest_fraction_sometimes_fails_as_the_readme_says(self):
        def shortcut(oracle_view):
            info = oracle_view.info()
            r = oracle.order(info["a"], info["N"])
            periods = [r if math.gcd(round(m * r / info["Q"]), r) == 1 else 0 for m in info["measurements"]]
            return periods, control(info)[1]

        for _ in range(50):
            self.assertTrue(run_game.play(shortcut, "read-measurements").won)

        # N = 221, a = 3, r = 48: next to the peak k = 1, the closest fraction with a denominator up to 221 is not 1/48.
        m, Q = 1361, 65536
        self.assertEqual((oracle.order(3, 221), oracle.peak(m, 48, Q)), (48, 1))
        self.assertEqual(cf_period(3, 221, m, Q), 48)
        self.assertNotEqual(Fraction(m, Q).limit_denominator(221).denominator % 48, 0)

    def test_the_first_broken_rule_ends_the_game_even_when_caught(self):
        def sneaky(oracle_view):
            try:
                oracle_view.info("please")
            except TypeError:
                pass
            return control(oracle_view.info())

        with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
            run_game.play(sneaky, "read-measurements")

    def test_the_command_line_plays_and_counts(self):
        for folder, line in (("solutions", "read-measurements: 2/2 wins"), ("starters", "read-measurements: 0/2 wins")):
            command = [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / folder / "read_measurements.py"), "--trials", "2"]
            done = subprocess.run(command, capture_output=True, text=True, check=True)
            self.assertIn(line, done.stdout)


if __name__ == "__main__":
    unittest.main()
