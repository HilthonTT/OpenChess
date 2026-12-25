const STREAMING_PATHS = /\/events$/;

export function isStreamingPath(pathname: string): boolean {
  return STREAMING_PATHS.test(pathname);
}

const HEALTH_PATHS = new Set(["/api/health", "/api/health/deep"]);

export function isHealthPath(pathname: string): boolean {
  return HEALTH_PATHS.has(
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname,
  );
}
