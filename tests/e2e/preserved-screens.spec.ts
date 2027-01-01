import { expect, test, type Page } from "@playwright/test";
import { routeFakeNaverMaps } from "@/tests/e2e/naver-maps-stub";

// 화면별 전역 모양(하단 탭·푸터·공지 띠·헤더 검색창)이 화면을 이동한 뒤에도 원래대로 복원되고,
// 검색 화면에 다시 들어올 때 입력창이 초기화되는지 지킨다(2026-12-08 cacheComponents 제거 뒤 유효한 범위만 유지).

function primaryMenuLink(page: Page, name: string) {
  return page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name, exact: true });
}

test.describe("숨겨 둔 화면의 전역 모양", () => {
  // 행사 상세는 하단 탭 대신 행동 바를 보인다. 상세를 떠난 뒤에도 그 규칙이 남아 목록에서 하단 탭이 사라졌다(2026-11-24 리뷰).
  test("행사 상세에서 목록으로 돌아오면 하단 탭이 다시 보인다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "하단 탭은 md 미만에서만 보인다");
    await page.goto("/events");
    const bottomNavigation = page.locator("[data-bottom-nav]");
    await expect(bottomNavigation).toBeVisible();

    await page.getByRole("region", { name: "행사 목록" }).getByRole("article").first().getByRole("link").first().click();
    await expect(page).toHaveURL(/\/events\//);
    await expect(bottomNavigation).toBeHidden();
    await page.getByRole("link", { name: "행사 목록", exact: true }).first().click();

    await expect(page).toHaveURL(/\/events$/);
    await expect(bottomNavigation).toBeVisible();
    await expect(primaryMenuLink(page, "지도")).toBeInViewport();
  });

  // 지도는 화면을 꽉 채우려고 공통 푸터와 공지 띠를 숨긴다. 지도를 떠난 뒤에도 숨긴 채 남았다(2026-11-24 리뷰).
  test("지도에서 다른 화면으로 가면 푸터와 공지 띠가 다시 보인다", async ({ page }) => {
    await routeFakeNaverMaps(page);
    await page.goto("/map");
    await expect(page.getByRole("contentinfo")).toBeHidden();

    // 지도에서 나가는 링크는 헤더 로고를 쓴다. 가짜 지도(naver-maps-stub.ts)는 마커를 지도 상자 밖까지 늘어놓아 모바일 화면이 살짝 축소되고,
    // 그때 하단 탭 대신 body가 누름을 받는다(실제 지도는 넘친 부분을 숨긴다). event-map.spec.ts도 같은 링크로 지도를 떠난다.
    await page.getByRole("banner").getByRole("link", { name: "속초모아" }).click();

    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(page.getByRole("complementary", { name: "새 공지" })).toBeVisible();
  });

  // 검색 화면은 화면 안 검색창과 겹치지 않게 넓은 화면의 헤더 검색창을 숨긴다. 검색 결과에서 상세로 가도 숨긴 채 남았다(2026-11-24 리뷰).
  test("검색 결과에서 상세로 가면 헤더 검색창이 다시 보이고, 검색으로 돌아오면 다시 숨는다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "헤더 검색창은 lg 이상에서만 보인다");
    const headerSearch = page.locator("[data-header-search]");
    await page.goto("/search?q=%EB%B0%94%EB%8B%A4%EB%B9%9B");
    await expect(headerSearch).toBeHidden();

    await page.getByRole("main").getByRole("link", { name: /바다빛 가족 문화축제/ }).click();
    await expect(page).toHaveURL(/\/events\//);
    await expect(headerSearch).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/search\?q=/);
    await expect(headerSearch).toBeHidden();
  });
});

test.describe("다시 들어올 때의 초기화", () => {
  test("헤더 돋보기로 검색에 다시 들어오면 입력창이 비어 있고 커서가 들어가 있다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "돋보기 링크는 lg 미만에서만 보인다");
    await page.goto("/places");
    const searchLink = page.getByRole("banner").getByRole("link", { name: "검색" });
    const field = page.getByRole("main").getByRole("textbox", { name: "행사, 장소 검색" });

    await searchLink.click();
    await expect(field).toBeFocused();
    await field.fill("적다 만 검색어");
    // 입력하는 동안에는 하단 탭을 숨기므로(globals.css의 data-hide-bottom-nav) 키보드를 닫은 뒤 탭을 누른다.
    await field.blur();

    await primaryMenuLink(page, "가볼만한 곳").click();
    await expect(page).toHaveURL(/\/places$/);
    await searchLink.click();

    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
  });
});
