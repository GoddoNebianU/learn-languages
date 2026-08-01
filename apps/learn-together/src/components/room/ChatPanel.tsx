"use client";

/**
 * Chat tab — realtime message list + composer.
 *
 * Messages come from the store (populated by useRoomSync's ~3s sync loop).
 * Sending calls the sendMessage action; on success the message is optimally
 * appended to the store for instant local echo (the next sync's cursor is the
 * new message id, so the server copy is not re-delivered). Content is capped
 * at MESSAGE_MAX_LEN (Metis#8 — anti-abuse) with an inline counter and a
 * defensive length guard before submit.
 */

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { ScrollArea } from "@goddonebianu/design-system/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@goddonebianu/design-system/avatar";
import { Textarea } from "@goddonebianu/design-system/textarea";
import { Button } from "@goddonebianu/design-system/button";
import { MESSAGE_MAX_LEN } from "@/config/app";
import { sendMessage } from "@/modules/sync/sync-action";
import type { RepoChatMessageSummary } from "@/modules/sync/sync-repository-dto";
import { useRoomStore } from "./room-store";

interface ChatPanelProps {
  roomId: string;
  currentUserId: string;
}

function fallbackInitials(name: string): string {
  const trimmed = name.trim();
  return trimmed.charAt(0).toUpperCase() || "?";
}

export function ChatPanel({ roomId, currentUserId }: ChatPanelProps) {
  const t = useTranslations("room");
  const locale = useLocale();
  const messages = useRoomStore((s) => s.messages);
  const presence = useRoomStore((s) => s.presence);
  const appendMessage = useRoomStore((s) => s.appendMessage);

  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const timeFmt = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Auto-scroll to the newest message whenever the list grows.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function handleSend() {
    const trimmed = content.trim();
    if (trimmed.length === 0) {
      toast.error(t("chat.emptyContent"));
      return;
    }
    if (trimmed.length > MESSAGE_MAX_LEN) {
      toast.error(t("chat.tooLong", { max: MESSAGE_MAX_LEN }));
      return;
    }
    setSending(true);
    try {
      const result = await sendMessage({ roomId, content: trimmed });
      if (result.success && result.messageId) {
        const me = presence.find((p) => p.userId === currentUserId);
        const optimistic: RepoChatMessageSummary = {
          id: result.messageId,
          userId: currentUserId,
          content: trimmed,
          createdAt: new Date(),
          senderName: me?.name ?? "",
          senderUsername: me?.username ?? "",
          senderImage: me?.image ?? null,
        };
        appendMessage(optimistic);
        setContent("");
      } else {
        toast.error(t("chat.sendFailed"));
      }
    } catch {
      toast.error(t("chat.sendFailed"));
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter inserts a newline.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSend();
    }
  }

  const remaining = MESSAGE_MAX_LEN - content.length;
  const nearLimit = remaining <= Math.floor(MESSAGE_MAX_LEN * 0.1);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-3 p-4">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("chat.empty")}</p>
          ) : (
            messages.map((m) => {
              const isSelf = m.userId === currentUserId;
              return (
                <div key={m.id} className={`flex gap-3 ${isSelf ? "flex-row-reverse" : ""}`}>
                  <Avatar className="h-8 w-8">
                    {m.senderImage ? <AvatarImage src={m.senderImage} alt={m.senderName} /> : null}
                    <AvatarFallback className="text-xs">
                      {fallbackInitials(m.senderName || m.senderUsername)}
                    </AvatarFallback>
                  </Avatar>
                  <div
                    className={`flex max-w-[75%] flex-col gap-0.5 ${
                      isSelf ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-medium text-foreground">
                        {isSelf ? "" : m.senderName || m.senderUsername}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {timeFmt.format(m.createdAt)}
                      </span>
                    </div>
                    <div
                      className={`rounded-lg px-3 py-2 text-sm break-words whitespace-pre-wrap ${
                        isSelf ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <div className="border-t border-border-secondary p-3">
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("chat.placeholder")}
              maxLength={MESSAGE_MAX_LEN}
              rows={2}
              className="resize-none"
              aria-label={t("chat.placeholder")}
            />
          </div>
          <Button
            onClick={() => void handleSend()}
            loading={sending}
            disabled={content.trim().length === 0}
            leftIcon={<Send className="h-4 w-4" />}
          >
            <span className="sr-only sm:not-sr-only">{t("chat.send")}</span>
          </Button>
        </div>
        <div
          className={`mt-1 text-right text-xs ${
            nearLimit ? "text-warning-600" : "text-muted-foreground"
          }`}
        >
          {remaining}
        </div>
      </div>
    </div>
  );
}
