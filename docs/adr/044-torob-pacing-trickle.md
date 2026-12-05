# 044 — Paced Torob refresh outside the bulk competitor sync

Date: 2026-12-02

## Status

Superseded by [047 — Remove the Torob competitor integration](047-remove-torob-integration.md).
Refines the competitor refresh introduced with
[031 — Category-scoped competitor links](031-category-competitor-links.md).

## Context

Torob answers a burst of requests from one address with **HTTP 490** and an
arCAPTCHA page instead of the product page. It is not a 429, and headers or a
different user agent do not change it: the decision is made on the address the
request comes from, and retrying while the challenge is up deepens it. Public
measurements of the same wall (September–October 2026) found it clears only
after the address goes quiet, anywhere from a few minutes to about half an
hour.

The daily bulk refresh checked every stale link in one run, spaced only by the
shared five-second politeness interval. Production data on 2026-12-02, with 14
Torob links, shows the outcome: the first two requests of the run succeeded,
the third drew 490, and every following Torob link failed the same way. The
client recorded the 490 as a generic failure and kept spending one request per
link, so a run refreshed at most two Torob links and kept the address
challenged.

## Decision

1. The bulk competitor refresh (`CompetitorSyncService.run_acquired`) never
   fetches Torob links. They count as skipped there.
2. A scheduler trickle (`run_torob_trickle`) owns Torob. On each scheduler tick
   it selects at most one active Torob link whose last success is older than the
   price TTL, least-recently-checked first, and fetches it only when the store's
   request gap has elapsed.
3. `TOROB_REQUEST_GAP_SECONDS` (30 minutes) is reserved atomically for every
   Torob fetch (`_acquire_slot`). An early call fails fast instead of sleeping:
   a single-listing manual check returns `429 rate_limited`, and a product-wide
   check leaves the Torob row untouched within the gap.
4. An HTTP 490 is a `blocked` result with a 30-minute store cooldown. The
   cooldown and the request gap are both enforced before a request is spent.
5. No request-header or user-agent workaround is added: measurements show they
   do not change Torob's decision.

## Alternatives

- **Keep Torob in the bulk run with a longer shared interval:** the interval is
  global, so every other store would either be refreshed too rarely or every
  failing link would be retried far more often.
- **Sleep between Torob requests inside the bulk run:** the run would hold the
  sync lock for hours and block manual refreshes.
- **Spoof a browser identity or solve the arCAPTCHA:** the wall is keyed to the
  address, not the request, so this does not work; it also crosses from polite
  fetching into defeating a third party's access control.
- **Change the server's egress address:** effective when the organisation has a
  connection Torob accepts, but it is an infrastructure decision, not a code
  one. The trickle still applies.

## Consequences

- A Torob catalog of N links refreshes over roughly N × 30 minutes, spread
  across the day, instead of all at once. The other stores keep their existing
  bulk refresh and price TTL.
- A challenged address recovers while the trickle waits; one challenge parks
  Torob for 30 minutes instead of costing one request per remaining link.
- The trickle state is in-process, matching the existing in-memory politeness
  slots. Scaling the API to multiple worker processes would need a DB-backed
  gate.
- At 30-minute spacing one process can refresh about 48 Torob links per day.
  Beyond that, or if Torob blocks the address outright, the remaining options
  are a different egress address for Torob requests or an official data
  agreement with Torob — no client change lifts an address-level block.
