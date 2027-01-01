import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "@/tests/e2e/fixtures";

const PLACE_NAME = "[E2E] 행사 주변 명소 갱신 확인";
const PLACE_SLUG = "e2e-event-nearby-cache";

test("관리자가 장소를 저장하고 삭제하면 방문자의 행사 상세에 바로 반영된다", async ({ page, browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "DB 상태를 바꾸는 test는 desktop에서만 실행");

  const visitor = await browser.newPage();
  const nearby = visitor.getByRole("region", { name: "행사장 주변 가볼만한 곳" });
  const addedPlace = nearby.getByRole("link", { name: /행사 주변 명소 갱신 확인/ });
  try {
    await visitor.goto("/events/demo-mountain-exhibition");
    await expect(nearby).toBeVisible();
    await expect(addedPlace).toHaveCount(0);

    await loginAsAdmin(page);
    await page.goto("/admin/places/new");
    await page.getByLabel("장소명").fill(PLACE_NAME);
    await page.getByLabel("슬러그").fill(PLACE_SLUG);
    await page.getByLabel("카테고리").fill("전시관");
    await page.getByLabel("주소", { exact: true }).fill("강원특별자치도 속초시 미시령로");
    await page.getByLabel("위도").fill("38.2052");
    await page.getByLabel("경도").fill("128.5178");
    await page.getByLabel("가볼만한 곳 분류").selectOption("exhibition");
    await page.getByLabel("공개 장소로 표시").check();
    await page.getByRole("button", { name: "장소 저장" }).click();
    await expect(page).toHaveURL(/place-saved/);

    await visitor.reload();
    await expect(addedPlace).toHaveAttribute("href", `/places/${PLACE_SLUG}`);
  } finally {
    try {
      await page.goto("/admin?tab=places");
      const editLink = page.getByRole("link", { name: /행사 주변 명소 갱신 확인/ });
      if (await editLink.isVisible()) {
        await editLink.click();
        await page.getByRole("button", { name: "장소 삭제" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "장소 삭제" }).click();
        await expect(page).toHaveURL(/place-deleted/);
        await visitor.reload();
        await expect(addedPlace).toHaveCount(0);
      }
    } finally {
      await visitor.close();
    }
  }
});
