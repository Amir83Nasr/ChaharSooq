# 047 — Remove the Torob competitor integration

Date: 2026-12-05

## Status

Accepted. Supersedes
[044 — Paced Torob refresh outside the bulk competitor sync](044-torob-pacing-trickle.md)
and the Torob link slots from
[031 — Category-scoped competitor links](031-category-competitor-links.md).
It also removes the Torob manual fallback described in
[045 — Fetched prices take priority over manual fallbacks](045-fetched-price-precedence.md).

## Context

Torob's edge answers bursts from one address with HTTP 490 and an arCAPTCHA
page, so the store cannot be refreshed like the other competitors (ADR 044).
The owner no longer wants Torob tracked at all, including its link slots, its
market filter, and the manual-price fallback that existed only to work around
that wall.

## Decision

1. `torob` is removed from the supported store type, host map, URL validation,
   parser table, per-section link slots, exports, and the products toolbar's
   market options.
2. Migration `0032_remove_torob_links` deletes existing Torob listings and
   their price observations. The narrowed type leaves no valid successor, and
   the owner asked for the store to be removed at the root.
3. The bulk competitor refresh no longer special-cases or skips Torob, and the
   scheduler's Torob trickle is deleted.
4. The generic manual-price columns and the fetched-price precedence remain for
   any stored values, but the product card no longer offers manual entry for
   Torob.

## Alternatives

- **Keep Torob behind a disabled setting:** reversible without a deploy, but it
  keeps the parser, pacing, validation, and fallback code that the owner
  explicitly does not want.
- **Deactivate Torob rows instead of deleting them:** the response schema no
  longer accepts the store value, so the rows could not be read without keeping
  a legacy branch alive for a store nobody will use.

## Consequences

- Existing Torob links and their daily observations are deleted; re-adding the
  store later needs its parser, validation, slots, and schedule together with a
  new ADR.
- The remaining stores (DigiKala, TechnoLife, Sofa, DigiFresh) keep their
  existing refresh and price rules.
