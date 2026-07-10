"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Globe, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/design-system/input";
import { Badge } from "@/design-system/badge";
import { Card } from "@/design-system/card";
import { VStack, HStack } from "@/design-system/stack";
import { Skeleton } from "@/design-system/skeleton";
import { IconButton } from "@/design-system/icon-button";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  actionGetPublicCourses,
  actionSearchPublicCourses,
} from "@/modules/course/course-read-action";
import { actionGetEnrolledCourses } from "@/modules/course/course-enrollment-action";
import type { ActionOutputPublicCourse } from "@/modules/course/course-action-dto";

type TabKey = "explore" | "enrolled";

interface CoursesClientProps {
  initialPublicCourses: ActionOutputPublicCourse[];
  isLoggedIn: boolean;
}

type CardCourse = {
  id: string;
  title: string;
  description: string;
  language: string;
  learnerLanguage: string;
  chapterCount: number;
};

function toCardCourse(c: ActionOutputPublicCourse): CardCourse {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    language: c.language,
    learnerLanguage: c.learnerLanguage,
    chapterCount: c.chapterCount,
  };
}

function CourseCard({ course }: { course: CardCourse }) {
  const t = useTranslations("courses");
  const router = useRouter();

  return (
    <Card
      variant="bordered"
      padding="md"
      clickable
      onClick={() => router.push(`/courses/${course.id}`)}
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
        {course.description || t("noDescription")}
      </p>

      <HStack gap={2} wrap>
        {course.language && <Badge variant="info">{course.language}</Badge>}
        <Badge variant="neutral">{t("chaptersCount", { count: course.chapterCount })}</Badge>
      </HStack>
    </Card>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
        active ? "bg-primary-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      {children}
    </button>
  );
}

function CourseGrid({ courses }: { courses: CardCourse[] }) {
  const t = useTranslations("courses");
  if (courses.length === 0) {
    return (
      <div className="py-8 text-center text-gray-400">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
          <BookOpen size={24} className="text-gray-400" />
        </div>
        <p className="text-sm">{t("noCoursesFound")}</p>
      </div>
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

export function CoursesClient({ initialPublicCourses, isLoggedIn }: CoursesClientProps) {
  const t = useTranslations("courses");
  const [tab, setTab] = useState<TabKey>("explore");
  const [publicCourses, setPublicCourses] =
    useState<ActionOutputPublicCourse[]>(initialPublicCourses);
  const [enrolledCourses, setEnrolledCourses] = useState<ActionOutputPublicCourse[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);

  const loadEnrolled = async () => {
    setLoading(true);
    const result = await actionGetEnrolledCourses();
    if (result.success && result.data) setEnrolledCourses(result.data);
    setLoading(false);
  };

  const handleTabChange = (next: TabKey) => {
    setTab(next);
    if (next === "enrolled" && enrolledCourses.length === 0) loadEnrolled();
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      const result = await actionGetPublicCourses();
      if (result.success && result.data) setPublicCourses(result.data);
      return;
    }
    setLoading(true);
    const result = await actionSearchPublicCourses(searchQuery.trim());
    if (result.success && result.data) setPublicCourses(result.data);
    setLoading(false);
  };

  const displayed = useMemo<CardCourse[]>(() => {
    if (tab === "explore") return publicCourses.map(toCardCourse);
    return enrolledCourses.map(toCardCourse);
  }, [tab, publicCourses, enrolledCourses]);

  return (
    <VStack gap={4} align="stretch">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <HStack gap={2} align="center">
        <TabButton active={tab === "explore"} onClick={() => handleTabChange("explore")}>
          {t("tabExplore")}
        </TabButton>
        {isLoggedIn && (
          <TabButton active={tab === "enrolled"} onClick={() => handleTabChange("enrolled")}>
            {t("tabEnrolled")}
          </TabButton>
        )}
      </HStack>

      {tab === "explore" && (
        <HStack align="center" gap={2}>
          <Input
            variant="bordered"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder={t("searchPlaceholder")}
            leftIcon={<Search size={18} />}
            containerClassName="flex-1"
          />
          <IconButton className="rounded-full" onClick={handleSearch} title={t("search")}>
            <Search size={18} />
          </IconButton>
        </HStack>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} variant="bordered" padding="md" className="flex flex-col gap-3">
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
