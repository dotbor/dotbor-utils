import path from "node:path";
import type { Plugin } from "vite";

export interface WatchRoutesPluginOptions {
  /** Absolute or repo-relative path to the routes directory to watch. */
  routesDir: string;
}

/**
 * Fallback safety net for environments where import.meta.glob's own
 * dependency tracking doesn't pick up newly added or renamed files
 * reliably. Forces a full dev-server restart whenever a file is added
 * or removed under `routesDir`.
 *
 * Not needed in every setup — try without it first. Add it only if you
 * see routes.ts fail to regenerate after adding/renaming a route file
 * without a manual restart.
 */
export function watchRoutesDir(options: WatchRoutesPluginOptions): Plugin {
  const routesDir = path.resolve(options.routesDir);

  return {
    name: "fs-routes-scanner:watch-routes-dir",
    configureServer(server) {
      server.watcher.add(routesDir);

      const maybeRestart = (file: string) => {
        if (path.resolve(file).startsWith(routesDir)) {
          server.restart();
        }
      };

      server.watcher.on("add", maybeRestart);
      server.watcher.on("unlink", maybeRestart);
      server.watcher.on("addDir", maybeRestart);
      server.watcher.on("unlinkDir", maybeRestart);
    },
  };
}
