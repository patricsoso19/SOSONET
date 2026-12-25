import { redirect } from "next/navigation";
import { PreferencesForm } from "@/components/account/PreferencesForm";
import { getServerSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AccountPreferencesPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/account/login");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">Preferences</h1>
        <p className="mt-1 text-sm text-text-muted">
          Tailor SosoNet recommendations to your favorite genres, languages, and categories.
        </p>
      </div>
      <PreferencesForm initial={user.preferences} />
    </div>
  );
}
