# @dotbor-utils

Shared utility packages for dotbor projects — a pnpm workspace monorepo.
Each package is independently versioned and published under the
`@dotbor-utils` npm scope.

## Packages

| Package                                                           | Description                                                                                                                                                               |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@dotbor-utils/fs-routes-scanner`](./packages/fs-routes-scanner) | Configurable filesystem route scanner for React Router v7, built on `import.meta.glob` for Vite HMR-aware route discovery (no manual restart on new/renamed route files). |

As new packages are added under `packages/`, add a row here.

## Requirements

- Node >= 20
- pnpm 12.30.1 (see `packageManager` in the root `package.json`)

## Install

```sh
pnpm install
```

## Common scripts

Run from the repo root — these fan out across every package via `pnpm -r`:

```sh
pnpm build       # build all packages
pnpm dev         # watch mode, all packages, in parallel
pnpm test        # run tests for all packages
pnpm test:watch  # watch mode tests, all packages
pnpm typecheck   # typecheck all packages
pnpm lint        # lint all packages
pnpm clean       # remove dist/ from all packages
```

To run a script for a single package instead:

```sh
pnpm --filter @dotbor-utils/fs-routes-scanner run test
```

## Releasing

This repo uses [Changesets](https://github.com/changesets/changesets) for
versioning and publishing.

```sh
pnpm changeset          # describe what changed, in which package(s)
pnpm version-packages   # bump versions + changelogs from pending changesets
pnpm release            # build and publish to npm
```

## Adding a new package

1. `mkdir packages/<name>` and scaffold `src/`, `package.json`,
   `tsconfig.json`, `tsup.config.ts`, `vitest.config.ts` — use
   [`fs-routes-scanner`](./packages/fs-routes-scanner) as the template.
2. Name it `@dotbor-utils/<name>` in its `package.json`.
3. Set `publishConfig.access: "public"` if it's going to npm.
4. Add a row to the [Packages](#packages) table above.

## Project structure

```
.
├── package.json          # workspace root — private, orchestration only
├── pnpm-workspace.yaml
└── packages/
    └── fs-routes-scanner/
        ├── src/
        ├── package.json
        ├── README.md
        ├── tsconfig.json
        ├── tsup.config.ts
        └── vitest.config.ts
```

## License

MIT
