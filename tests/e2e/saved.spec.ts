import { expect, test, type Page } from "@playwright/test";
import { analyticsEventParams, SAMPLE_EVENT_PATH, SAMPLE_EVENT_SLUG, SAMPLE_PLACE } from "@/tests/e2e/fixtures";
import { signInAsLocalVisitor } from "@/tests/e2e/local-visitor";

// 저장과 MY(2026-12-03). 상세 화면은 모두에게 같은 HTML이라 저장 버튼은 빈 책갈피로 먼저 그려지고, 로그인한 사람만 내 상태를 따로 받아 채운다.

function saveButton(page: Page) {
  return page.getByRole("button", { name: "저장", exact: true });
}

/** 저장·해제를 누르고 서버가 끝낼 때까지 기다린다. 버튼은 누르자마자 바뀌어 보이므로, 바로 다른 화면으로 가면 쓰기가 끝나기 전일 수 있다. */
async function toggleSaved(page: Page, expectedPressed: "true" | "false") {
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveAttribute("aria-pressed", expectedPressed);
  await expect(saveButton(page)).toHaveAttribute("aria-busy", "false");
}

/** 로그인한 사람의 상세 화면을 열고, 저장 버튼이 내 상태를 받을 때까지 기다린다. */
async function openDetailSignedIn(page: Page, path: string) {
  const savedState = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/my/saved");
  await page.goto(path);
  await savedState;
}

test("로그인하지 않고 저장을 누르면 로그인 화면으로 가고, 보던 화면을 기억한다", async ({ page }) => {
  let savedStateRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/my/saved") savedStateRequests += 1;
  });
  await page.goto(SAMPLE_PLACE.path);

  // hydration 전에는 눌러도 반응이 없으므로 주소가 바뀔 때까지 다시 누른다.
  await expect(async () => {
    await saveButton(page).click({ timeout: 1_000 });
    await expect(page).toHaveURL(/\/login\?next=/, { timeout: 1_000 });
  }).toPass();
  await expect(page.locator('input[name="next"]').first()).toHaveValue(SAMPLE_PLACE.path);
  // 로그인 요구에서 얼마나 떠나는지 GA로 센다.
  await expect.poll(() => analyticsEventParams(page, "login_required")).toContainEqual({ content_type: "place" });
  // 로그인하지 않은 방문(대부분)에는 내 상태 요청을 더하지 않는다. 위에서 버튼이 동작한 뒤라 hydration은 끝났다.
  expect(savedStateRequests).toBe(0);
});

for (const path of [SAMPLE_EVENT_PATH, SAMPLE_PLACE.path]) {
  test(`${path} 모바일에서 끝까지 내려도 저장 버튼이 화면 안에 있다`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "하단 행동 바가 화면 아래에 고정되는 모바일 폭에서만 본다");
    await page.goto(path);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(saveButton(page)).toBeInViewport();
  });
}

