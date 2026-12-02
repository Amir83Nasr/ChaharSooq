# ADR 043 — Host image tagging and retention after deploy

Date: 2026-12-02 · Status: accepted

## Context

Production deploys by digest (`repository@sha256:<digest>`, ADR 015 and 018).
Docker stores such a pull without a tag, so `docker images` shows `none` for
both the API and the web image, and every deploy leaves the previous image
behind. After a few releases the host is a list of untagged and stale
references: the running version cannot be identified from `docker images`, and
old layers keep consuming disk ([ADR 018](018-simple-production-deploy.md)
explicitly said a deploy "never removes … image").

The registry is unaffected by this: every release keeps its version,
`sha-<commit>`, and `latest` tags, plus the digests recorded in the GitHub
Release.

## Decision

- **Tag the pulled images with the release version.** After `compose pull`, the
  deploy script tags each digest-pinned image with the version reported by its
  `org.opencontainers.image.version` label (the release tag without the leading
  `v`), so `docker images` names the deployed release.
- **Keep only the deployed release locally.** After the health gate passes, the
  deploy script removes every local API and web image reference other than the
  version just deployed, then prunes untagged images that carry the release
  version label. Removal is best effort: an image still referenced by a
  container is left in place and logged, and never fails a healthy deploy.
- **Registry tags are never touched.** A rollback still resolves the previous
  version tag to its digest and pulls it from the registry, exactly as before.
  This supersedes only the "never removes … image" clause of
  [ADR 018](018-simple-production-deploy.md); volumes, databases, and registry
  content remain out of scope.

## Consequences

- `docker images` on the host shows the current API and web version instead of
  `none`, and older releases no longer accumulate.
- Local cleanup does not weaken rollback: the previous digest is still in the
  registry, with its version, SHA, and release-body record.
- A deploy now needs registry access to roll back to an image removed locally;
  this was already true because deploys always resolve and pull the released
  digest.
- If an old image cannot be removed (for example a stopped container still
  references it), the deploy stays successful and prints the reference. The
  next deploy retries the cleanup.

## Alternatives considered

- **Leave digest pulls untagged.** Rejected: the host cannot identify which
  release is running, and stale layers accumulate without bound.
- **Tag without pruning.** Rejected: it fixes identification but not the disk
  growth the request is about.
- **Keep the last N versions locally.** Deferred: rollback already pulls from
  the registry, so a local history adds state to maintain for no benefit.
- **Delete old registry package versions.** Rejected: it breaks auditability and
  rollback for releases that are still named in GitHub Releases.
- **Run `docker image prune -a`.** Rejected: it can remove unrelated local
  images; the cleanup is scoped to the API/web repositories and the release
  version label.
