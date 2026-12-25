"""Pure helpers of the App Store offers behind the agent codes (asc_prepare.py section "agentoffers"; docs/SALES_API.md "Agent codes")."""

# The one-listing plan only (owner, 25 Dec 2026): product, the offer's length, Apple's mode for one cheaper first period.
AGENT_OFFER_PLANS = (("prohost.single.monthly", "ONE_MONTH"), ("prohost.single.yearly", "ONE_YEAR"))
AGENT_OFFER_MODE = "PAY_UP_FRONT"
MIN_PERCENT, MAX_PERCENT = 5, 70


def parse(arg):
    """"<monthly %> <yearly %>" -> (monthly, yearly); "off" -> "off"; None when empty; ValueError when unclear. Never guessed."""
    parts = (arg or "").strip().lower().split()
    if not parts:
        return None
    if parts == ["off"]:
        return "off"
    if len(parts) != 2 or not all(p.isascii() and p.isdigit() for p in parts):
        raise ValueError("AGENT_OFFERS must be '<monthly %> <yearly %>' or 'off'")
    pair = tuple(int(p) for p in parts)
    if not all(MIN_PERCENT <= p <= MAX_PERCENT for p in pair):
        raise ValueError(f"each discount is a whole percent from {MIN_PERCENT} to {MAX_PERCENT}")
    return pair


def price_in_force(records, today):
    """[(start date or "", price)] -> the price sold on [today]: the latest one that has begun."""
    begun = sorted((r for r in records if r[0] <= today and r[1] is not None), key=lambda r: r[0])
    return float(begun[-1][1]) if begun else None


def nearest_point(points, price, percent):
    """[(id, price)] -> the price point closest to [price] less [percent]; on a tie the cheaper one, never the full price or free."""
    target = price * (100 - percent) / 100
    usable = [(pid, float(p)) for pid, p in points if p is not None and 0 < float(p) < price]
    return min(usable, key=lambda x: (round(abs(x[1] - target), 4), x[1])) if usable else None