test("로그인하지 않고 MY를 열면 그 자리에 로그인 안내가 보이고, 로그인하면 MY로 돌아온다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "MY", exact: true }).click();

  await expect(page).toHaveURL(/\/my$/);
  await expect(page.getByRole("button", { name: "카카오 로그인" })).toBeVisible();
  await expect(page.locator('input[name="next"]').first()).toHaveValue("/my");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test.describe("로그인한 방문자", () => {
  test("행사와 장소를 저장하면 MY에 모이고, 해제하면 빠진다", async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "DB에 사용자와 저장 행을 만드는 test라 한 브라우저 설정에서만 실행한다");
    const visitor = await signInAsLocalVisitor(context, baseURL ?? "");
    try {
      await page.goto("/my");
      await expect(page.getByRole("heading", { level: 1, name: "저장 목록" })).toBeVisible();
      await expect(page.getByRole("link", { name: "행사 보러 가기" })).toBeVisible();

      await openDetailSignedIn(page, SAMPLE_EVENT_PATH);
      await expect(saveButton(page)).toHaveAttribute("aria-pressed", "false");
      await toggleSaved(page, "true");
      await expect.poll(() => analyticsEventParams(page, "content_saved")).toEqual([{ content_type: "event" }]);

      await openDetailSignedIn(page, SAMPLE_PLACE.path);
      await toggleSaved(page, "true");

      // 새로 열어도 저장된 채로 보인다(서버에 저장됐다).
      await openDetailSignedIn(page, SAMPLE_EVENT_PATH);
      await expect(saveButton(page)).toHaveAttribute("aria-pressed", "true");

      await page.goto("/my");
      const savedEvents = page.getByRole("region", { name: "저장한 행사" });
      const savedPlaces = page.getByRole("region", { name: "저장한 곳" });
      await expect(savedEvents.locator(`a[href="${SAMPLE_EVENT_PATH}"]`)).toBeVisible();
      await expect(savedPlaces.getByRole("link", { name: new RegExp(SAMPLE_PLACE.name) })).toBeVisible();

      // MY에서 다시 여는지 GA로 센다(content_source = saved_list).
      await savedEvents.locator(`a[href="${SAMPLE_EVENT_PATH}"]`).click();
      await expect(page).toHaveURL(SAMPLE_EVENT_PATH);
      await expect.poll(() => analyticsEventParams(page, "select_content")).toContainEqual(
        expect.objectContaining({ content_type: "event", content_id: SAMPLE_EVENT_SLUG, content_source: "saved_list" }),
      );

      // 해제하면 MY에서 빠지고, 남은 묶음만 보인다.
      await openDetailSignedIn(page, SAMPLE_EVENT_PATH);
      await expect(saveButton(page)).toHaveAttribute("aria-pressed", "true");
      await toggleSaved(page, "false");
      await expect.poll(() => analyticsEventParams(page, "content_unsaved")).toEqual([{ content_type: "event" }]);
      await page.goto("/my");
      await expect(savedPlaces.getByRole("link", { name: new RegExp(SAMPLE_PLACE.name) })).toBeVisible();
      await expect(page.locator(`main a[href="${SAMPLE_EVENT_PATH}"]`)).toHaveCount(0);

      // MY에서 바로 로그아웃할 수 있고, 다시 열면 로그인 안내가 보인다.
      await page.getByRole("button", { name: "로그아웃" }).click();
      await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
      await page.goto("/my");
      await expect(page.getByRole("button", { name: "카카오 로그인" })).toBeVisible();
    } finally {
      await visitor.cleanup();
    }
  });

  test("저장하면 MY로 가는 길을 알려 주고, 로그아웃한 뒤 그 상세로 돌아오면 책갈피가 비어 있다", async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "DB에 사용자와 저장 행을 만드는 test라 한 브라우저 설정에서만 실행한다");
    const visitor = await signInAsLocalVisitor(context, baseURL ?? "");
    try {
      await openDetailSignedIn(page, SAMPLE_PLACE.path);
      await toggleSaved(page, "true");
      // 모바일 상세에는 하단 탭이 없어, 저장한 것이 어디 모이는지 저장한 자리에서 알려 준다(2026-12-04 리뷰).
      await page.getByRole("status").getByRole("link", { name: "MY에서 보기" }).click();
      await expect(page).toHaveURL(/\/my$/);

      await page.getByRole("button", { name: "로그아웃" }).click();
      await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
      // 떠난 화면은 숨겨 두었다가 그대로 다시 보인다. 같은 탭을 이어 쓰는 사람에게 앞사람의 저장이 보이면 안 된다.
      await page.goBack();
      await page.goBack();
      await expect(page).toHaveURL(SAMPLE_PLACE.path);
      await expect(saveButton(page)).toHaveAttribute("aria-pressed", "false");
    } finally {
      await visitor.cleanup();
    }
  });

  test("화면이 뜨자마자 저장을 눌러도, 늦게 도착한 내 상태가 방금 누른 결과를 지우지 않는다", async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "DB에 사용자와 저장 행을 만드는 test라 한 브라우저 설정에서만 실행한다");
    const visitor = await signInAsLocalVisitor(context, baseURL ?? "");
    try {
      // 저장하기 전에 서버가 만든 내 상태 응답을 붙잡아 두었다가, 저장이 끝난 뒤에 브라우저로 보낸다.
      let releaseSavedState: (() => void) | undefined;
      const isSavedStateHeld = new Promise<void>((resolve) => {
        releaseSavedState = resolve;
      });
      await page.route("**/api/my/saved", async (route) => {
        const response = await route.fetch();
        await isSavedStateHeld;
        await route.fulfill({ response });
      });
      await page.goto(SAMPLE_PLACE.path);
      // hydration 전에는 눌러도 반응이 없으므로 눌릴 때까지 다시 누른다.
      await expect(async () => {
        if ((await saveButton(page).getAttribute("aria-pressed")) !== "true") await saveButton(page).click({ timeout: 1_000 });
        await expect(saveButton(page)).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
      }).toPass();
      await expect(saveButton(page)).toHaveAttribute("aria-busy", "false");

      const savedState = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/my/saved");
      releaseSavedState?.();
      await savedState;
      await expect(page.getByRole("status").getByRole("link", { name: "MY에서 보기" })).toBeVisible();
      await expect(saveButton(page)).toHaveAttribute("aria-pressed", "true");
    } finally {
      await visitor.cleanup();
    }
  });

  test("MY 맨 아래에서 확인 창을 거쳐 탈퇴하면 계정이 지워지고 홈으로 간다", async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "DB에 사용자를 만들고 지우는 test라 한 브라우저 설정에서만 실행한다");
    const visitor = await signInAsLocalVisitor(context, baseURL ?? "");
    try {
      await page.goto("/my");
      // hydration 전에는 눌러도 확인 창이 열리지 않으므로 열릴 때까지 다시 누른다.
      const dialog = page.getByRole("dialog", { name: "속초모아에서 탈퇴할까요?" });
      await expect(async () => {
        await page.getByRole("button", { name: "탈퇴하기" }).first().click({ timeout: 1_000 });
        await expect(dialog).toBeVisible({ timeout: 1_000 });
      }).toPass();

      // 취소하면 아무 일도 일어나지 않는다.
      await dialog.getByRole("button", { name: "취소" }).click();
      await expect(dialog).toBeHidden();
      expect(await visitor.isDeleted()).toBe(false);

      await page.getByRole("button", { name: "탈퇴하기" }).first().click();
      await dialog.getByRole("button", { name: "탈퇴하기" }).click();
      await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
      expect(await visitor.isDeleted()).toBe(true);

      await page.goto("/my");
      await expect(page.getByRole("button", { name: "카카오 로그인" })).toBeVisible();
    } finally {
      await visitor.cleanup();
    }
  });
});
