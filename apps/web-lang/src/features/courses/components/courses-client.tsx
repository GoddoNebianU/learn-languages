import { useNavigate } from "@tanstack/react-router";
import { BookOpen, Flame, Globe, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { toast } from "sonner";

import { Badge } from "@goddonebianu/design-system/badge";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Skeleton } from "@goddonebianu/design-system/skeleton";
import { HStack, VStack } from "@goddonebianu/design-system/stack";

import { PageHeader } from "@goddonebianu/design-system/page-header";
import { callAction } from "@/lib/api";
import { parseActionData } from "@/lib/action-data";
import { publicCourseListSchema, streakSchema, type PublicCourse } from "@/features/courses/types";

interface Streak {
  currentStreak: number;
  longestStreak: number;
}

type TabKey = "explore" | "enrolled";

function CourseCard({ course }: { course: PublicCourse }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Card
      variant="bordered"
      padding="md"
      clickable
      onClick={() => navigate({ to: "/courses/$id", params: { id: course.id } })}
      className="flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-500">
          <BookOpen size={20} />
        </div>
        <Globe size={16} className="text-gray-400" />
      </div>

      <h3 className="line-clamp-2 font-semibold text-gray-900">{course.title}</h3>

      <p className="line-clamp-3 flex-1 text-sm text-gray-500">
        {course.description || t("courses.noDescription")}
      </p>

      <HStack gap={2} wrap>
        {course.language && <Badge variant="info">{course.language}</Badge>}
        <Badge variant="neutral">
          {t("courses.chaptersCount", { count: course.chapterCount })}
        </Badge>
      </HStack>
    </Card>
  );
}

function CourseGrid({ courses }: { courses: PublicCourse[] }) {
  const { t } = useTranslation();
  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen size={24} className="text-gray-400" />}
        title={t("courses.noCoursesFound")}
      />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} />
      ))}
    </div>
  );
}

interface CoursesClientProps {
  isLoggedIn: boolean;
}

export function CoursesClient({ isLoggedIn }: CoursesClientProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TabKey>("explore");
  const [publicCourses, setPublicCourses] = useState<PublicCourse[]>([]);
  const [enrolledCourses, setEnrolledCourses] = useState<PublicCourse[]>([]);
  const [enrolledLoaded, setEnrolledLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState<Streak | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await callAction<unknown>("getPublicCourses");
        if (cancelled) return;
        const data = parseActionData(publicCourseListSchema, result);
        if (data) setPublicCourses(data);
        else toast.error(t("common.loadFailed"));
      } catch {
        if (!cancelled) toast.error(t("common.loadFailed"));
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await callAction<unknown>("getStreak");
        const data = parseActionData(streakSchema, result);
        if (!cancelled) setStreak(data);
      } catch {
        if (!cancelled) setStreak(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  const loadEnrolled = async () => {
    setLoading(true);
    try {
      const result = await callAction<unknown>("getEnrolledCourses");
      const data = parseActionData(publicCourseListSchema, result);
      if (data) {
        setEnrolledCourses(data);
        setEnrolledLoaded(true);
      } else {
        toast.error(t("common.loadFailed"));
      }
    } catch {
      toast.error(t("common.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (next: TabKey) => {
    setTab(next);
    if (next === "enrolled" && !enrolledLoaded) void loadEnrolled();
  };

  const handleSearch = async () => {
    setLoading(true);
    try {
      const result = await callAction<unknown>(
        searchQuery.trim() ? "searchPublicCourses" : "getPublicCourses",
        searchQuery.trim() ? { query: searchQuery.trim() } : {}
      );
      const data = parseActionData(publicCourseListSchema, result);
      if (data) setPublicCourses(data);
    } catch {
      toast.error(t("common.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const displayed = tab === "explore" ? publicCourses : enrolledCourses;

  return (
    <VStack gap={4} align="stretch">
      <PageHeader title={t("courses.title")} subtitle={t("courses.subtitle")} />

      <HStack gap={2} align="center">
        <Button
          variant={tab === "explore" ? "default" : "secondary"}
          size="sm"
          onClick={() => handleTabChange("explore")}
        >
          {t("courses.tabExplore")}
        </Button>
        {isLoggedIn && (
          <Button
            variant={tab === "enrolled" ? "default" : "secondary"}
            size="sm"
            onClick={() => handleTabChange("enrolled")}
          >
            {t("courses.tabEnrolled")}
          </Button>
        )}
        {streak && (
          <Badge variant="warning" className="ml-auto">
            <Flame size={14} />
            {t("user_profile.stats.currentStreak")}: {streak.currentStreak}
          </Badge>
        )}
      </HStack>

      {tab === "explore" && (
        <HStack align="center" gap={2}>
          <Input
            variant="bordered"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void handleSearch();
            }}
            placeholder={t("courses.searchPlaceholder")}
            leftIcon={<Search size={18} />}
            containerClassName="flex-1"
          />
          <IconButton
            className="rounded-full"
            onClick={() => void handleSearch()}
            title={t("courses.search")}
          >
            <Search size={18} />
          </IconButton>
        </HStack>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Card key={index} variant="bordered" padding="md" className="flex flex-col gap-3">
              <Skeleton variant="text" className="w-3/4" />
              <Skeleton variant="text" />
              <Skeleton variant="text" />
            </Card>
          ))}
        </div>
      ) : (
        <CourseGrid courses={displayed} />
      )}
    </VStack>
  );
}
