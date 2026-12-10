"use client";

import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { iconProps } from "@/components/ui/icon";
import { setPlaceHomeFeaturedAction } from "@/features/places/admin/actions";

// 누르는 영역 44×44px. 바탕은 hover 때만 깔아 목록에서 별만 보이게 한다. 초점 테두리는 globals.css의 :focus-visible이 그린다.
const homeFeaturedStarClassName = "inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-opacity hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

const UNEXPECTED_ERROR = "홈 노출을 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.";

/**
 * 관리자 "홈 노출" 별(2026-12-10 사용자 결정, 2026-12-11 글자 버튼에서 별 아이콘으로 바꿈). 북마크처럼 누르면 켜지고 다시 누르면 꺼진다.
 * 아이콘만 있으므로 이름(aria-label)을 붙이고, 켜짐은 aria-pressed로 알린다. 이름은 상태와 상관없이 같게 둔다:
 * 이름까지 "켜기·끄기"로 바꾸면 aria-pressed와 겹쳐 "끄기, 눌림"처럼 읽힌다(WAI-ARIA APG Button).
 * "즐겨찾기"·"저장"이라는 말은 방문자의 "저장한 장소"와 헷갈려 쓰지 않는다.
 * 4곳이 다 찼으면(canTurnOn이 false) 꺼진 곳의 버튼을 막는다. 켜진 곳은 언제든 끌 수 있다.
 * 바꾼 뒤에는 화면을 다시 불러와 "홈 노출 n/4"와 다른 버튼의 막힘이 함께 바뀌게 한다.
 */
export function HomeFeaturedToggle({ id, placeName, initialFeatured, canTurnOn, describedBy }: {
  id: string;
  placeName: string;
  initialFeatured: boolean;
  canTurnOn: boolean;
  /** 옆에 보이는 도움말의 id(수정 화면). 화면 읽기 프로그램이 별의 뜻을 함께 읽는다. */
  describedBy?: string;
}) {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(initialFeatured);
  const [featured, setOptimisticFeatured] = useOptimistic(confirmed, (_, next: boolean) => next);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const isBlocked = !featured && !canTurnOn;

  function handleClick() {
    const next = !featured;
    setError(null);
    startTransition(async () => {
      setOptimisticFeatured(next);
      try {
        const result = await setPlaceHomeFeaturedAction({ id, featured: next });
        if (result.error !== null) {
          setError(result.error);
          return;
        }
        setConfirmed(next);
        router.refresh();
      } catch {
        setError(UNEXPECTED_ERROR);
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        aria-pressed={featured}
        aria-label={`홈 노출, ${placeName}`}
        aria-describedby={describedBy}
        disabled={isPending || isBlocked}
        onClick={handleClick}
        className={homeFeaturedStarClassName}
      >
        <Star {...iconProps} className={featured ? "text-primary" : "text-content-subtle"} fill={featured ? "currentColor" : "none"} />
      </button>
      <p role="status" aria-live="polite" className={error === null ? "sr-only" : "max-w-48 text-right text-caption text-danger"}>
        {error ?? (isPending ? "홈 노출을 바꾸고 있습니다." : "")}
      </p>
    </div>
  );
}
