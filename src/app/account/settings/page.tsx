import { redirect } from "next/navigation";
import { SettingsForm } from "@/components/account/SettingsForm";
import { getServerSessionUser } from "@/lib/auth/session";
import { toPublicUserProfile } from "@/lib/auth/types";

export const dynamic = "force-dynamic";

export default async function AccountSettingsPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/account/login");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Manage your profile, password, and linked authentication methods.
        </p>
      </div>
      <SettingsForm initial={toPublicUserProfile(user)} />
    </div>
  );
}
