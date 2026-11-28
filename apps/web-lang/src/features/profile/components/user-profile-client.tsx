import { Link } from "@tanstack/react-router";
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
import { useTranslation } from "@lernu/i18n/react";

import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@goddonebianu/design-system/table";

import { FollowStats } from "@/components/follow/follow-stats";
import { hostLogoutUrl } from "@/lib/config";
import { formatDate } from "@/lib/format-date";
import type { Deck } from "@/features/decks/types";
import type { UserProfile, UserProfileStats } from "@/features/profile/types";
import { DeleteAccountButton } from "@/features/profile/components/delete-account-button";

interface UserProfileClientProps {
  user: UserProfile;
  profileStats: UserProfileStats;
  decks: Deck[];
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  currentUserId: string | null;
  username: string;
}

export function UserProfileClient({
  user,
  profileStats,
  decks,
  followersCount,
  followingCount,
  isFollowing,
  currentUserId,
  username,
}: UserProfileClientProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;

  const isOwnProfile = currentUserId === user.id;
  const decksCount = decks.length;
  const totalCards = decks.reduce((sum, deck) => sum + (deck.cardCount ?? 0), 0);

  const stats = [
    {
      icon: Flame,
      value: user.currentStreak,
      label: t("user_profile.stats.currentStreak"),
      iconClass: "text-orange-500",
    },
    {
      icon: Trophy,
      value: user.longestStreak,
      label: t("user_profile.stats.longestStreak"),
      iconClass: "text-amber-500",
    },
    {
      icon: Library,
      value: decksCount,
      label: t("user_profile.stats.decksCreated"),
      iconClass: "text-blue-500",
    },
    {
      icon: Layers,
      value: totalCards,
      label: t("user_profile.stats.totalCards"),
      iconClass: "text-violet-500",
    },
    {
      icon: GraduationCap,
      value: profileStats.enrolledCoursesCount,
      label: t("user_profile.stats.coursesEnrolled"),
      iconClass: "text-emerald-500",
    },
    {
      icon: CheckCircle2,
      value: profileStats.completedLessonsCount,
      label: t("user_profile.stats.lessonsCompleted"),
      iconClass: "text-green-500",
    },
    {
      icon: Languages,
      value: profileStats.translationsCount,
      label: t("user_profile.stats.translations"),
      iconClass: "text-cyan-500",
    },
    {
      icon: BookOpen,
      value: profileStats.lookupsCount,
      label: t("user_profile.stats.lookups"),
      iconClass: "text-rose-500",
    },
  ];

  return (
    <>
      <Card variant="bordered" padding="md" className="mb-6">
        <div className="mb-4 flex items-center justify-between">
          <div></div>
          <div className="flex items-center gap-3">
            {isOwnProfile && (
              <>
                <Button variant="link" href={hostLogoutUrl()}>
                  {t("user_profile.logout")}
                </Button>
                <DeleteAccountButton username={username} />
              </>
            )}
          </div>
        </div>
        <div className="flex flex-col items-start space-y-4 sm:flex-row sm:items-center sm:space-y-0 sm:space-x-6">
          {user.image ? (
            <img
              src={user.image}
              alt={user.displayUsername || user.username || t("user_profile.anonymous")}
              width={96}
              height={96}
              className="h-24 w-24 flex-shrink-0 rounded-full border-4 border-primary-500 object-cover"
            />
          ) : (
            <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center rounded-full border-4 border-primary-500 bg-primary-500">
              <span className="text-3xl font-bold text-white">
                {(
                  (user.displayUsername || user.username || t("user_profile.anonymous")).charAt(
                    0
                  ) || "?"
                ).toUpperCase()}
              </span>
            </div>
          )}

          <div className="flex-1">
            <h1 className="mb-2 text-3xl font-bold text-gray-800">
              {user.displayUsername || user.username || t("user_profile.anonymous")}
            </h1>
            {user.username && <p className="mb-1 text-sm text-gray-600">@{user.username}</p>}
            {user.bio && <p className="mt-2 mb-2 text-gray-700">{user.bio}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
              <span className="text-gray-500">
                {t("user_profile.joined")}: {formatDate(user.createdAt, locale)}
              </span>
              {user.emailVerified && (
                <span className="flex items-center text-green-600">
                  <BadgeCheck className="mr-1 h-4 w-4" />
                  {t("user_profile.verified")}
                </span>
              )}
            </div>
            <div className="mt-3">
              <FollowStats
                userId={user.id}
                initialFollowersCount={followersCount}
                initialFollowingCount={followingCount}
                initialIsFollowing={isFollowing}
                currentUserId={currentUserId ?? undefined}
                isOwnProfile={isOwnProfile}
                username={user.username || user.id}
              />
            </div>
          </div>
        </div>
      </Card>

      <Card variant="bordered" padding="md" className="mb-6">
        <h2 className="mb-4 text-xl font-semibold text-gray-800">
          {t("user_profile.stats.title")}
        </h2>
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
        <h2 className="mb-4 text-xl font-semibold text-gray-800">
          {t("user_profile.accountInfo")}
        </h2>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("user_profile.username")}</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {user.username || <span className="text-gray-400">{t("user_profile.notSet")}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("user_profile.displayName")}</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {user.displayUsername || (
                <span className="text-gray-400">{t("user_profile.notSet")}</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("user_profile.memberSince")}</dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDate(user.createdAt, locale)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("user_profile.lastActive")}</dt>
            <dd className="mt-1 text-sm text-gray-900">
              {user.lastActiveDate
                ? formatDate(user.lastActiveDate, locale)
                : t("user_profile.never")}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">
              {t("user_profile.profileUpdated")}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDate(user.updatedAt, locale)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-gray-500">{t("user_profile.userId")}</dt>
            <dd className="mt-1 font-mono text-sm break-all text-gray-900">{user.id}</dd>
          </div>
        </dl>
      </Card>

      <Card variant="bordered" padding="md">
        <h2 className="mb-4 text-xl font-semibold text-gray-800">
          {t("user_profile.decks.title")}
        </h2>
        {decks.length === 0 ? (
          <EmptyState title={t("user_profile.decks.noDecks")} />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <TR>
                  <TH scope="col">{t("user_profile.decks.deckName")}</TH>
                  <TH scope="col">{t("user_profile.decks.totalCards")}</TH>
                  <TH scope="col">{t("user_profile.decks.createdAt")}</TH>
                  <TH scope="col" className="text-right">
                    {t("user_profile.decks.actions")}
                  </TH>
                </TR>
              </THead>
              <TBody>
                {decks.map((deck) => (
                  <TR key={deck.id} className="hover:bg-gray-50">
                    <TD className="whitespace-nowrap">
                      <div className="font-medium text-gray-900">{deck.name}</div>
                      <div className="text-gray-500">#{deck.id}</div>
                    </TD>
                    <TD className="whitespace-nowrap">{deck.cardCount ?? 0}</TD>
                    <TD className="whitespace-nowrap">{formatDate(deck.createdAt, locale)}</TD>
                    <TD className="text-right whitespace-nowrap">
                      <Link
                        to="/decks/$deckId"
                        params={{ deckId: String(deck.id) }}
                        className="text-sm font-medium text-primary-500 hover:underline"
                      >
                        {t("user_profile.decks.view")}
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
