import { expect, test } from "@playwright/test";
import { analyticsEventParams, capturedAnalyticsEvents } from "@/tests/e2e/fixtures";

const KAKAOTALK_USER_AGENT = "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410520";

test("utm 꼬리표로 들어오면 GA page_view에는 꼬리표를 담고, 주소창에서는 꼬리표만 지운다", async ({ page }) => {
  await page.goto("/?utm_source=share&utm_medium=social&sort=views");

  await expect.poll(() => analyticsEventParams(page, "page_view")).toHaveLength(1);
  const [pageView] = await analyticsEventParams(page, "page_view");
  expect(pageView.page_location).toContain("utm_source=share");

  await expect.poll(() => new URL(page.url()).search).toBe("?sort=views");
});

test("공지 띠가 보이는 공개 화면에서는 page_view가 notice_banner_viewed보다 먼저 기록된다", async ({ page }) => {
  await page.goto("/report");
  await expect(page.getByRole("complementary", { name: "새 공지" })).toBeVisible();
  await expect.poll(() => analyticsEventParams(page, "notice_banner_viewed")).toHaveLength(1);

  const eventNames = (await capturedAnalyticsEvents(page)).map((event) => event.name);
  const pageViewIndex = eventNames.indexOf("page_view");
  const bannerViewIndex = eventNames.indexOf("notice_banner_viewed");
  expect(pageViewIndex).toBeGreaterThanOrEqual(0);
  expect(bannerViewIndex).toBeGreaterThan(pageViewIndex);
});

test("관리자 로그인 화면에서는 page_view와 공지 띠 이벤트를 보내지 않는다", async ({ page }) => {
  await page.goto("/admin/login");
  await expect(page.getByRole("button", { name: "로그인" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "새 공지" })).toBeVisible();

  expect(await analyticsEventParams(page, "page_view")).toEqual([]);
  expect(await analyticsEventParams(page, "notice_banner_viewed")).toEqual([]);
});

test.describe("카카오톡 앱 안 브라우저", () => {
  test.use({ userAgent: KAKAOTALK_USER_AGENT });

  test("앱 이름을 page_view와 커스텀 이벤트 파라미터에 직접 붙인다", async ({ page }) => {
    await page.goto("/report");
    await expect.poll(() => analyticsEventParams(page, "page_view")).toHaveLength(1);
    await expect.poll(() => analyticsEventParams(page, "notice_banner_viewed")).toHaveLength(1);

    const [pageView] = await analyticsEventParams(page, "page_view");
    const [bannerView] = await analyticsEventParams(page, "notice_banner_viewed");
    expect(pageView.in_app_browser).toBe("kakaotalk");
    expect(bannerView.in_app_browser).toBe("kakaotalk");
  });
});
