# Contributing to Charsooq

Setup and environment details live in [README.md](README.md). Architecture,
coding, security, and Persian UI rules are in [AGENTS.md](AGENTS.md); read it
before changing code.

## Workflow

1. Install toolchains and dependencies with `make install`.
2. Make a focused change; do not refactor unrelated code in the same patch.
3. Run `make check` before committing. It covers lint, formatting, typecheck,
   both test suites, offline migration validation, and the OpenAPI snapshot.
4. Use `make test-e2e` when a change affects a user-facing flow.
5. Commit messages follow the existing history: `feat(web): …`, `fix(api): …`,
   `test(api): …`, `docs: …`.

## Rules that are easy to miss

- Regenerate the API contract after any route or schema change:
  `uv run --project apps/api python apps/api/scripts/export_openapi.py`.
- Update `apps/web/lib/api.ts` and `apps/web/lib/api-types.ts` in the same change
  as the backend contract.
- Schema changes require an Alembic migration under `apps/api/migrations/`.
- Never commit secrets, real `.env*` files, certificates, keys, or Production
  data. Only `.env.example` files are tracked.
- Popups, buttons, and RTL alignment follow the shared primitives in
  `packages/ui`; verify the rendered UI in RTL after changing Persian copy.

## Production material

Image build definitions live in `infra/docker/`; host runtime material (Caddy,
systemd, TLS tooling, deploy scripts) lives in `infra/deploy/`. Neither
directory may contain secret values. Deployment is a separate, explicit
operator step; see [infra/deploy/README.md](infra/deploy/README.md).
