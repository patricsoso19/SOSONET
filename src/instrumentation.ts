import type { Instrumentation } from "next";

function redactSensitiveValues(value: string): string {
  return value.replace(
    /([?&](?:key|api[_-]?key|token|access_token|authorization|password)=)[^&\\s]+/gi,
    "$1[REDACTED]",
  );
}

function getDigest(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "digest" in error) {
    return String(error.digest);
  }
  return undefined;
}

/**
 * Capture the original server-side exception behind production React #441.
 * Never log request headers, cookies, query strings, or request bodies.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  const record = {
    timestamp: new Date().toISOString(),
    message: redactSensitiveValues(message),
    stack: stack ? redactSensitiveValues(stack) : undefined,
    digest: getDigest(error),
    path: request.path.split("?")[0],
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
    revalidateReason: context.revalidateReason,
    runtime: process.env.NEXT_RUNTIME ?? "unknown",
  };

  console.error("[SosoNet request error]", JSON.stringify(record));
};
