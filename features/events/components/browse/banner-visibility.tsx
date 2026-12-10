"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { shouldShowHomeBanner } from "@/features/events/model/browse-url";

function SearchBannerVisibility({ pathname, children }: { pathname: string; children: ReactNode }) {
  const searchParams = useSearchParams();
  if (!shouldShowHomeBanner(pathname, searchParams.get("q"))) return null;
  return children;
}

/**
 * 행사 목록(/events)에서만 위쪽 배너(관리자 홈 배너)를 보여 주고, 토픽 페이지(/topics/*)와 검색 조건(?q=)에서는 숨긴다(2026-12-08).
 * 토픽 경로는 Suspense 밖에서 먼저 걸러 첫 HTML에도 배너가 들어가지 않게 한다.
 */
export function BannerVisibility({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (!shouldShowHomeBanner(pathname)) return null;
  return (
    <Suspense fallback={children}>
      <SearchBannerVisibility pathname={pathname}>{children}</SearchBannerVisibility>
    </Suspense>
  );
}
