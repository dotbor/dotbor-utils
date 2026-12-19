export type ParamStyle = "dollar" | "brackets";

export interface RouteScanConfig {
  /** Filename (with or without extension) that wraps all routes in its folder. Default "_layout". */
  layout?: string;
  /** Filename (with or without extension) that becomes a folder's index route. Default "index". */
  routeFile?: string;
  /** Filename(s) to exclude from scanning entirely (e.g. a catch-all handled separately). */
  notFound?: string | string[];
  /** Dynamic segment convention: "$id" (default) or "[id]". */
  params?: ParamStyle;
  /** Base path passed to React Router's route() calls. Default "routes". */
  relativeBase?: string;
}

export interface ResolvedRouteScanConfig {
  layout: string;
  routeFile: string;
  notFound: string[];
  params: ParamStyle;
  relativeBase: string;
}

export interface FileTree {
  files: string[];
  dirs: Map<string, FileTree>;
}
