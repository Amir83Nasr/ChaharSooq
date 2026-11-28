# ADR 042 — Monorepo layout: `apps/api` and `infra/`

Date: 2026-11-28 · Status: accepted

## Context

ADR 001 established a pnpm/uv monorepo, but the FastAPI service lived at
`backend/api` while the web application lived at `apps/web`. `backend/` had a
single child, so the extra level carried no meaning, and every executable
application except the API was already under `apps/`. The two Dockerfiles also
sat at the repository root next to unrelated files, with no directory that
stated they were build infrastructure.

The repository has no IaC, monitoring stack, worker, or orchestration layer, so
any new directory has to earn its place by a concrete responsibility.

## Decision

- Move the API from `backend/api` to `apps/api`. The uv workspace member, the
  lockfile, and every path reference move with it; Python imports stay `app.*`.
- Keep `pyproject.toml`, `uv.lock`, `package.json`, `pnpm-lock.yaml`, and
  `pnpm-workspace.yaml` at the repository root. uv uses one workspace
  environment at the root, and Docker builds depend on the root lockfiles.
- Move the image definitions to `infra/docker/api/Dockerfile` and
  `infra/docker/web/Dockerfile`. Both keep the repository root as the Docker
  build context.
- Keep `compose.local.yml` and `compose.production.yml` at the root: they are
  the operator entry points used by `infra/deploy/scripts/deploy.sh`, the
  Makefile, and the structural tests.
- Put both build and host material under `infra/`: `infra/docker/` for the
  image definitions and `infra/deploy/` for Caddy, systemd, TLS lifecycle, and
  operator scripts. Only `infra/deploy/` is excluded from Docker contexts;
  `infra/docker/` is read only by the image builder.
- Move the Parsina contract to `docs/integrations/` and add `docs/README.md` as
  the documentation index. ADRs keep their existing numbering and historical
  path references.

## Alternatives

- Keep `backend/api`: rejected because it leaves the only executable
  application outside `apps/` and preserves a single-child directory.
- Move `pyproject.toml` and `uv.lock` into `apps/api`: rejected because it
  breaks the uv workspace model and the Docker dependency layer.
- Move the Compose files into `infra/`: rejected because the deploy script
  resolves the Compose file relative to the repository root and operators run
  `docker compose` from the root.
- Create separate `architecture/`, `development/`, and `api/` documentation
  folders: rejected because AGENTS.md, the README, and the generated OpenAPI
  document already own that content; empty taxonomy would only add navigation
  cost.
- Add `packages/api-client` or `apps/mobile` now: rejected as premature. The
  existing `apps/*` workspace already accommodates a future mobile app.

## Consequences

- Path arithmetic in Python is unchanged: `apps/api` has the same depth as
  `backend/api`, so `parents[N]` constants and repository-root discovery keep
  working.
- `uv.lock` records the new workspace member path; `make install` and CI use
  `uv sync --locked --project apps/api`.
- CI, lefthook, the Makefile, Docker builds, Compose commands, and the
  structural tests now reference `apps/api`, `infra/docker`, and
  `infra/deploy`.
- Moving `deploy/` under `infra/` changes host-facing paths: `deploy.sh` and
  `release_watch.sh` compute the repository root one level deeper, the systemd
  unit names `infra/deploy/scripts/release_watch.sh`, and the Caddy config is
  mounted from `./infra/deploy/caddy`. An already-installed auto-deploy timer
  must be reinstalled with `make prod-watch-install` on the host.
- A future `apps/mobile` needs no structural change; a future worker or
  monitoring stack can extend `infra/` with its own responsibility.
