import type { Metadata } from "next";
import { AdminReelsConsole } from "@/components/admin/AdminReelsConsole";
import { isAdminConfigured, isServerAdminAuthenticated } from "@/lib/catalog/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin — Reels Discovery Console",
  robots: { index: false, follow: false },
};

export default async function AdminReelsPage() {
  const [configured, authenticated] = await Promise.all([
    Promise.resolve(isAdminConfigured()),
    isServerAdminAuthenticated(),
  ]);

  return (
    <AdminReelsConsole
      initialAuthenticated={authenticated}
      adminConfigured={configured}
    />
  );
}
