import type { RouteConfigEntry } from "@react-router/dev/routes";
import {
  assertBracketsSafe,
  buildTree,
  resolveConfig,
  walkTree,
} from "./scanner";
import type { RouteScanConfig } from "./types";

export type { RouteScanConfig, ParamStyle } from "./types";
export {
  stripExt,
  isDynamicName,
  getParamName,
  buildTree,
  walkTree,
} from "./scanner";

export interface CreateRouteScannerOptions extends RouteScanConfig {
  /**
   * The glob pattern passed to `import.meta.glob`. Must be a string literal
   * at the call site for Vite's static analysis to pick it up — this
   * package can't pass it through dynamically on your behalf, so you call
   * `import.meta.glob` yourself and hand the result to `scanFromModules`.
   */
}

/**
 * Pure function: given the module map from `import.meta.glob(...)` and a
 * base path, produces a React Router route tree. Framework-agnostic aside
 * from the `@react-router/dev/routes` helper calls.
 */
export function scanFromModules(
  modules: Record<string, unknown>,
  base: string,
  options: RouteScanConfig = {},
): RouteConfigEntry[] {
  const config = resolveConfig(options);
  const moduleKeys = Object.keys(modules);

  if (config.params === "brackets") {
    assertBracketsSafe(moduleKeys);
  }

  const tree = buildTree(moduleKeys, base);
  return walkTree(tree, config.relativeBase, config);
}

/**
 * Convenience factory mirroring the original scanRoutes() call shape.
 * You still own the `import.meta.glob` call (Vite requires the pattern be
 * a static literal at the call site), then pass its result straight in.
 *
 * @example
 * const { scan } = createRouteScanner({ layout: "_layout", routeFile: "index" });
 * export default scan(import.meta.glob("/app/routes/**\/*.{tsx,ts}"), "/app/routes");
 */
export function createRouteScanner(options: RouteScanConfig = {}) {
  return {
    scan: (modules: Record<string, unknown>, base: string) =>
      scanFromModules(modules, base, options),
  };
}

export { watchRoutesDir } from "./vite-plugin";
export type { WatchRoutesPluginOptions } from "./vite-plugin";
