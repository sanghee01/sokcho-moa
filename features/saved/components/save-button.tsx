"use client";

import { Bookmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import { loginPath } from "@/features/auth/model/return-path";
import { hasSessionCookie } from "@/features/auth/model/session-cookie";
import { setSavedAction } from "@/features/saved/actions";
import { MY_PATH, SIGNED_OUT_SAVED_STATE, savedStateSchema, type SavedContentType } from "@/features/saved/model/saved-content";
import { trackAnalyticsEvent } from "@/lib/analytics/events";

const SAVED_STATE_PATH = "/api/my/saved";
// 저장·해제 안내를 보여 두는 시간. 읽고 "MY에서 보기"를 누를 만큼만 둔다.
const NOTICE_DURATION_MS = 5000;
const bubbleClassName = "absolute bottom-full left-0 z-10 mb-2 w-max max-w-64 rounded-badge bg-surface px-3 text-caption font-semibold shadow-floating";

/**
 * 로그인 쿠키가 있을 때만 내 상태를 받아 온다. 실패하면 null(지금 보이는 대로 둔다. 눌렀을 때 서버가 다시 확인한다).
 * 쿠키가 없으면 요청 없이 "로그인 안 함"을 돌려준다. 숨겨 두었던 상세가 로그아웃 뒤 다시 보일 때 앞사람의 책갈피를 비우려는 것이다(2026-12-04 리뷰).
 */
async function fetchSavedState() {
  if (!hasSessionCookie(document.cookie)) return SIGNED_OUT_SAVED_STATE;
  try {
    const response = await fetch(SAVED_STATE_PATH, { cache: "no-store" });
    if (!response.ok) return null;
    const parsed = savedStateSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * 상세 화면 하단 행동 바 맨 왼쪽의 저장 버튼(.ai/DESIGN.md SaveButton). 상세는 모두에게 같은 HTML로 캐시되므로 빈 책갈피로 먼저 그리고,
 * 화면이 뜬 뒤 내 상태를 받아 채운다. 로그인하지 않고 누르면 로그인 화면으로 가고, 로그인하면 returnPath(이 상세)로 돌아온다.
 * 돌아온 뒤 저장을 대신 눌러 주지는 않는다(2026-12-01 결정: 한 번 더 누르면 된다).
 */
export function SaveButton({ contentType, id, returnPath }: { contentType: SavedContentType; id: string; returnPath: string }) {
  const router = useRouter();
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // 방금 끝난 저장·해제. 책갈피가 채워지는 것만으로는 어디 모이는지 알 수 없고(모바일 상세에는 하단 탭이 없다),
  // 화면 읽기 프로그램은 눌린 상태가 바뀐 것을 읽어 주지 않을 수 있어 글로 알린다(2026-12-04 리뷰).
  const [notice, setNotice] = useState<"saved" | "unsaved" | null>(null);
  const [isPending, startTransition] = useTransition();
  // 내 상태를 기다리는 동안 눌렀는지. 눌렀으면 늦게 도착한 조회 결과(누르기 전 목록)로 방금 누른 결과를 덮지 않는다(2026-12-04 리뷰).
  const hasToggledRef = useRef(false);

  useEffect(() => {
    let isIgnored = false;
    // 숨겨 두었던 화면이 다시 보일 때도 이 effect가 다시 돈다. 그때는 새 조회 결과를 믿는다.
    hasToggledRef.current = false;
    void fetchSavedState().then((state) => {
      if (isIgnored || state === null) return;
      setIsSignedIn(state.isSignedIn);
      if (hasToggledRef.current) return;
      setIsSaved((contentType === "place" ? state.placeIds : state.eventIds).includes(id));
    });
    return () => {
      isIgnored = true;
    };
  }, [contentType, id]);

  useEffect(() => {
    if (notice === null) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function handleClick() {
    setErrorMessage(null);
    setNotice(null);
    // 로그인 쿠키가 있는데 내 상태를 아직 받지 못했으면(화면이 뜨자마자 누름) 로그인 화면으로 보내지 않고 서버에 맡긴다.
    if (!isSignedIn && !hasSessionCookie(document.cookie)) {
      trackAnalyticsEvent("login_required", { content_type: contentType });
      router.push(loginPath(returnPath));
      return;
    }
    hasToggledRef.current = true;
    const shouldSave = !isSaved;
    // 누르자마자 바꿔 보이고, 서버가 실패를 알리면 되돌린다.
    setIsSaved(shouldSave);
    startTransition(async () => {
      const result = await setSavedAction({ contentType, id, shouldSave });
      if (result.error !== null) {
        setIsSaved(!shouldSave);
        setErrorMessage(result.error);
        return;
      }
      if (result.isLoginRequired) {
        // 쿠키는 남았지만 세션이 끝난 경우다.
        setIsSaved(false);
        setIsSignedIn(false);
        trackAnalyticsEvent("login_required", { content_type: contentType });
        router.push(loginPath(returnPath));
        return;
      }
      setIsSignedIn(true);
      setIsSaved(result.isSaved);
      // 서버에 저장·해제가 끝난 것만 센다(실패해 되돌린 것은 세지 않는다).
      trackAnalyticsEvent(result.isSaved ? "content_saved" : "content_unsaved", { content_type: contentType });
      setNotice(result.isSaved ? "saved" : "unsaved");
    });
  }

  return (
    <div className="relative shrink-0">
      {/* 이름은 "저장"으로 두고 눌린 상태(aria-pressed)로 저장 여부를 알린다. 이름까지 바꾸면 화면 읽기 프로그램이 "저장됨, 눌림"처럼 두 번 말한다. */}
      <button
        type="button"
        aria-pressed={isSaved}
        aria-busy={isPending}
        onClick={handleClick}
        className={`flex size-11 flex-col items-center justify-center gap-1 rounded-control text-caption font-medium leading-none hover:bg-surface-subtle ${isSaved ? "text-primary-text" : "text-content-muted"}`}
      >
        <Bookmark {...iconProps} fill={isSaved ? "currentColor" : "none"} />
        저장
      </button>
      {errorMessage !== null && (
        <p role="alert" className={`${bubbleClassName} py-1 text-danger`}>
          {errorMessage}
        </p>
      )}
      {/* 공유하기의 완료 안내(components/ui/share-button.tsx)와 같은 방식이다: 알릴 때만 그린다. */}
      {notice === "saved" && (
        <p role="status" aria-live="polite" aria-atomic="true" className={`${bubbleClassName} flex items-center gap-2 text-content-strong`}>
          저장했어요
          <TransitionLink href={MY_PATH} showPendingIndicator={false} className="inline-flex min-h-11 items-center text-primary-text underline decoration-line-strong underline-offset-4">
            MY에서 보기
          </TransitionLink>
        </p>
      )}
      {notice === "unsaved" && <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">저장을 해제했어요</p>}
    </div>
  );
}
