import { Outlet, createRoute } from "@tanstack/react-router";

import { authLayoutRoute } from "@/routes/_auth";
import { UserProfilePage } from "@/features/profile/components/user-profile-page";
import { FollowersPage } from "@/features/profile/components/followers-page";
import { FollowingPage } from "@/features/profile/components/following-page";

const userProfileBaseRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "users/$username",
  component: UserProfileLayout,
});

function UserProfileLayout() {
  return <Outlet />;
}

const userProfileIndexRoute = createRoute({
  getParentRoute: () => userProfileBaseRoute,
  path: "/",
  component: UserProfileIndexPage,
});

function UserProfileIndexPage() {
  const { username } = userProfileIndexRoute.useParams();
  return <UserProfilePage username={username} />;
}

const userFollowersRoute = createRoute({
  getParentRoute: () => userProfileBaseRoute,
  path: "followers",
  component: UserFollowersPage,
});

function UserFollowersPage() {
  const { username } = userFollowersRoute.useParams();
  return <FollowersPage username={username} />;
}

const userFollowingRoute = createRoute({
  getParentRoute: () => userProfileBaseRoute,
  path: "following",
  component: UserFollowingPage,
});

function UserFollowingPage() {
  const { username } = userFollowingRoute.useParams();
  return <FollowingPage username={username} />;
}

export const userProfileRoute = userProfileBaseRoute.addChildren([
  userProfileIndexRoute,
  userFollowersRoute,
  userFollowingRoute,
]);
