/**
 * SettingsSidebar —— GitHub 式设置导航（router-aware 版）。
 *
 * profile 头部来自 `GET /api/session`（用户名 / 头像）；未登录显示宿主登录链接。
 */
import { Link, useLocation } from "@tanstack/react-router";
import { useTranslation } from "@lernu/i18n/react";

import { cn } from "@goddonebianu/design-system/cn";

import { loginRedirectUrl } from "@/lib/config";
import { useSession } from "@/lib/queries";

type SettingsHref =
  | "/settings/profile"
  | "/settings/security"
  | "/settings/usage"
  | "/settings/appearance"
  | "/settings/learning"
  | "/settings/api-keys";

interface NavItem {
  href: SettingsHref;
  label: string;
}

interface NavGroupData {
  title: string;
  items: NavItem[];
}

export function SettingsSidebar() {
  const { t: tSettings } = useTranslation();
  const tEdit = (key: string) => tSettings(`user_profile.edit.${key}`);
  const { pathname } = useLocation();
  const session = useSession();

  const user = session.user;
  const name =
    user?.displayUsername?.trim() || user?.username?.trim() || user?.name?.trim() || null;
  const image = user?.image ?? null;

  const groups: NavGroupData[] = [
    {
      title: tSettings("settings.nav.groupAccount"),
      items: [
        { href: "/settings/profile", label: tEdit("profileTitle") },
        { href: "/settings/security", label: tEdit("securityTitle") },
        { href: "/settings/usage", label: tSettings("settings.sectionUsage") },
      ],
    },
    {
      title: tSettings("settings.nav.groupPreferences"),
      items: [
        { href: "/settings/appearance", label: tSettings("settings.sectionAppearance") },
        { href: "/settings/learning", label: tSettings("settings.sectionLearning") },
      ],
    },
    {
      title: tSettings("settings.nav.groupDeveloper"),
      items: [{ href: "/settings/api-keys", label: tSettings("settings.apiKeys.title") }],
    },
  ];

  const linkClass = (active: boolean) =>
    cn(
      "whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors",
      active
        ? "bg-gray-100 font-semibold text-gray-900"
        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
    );

  const allItems = groups.flatMap((group) => group.items);

  return (
    <>
      <div className="hidden md:block">
        <div className="mb-4 flex items-center gap-3">
          {image ? (
            <img
              src={image}
              alt={name ?? ""}
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-black/10"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-500 text-sm font-semibold text-white ring-1 ring-black/10">
              {name ? name[0]?.toUpperCase() : "?"}
            </div>
          )}
          <div className="min-w-0">
            {name ? (
              <p className="truncate text-sm font-semibold text-gray-800">{name}</p>
            ) : (
              <a
                href={loginRedirectUrl("/settings")}
                className="text-sm font-medium text-primary-500 hover:underline"
              >
                {tSettings("settings.nav.signIn")}
              </a>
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
                    to={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={cn("block", linkClass(pathname === item.href))}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <nav className="-mx-1 flex flex-wrap gap-1 px-1 pb-1 md:hidden">
        {allItems.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
            className={linkClass(pathname === item.href)}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
