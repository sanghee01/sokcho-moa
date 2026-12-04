import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyClarityPathMode,
  buildClarityLoaderScript,
  ensureClarityQueue,
  getClarityLandingType,
  getClarityPathMode,
  pauseClarityBeforeSearch,
  setClarityTag,
  shouldCollectClarity,
} from "@/lib/analytics/clarity";
import { trackAnalyticsAttributes, trackAnalyticsEvent } from "@/lib/analytics/events";
import { INTERNAL_TRAFFIC_STORAGE_KEY } from "@/lib/analytics/internal-traffic";
import { getClarityProjectId } from "@/lib/env";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** 불러오기 스크립트를 가짜 window·document에서 실행하고, 붙인 script 주소를 돌려준다. */
function runLoader({ pathname, storedFlag = null }: { pathname: string; storedFlag?: string | null }) {
  const inserted: Array<{ src: string; async: number }> = [];
  const fakeWindow: Record<string, unknown> = {
    location: { pathname },
    localStorage: { getItem: (key: string) => (key === INTERNAL_TRAFFIC_STORAGE_KEY ? storedFlag : null) },
  };
  const fakeDocument = {
    createElement: () => ({ src: "", async: 0 }),
    getElementsByTagName: () => [{ parentNode: { insertBefore: (node: { src: string; async: number }) => inserted.push(node) } }],
  };
  new Function("window", "document", buildClarityLoaderScript("abc123xyz"))(fakeWindow, fakeDocument);
  return { inserted, clarity: fakeWindow.clarity };
}

