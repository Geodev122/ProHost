import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import agent_offers as ao  # noqa: E402


class AgentOffers(unittest.TestCase):
    def test_the_run_input_is_read_or_refused_never_guessed(self):
        self.assertIsNone(ao.parse(""))
        self.assertEqual(ao.parse(" OFF "), "off")
        self.assertEqual(ao.parse("30 10"), (30, 10))
        for bad in ("30", "30 10 5", "30% 10%", "0 10", "71 10", "half ten", "off now"):
            with self.assertRaises(ValueError):
                ao.parse(bad)

    def test_the_price_in_force_skips_a_change_that_is_only_scheduled(self):
        records = [("", "4.00"), ("2026-12-25", "8.00"), ("2027-02-01", "9.00")]
        self.assertEqual(ao.price_in_force(records, "2026-12-24"), 4.0)
        self.assertEqual(ao.price_in_force(records, "2026-12-26"), 8.0)
        self.assertIsNone(ao.price_in_force([], "2026-12-26"))

    def test_the_closest_price_point_and_never_the_full_price(self):
        points = [("a", "3.99"), ("b", "4.49"), ("c", "4.99"), ("d", "8.00"), ("e", None), ("f", "0.0")]
        self.assertEqual(ao.nearest_point(points, 8.0, 40), ("c", 4.99))
        self.assertEqual(ao.nearest_point([("a", "3.99"), ("b", "4.01")], 5.0, 20), ("a", 3.99))
        self.assertIsNone(ao.nearest_point([("d", "8.00")], 8.0, 10))

    def test_only_the_one_listing_plan(self):
        self.assertTrue(all(product.startswith("prohost.single.") for product, _ in ao.AGENT_OFFER_PLANS))


if __name__ == "__main__":
    unittest.main()
