"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Ensures detail pages open cleanly at the very top of the viewport on fresh
 * navigation and movie-to-movie transitions, while preserving normal browser
 * back/forward scroll behavior.
 */
export function ScrollToTopOnMount() {
  const pathname = usePathname();

  useEffect(() => {
    // Only reset scroll on fresh navigations (not popstate back/forward restores)
    const navEntries = performance.getEntriesByType?.("navigation") as
      | PerformanceNavigationTiming[]
      | undefined;
    const isBackForward = navEntries?.[0]?.type === "back_forward";
    if (!isBackForward) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname]);

  return null;
}
