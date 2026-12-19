# @dotbor-utils/fs-routes-scanner

Configurable filesystem route scanner for React Router v7, built on
`import.meta.glob` so route changes are picked up by Vite's HMR/dep-graph
instead of requiring a manual dev-server restart.

## Install

```sh
pnpm add @dotbor-utils/fs-routes-scanner
```

(workspace package: `pnpm add @dotbor-utils/fs-routes-scanner --workspace`)

## Usage

```ts
// app/routes.ts
import { type RouteConfig, route } from "@react-router/dev/routes";
import { createRouteScanner } from "@dotbor-utils/fs-routes-scanner";

const { scan } = createRouteScanner({
  layout: "_layout", // default
  routeFile: "index", // default — or "page" for Next.js-style
  notFound: "_not-found",
  params: "dollar", // or "brackets" for [id].tsx style
});

export default [
  ...scan(import.meta.glob("/app/routes/**/*.{tsx,ts}"), "/app/routes"),
  route("*", "routes/_not-found.tsx"),
] satisfies RouteConfig;
```

### Why you pass `import.meta.glob` in yourself

Vite statically analyzes `import.meta.glob(...)` calls at the **call
site, at build time** — the pattern must be a string literal there, so
this package can't make the call on your behalf, and `routes.ts` can't
compute the pattern dynamically either. `scan()` just takes the
resulting module map and a base path, and builds the route tree from
the keys.

This is also why you won't see `getAppDirectory()` from
`@react-router/dev/routes` used to build the glob pattern anywhere in
this package. `getAppDirectory()` reads your `react-router.config.ts`
and returns a path **at runtime** — but by the time it would return a
value, Vite has already finished statically parsing the glob literal
out of your source. The two are incompatible: static analysis is what
gives you refresh-on-add/-rename, and `getAppDirectory()` is dynamic by
design. You can't have a glob pattern that's both.

Practical upshot: the glob pattern (`/app/routes/**/*.{tsx,ts}` above)
needs to match your actual `appDirectory` setting. If you ever move
`appDirectory` away from the default `app/`, update that literal by
hand — it won't pick up the change automatically.

`getAppDirectory()` is still useful, just one layer out — see
[Keeping the dev-server watcher in sync with `appDirectory`](#keeping-the-dev-server-watcher-in-sync-with-appdirectory)
below, where it's safe to use because that call is a regular runtime
filesystem watcher, not a statically-analyzed glob.

## Conventions

| Folder/file pattern          | Meaning                                      |
| ---------------------------- | -------------------------------------------- |
| `(group)/`                   | Pathless layout group — no URL segment       |
| `$id.tsx` or `[id].tsx`      | Dynamic param (pick one via `params` config) |
| `_layout.tsx` (configurable) | Wraps all routes in that folder              |
| `index.tsx` (configurable)   | Index route for that folder                  |
| any other file               | Named route matching the filename            |

## Config reference

```ts
interface RouteScanConfig {
  layout?: string; // default "_layout"
  routeFile?: string; // default "index"
  notFound?: string | string[];
  params?: "dollar" | "brackets"; // default "dollar"
  relativeBase?: string; // default "routes"
}
```

## Switching dynamic-route conventions

```ts
createRouteScanner({ params: "brackets" }); // students/[id].tsx -> students/:id
```

When `brackets` is selected, the scanner runs a one-time safety check
(`assertBracketsSafe`) against the glob's resolved module keys. If your
bundler's glob implementation ever mangles literal `[...]` filenames, this
throws a clear error at build time rather than silently dropping routes.
`dollar` has no such ambiguity and skips the check.

## Rerunning `routes.ts` on new/renamed files

`import.meta.glob` registers every matched file as a dependency of
`routes.ts`, so Vite reruns it automatically in most cases — edits,
additions, and deletions alike. In practice this is reliable for edits
to existing files, and usually reliable for new files, but there are
two known soft spots across Vite versions:

- **New file creation** can lag — the glob's dependency list is
  computed from files that existed at the last analysis pass, so a
  brand-new file sometimes needs the filesystem watcher (not just the
  module graph) to trigger the re-analysis, and that hand-off hasn't
  always been consistent.
- **Renames** can fire as an `unlink` + `add` pair that isn't always
  attributed back to the glob dependency correctly, leaving a stale
  route list until a manual restart.

**Test it first**: with the dev server running, add a new file like
`app/routes/test-new-route.tsx` and see if it shows up within a second
or two without you touching anything else. If yes, you don't need
anything further. If it stays missing, add the optional plugin below.

### Optional: `watchRoutesDir` Vite plugin

```ts
// vite.config.ts
import { defineConfig } from "vite";
import { reactRouter } from "@react-router/dev/vite";
import { getAppDirectory } from "@react-router/dev/routes";
import { watchRoutesDir } from "@dotbor-utils/fs-routes-scanner";
import path from "node:path";

export default defineConfig({
  plugins: [
    reactRouter(),
    watchRoutesDir({ routesDir: path.join(getAppDirectory(), "routes") }),
  ],
});
```

This forces a full dev-server restart (`server.restart()` — fast,
in-process, not a process respawn) whenever a file or directory is
added or removed under the watched path.

#### Keeping the dev-server watcher in sync with `appDirectory`

Note the plugin usage above calls `getAppDirectory()` to build
`routesDir`, rather than hardcoding `"app/routes"`. This is safe here
specifically because `server.watcher.add(...)` is a plain runtime
filesystem watcher, not a statically-analyzed glob — it has no
objection to a path computed at runtime. So if your `appDirectory`
setting ever changes, this watcher config keeps working without edits,
even though the glob literal inside `routes.ts` (see above) would still
need a manual update to match.

If you want to remove even that manual-update step, generate the glob
base as a literal via a `predev`/`prebuild` codegen script that reads
`getAppDirectory()` once and writes it to a small generated constants
file that `routes.ts` imports. Not included in this package by default
— it's extra moving parts most setups won't need, since `appDirectory`
rarely changes after a project is scaffolded.

## Monorepo wiring (if keeping it internal)

In `apps/web/package.json`:

```json
{
  "dependencies": {
    "@dotbor-utils/fs-routes-scanner": "workspace:*"
  }
}
```

In the repo root `pnpm-workspace.yaml`, confirm `packages/*` is listed.

## If you publish it to npm under this scope

A few things worth nailing down before `npm publish`:

- The `@dotbor-utils` scope needs to exist on npm (create it under your npm account/org if you haven't already — scoped packages require the scope to be registered).
- Run `pnpm run prepublishOnly` locally first (build + test) to catch anything before it's live.
- `@react-router/dev` and `vite` are both `peerDependencies` (`vite` marked optional, since only `watchRoutesDir` needs it) — consumers won't get duplicate installs.
