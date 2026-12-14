"use client";

import { logout } from "@/app/(auth)/actions";

// Clears unsaved drafts kept on this device before logging out.
export function LogoutButton() {
  return (
    <form
      action={logout}
      onSubmit={() => {
        try {
          for (const key of Object.keys(window.localStorage)) {
            if (key.startsWith("hardpage:draft:")) window.localStorage.removeItem(key);
          }
        } catch {
          // ignore
        }
      }}
    >
      <button type="submit" className="btn">
        Log out
      </button>
    </form>
  );
}
