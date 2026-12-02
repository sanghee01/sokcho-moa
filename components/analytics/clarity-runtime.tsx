"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { detectInAppBrowser } from "@/lib/analytics/acquisition";
import {
  applyClarityPathMode,
  ensureClarityQueue,
  getClarityLandingType,
  getClarityPathMode,
  setClarityTag,
} from "@/lib/analytics/clarity";

/**
 * Clarity 녹화를 화면에 맞춘다(lib/analytics/clarity.ts). 운영 배포에서 Clarity를 켤 때만 app/layout.tsx가 그린다.
 * - 첫 화면 종류와 앱 안 브라우저를 custom tag로 붙인다. 식별자(identify)는 쓰지 않는다.
 * - 관리자 화면으로 가면 녹화를 끄고, 검색 화면에서는 멈췄다가 떠나면 잇는다.
 */
export function ClarityRuntime() {
  const pathname = usePathname();
  const hasTaggedLanding = useRef(false);

  useEffect(() => {
    ensureClarityQueue();
    if (!hasTaggedLanding.current) {
      hasTaggedLanding.current = true;
      setClarityTag("landing_type", getClarityLandingType(pathname));
      const inAppBrowser = detectInAppBrowser(navigator.userAgent);
      if (inAppBrowser !== null) setClarityTag("in_app_browser", inAppBrowser);
    }
    applyClarityPathMode(getClarityPathMode(pathname));
  }, [pathname]);

  return null;
}
