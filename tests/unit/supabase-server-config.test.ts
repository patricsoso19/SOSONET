import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  getSupabaseServerConfig,
  isNetlifyNonProductionContext,
} from "@/lib/supabase/server-config";

afterEach(() => vi.unstubAllEnvs());

describe("server Supabase environment isolation", () => {
  it("uses standard credentials in local development", () => {
    vi.stubEnv("SUPABASE_URL", "https://production-project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "production-secret");
    expect(isNetlifyNonProductionContext()).toBe(false);
    expect(getSupabaseServerConfig()).toEqual({
      url: "https://production-project.supabase.co",
      key: "production-secret",
    });
  });

  it("uses standard credentials only in Netlify production", () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("CONTEXT", "production");
    vi.stubEnv("SUPABASE_URL", "https://production-project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "production-secret");
    expect(isNetlifyNonProductionContext()).toBe(false);
    expect(getSupabaseServerConfig()?.key).toBe("production-secret");
  });

  it("recognizes Deploy Preview from CONTEXT even if NETLIFY is absent", () => {
    vi.stubEnv("CONTEXT", "deploy-preview");
    expect(isNetlifyNonProductionContext()).toBe(true);
  });

  it("never falls back to Production credentials in Deploy Preview", () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("SUPABASE_URL", "https://production-project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "production-secret");
    expect(isNetlifyNonProductionContext()).toBe(true);
    expect(getSupabaseServerConfig()).toBeNull();
  });

  it("uses only a separate preview project and distinct service-role key", () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("SUPABASE_URL", "https://production-project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "production-secret");
    vi.stubEnv("SUPABASE_PREVIEW_URL", "https://preview-project.supabase.co");
    vi.stubEnv("SUPABASE_PREVIEW_SERVICE_ROLE_KEY", "preview-secret");
    expect(getSupabaseServerConfig()).toEqual({
      url: "https://preview-project.supabase.co",
      key: "preview-secret",
    });
  });

  it("rejects preview credentials that point to Production or reuse its key", () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("CONTEXT", "branch-deploy");
    vi.stubEnv("SUPABASE_URL", "https://production-project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "production-secret");
    vi.stubEnv("SUPABASE_PREVIEW_URL", "https://production-project.supabase.co");
    vi.stubEnv("SUPABASE_PREVIEW_SERVICE_ROLE_KEY", "preview-secret");
    expect(getSupabaseServerConfig()).toBeNull();

    vi.stubEnv("SUPABASE_PREVIEW_URL", "https://another-preview.supabase.co");
    vi.stubEnv("SUPABASE_PREVIEW_SERVICE_ROLE_KEY", "production-secret");
    expect(getSupabaseServerConfig()).toBeNull();
  });
});
