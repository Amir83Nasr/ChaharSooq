# 045 — Automatic competitor prices take priority over manual fallbacks

Date: 2026-12-02

## Status

Accepted. The Torob fallback in decision 2 was removed by
[047 — Remove the Torob competitor integration](047-remove-torob-integration.md);
the fetched-price precedence still applies to stored values. Refines the manual
override introduced with
[030 — Per-product pricing modes](030-per-product-pricing-modes.md) and
[031 — Category-scoped competitor links](031-category-competitor-links.md).

## Context

The manual price was originally an override: a fresh manual value always beat a
fetched one. Torob's HTTP 490 wall (ADR 044) makes a manual value necessary as a
fallback when the address cannot be fetched, but the owner wants automatically
fetched data to stay authoritative whenever it is fresh: manual entry should
fill a gap, not shadow good data.

## Decision

1. `CompetitorService._out` prefers a fresh fetched price, then a fresh manual
   price. Stock follows the same order.
2. Manual entry stays restricted to `exact_competitor` (ADR 031) and is the
   Torob fallback in the competitor card; the form captures the price only, not
   stock.
3. Saving or clearing a manual price also clears any legacy manual stock field,
   so the UI never leaves a stale stock override behind.
4. `CompetitorPriceOut.is_manual` reports the source: it is true only when the
   fresh fetched price is absent and the manual value is the effective one.

## Consequences

- A manual price is kept but ignored while a fresh fetched price exists; it
  becomes effective when the fetched price is stale or the store has no price.
- The stored row status still records the last action (`manual` after a manual
  save); the effective price can therefore be fetched while the badge reads
  «ثبت دستی». The card labels the manual section «قیمت دستی (پشتیبان)» so the
  source is not implied.
- The daily-change calculation still uses fetched observations; a manual
  fallback contributes no observation.
