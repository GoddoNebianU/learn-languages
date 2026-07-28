import { actionGetCurrentUserProfile } from "@/modules/auth/auth-action";
import { SettingsSidebar } from "./SettingsSidebar";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const result = await actionGetCurrentUserProfile();
  const profile = result.success && result.data ? result.data : null;

  return (
    <div className="flex flex-col gap-6 py-2 md:flex-row md:gap-10">
      <div className="md:w-60 md:shrink-0">
        <SettingsSidebar profile={profile} />
      </div>
      <main className="max-w-3xl min-w-0 flex-1">{children}</main>
    </div>
  );
}
