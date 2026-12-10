"use client";

import { Bookmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { getStatusToggleClassName } from "@/components/admin/status-toggle-styles";
import { iconProps } from "@/components/ui/icon";
import { setPlaceHomeFeaturedAction } from "@/features/places/admin/actions";

const UNEXPECTED_ERROR = "홈 노출을 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.";

/**
 * 관리자 "홈 노출" 버튼(2026-12-10 사용자 결정). 북마크처럼 누르면 켜지고 다시 누르면 꺼진다.
 * "즐겨찾기"·"저장"이라는 말은 방문자의 "저장한 장소"와 헷갈려 쓰지 않는다.
 * 4곳이 다 찼으면(canTurnOn이 false) 꺼진 곳의 버튼을 막는다. 켜진 곳은 언제든 끌 수 있다.
 * 바꾼 뒤에는 화면을 다시 불러와 "홈 노출 n/4"와 다른 버튼의 막힘이 함께 바뀌게 한다.
 */
export function HomeFeaturedToggle({ id, placeName, initialFeatured, canTurnOn }: {
  id: string;
  placeName: string;
  initialFeatured: boolean;
  canTurnOn: boolean;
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
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={featured}
        aria-label={`${placeName} 홈 노출`}
        disabled={isPending || isBlocked}
        onClick={handleClick}
        className={getStatusToggleClassName(featured ? "success" : "neutral")}
      >
        <Bookmark {...iconProps} size={16} fill={featured ? "currentColor" : "none"} />
        홈 노출
      </button>
      <p role="status" aria-live="polite" className={error === null ? "sr-only" : "text-caption text-danger"}>
        {error ?? (isPending ? "홈 노출을 바꾸고 있습니다." : "")}
      </p>
    </div>
  );
}
