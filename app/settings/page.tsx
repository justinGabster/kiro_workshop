import type { Metadata } from "next";
import { LogoutButton } from "@/components/settings/LogoutButton";
import { DELETE_PHRASE } from "@/lib/validation";
import { AppHeader } from "@/components/AppHeader";
import { DeleteAccountForm, NameForm, PasswordForm } from "@/components/settings/SettingsForms";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const profile = await getProfile();

  return (
    <>
      <AppHeader current="settings" />
      <main id="main" className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-6">
        <h1 className="font-display text-4xl sm:text-5xl uppercase leading-none">Settings</h1>

        <section className="card bg-white p-5 sm:p-6 space-y-4" aria-labelledby="account-heading">
          <h2 id="account-heading" className="font-display text-2xl uppercase">
            Account
          </h2>
          <p>
            Logged in as <strong className="break-all">{user.email}</strong>
          </p>
          <NameForm displayName={profile.displayName} />
        </section>

        <section className="card bg-white p-5 sm:p-6 space-y-4" aria-labelledby="password-heading">
          <h2 id="password-heading" className="font-display text-2xl uppercase">
            Password
          </h2>
          <PasswordForm />
        </section>

        <section className="card bg-yellow p-5 sm:p-6 space-y-4" aria-labelledby="logout-heading">
          <h2 id="logout-heading" className="font-display text-2xl uppercase">
            Log out
          </h2>
          <p>Log out on this device. Your journal stays saved.</p>
          <LogoutButton />
        </section>

        <section className="card bg-red p-5 sm:p-6 space-y-4" aria-labelledby="delete-heading">
          <h2 id="delete-heading" className="font-display text-2xl uppercase">
            Delete account
          </h2>
          <DeleteAccountForm phrase={DELETE_PHRASE} />
        </section>
      </main>
    </>
  );
}
