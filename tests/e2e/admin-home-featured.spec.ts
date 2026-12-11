import { expect, test, type Page } from "@playwright/test";
import { loginAsAdmin } from "@/tests/e2e/fixtures";

// 관리자 장소 목록의 "홈 노출"(2026-12-10 사용자 결정). 최대 4곳이고, 켠 곳이 홈 "요즘 속초 가볼만한 곳"에 먼저 실린다.
// seed(migration)는 레이저어택·다이나믹메이즈·척산온천장·과자의성 4곳을 켜 둔다.
// 2026-12-11: 글자 버튼을 별 아이콘으로 바꾸고 "홈 노출만 보기" 칩을 더했다. 같은 4곳을 보므로 한 test 안에서 차례로 확인한다.
const FEATURED_PLACE = "레이저어택 속초점";
const OTHER_PLACE = "6.25 전쟁체험전시관";

function homeFeaturedButton(page: Page, placeName: string) {
  return page.getByRole("button", { name: `홈 노출, ${placeName}`, exact: true });
}

async function setHomeFeatured(page: Page, placeName: string, featured: boolean) {
  const button = homeFeaturedButton(page, placeName);
  if ((await button.getAttribute("aria-pressed")) === String(featured)) return;
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", String(featured));
  await expect(button).toBeEnabled();
}

test("홈 노출은 4곳까지 켜지고, 하나를 끄면 다른 곳을 켤 수 있으며 홈에 바로 반영된다", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "DB를 바꾸는 흐름은 한 프로젝트에서만 실행한다");

  await loginAsAdmin(page);
  await page.goto("/admin?tab=places");
  try {
    // "홈 노출" 칩을 고르면 켠 곳만 남고, 고른 보기가 주소에 남는다.
    const viewFilters = page.getByRole("navigation", { name: "장소 보기" });
    await viewFilters.getByRole("link", { name: /^홈 노출/ }).click();
    await expect(page).toHaveURL(/[?&]filter=home-featured/);
    await expect(page.getByRole("button", { name: /^홈 노출, /, pressed: true })).toHaveCount(4);
    await expect(page.getByRole("button", { name: /^홈 노출, /, pressed: false })).toHaveCount(0);
    await viewFilters.getByRole("link", { name: /^전체/ }).click();
    await expect(page).not.toHaveURL(/filter=/);

    // 4곳이 차 있으면 꺼진 곳은 켤 수 없고, 하나를 끄라고 안내한다.
    await expect(page.getByText("홈 노출 4/4")).toBeVisible();
    await expect(page.getByText("4곳이 다 찼습니다. 다른 곳을 켜려면 먼저 하나를 끄세요.")).toBeVisible();
    await expect(homeFeaturedButton(page, OTHER_PLACE)).toBeDisabled();

    await setHomeFeatured(page, FEATURED_PLACE, false);
    await expect(page.getByText("홈 노출 3/4")).toBeVisible();
    await setHomeFeatured(page, OTHER_PLACE, true);
    await expect(page.getByText("홈 노출 4/4")).toBeVisible();

    // 저장하면 홈을 다시 만든다. 켠 곳은 홈에 보이고, 끈 곳(사진 없음)은 빠진다.
    await page.goto("/");
    const places = page.getByRole("region", { name: "요즘 속초 가볼만한 곳" });
    await expect(places.getByRole("link", { name: new RegExp(OTHER_PLACE) })).toBeVisible();
    await expect(places.getByRole("link", { name: new RegExp(FEATURED_PLACE) })).toHaveCount(0);
  } finally {
    // 다른 test가 seed 상태(4곳)를 기대하므로 되돌린다.
    await page.goto("/admin?tab=places");
    await setHomeFeatured(page, OTHER_PLACE, false);
    await setHomeFeatured(page, FEATURED_PLACE, true);
  }
});
