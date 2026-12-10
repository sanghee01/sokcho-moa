import { expect, test } from "@playwright/test";
import { analyticsEventParams } from "@/tests/e2e/fixtures";

// 2026-12-09 홈 개편: 홈(/)은 사이트 요약 화면(배너 → 이번 주 속초 행사 → 요즘 많이 찾는 가볼만한 곳)이고 행사 목록은 /events다.
// 고르기 규칙(이번 주·대체 장소)은 unit test(home-events·home-featured-places)가 보고, 여기서는 화면·주소·GA로 이어지는지만 본다.

test("홈은 이번 주 행사와 가볼만한 곳을 보여 주고, 전체 보기는 행사 목록·가볼만한 곳 목록으로 간다", async ({ page }) => {
  await page.goto("/");

  const weekly = page.getByRole("region", { name: "이번 주 속초 행사" });
  await expect(weekly.getByRole("article")).toHaveCount(4);
  await expect(weekly.getByRole("link", { name: "속초 행사 일정 전체 보기" })).toHaveAttribute("href", "/events");

  const places = page.getByRole("region", { name: "요즘 많이 찾는 가볼만한 곳" });
  // 운영자가 고른 4곳은 사진이 없어도 운영 중이면 그대로 싣는다(2026-12-10 사용자 결정).
  const placeLinks = places.getByRole("listitem").getByRole("link");
  await expect(placeLinks).toHaveCount(4);
  await expect(placeLinks.first()).toHaveAttribute("href", /^\/places\/[^/]+$/);
  await expect(places.getByRole("link", { name: "속초 가볼만한 곳 전체 보기" })).toHaveAttribute("href", "/places");

  // 지도는 홈에 두지 않는다. 홈에서는 주요 메뉴의 어느 탭도 현재 위치로 표시하지 않고, 행사 탭은 /events로 간다.
  const mainNavigation = page.getByRole("navigation", { name: "주요 메뉴" });
  await expect(mainNavigation.locator('a[aria-current="page"]')).toHaveCount(0);
  await expect(mainNavigation.getByRole("link", { name: "행사", exact: true })).toHaveAttribute("href", "/events");
});

test("홈의 카드와 전체 보기는 어느 구역에서 눌렸는지 GA로 구분한다", async ({ page }) => {
  await page.goto("/");

  const weekly = page.getByRole("region", { name: "이번 주 속초 행사" });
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
  const places = page.getByRole("region", { name: "요즘 많이 찾는 가볼만한 곳" });
  await places.getByRole("listitem").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/places\/[^/]+$/);
  await expect.poll(() => analyticsEventParams(page, "select_content")).toContainEqual(
    expect.objectContaining({ content_type: "place", content_source: "home_featured_places" }),
  );
});

test("JS를 실행하지 않아도 홈 HTML에 두 구역의 카드가 푸터보다 먼저 온다", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const footerIndex = html.indexOf("<footer");
  for (const id of ["home-weekly-events-title", "home-featured-places-title"]) {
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
