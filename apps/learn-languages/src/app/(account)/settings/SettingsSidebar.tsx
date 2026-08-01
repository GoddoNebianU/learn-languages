"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@goddonebianu/design-system/cn";
import { loginRedirectUrl } from "@/lib/auth-redirect";

interface SidebarProfile {
  displayUsername: string | null;
  image: string | null;
}

interface NavItem {
  href: string;
  label: string;
}

interface NavGroupData {
  title: string;
  items: NavItem[];
}

export function SettingsSidebar({ profile }: { profile: SidebarProfile | null }) {
  const tSettings = useTranslations("settings");
  const tEdit = useTranslations("user_profile.edit");
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href;
  const name = profile?.displayUsername?.trim() || null;

  const groups: NavGroupData[] = [
    {
      title: tSettings("nav.groupAccount"),
      items: [
        { href: "/settings/profile", label: tEdit("profileTitle") },
        { href: "/settings/security", label: tEdit("securityTitle") },
        { href: "/settings/usage", label: tSettings("sectionUsage") },
      ],
    },
    {
      title: tSettings("nav.groupPreferences"),
      items: [
        { href: "/settings/appearance", label: tSettings("sectionAppearance") },
        { href: "/settings/learning", label: tSettings("sectionLearning") },
      ],
    },
    {
      title: tSettings("nav.groupDeveloper"),
      items: [{ href: "/settings/api-keys", label: tSettings("apiKeys.title") }],
    },
  ];

  const linkClass = (active: boolean) =>
    cn(
      "whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors",
      active
        ? "bg-gray-100 font-semibold text-gray-900"
        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
    );

  const allItems: NavItem[] = groups.flatMap((g) => g.items);

  return (
    <>
      <div className="hidden md:block">
        <div className="mb-4 flex items-center gap-3">
          {profile?.image ? (
            <Image
              src={profile.image}
              alt={name ?? ""}
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-black/10"
              unoptimized
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-500 text-sm font-semibold text-white ring-1 ring-black/10">
              {name ? name[0].toUpperCase() : "?"}
            </div>
          )}
          <div className="min-w-0">
            {name ? (
              <p className="truncate text-sm font-semibold text-gray-800">{name}</p>
            ) : (
              <Link
                href={loginRedirectUrl("/settings")}
                className="text-sm font-medium text-primary-500 hover:underline"
              >
                {tSettings("nav.signIn")}
              </Link>
            )}
          </div>
        </div>

        <nav>
          {groups.map((group) => (
            <div key={group.title} className="mb-4">
              <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-gray-400 uppercase">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn("block", linkClass(isActive(item.href)))}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 md:hidden">
        {allItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={linkClass(isActive(item.href))}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