describe("Clarity 켜기 조건", () => {
  it("운영 배포에서 ID가 있을 때만 켠다", () => {
    expect(shouldCollectClarity("production", "abc123xyz")).toBe(true);
    expect(shouldCollectClarity("production", null)).toBe(false);
    expect(shouldCollectClarity("preview", "abc123xyz")).toBe(false);
    expect(shouldCollectClarity(undefined, "abc123xyz")).toBe(false);
  });

  it("프로젝트 ID는 비어 있으면 null, 영문 소문자·숫자가 아니면 오류다", () => {
    vi.stubEnv("NEXT_PUBLIC_CLARITY_PROJECT_ID", "");
    expect(getClarityProjectId()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_CLARITY_PROJECT_ID", " abc123xyz ");
    expect(getClarityProjectId()).toBe("abc123xyz");
    vi.stubEnv("NEXT_PUBLIC_CLARITY_PROJECT_ID", "abc\");alert(1);//");
    expect(() => getClarityProjectId()).toThrow(/NEXT_PUBLIC_CLARITY_PROJECT_ID/);
  });
});

describe("Clarity 불러오기 스크립트", () => {
  it("공개 화면에서 시작하면 공식 태그 주소를 비동기로 붙인다", () => {
    const { inserted, clarity } = runLoader({ pathname: "/events/demo" });
    expect(inserted).toEqual([{ src: "https://www.clarity.ms/tag/abc123xyz", async: 1 }]);
    expect(typeof clarity).toBe("function");
  });

  it("운영자 기기는 불러오지 않는다", () => {
    expect(runLoader({ pathname: "/", storedFlag: "1" }).inserted).toEqual([]);
  });

  it("관리자·로그인·검색 화면에서 시작하면 불러오지 않는다", () => {
    for (const pathname of ["/admin", "/admin/login", "/auth/callback", "/search"]) {
      expect(runLoader({ pathname }).inserted).toEqual([]);
    }
    // 앞부분만 같은 다른 주소는 녹화한다.
    expect(runLoader({ pathname: "/administrator" }).inserted).toHaveLength(1);
  });
});

describe("Clarity 화면 구분", () => {
  it("첫 화면 종류를 몇 가지 값으로 묶는다", () => {
    expect(getClarityLandingType("/")).toBe("home");
    expect(getClarityLandingType("/topics/performance")).toBe("event_list");
    expect(getClarityLandingType("/months/2026-11")).toBe("event_list");
    expect(getClarityLandingType("/events/demo-sea-family-festival")).toBe("event_detail");
    expect(getClarityLandingType("/places")).toBe("place_list");
    expect(getClarityLandingType("/places/category/water")).toBe("place_list");
    expect(getClarityLandingType("/places/seorak-waterpia")).toBe("place_detail");
    expect(getClarityLandingType("/map")).toBe("map");
    expect(getClarityLandingType("/notices/1")).toBe("notice");
    expect(getClarityLandingType("/privacy")).toBe("other");
  });

  it("관리자는 끄고, 검색은 멈추고, 나머지는 녹화한다", () => {
    expect(getClarityPathMode("/admin/events")).toBe("stop");
    expect(getClarityPathMode("/auth")).toBe("stop");
    expect(getClarityPathMode("/search")).toBe("pause");
    expect(getClarityPathMode("/events/demo")).toBe("record");
  });
});

describe("Clarity 명령", () => {
  it("스크립트보다 먼저 쌓은 명령은 대기열에 남는다", () => {
    const fakeWindow: Partial<Window> = {};
    vi.stubGlobal("window", fakeWindow);
    ensureClarityQueue();
    setClarityTag("landing_type", "event_detail");
    applyClarityPathMode("pause");
    applyClarityPathMode("record");
    pauseClarityBeforeSearch();
    expect(fakeWindow.clarity?.q).toEqual([
      ["set", "landing_type", "event_detail"],
      ["pause"],
      ["resume"],
      ["pause"],
    ]);
  });

  it("Clarity를 켜지 않은 환경에서는 아무것도 하지 않는다", () => {
    const fakeWindow: Partial<Window> = {};
    vi.stubGlobal("window", fakeWindow);
    expect(() => {
      setClarityTag("in_app_browser", "kakaotalk");
      pauseClarityBeforeSearch();
      applyClarityPathMode("stop");
    }).not.toThrow();
    expect(fakeWindow.clarity).toBeUndefined();
  });
});

describe("GA 이벤트 중 녹화를 고르는 데 쓰는 것만 Clarity 이벤트로도 보낸다", () => {
  function stubWindowWithClarity() {
    const clarity = vi.fn();
    vi.stubGlobal("window", { gtag: vi.fn(), clarity });
    return clarity;
  }

  it("계획 행동 클릭은 이름만 Clarity로 보낸다(파라미터는 보내지 않음)", () => {
    const clarity = stubWindowWithClarity();
    trackAnalyticsAttributes("source_link_clicked", { event_slug: "demo", event_category: "festival", link_position: "action_bar", source_type: "primary" });
    trackAnalyticsEvent("share", { method: "link_copy", content_type: "event", item_id: "demo" });
    expect(clarity.mock.calls).toEqual([["event", "source_link_clicked"], ["event", "share"]]);
  });

  it("목록·관련 행사 선택은 어디서 골랐는지 이름에 붙인다", () => {
    const clarity = stubWindowWithClarity();
    trackAnalyticsAttributes("select_content", { content_type: "event", content_id: "demo", content_source: "related_events", event_category: "festival" });
    expect(clarity.mock.calls).toEqual([["event", "select_content_related_events"]]);
  });

  it("저장을 누른 세션, 로그인 요구에서 떠난 세션, 가입한 세션을 고르게 계정 이벤트 셋을 보낸다", () => {
    const clarity = stubWindowWithClarity();
    trackAnalyticsEvent("login_required", { content_type: "place" });
    trackAnalyticsEvent("sign_up", { method: "kakao" });
    trackAnalyticsEvent("content_saved", { content_type: "event" });
    // 해제와 로그인은 GA 숫자로 충분해 보내지 않는다.
    trackAnalyticsEvent("content_unsaved", { content_type: "event" });
    trackAnalyticsEvent("login", { method: "google" });
    expect(clarity.mock.calls).toEqual([["event", "login_required"], ["event", "sign_up"], ["event", "content_saved"]]);
  });

  it("화면 조회·검색처럼 녹화 필터에 쓰지 않는 이벤트는 보내지 않는다", () => {
    const clarity = stubWindowWithClarity();
    trackAnalyticsEvent("site_search_viewed", { query_length: 3, event_count: 1, place_count: 0 });
    trackAnalyticsEvent("event_detail_viewed", { event_slug: "demo", event_category: "festival", event_audiences: "all", application_available: false });
    expect(clarity).not.toHaveBeenCalled();
  });
});
