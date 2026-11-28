# `infra/` — build and host infrastructure

This directory holds everything that is **not application code** but is required
to build or operate the stack. It never contains secret values, private keys, or
certificates.

- `docker/api/Dockerfile` — production and local-dev API image.
- `docker/web/Dockerfile` — production and local-dev web image.
- `deploy/` (inside this directory) — Production runtime material: Caddy configuration, systemd units,
  TLS lifecycle tooling, operator scripts, and the non-secret env template.
  Migrated from the former repository-root `deploy/` directory (ADR 042).

## Docker build context

Both Dockerfiles expect the **repository root** as the build context, because the
monorepo root supplies `pyproject.toml`, `uv.lock`, `package.json`,
`pnpm-lock.yaml`, `pnpm-workspace.yaml`, and the workspace packages:

```sh
docker build -f infra/docker/api/Dockerfile .
```

`compose.local.yml`, `compose.production.yml`, and the build-only
`compose.production.build.yml` overlay stay at the repository root: they are the
operator entry points and are referenced by `infra/deploy/scripts/deploy.sh`,
the Makefile, and the structural tests.

## `infra/docker` vs `infra/deploy`

| Directory       | Responsibility                                                             |
| --------------- | -------------------------------------------------------------------------- |
| `infra/docker/` | How images are built (CI and local builds).                                |
| `infra/deploy/` | How the stack runs on the host (Caddy, systemd, TLS lifecycle, deploy.sh). |

`infra/deploy/` is excluded from Docker build contexts by `.dockerignore`;
`infra/docker/` is read only by the image builder.
