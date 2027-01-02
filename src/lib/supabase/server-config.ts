import "server-only";

export interface SupabaseServerConfig {
  url: string;
  key: string;
}

/** Netlify Deploy Preview and branch deploys must never inherit Production DB credentials. */
export function isNetlifyNonProductionContext(): boolean {
  const context = process.env.CONTEXT?.trim().toLowerCase();
  const netlify =
    process.env.NETLIFY?.trim().toLowerCase() === "true" ||
    context === "deploy-preview" ||
    context === "branch-deploy" ||
    context === "dev";
  return netlify && context !== "production";
}

export function getSupabaseServerConfig(): SupabaseServerConfig | null {
  const preview = isNetlifyNonProductionContext();
  const url = (preview ? process.env.SUPABASE_PREVIEW_URL : process.env.SUPABASE_URL)?.trim();
  const key = (preview ? process.env.SUPABASE_PREVIEW_SERVICE_ROLE_KEY : process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !key) return null;

  try {
    const parsed = new URL(url);
    const localHost = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !localHost) return null;

    if (preview) {
      const productionKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
      if (productionKey && key === productionKey) return null;
      const productionUrl = process.env.SUPABASE_URL?.trim();
      if (productionUrl) {
        try {
          if (new URL(productionUrl).hostname === parsed.hostname) return null;
        } catch {
          // Invalid Production URL must never be used as a preview fallback.
        }
      }
    }
    return { url: parsed.toString().replace(/\/$/, ""), key };
  } catch {
    return null;
  }
}
