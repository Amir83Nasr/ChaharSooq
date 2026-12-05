# 046 — Size-aware DigiFresh carpet prices

Date: 2026-12-05

## Status

Accepted. Refines the DigiFresh parser in
[031 — Category-scoped competitor links](031-category-competitor-links.md) and
the fetched-price rules in
[045 — Fetched prices take priority over manual fallbacks](045-fetched-price-precedence.md).

## Context

A DigiFresh carpet page sells one design in several sizes (۱۲ متری، ۹ متری،
۶ متری، پادری…), and its JSON-LD publishes a single `AggregateOffer` whose
`lowPrice` (8,650,000 Toman in the reference page) is not the price of the size
shown or selected. The real per-size prices live in the server-rendered size
selector, where each option carries a machine-readable Toman value
(`data-club-point`) and the default option is marked `active`/`checked`.
Reading the aggregate therefore stored a price that matched no size on the
page.

The catalog already encodes the size in the product name («۱۲متری …»), and one
DigiFresh URL can back several catalog products of different sizes.

## Decision

1. The DigiFresh adapter reads the size selector and ignores the aggregate's
   `lowPrice` when options exist. The JSON-LD value remains the fallback only
   for pages without a selector.
2. A menu link stores the chosen size (`competitor_listings.size_label`), and
   the panel shows a selector built from the options seen on the last
   successful check (`size_options`). Choosing a size resets that link's price
   and daily observations and immediately re-checks it, so the recorded price
   always belongs to the selected size.
3. When no size is chosen, the catalog product name's size selects the option
   («۱۲متری» ↔ «فرش ۱۲ متری»); with no recognisable match the page's default
   size is used. The panel's selector remains available to correct a mismatch.
4. The head-only early-exit parse is disabled for DigiFresh because the
   selector sits in the page body after the JSON-LD.
5. The page cache key includes the size token, so two catalog products sharing
   one URL do not answer each other's price within the cache TTL.

## Consequences

- The owner explicitly controls which size is priced, instead of relying only
  on the product name.
- Changing the size clears the previous size's price history; the daily change
  starts again from that size's first observation.
- Renaming a carpet product without its size, or a name whose size the page
  does not offer, falls back to the page's default size until a size is chosen
  in the panel.
- A link whose page stops offering the stored size keeps its options and can
  be corrected from the selector.
