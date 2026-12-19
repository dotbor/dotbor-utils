import { describe, expect, it } from "vitest";
import { scanFromModules } from "../index";

// Fake module map, as Object.keys(import.meta.glob(...)) would produce it.
function fakeModules(paths: string[]): Record<string, unknown> {
  return Object.fromEntries(paths.map((p) => [p, () => Promise.resolve({})]));
}

const SAMPLE_TREE = [
  "/app/routes/index.tsx",
  "/app/routes/_not-found.tsx",
  "/app/routes/(auth)/_layout.tsx",
  "/app/routes/(auth)/login/index.tsx",
  "/app/routes/(auth)/register/index.tsx",
  "/app/routes/(dashboard)/_layout.tsx",
  "/app/routes/(dashboard)/dashboard/index.tsx",
  "/app/routes/(dashboard)/students/index.tsx",
  "/app/routes/(dashboard)/students/$id.tsx",
  "/app/routes/(dashboard)/admin/students/index.tsx",
];

describe("scanFromModules — dollar convention", () => {
  it("produces the expected shape", () => {
    const result = scanFromModules(fakeModules(SAMPLE_TREE), "/app/routes", {
      layout: "_layout",
      routeFile: "index",
      notFound: "_not-found",
      params: "dollar",
    });

    // top-level index + two layout-wrapped groups
    expect(result.length).toBe(3);
  });

  it("turns $id.tsx into a :id param route", () => {
    const result = scanFromModules(fakeModules(SAMPLE_TREE), "/app/routes", {
      params: "dollar",
      notFound: "_not-found",
    });

    const json = JSON.stringify(result);
    expect(json).toContain('"path":"students/:id"');
  });
});

describe("scanFromModules — brackets convention parity", () => {
  const bracketTree = SAMPLE_TREE.map((p) => p.replace("$id.tsx", "[id].tsx"));

  it("produces an identical route shape to the dollar convention", () => {
    const dollarResult = scanFromModules(
      fakeModules(SAMPLE_TREE),
      "/app/routes",
      {
        params: "dollar",
        notFound: "_not-found",
      },
    );
    const bracketResult = scanFromModules(
      fakeModules(bracketTree),
      "/app/routes",
      {
        params: "brackets",
        notFound: "_not-found",
      },
    );

    // Normalize away the file path differences ($id.tsx vs [id].tsx) and
    // compare just the generated route `path` values.
    const extractPaths = (entries: unknown): string[] =>
      JSON.stringify(entries).match(/"path":"[^"]*"/g) ?? [];

    expect(extractPaths(bracketResult)).toEqual(extractPaths(dollarResult));
  });

  it("throws if a bracket dir exists but no bracket file survived the glob", () => {
    // Simulate a glob that silently dropped bracket filenames.
    const mangled = bracketTree.filter((p) => !p.includes("[id]"));
    // Re-insert a placeholder so the *directory* evidence remains ambiguous
    // without a matching leaf file.
    const withGhostDir = [
      ...mangled,
      "/app/routes/(dashboard)/students/[id]/.gitkeep",
    ];

    expect(() =>
      scanFromModules(fakeModules(withGhostDir), "/app/routes", {
        params: "brackets",
        notFound: "_not-found",
      }),
    ).toThrow(/Bracket-style dynamic routes/);
  });
});

describe("pathless groups and nesting", () => {
  it("does not add a URL segment for (group) folders", () => {
    const result = scanFromModules(fakeModules(SAMPLE_TREE), "/app/routes", {
      notFound: "_not-found",
    });

    // Collect every `path` value, recursively, ignoring `file` and `index`.
    function collectPaths(entries: unknown): string[] {
      if (!Array.isArray(entries)) return [];
      const paths: string[] = [];
      for (const entry of entries as Record<string, unknown>[]) {
        if (typeof entry.path === "string") paths.push(entry.path);
        if (Array.isArray(entry.children)) {
          paths.push(...collectPaths(entry.children));
        }
      }
      return paths;
    }

    const paths = collectPaths(result);

    expect(paths).toContain("login");
    expect(paths).toContain("register");
    expect(paths).toContain("dashboard");
    expect(paths).toContain("students");
    expect(paths).toContain("students/:id");
    expect(paths).toContain("admin/students");

    // The real assertion: no generated *path* contains the group syntax.
    for (const p of paths) {
      expect(p).not.toMatch(/\(.*\)/);
    }
  });
});
