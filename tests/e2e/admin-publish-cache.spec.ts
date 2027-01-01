import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { E2E_PUBLISH_CACHE_EVENT, loginAsAdmin } from "@/tests/e2e/fixtures";

const DETAIL_PATH = `/events/${E2E_PUBLISH_CACHE_EVENT.slug}`;

function eventRow(page: Page) {
  return page.getByRole("row").filter({ hasText: E2E_PUBLISH_CACHE_EVENT.title });
}

function statusTrigger(page: Page) {
  const escaped = E2E_PUBLISH_CACHE_EVENT.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return eventRow(page).getByRole("button", { name: new RegExp(`^${escaped} 상태 변경, 현재 `) });
}

async function setReviewStatus(page: Page, optionName: RegExp, expectedText: string) {
  const trigger = statusTrigger(page);
  // 드롭다운 라벨은 저장 전에 낙관적으로 바뀐다. 글자만 보면 서버 액션(캐시 무효화)이 끝나기 전에 통과한다.
  const saved = page.waitForResponse((response) =>
    response.request().method() === "POST" && response.request().headers()["next-action"] !== undefined);
  await trigger.click();
  await page.getByRole("listbox").getByRole("option", { name: optionName }).click();
  await saved;
  await expect(trigger).toHaveAttribute("aria-busy", "false");
  await expect(trigger).toContainText(expectedText);
}

/** 로그인하지 않은 방문자의 요청으로 행사 목록과 상세를 읽는다. 관리자 브라우저의 화면 캐시와 섞이지 않게 한다. */
async function readPublicScreens(request: APIRequestContext) {
  // 행사 목록은 2026-12-09 홈 개편 때 홈(/)에서 /events로 옮겼다.
  const home = await request.get("/events");
  const detail = await request.get(DETAIL_PATH);
  return { homeHtml: await home.text(), detailStatus: detail.status(), detailHtml: await detail.text() };
}

// 2026-11-24 운영: cacheComponents 전환 뒤 공개한 행사가 홈 목록에 없고 상세는 404였다.
// 2026-12-08 SSG + 온디맨드 갱신 전환 뒤 공개·비공개 직후 방문자 홈·상세에 즉시 반영되는지 확인한다.
test("관리자가 공개·비공개하면 방문자의 행사 목록과 상세에 바로 반영된다", async ({ page, request }, testInfo) => {
  // 같은 DB 행을 바꾸므로 한 브라우저 설정에서만 실행한다.
  test.skip(testInfo.project.name !== "desktop-chromium", "DB 상태를 바꾸는 test는 desktop에서만 실행");

  // 공개 전 화면을 먼저 열어, 공개 전 결과가 캐시에 남은 상태를 만든다.
  const before = await readPublicScreens(request);
  expect(before.homeHtml).not.toContain(E2E_PUBLISH_CACHE_EVENT.title);
  expect(before.detailStatus).toBe(404);

  await loginAsAdmin(page);
  await page.goto("/admin?tab=events");
  await expect(statusTrigger(page)).toContainText("검수 대기");

  try {
    await setReviewStatus(page, /^공개$/, "공개");
    const published = await readPublicScreens(request);
    expect(published.homeHtml).toContain(E2E_PUBLISH_CACHE_EVENT.title);
    expect(published.detailStatus).toBe(200);
    expect(published.detailHtml).not.toContain("nearby-places-title");
    expect(published.detailHtml).not.toContain("주변 명소 지도에서 보기");

    await setReviewStatus(page, /^검수 대기/, "검수 대기");
    const hidden = await readPublicScreens(request);
    expect(hidden.homeHtml).not.toContain(E2E_PUBLISH_CACHE_EVENT.title);
    expect(hidden.detailStatus).toBe(404);
  } finally {
    // 중간에 실패해도 다음 실행을 위해 검수 대기로 되돌린다.
    const trigger = statusTrigger(page);
    if (!(await trigger.textContent())?.includes("검수 대기")) {
      await setReviewStatus(page, /^검수 대기/, "검수 대기");
    }
  }
});
