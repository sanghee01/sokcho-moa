import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { analyticsEventParams, loginAsAdmin } from "@/tests/e2e/fixtures";

// 홈 위쪽 관리자 배너(2026-12-09). 데이터는 supabase/seed.sql의 배너 샘플이다:
// 1번은 모바일·PC 이미지 + 바깥 주소, 2번은 모바일 이미지만 + 사이트 안 경로, 3번은 비공개.
const FESTIVAL_BANNER = /\[샘플\] 속초 겨울 바다 축제/;
const PLACES_BANNER = "[샘플] 가볼만한 곳이 생겼어요";
const HIDDEN_BANNER = "[샘플] 아직 공개하지 않은 배너";
const EXTERNAL_BANNER_URL = "https://example.org/sokcho-moa-demo/winter-sea-festival";

function bannerRegion(page: Page) {
  return page.getByRole("region", { name: "홈 배너" });
}

/** 브라우저가 <picture>에서 실제로 고른 이미지 주소. */
async function shownImageSource(page: Page, altText: RegExp | string) {
  const image = bannerRegion(page).getByRole("img", { name: altText, exact: typeof altText === "string" });
  await expect(image).toHaveJSProperty("complete", true);
  return image.evaluate((element) => (element as HTMLImageElement).currentSrc);
}

function solidImage(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: { r: 11, g: 107, b: 136 } } }).png().toBuffer();
}

test("홈 배너는 1024px 미만에서 모바일 이미지, 이상에서 PC 이미지를 보이고 PC 이미지가 없으면 모바일 이미지를 쓴다", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하는 test는 desktop에서만 실행");

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(bannerRegion(page)).toBeVisible();
  expect(await shownImageSource(page, FESTIVAL_BANNER)).toContain("/sample-banners/festival-mobile.svg");

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  expect(await shownImageSource(page, FESTIVAL_BANNER)).toContain("/sample-banners/festival-desktop.svg");
  // 뒤쪽 장의 이미지는 넘겨서 보일 때 받는다(loading="lazy").
  const placesSlide = bannerRegion(page).getByRole("link", { name: PLACES_BANNER });
  await placesSlide.scrollIntoViewIfNeeded();
  expect(await shownImageSource(page, PLACES_BANNER)).toContain("/sample-banners/places-mobile.svg");

  // 공개한 배너만 보인다.
  await expect(bannerRegion(page).getByRole("img", { name: HIDDEN_BANNER })).toHaveCount(0);
});

test("바깥 주소 배너는 새 탭으로, 사이트 안 경로 배너는 같은 탭으로 열고 누르면 GA로 센다", async ({ page, context }) => {
  // 바깥 사이트는 우리가 통제하지 않으므로 가짜 응답을 준다.
  await context.route("https://example.org/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>바깥 사이트</title>" }));
  await page.goto("/");

  const festivalLink = bannerRegion(page).getByRole("link", { name: FESTIVAL_BANNER });
  await expect(festivalLink).toHaveAttribute("href", EXTERNAL_BANNER_URL);
  await expect(festivalLink).toHaveAttribute("target", "_blank");
  await expect(festivalLink).toHaveAttribute("rel", /noopener/);

  const placesLink = bannerRegion(page).getByRole("link", { name: PLACES_BANNER });
  await expect(placesLink).toHaveAttribute("href", "/places");
  await expect(placesLink).not.toHaveAttribute("target", "_blank");

  const popupPromise = page.waitForEvent("popup");
  await festivalLink.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(EXTERNAL_BANNER_URL);
  // 배너 클릭률로 배너 자리를 유지할지 정한다(2026-12-09).
  await expect.poll(() => analyticsEventParams(page, "select_promotion")).toContainEqual(
    // 다른 E2E가 잠시 배너를 더할 수 있어 몇 번째 장인지는 형식만 본다.
    expect.objectContaining({ promotion_name: expect.stringMatching(FESTIVAL_BANNER), creative_slot: expect.stringMatching(/^home_top_\d+$/) }),
  );
});

test("관리자가 배너를 올려 공개하면 방문자 홈에 바로 보이고, 지우면 사라진다", async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "DB 상태를 바꾸는 test는 desktop에서만 실행");
  const title = `[E2E] 배너 ${Date.now()}`;

  await loginAsAdmin(page);
  await page.goto("/admin?tab=banners");
  await expect(page.getByRole("link", { name: new RegExp(HIDDEN_BANNER.replace(/[[\]]/g, "\\$&")) })).toContainText("비공개");
  await page.getByRole("link", { name: "배너 추가" }).click();
  await expect(page).toHaveURL("/admin/banners/new");

  const mobileField = page.getByRole("group", { name: /모바일 이미지/ });
  // 비율이 다른 이미지도 받고, 자르지 않고 가운데에 둔다는 것과 꽉 채우는 크기를 알려 준다(2026-12-09 사용자 결정).
  await mobileField.getByLabel("모바일 이미지 파일").setInputFiles({ name: "square.png", mimeType: "image/png", buffer: await solidImage(512, 512) });
  await mobileField.getByRole("button", { name: "이미지 업로드" }).click();
  await expect(mobileField.getByText(/업로드 완료.*1080×540/)).toBeVisible();

  await mobileField.getByLabel("모바일 이미지 파일").setInputFiles({ name: "mobile.png", mimeType: "image/png", buffer: await solidImage(1080, 540) });
  await mobileField.getByRole("button", { name: "이미지 업로드" }).click();
  await expect(mobileField.getByText(/업로드 완료/).first()).toBeVisible();

  await page.getByLabel("배너 설명").fill(title);
  await page.getByLabel("누르면 갈 주소").fill("/notices");
  await page.getByLabel("홈에 공개").check();
  await page.getByRole("button", { name: "배너 저장" }).click();
  // 저장하면 배너 목록으로 돌아와 공개 상태를 바로 본다(2026-12-09 사용자 결정).
  await expect(page).toHaveURL(/\/admin\?tab=banners&result=banner-saved/);
  const savedBanner = page.getByRole("link", { name: new RegExp(title.replace(/[[\]]/g, "\\$&")) });
  await expect(savedBanner).toContainText("공개");

  try {
    // 로그인하지 않은 방문자의 요청으로 정적 홈이 저장 직후 다시 만들어졌는지 본다.
    expect(await (await request.get("/")).text()).toContain(title);
  } finally {
    await savedBanner.click();
    await page.getByRole("button", { name: "배너 삭제" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "배너 삭제" }).click();
    await expect(page).toHaveURL(/\/admin\?tab=banners&result=banner-deleted/);
  }
  expect(await (await request.get("/")).text()).not.toContain(title);
});
