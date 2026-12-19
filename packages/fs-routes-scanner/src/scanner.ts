import {
  type RouteConfigEntry,
  index,
  layout,
  prefix,
  route,
} from "@react-router/dev/routes";
import type { FileTree, ResolvedRouteScanConfig, RouteScanConfig } from "./types";

const EXT_RE = /\.(tsx|ts|jsx|js)$/;

export function stripExt(name: string): string {
  return name.replace(EXT_RE, "");
}

export function isDynamicName(name: string, style: "dollar" | "brackets"): boolean {
  if (style === "dollar") return name.startsWith("$") && name !== "$";
  return /^\[.+\]$/.test(stripExt(name));
}

export function getParamName(name: string, style: "dollar" | "brackets"): string {
  if (style === "dollar") return stripExt(name.slice(1));
  const bare = stripExt(name);
  return bare.slice(1, -1);
}

export function resolveConfig(config: RouteScanConfig): ResolvedRouteScanConfig {
  return {
    layout: config.layout ?? "_layout",
    routeFile: config.routeFile ?? "index",
    notFound: config.notFound
      ? Array.isArray(config.notFound)
        ? config.notFound
        : [config.notFound]
      : [],
    params: config.params ?? "dollar",
    relativeBase: config.relativeBase ?? "routes",
  };
}

/**
 * Builds a nested tree from a flat list of module paths (as returned by
 * `Object.keys(import.meta.glob(...))`), relative to `base`.
 */
export function buildTree(paths: string[], base: string): FileTree {
  const root: FileTree = { files: [], dirs: new Map() };
  const normalizedBase = base.endsWith("/") ? base.slice(0, -1) : base;

  for (const full of paths) {
    if (!full.startsWith(normalizedBase)) continue;
    const rel = full.slice(normalizedBase.length).replace(/^\//, "");
    if (!rel) continue;

    const parts = rel.split("/");
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (!node.dirs.has(seg)) {
        node.dirs.set(seg, { files: [], dirs: new Map() });
      }
      node = node.dirs.get(seg)!;
    }
    node.files.push(parts.at(-1)!);
  }

  return root;
}

export function walkTree(
  node: FileTree,
  relativeBase: string,
  config: ResolvedRouteScanConfig,
): RouteConfigEntry[] {
  const routes: RouteConfigEntry[] = [];
  const { layout: layoutName, routeFile, notFound, params } = config;

  for (const file of node.files) {
    const bare = stripExt(file);
    if (notFound.includes(bare)) continue;
    if (bare === layoutName) continue; // handled separately below

    const relPath = `${relativeBase}/${file}`;

    if (bare === routeFile) {
      routes.push(index(relPath));
    } else if (isDynamicName(file, params)) {
      routes.push(route(`:${getParamName(file, params)}`, relPath));
    } else {
      routes.push(route(bare, relPath));
    }
  }

  for (const [dirName, child] of node.dirs) {
    const children = walkTree(child, `${relativeBase}/${dirName}`, config);
    if (children.length === 0) continue;

    // Pathless group: (name) -> no URL segment added
    if (dirName.startsWith("(") && dirName.endsWith(")")) {
      routes.push(...children);
      continue;
    }

    const segment = isDynamicName(dirName, params)
      ? `:${getParamName(dirName, params)}`
      : dirName;

    routes.push(...prefix(segment, children));
  }

  const layoutFile = node.files.find((f) => stripExt(f) === layoutName);
  if (layoutFile) {
    return [layout(`${relativeBase}/${layoutFile}`, routes)];
  }

  return routes;
}

/**
 * Validates that bracket-style dynamic segments survive the glob pattern
 * unmangled. Only runs when `params: "brackets"` is selected, since the
 * dollar convention has no ambiguity with glob syntax.
 */
export function assertBracketsSafe(moduleKeys: string[]): void {
  const hasBracketDir = moduleKeys.some((p) => /\[.+\]/.test(p));
  const hasBracketFile = moduleKeys.some((p) => /\[.+\]\.(tsx|ts|jsx|js)$/.test(p));

  if (hasBracketDir && !hasBracketFile) {
    throw new Error(
      "[fs-routes-scanner] Bracket-style dynamic routes may not be matching " +
        'correctly with the current glob pattern. Switch params to "dollar", ' +
        "or verify your bundler's glob config handles literal `[...]` filenames.",
    );
  }
}
