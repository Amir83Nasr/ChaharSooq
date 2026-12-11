# ADR 048 — Reuse a successful main CI run for release verification

Date: 2026-12-11 · Status: accepted

## Context

[ADR 019](019-release-publication-after-image-verification.md) runs the reusable CI suite against the
release commit inside the release pipeline. In the normal flow the version tag is created on a
commit that was already pushed to `main` and passed the same suite. Re-running the whole suite on
the tag costs about three minutes without adding a check: the commit, the workflow file, and the
checks are identical.

## Decision

- A `gate` job runs alongside release preparation and looks up the `ci.yml` run for the exact
  release SHA with `event=push`, `branch=main`, and a completed successful conclusion.
- When that run exists, `verify` is skipped and the image jobs proceed. Everything else in ADR 019
  is unchanged: both images are built, attested, read back from the registry, and the GitHub
  Release is published last.
- When no successful run is found, the history is unreadable, or the query fails, `verify` runs the
  full suite as before. The gate is fail-safe, never fail-open.
- A successful run for the exact SHA is equivalent verification: same commit, same workflow file,
  same checks. A tag on a commit that never passed CI on `main` still runs the full suite.

## Consequences

- Releases on commits already verified on `main` skip the duplicate suite and finish about three
  minutes sooner.
- The release workflow now reads the GitHub Actions runs API (`actions: read`); no other permission
  or credential is added.
- ADR 019's ordering and publication guarantees remain. Only the "run the suite again on the tag"
  step is refined.

## Alternatives considered

- **Always re-run the suite on the tag.** Rejected: it duplicates a check that already passed for
  the same commit on the same workflow file.
- **Trust a successful run on any branch.** Rejected: a release must not publish a commit whose only
  verification was on an untrusted branch. The gate requires `branch=main`.
