import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { Table, THead, TBody, TR, TH, TD } from "@goddonebianu/design-system/table";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import {
  actionGetUserProfileByUsername,
  actionGetUserProfileStats,
} from "@/modules/auth/auth-action";
import { actionGetDecksByUserId } from "@/modules/deck/deck-action";
import { actionGetFollowStatus } from "@/modules/follow/follow-action";
import { formatDate } from "@/lib/format-date";
import { notFound } from "next/navigation";
import { hasCapability } from "@/lib/capability";
import { getTranslations, getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { FollowStats } from "@/components/follow/FollowStats";
import {
  BadgeCheck,
  BookOpen,
  CheckCircle2,
  Flame,
  GraduationCap,
  Languages,
  Layers,
  Library,
  Trophy,
} from "lucide-react";
import { DeleteAccountButton } from "./DeleteAccountButton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `${username}'s Profile | Learn Languages`,
    description: `View ${username}'s profile, decks, and activity on Learn Languages.`,
  };
}

interface UserPageProps {
  params: Promise<{ username: string }>;
}

export default async function UserPage({ params }: UserPageProps) {
  if (!(await hasCapability("userProfile"))) notFound();
  const { username } = await params;

  if (username === "learn-languages") notFound();

  const t = await getTranslations("user_profile");
  const locale = await getLocale();

  const session = await auth.api.getSession({ headers: await headers() });

  const result = await actionGetUserProfileByUsername({ username });

  if (!result.success || !result.data) {
    notFound();
  }

  const user = result.data;

  const [decksResult, followStatus, statsResult] = await Promise.all([
    actionGetDecksByUserId({ userId: user.id }),
    actionGetFollowStatus({ targetUserId: user.id }),
    actionGetUserProfileStats({ userId: user.id }),
  ]);

  const decks = decksResult.success && decksResult.data ? decksResult.data : [];

  const profileStats =
    statsResult.success && statsResult.data
      ? statsResult.data
      : {
          enrolledCoursesCount: 0,
          completedLessonsCount: 0,
          translationsCount: 0,
          lookupsCount: 0,
        };

  const decksCount = decks.length;
  const totalCards = decks.reduce((sum, deck) => sum + (deck.cardCount ?? 0), 0);

  const stats = [
    {
      icon: Flame,
      value: user.currentStreak,
      label: t("stats.currentStreak"),
      iconClass: "text-orange-500",
    },
    {
      icon: Trophy,
      value: user.longestStreak,
      label: t("stats.longestStreak"),
      iconClass: "text-amber-500",
    },
    {
      icon: Library,
      value: decksCount,
      label: t("stats.decksCreated"),
      iconClass: "text-blue-500",
    },
    { icon: Layers, value: totalCards, label: t("stats.totalCards"), iconClass: "text-violet-500" },
    {
      icon: GraduationCap,
      value: profileStats.enrolledCoursesCount,
      label: t("stats.coursesEnrolled"),
      iconClass: "text-emerald-500",
    },
    {
      icon: CheckCircle2,
      value: profileStats.completedLessonsCount,
      label: t("stats.lessonsCompleted"),
      iconClass: "text-green-500",
    },
    {
      icon: Languages,
      value: profileStats.translationsCount,
      label: t("stats.translations"),
      iconClass: "text-cyan-500",
    },
    {
      icon: BookOpen,
      value: profileStats.lookupsCount,
      label: t("stats.lookups"),
      iconClass: "text-rose-500",
    },
  ];

  const isOwnProfile = session?.user?.username === username || session?.user?.email === username;

  const followersCount =
    followStatus.success && followStatus.data ? followStatus.data.followersCount : 0;
  const followingCount =
    followStatus.success && followStatus.data ? followStatus.data.followingCount : 0;
  const isFollowing =
    followStatus.success && followStatus.data ? followStatus.data.isFollowing : false;

  return (
    <>
      <Card variant="bordered" padding="md" className="mb-6">
        <div className="mb-4 flex items-center justify-between">
          <div></div>
          <div className="flex items-center gap-3">
            {isOwnProfile && (
              <>
                <Button variant="link" href="/logout">
                  {t("logout")}
                </Button>
                <DeleteAccountButton username={username} />
              </>
            )}
          </div>
        </div>
        <div className="flex flex-col items-start space-y-4 sm:flex-row sm:items-center sm:space-y-0 sm:space-x-6">
          {user.image ? (
            <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-full border-4 border-primary-500">
              <Image
                src={user.image}
                alt={user.displayUsername || user.username || t("anonymous")}
                fill
                className="object-cover"
                unoptimized
              />
            </div>
          ) : (
            <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center rounded-full border-4 border-primary-500 bg-primary-500">
              <span className="text-3xl font-bold text-white">
                {(user.displayUsername || user.username || t("anonymous"))[0].toUpperCase()}
              </span>
            </div>
          )}

          <div className="flex-1">
            <h1 className="mb-2 text-3xl font-bold text-gray-800">
              {user.displayUsername || user.username || t("anonymous")}
            </h1>
            {user.username && <p className="mb-1 text-sm text-gray-600">@{user.username}</p>}
            {user.bio && <p className="mt-2 mb-2 text-gray-700">{user.bio}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
              <span className="text-gray-500">
                {t("joined")}: {formatDate(user.createdAt, locale)}
              </span>
              {user.emailVerified && (
                <span className="flex items-center text-green-600">
                  <BadgeCheck className="mr-1 h-4 w-4" />
                  {t("verified")}
                </span>
              )}
            </div>
            <div className="mt-3">
              <FollowStats
                userId={user.id}
                initialFollowersCount={followersCount}
                initialFollowingCount={followingCount}
                initialIsFollowing={isFollowing}
                currentUserId={session?.user?.id}
                isOwnProfile={isOwnProfile}
                username={user.username || user.id}
              />
            </div>
          </div>
        </div>
      </Card>

      <Card variant="bordered" padding="md" className="mb-6">
        <h2 className="mb-4 text-xl font-semibold text-gray-800">{t("stats.title")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {stats.map(({ icon: Icon, value, label, iconClass }) => (
            <div
              key={label}
              className="flex flex-col items-center rounded-lg border border-gray-200 bg-gray-50 p-4 text-center"
            >
              <Icon className={`mb-2 h-6 w-6 ${iconClass}`} aria-hidden />
              <span className="text-2xl font-bold text-gray-900">{value}</span>
              <span className="mt-1 text-xs text-gray-500">{label}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card variant="bordered" padding="md" className="mb-6">
        <h2 className="mb-4 text-xl font-semibold text-gray-800">{t("accountInfo")}</h2>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("username")}</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {user.username || <span className="text-gray-400">{t("notSet")}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("displayName")}</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {user.displayUsername || <span className="text-gray-400">{t("notSet")}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("memberSince")}</dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDate(user.createdAt, locale)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("lastActive")}</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {user.lastActiveDate ? formatDate(user.lastActiveDate, locale) : t("never")}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("profileUpdated")}</dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDate(user.updatedAt, locale)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("userId")}</dt>
            <dd className="mt-1 font-mono text-sm break-all text-gray-900">{user.id}</dd>
          </div>
        </dl>
      </Card>

      <Card variant="bordered" padding="md">
        <h2 className="mb-4 text-xl font-semibold text-gray-800">{t("decks.title")}</h2>
        {decks.length === 0 ? (
          <EmptyState title={t("decks.noDecks")} />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <TR>
                  <TH scope="col">{t("decks.deckName")}</TH>
                  <TH scope="col">{t("decks.totalCards")}</TH>
                  <TH scope="col">{t("decks.createdAt")}</TH>
                  <TH scope="col" className="text-right">
                    {t("decks.actions")}
                  </TH>
                </TR>
              </THead>
              <TBody>
                {decks.map((deck) => (
                  <TR key={deck.id} className="hover:bg-gray-50">
                    <TD className="whitespace-nowrap">
                      <div className="font-medium text-gray-900">{deck.name}</div>
                      <div className="text-gray-500">ID: {deck.id}</div>
                    </TD>
                    <TD className="whitespace-nowrap">{deck.cardCount ?? 0}</TD>
                    <TD className="whitespace-nowrap">{formatDate(deck.createdAt, locale)}</TD>
                    <TD className="text-right whitespace-nowrap">
                      <Link href={`/decks/${deck.id}`}>
                        <Button variant="link">{t("decks.view")}</Button>
                      </Link>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        )}
      </Card>
    </>
  );
}
