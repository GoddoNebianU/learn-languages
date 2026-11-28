import { Fragment } from "react";
import { Delete, Trash2 } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { Card } from "@goddonebianu/design-system/card";
import { cn } from "@goddonebianu/design-system/cn";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Input } from "@goddonebianu/design-system/input";
import { Text } from "@goddonebianu/design-system/text";

/** 一组可点击加入音序的唱名按钮；compact 渲染为小号（如高低八度组） */
export interface NoteGroup {
  label?: string;
  notes: string[];
  compact?: boolean;
}

export interface NotePreset {
  label: string;
  notes: string[];
}

interface NoteSequenceCardProps {
  groups: NoteGroup[];
  presets: NotePreset[];
  seq: string[];
  labels: {
    solfege: string;
    presets: string;
    backspace: string;
    clear: string;
    noNotes: string;
  };
  onAdd: (note: string) => void;
  onRemoveLast: () => void;
  onClear: () => void;
  onLoadPreset: (notes: string[]) => void;
}

/**
 * 音序构建卡片——竖笛/哨笛页共用：唱名按钮组 + 序列只读输入 +
 * 退格/清空 + 预设。全部组都无 label 时合并为单行按钮流（竖笛页形态），
 * 有 label 时每组一块（哨笛页按八度分组形态）。
 */
export function NoteSequenceCard({
  groups,
  presets,
  seq,
  labels,
  onAdd,
  onRemoveLast,
  onClear,
  onLoadPreset,
}: NoteSequenceCardProps) {
  const hasLabeledGroup = groups.some((group) => group.label !== undefined);

  const renderNoteButton = (note: string, compact: boolean) => (
    <Button
      key={note}
      size="sm"
      variant="secondary"
      className={cn(compact && "text-xs")}
      onClick={() => onAdd(note)}
    >
      {note}
    </Button>
  );

  return (
    <Card padding="md">
      <div className="flex flex-col gap-3">
        <Text as="label" size="sm" weight="medium" tone="muted">
          {labels.solfege}
        </Text>

        {hasLabeledGroup ? (
          groups.map((group, gi) => (
            <div key={group.label ?? gi} className="flex flex-col gap-1.5">
              {group.label ? (
                <Text size="xs" tone="muted">
                  {group.label}
                </Text>
              ) : null}
              <div className="flex flex-wrap gap-1.5">
                {group.notes.map((note) =>
                  renderNoteButton(note, group.compact === true),
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {groups.map((group, gi) => (
              <Fragment key={gi}>
                {group.notes.map((note) =>
                  renderNoteButton(note, group.compact === true),
                )}
              </Fragment>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <Input
            readOnly
            value={seq.join(" ")}
            placeholder={labels.noNotes}
            className="min-h-[2.5rem] flex-1"
          />
          <IconButton
            icon={<Delete className="h-4 w-4" />}
            tone="muted"
            onClick={onRemoveLast}
            disabled={seq.length === 0}
            title={labels.backspace}
          />
          <IconButton
            icon={<Trash2 className="h-4 w-4" />}
            tone="danger"
            onClick={onClear}
            disabled={seq.length === 0}
            title={labels.clear}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {labels.presets}:
          </span>
          {presets.map((preset) => (
            <Button
              key={preset.label}
              size="sm"
              variant="outline"
              onClick={() => onLoadPreset(preset.notes)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}
