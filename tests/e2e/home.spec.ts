import { expect, test } from "@playwright/test";
import { analyticsEventParams } from "@/tests/e2e/fixtures";

// 2026-12-09 홈 개편: 홈(/)은 사이트 요약 화면(배너 → 이번 주 속초 행사 → 요즘 속초 가볼만한 곳)이고 행사 목록은 /events다.
// 고르기 규칙(7일·14일, 홈 노출·대체 장소)은 unit test(home-events·home-featured-places)가 보고, 여기서는 화면·주소·GA로 이어지는지만 본다.
// 행사 구역 제목은 seed 날짜에 따라 "이번 주 속초 행사" 또는 "다가오는 속초 행사"라 끝말로 찾는다.
const EVENTS_REGION_NAME = /^(이번 주|다가오는) 속초 행사$/;
const PLACES_REGION_NAME = "요즘 속초 가볼만한 곳";

test("홈은 이번 주 행사와 가볼만한 곳을 보여 주고, 전체 보기는 행사 목록·가볼만한 곳 목록으로 간다", async ({ page, isMobile }) => {
  await page.goto("/");

  const weekly = page.getByRole("region", { name: EVENTS_REGION_NAME });
  await expect(weekly.getByRole("article")).toHaveCount(4);
  await expect(weekly.getByRole("link", { name: "속초 행사 일정 전체 보기" })).toHaveAttribute("href", "/events");

  const places = page.getByRole("region", { name: PLACES_REGION_NAME });
  // 관리자가 "홈 노출"을 켠 곳은 사진이 없어도 운영 중이면 싣는다(2026-12-10 사용자 결정). seed는 사진 없는 2곳을 켜 둔다.
  const placeLinks = places.getByRole("listitem").getByRole("link");
  await expect(placeLinks).toHaveCount(4);
  await expect(placeLinks.first()).toHaveAttribute("href", /^\/places\/[^/]+$/);
  await expect(places.getByRole("link", { name: "속초 가볼만한 곳 전체 보기" })).toHaveAttribute("href", "/places");

  // 지도는 홈에 두지 않는다. 행사 탭은 /events로 간다.
  // 모바일 하단 탭은 맨 앞 "홈"이 켜지고, 넓은 화면의 헤더 메뉴(홈 메뉴 없음)는 켜진 메뉴가 없다(2026-12-11 사용자 결정).
  const mainNavigation = page.getByRole("navigation", { name: "주요 메뉴" });
  if (isMobile) await expect(mainNavigation.locator('a[aria-current="page"]')).toHaveText("홈");
  else await expect(mainNavigation.locator('a[aria-current="page"]')).toHaveCount(0);
  await expect(mainNavigation.getByRole("link", { name: "행사", exact: true })).toHaveAttribute("href", "/events");
});

test("홈의 카드와 전체 보기는 어느 구역에서 눌렸는지 GA로 구분한다", async ({ page }) => {
  await page.goto("/");

  const weekly = page.getByRole("region", { name: EVENTS_REGION_NAME });
  await weekly.getByRole("link", { name: "속초 행사 일정 전체 보기" }).click();
  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByRole("region", { name: "행사 목록" }).getByRole("article").first()).toBeVisible();
  await expect.poll(() => analyticsEventParams(page, "home_view_all_clicked")).toEqual([{ home_section: "weekly_events" }]);

  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
  await weekly.getByRole("article").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/events\/[^/]+$/);
  await expect.poll(() => analyticsEventParams(page, "select_content")).toContainEqual(
    expect.objectContaining({ content_type: "event", content_source: "home_weekly_events" }),
  );

  await page.goBack();
  const places = page.getByRole("region", { name: PLACES_REGION_NAME });
  await places.getByRole("listitem").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/places\/[^/]+$/);
  await expect.poll(() => analyticsEventParams(page, "select_content")).toContainEqual(
    expect.objectContaining({ content_type: "place", content_source: "home_featured_places" }),
  );
});

test("360×740 홈 첫 화면에 배너, 행사 구역 제목, 행사 카드 포스터가 보인다", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  // 새 공지 띠는 공개 후 14일만 뜨고 닫으면 다시 뜨지 않는다. 평소 첫 화면을 재려고 닫은 뒤 확인한다(responsive-layout과 같은 기준).
  const noticeClose = page.getByRole("button", { name: "공지 닫기" });
  if (await noticeClose.isVisible()) await noticeClose.click();

  await expect(page.getByRole("region", { name: "홈 배너" })).toBeInViewport();
  const events = page.getByRole("region", { name: EVENTS_REGION_NAME });
  await expect(events.getByRole("heading", { level: 2 })).toBeInViewport();
  await expect(events.getByRole("article").first().getByRole("img").first()).toBeInViewport();
});

test("JS를 실행하지 않아도 홈 HTML에 두 구역의 카드가 푸터보다 먼저 온다", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const footerIndex = html.indexOf("<footer");
  for (const id of ["home-events-title", "home-featured-places-title"]) {
    const sectionIndex = html.indexOf(`aria-labelledby="${id}"`);
    expect(sectionIndex, id).toBeGreaterThan(-1);
    expect(sectionIndex, id).toBeLessThan(footerIndex);
  }
  expect(html).toContain('href="/events/');
});

// 홈에 목록 조건을 붙여 공유한 링크가 깨지지 않게 같은 쿼리의 /events로 영구 이동한다.
test("예전 홈 목록 주소는 같은 조건의 /events로 308 이동한다", async ({ page, request }) => {
  const response = await request.get("/?status=closed&sort=views", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toMatch(/\/events\?status=closed&sort=views$/);

  await page.goto("/?status=closed");
  await expect(page).toHaveURL(/\/events\?status=closed$/);
  await expect(page.getByRole("navigation", { name: "행사 상태" }).getByRole("link", { name: "마감", exact: true })).toHaveAttribute("aria-current", "page");
});

// 모바일 하단 탭 클릭은 어느 탭을 눌렀는지 GA로 센다(2026-12-11). 홈 탭을 맨 앞에 둔 뒤 실제로 누르는지 본다.
test("모바일 하단 탭을 누르면 누른 탭을 GA로 보낸다", async ({ page, isMobile }) => {
  test.skip(!isMobile, "하단 탭은 md 미만에서만 보인다");
  await page.goto("/");
  const bottomNavigation = page.locator("[data-bottom-nav]");

  await bottomNavigation.getByRole("link", { name: "행사", exact: true }).click();
  await expect(page).toHaveURL(/\/events$/);
  await bottomNavigation.getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect.poll(() => analyticsEventParams(page, "bottom_nav_clicked")).toEqual([
    { nav_tab: "events" },
    { nav_tab: "home" },
  ]);
});
