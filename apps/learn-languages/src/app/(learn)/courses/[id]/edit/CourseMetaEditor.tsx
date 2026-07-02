"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Button } from "@/design-system/button";
import { Input } from "@/design-system/input";
import { Textarea } from "@/design-system/textarea";
import { Select } from "@/design-system/select";
import { Card } from "@/design-system/card";
import { Field } from "@/design-system/field";
import { VStack, HStack } from "@/design-system/stack";
import { Badge } from "@/design-system/badge";
import { actionUpdateCourse } from "@/modules/course/course-action";
import type { ActionOutputCourse, ActionOutputChapter } from "@/modules/course/course-action-dto";

export function CourseMetaEditor({
  course,
  onSaved,
}: {
  course: ActionOutputCourse;
  onSaved: () => void;
}) {
  const t = useTranslations("courses.editor");
  const [title, setTitle] = useState(course.title);
  const [description, setDescription] = useState(course.description);
  const [language, setLanguage] = useState(course.language);
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE">(course.visibility);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!title.trim()) return;
    setSaving(true);
    const result = await actionUpdateCourse({
      courseId: course.id,
      title: title.trim(),
      description,
      language,
      visibility,
    });
    if (result.success) toast.success(t("courseSaved"));
    else toast.error(result.message);
    setSaving(false);
    onSaved();
  };

  return (
    <Card variant="bordered" padding="md">
      <VStack gap={3} align="stretch">
        <h2 className="text-lg font-bold text-gray-900">{t("courseSettings")}</h2>
        <Field label={t("titleField")} required>
          <Input variant="bordered" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label={t("descriptionField")}>
          <Textarea variant="bordered" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <HStack gap={2} align="end">
          <Field label={t("languageField")} className="flex-1">
            <Input variant="bordered" value={language} onChange={(e) => setLanguage(e.target.value)} />
          </Field>
          <Field label={t("visibility")} className="w-40">
            <Select variant="bordered" value={visibility} onChange={(e) => setVisibility(e.target.value as "PUBLIC" | "PRIVATE")}>
              <option value="PUBLIC">{t("public")}</option>
              <option value="PRIVATE">{t("private")}</option>
            </Select>
          </Field>
        </HStack>
        <HStack justify="between" align="center">
          <Badge variant="neutral">{t("courseIdLabel", { id: course.id })}</Badge>
          <Button variant="primary" onClick={handleSave} loading={saving}>{t("saveCourse")}</Button>
        </HStack>
      </VStack>
    </Card>
  );
}

export function ChapterTitleEditor({
  chapter,
  saving,
  onSave,
}: {
  chapter: ActionOutputChapter;
  saving: boolean;
  onSave: (title: string) => Promise<void>;
}) {
  const t = useTranslations("courses.editor");
  const [title, setTitle] = useState(chapter.title);

  return (
    <Card variant="bordered" padding="md">
      <VStack gap={3} align="stretch">
        <h2 className="text-lg font-bold text-gray-900">{t("editChapter")}</h2>
        <Field label={t("chapterTitle")} required>
          <Input variant="bordered" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <HStack justify="end">
          <Button variant="primary" disabled={!title.trim()} loading={saving} onClick={() => onSave(title.trim())}>
            {t("saveChapter")}
          </Button>
        </HStack>
      </VStack>
    </Card>
  );
}
