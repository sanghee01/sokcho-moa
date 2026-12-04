"use client";

import { Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { getButtonClassName } from "@/components/ui/button-styles";
import { iconProps } from "@/components/ui/icon";
import { toShareUrl } from "@/lib/analytics/acquisition";
import { trackAnalyticsEvent, type AnalyticsEventParams } from "@/lib/analytics/events";

type ShareStatus = "idle" | "copied" | "error";
export type ShareContentType = AnalyticsEventParams["share"]["content_type"];

const feedbackByStatus: Record<Exclude<ShareStatus, "idle">, { message: string; tone: string }> = {
  copied: { message: "링크를 복사했어요.", tone: "text-primary-text" },
  error: { message: "복사 실패. 다시 눌러 주세요.", tone: "text-danger" },
};

function fallbackCopy(text: string) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  return copied;
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  if (!fallbackCopy(text)) throw new Error("copy failed");
}

/**
 * 상세의 공유 버튼(행사·가볼만한 곳 공통, 2026-11-29 events에서 옮김). 터치 기기는 공유 시트, 나머지는 링크 복사다.
 * path는 사이트 안 경로이고, 공유 꼬리표(utm)를 붙인 주소를 보낸다. itemId는 GA share 이벤트의 item_id(slug)다.
 * isCompactOnMobile이면 sm 미만에서 글자를 숨기고 아이콘만 보인다(이름은 화면 읽기 프로그램에 남음). 저장 버튼이 있는 하단 바는 늘 이렇게 둔다(2026-12-04).
 */
export function ShareButton({
  path,
  contentType,
  itemId,
  isCompactOnMobile = false,
}: {
  path: string;
  contentType: ShareContentType;
  itemId: string;
  isCompactOnMobile?: boolean;
}) {
  const [status, setStatus] = useState<ShareStatus>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timeoutId = window.setTimeout(() => setStatus("idle"), 3_000);
    return () => window.clearTimeout(timeoutId);
  }, [status]);

  async function handleShare() {
    setStatus("idle");
    const url = toShareUrl(path, window.location.origin);
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    const canShareNatively = isTouchDevice
      && typeof navigator.share === "function"
      && (typeof navigator.canShare !== "function" || navigator.canShare({ url }));

    if (canShareNatively) {
      try {
        await navigator.share({ url });
        // 공유 시트에서 실제로 공유했을 때만 집계한다(취소하면 AbortError로 아래 catch에 간다).
        trackAnalyticsEvent("share", { method: "native_share_sheet", content_type: contentType, item_id: itemId });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await copyText(url);
      trackAnalyticsEvent("share", { method: "link_copy", content_type: contentType, item_id: itemId });
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }

  const feedback = status === "idle" ? null : feedbackByStatus[status];

  return (
    // 상세의 하단 행동 바 안에 있으므로 복사 결과는 버튼 위에 띄운다(아래는 화면 밖이다).
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={handleShare}
        className={getButtonClassName({ variant: "secondary" })}
      >
        <Share2 {...iconProps} size={16} />
        <span className={isCompactOnMobile ? "sr-only sm:not-sr-only" : undefined}>공유하기</span>
      </button>
      {feedback !== null && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={`absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-badge bg-surface px-2 py-1 text-caption font-semibold shadow-floating ${feedback.tone}`}
        >
          {feedback.message}
        </div>
      )}
    </div>
  );
}
