import { expect, test } from "@playwright/test";
import { analyticsEventParams, SAMPLE_BLOG_POST, SAMPLE_EVENT_PATH, SAMPLE_EVENT_SLUG, SAMPLE_PLACE } from "@/tests/e2e/fixtures";

// 블로그(2026-12-09). 글은 저장소 마크다운이고, E2E는 로컬 주소 빌드에서만 읽는 확인용 글(SAMPLE_BLOG_POST)을 쓴다.

test("주요 메뉴의 블로그에서 글을 열면 제목·첫 화면 요약·자주 묻는 질문이 보인다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "블로그", exact: true }).click();
  await expect(page).toHaveURL("/blog");
  await expect(page.getByRole("navigation", { name: "주요 메뉴" }).locator('a[aria-current="page"]')).toHaveText("블로그");

  await page.getByRole("main").getByRole("link", { name: new RegExp(SAMPLE_BLOG_POST.title) }).click();
  await expect(page).toHaveURL(SAMPLE_BLOG_POST.path);
  await expect(page.getByRole("heading", { level: 1, name: SAMPLE_BLOG_POST.title })).toBeVisible();
  await expect(page.getByRole("region", { name: "한눈에 보기" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "자주 묻는 질문" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "비가 오면 어디로 가나요?" })).toBeVisible();
  // 공개되지 않은 행사로 가는 링크는 404로 보내지 않고 글자로만 남긴다.
  await expect(page.getByRole("main").getByText("내려간 행사")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "내려간 행사" })).toHaveCount(0);
});

// 글이 행사·장소 상세로 이어 주는지 GA select_content(content_source = blog_post)로 센다(2026-12-09 데이터 분석 요청).
test("글 본문의 장소·행사 링크를 누르면 blog_post 출처로 select_content를 보낸다", async ({ page }) => {
  await page.goto(SAMPLE_BLOG_POST.path);
  await page.getByRole("main").getByRole("link", { name: SAMPLE_PLACE.name, exact: true }).click();
  await expect(page).toHaveURL(SAMPLE_PLACE.path);
  await expect.poll(() => analyticsEventParams(page, "select_content")).toContainEqual(
    expect.objectContaining({ content_type: "place", content_id: SAMPLE_PLACE.slug, content_source: "blog_post", place_category: SAMPLE_PLACE.category }),
  );

  await page.goBack();
  await expect(page).toHaveURL(SAMPLE_BLOG_POST.path);
  await page.getByRole("main").getByRole("link", { name: "바다 가족 축제", exact: true }).click();
  await expect(page).toHaveURL(SAMPLE_EVENT_PATH);
  await expect.poll(() => analyticsEventParams(page, "select_content")).toContainEqual(
    expect.objectContaining({ content_type: "event", content_id: SAMPLE_EVENT_SLUG, content_source: "blog_post", event_category: "festival" }),
  );
});

test("글 페이지는 정식 주소와 BlogPosting 구조화 데이터를 담고, 없는 글 주소는 404다", async ({ page }) => {
  const response = await page.goto(SAMPLE_BLOG_POST.path);
  expect(response?.status()).toBe(200);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${SAMPLE_BLOG_POST.path}$`));
  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(jsonLd.some((text) => text.includes("\"BlogPosting\""))).toBe(true);

  const missing = await page.goto("/blog/no-such-post");
  expect(missing?.status()).toBe(404);
});
