"use client";

import { useMemo, useSyncExternalStore } from "react";

const REFRESH_INTERVAL_MS = 60_000;

function subscribe(onChange: () => void) {
  const intervalId = window.setInterval(onChange, REFRESH_INTERVAL_MS);
  return () => window.clearInterval(intervalId);
}

/** 1분 단위로 자른 현재 시각. 같은 분 안에서는 같은 값을 돌려줘야 useSyncExternalStore가 다시 그리지 않는다. */
function currentMinute() {
  return Math.floor(Date.now() / REFRESH_INTERVAL_MS) * REFRESH_INTERVAL_MS;
}

/**
 * 시간에 따라 바뀌는 표시(진행 중·오후 5시 종료·신청 마감·운영 안내 기한 등)를 방문자의 현재 시각으로 계산하기 위한 시각.
 * hydration 중에는 서버가 정적 생성한 시각(renderedAt)을 써서 서버 HTML과 맞추고,
 * 마운트 직후 실제 현재 시각으로 갱신한 다음 1분마다 다시 계산한다(2026-12-08 SSG + CSR 시각 보정).
 */
export function useCurrentTime(renderedAt: string) {
  const timestamp = useSyncExternalStore(subscribe, currentMinute, () => new Date(renderedAt).getTime());
  // 같은 시각이면 같은 Date를 돌려준다. 호출마다 새 객체를 만들면 useMemo·effect 의존성이 매 렌더 바뀌어
  // 지도 마커를 끝없이 지웠다 다시 그렸다(2026-12-08).
  return useMemo(() => new Date(timestamp), [timestamp]);
}
