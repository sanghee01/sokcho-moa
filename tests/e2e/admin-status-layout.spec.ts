import { expect, test, type Locator, type Page } from "@playwright/test";
import { E2E_ADMIN_EVENT, loginAsAdmin } from "@/tests/e2e/fixtures";

function eventItem(page: Page, projectName: string) {
  const role = projectName === "mobile-chromium" ? "article" : "row";
  return page.getByRole(role).filter({ hasText: E2E_ADMIN_EVENT.title });
}

function statusTrigger(scope: Locator | Page, itemTitle: string) {
  const escaped = itemTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return scope.getByRole("button", { name: new RegExp(`^${escaped} 상태 변경, 현재 `) });
}

async function selectStatusOption(page: Page, trigger: Locator, optionName: RegExp) {
  await trigger.click();
  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();
  await listbox.getByRole("option", { name: optionName }).click();
}

/** server action 요청(POST)을 늦추거나 실패시켜, 저장 중·실패 화면을 실제 관리자 화면에서 재현한다. */
async function interceptServerActions(page: Page, outcome: "delay" | "fail") {
  await page.route("**/admin**", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    if (outcome === "fail") return route.abort();
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    return route.continue();
  });
}

test.beforeEach(async ({ page }) => {
  await loginAsAdmin(page);
});

test("관리자 상태 드롭다운은 저장 중임을 알리고, 성공하면 새로고침 뒤에도 유지하며, 실패하면 롤백한다", async ({ page }, testInfo) => {
  // 같은 DB 행을 바꾸므로 한 브라우저 설정에서만 실행한다.
  test.skip(testInfo.project.name !== "desktop-chromium", "DB 상태를 바꾸는 test는 desktop에서만 실행");

  await page.goto("/admin?tab=events");
  const row = eventItem(page, testInfo.project.name);
  const trigger = statusTrigger(row, E2E_ADMIN_EVENT.title);
  await expect(trigger).toContainText("검수 대기");

  try {
    await interceptServerActions(page, "delay");
    await selectStatusOption(page, trigger, /^반려$/);
    await expect(trigger).toHaveAttribute("aria-busy", "true");
    await expect(row.getByRole("status")).toHaveText("변경 사항을 저장하고 있습니다.");
    await expect(trigger).toHaveAttribute("aria-busy", "false");
    await expect(trigger).toContainText("반려");

    await page.unroute("**/admin**");
    await page.reload();
    await expect(statusTrigger(eventItem(page, testInfo.project.name), E2E_ADMIN_EVENT.title)).toContainText("반려");

    await interceptServerActions(page, "fail");
    await selectStatusOption(page, statusTrigger(eventItem(page, testInfo.project.name), E2E_ADMIN_EVENT.title), /^검수 대기/);
    await expect(eventItem(page, testInfo.project.name).getByRole("alert")).toHaveText("저장에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    await expect(statusTrigger(eventItem(page, testInfo.project.name), E2E_ADMIN_EVENT.title)).toHaveAttribute("aria-busy", "false");
    await expect(statusTrigger(eventItem(page, testInfo.project.name), E2E_ADMIN_EVENT.title)).toContainText("반려");
  } finally {
    // 다음 실행을 위해 검수 대기로 되돌린다.
    await page.unroute("**/admin**");
    const finalTrigger = statusTrigger(eventItem(page, testInfo.project.name), E2E_ADMIN_EVENT.title);
    if (!(await finalTrigger.textContent())?.includes("검수 대기")) {
      await selectStatusOption(page, finalTrigger, /^검수 대기/);
      await expect(finalTrigger).toContainText("검수 대기");
    }
  }
});

test("테이블 마지막 행 드롭다운이 잘리지 않고 키보드로 탐색·닫기가 된다", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "데스크톱 테이블 레이아웃 확인");

  await page.goto("/admin?tab=events");
  const lastRow = page.locator("tbody tr").last();
  const trigger = lastRow.getByRole("button", { name: /상태 변경, 현재/ });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
  await page.keyboard.press("ArrowDown");

  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();

  const box = await listbox.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (box && viewport) {
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  }

  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(listbox).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("관리자 대시보드 목록에서 삭제 아이콘 버튼으로 확인 창을 열고 취소할 수 있다", async ({ page }, testInfo) => {
  await page.goto("/admin?tab=events");
  const item = eventItem(page, testInfo.project.name);
  await item.getByRole("button", { name: `${E2E_ADMIN_EVENT.title} 삭제`, exact: true }).click();

  const dialog = page.getByRole("dialog", { name: `${E2E_ADMIN_EVENT.title} 삭제` });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/복구할 수 없/)).toBeVisible();

  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(dialog).not.toBeVisible();
});

test("행사 수정 페이지 헤더의 상태 드롭다운과 제보 카드 드롭다운이 규칙대로 동작한다", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "관리자 상태 드롭다운 상세 확인");

  await page.goto(`/admin/events/${E2E_ADMIN_EVENT.id}`);
  const headerTrigger = statusTrigger(page, E2E_ADMIN_EVENT.title);
  await expect(headerTrigger).toBeVisible();
  await headerTrigger.click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(3);
  await page.keyboard.press("Escape");

  await page.goto("/admin?tab=reports");
  const firstCard = page.locator("article").first();
  const reportTrigger = firstCard.getByRole("button", { name: /상태 변경, 현재/ });
  await expect(reportTrigger).toContainText("검토 대기");
  await reportTrigger.click();
  const reportListbox = page.getByRole("listbox");
  await expect(reportListbox.getByRole("option", { name: /^검토 완료$/ })).toBeEnabled();
  await expect(reportListbox.getByRole("option", { name: /^철회$/ })).toBeEnabled();
  await expect(reportListbox.getByRole("option", { name: /^검토 대기/ })).toBeDisabled();
  await page.keyboard.press("Escape");

  await firstCard.getByRole("button", { name: /삭제$/ }).click();
  const reportDialog = page.getByRole("dialog");
  await expect(reportDialog).toBeVisible();
  await reportDialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(reportDialog).not.toBeVisible();
});

test("로그아웃 상태에서는 관리자 화면 대신 로그인 화면으로 보낸다", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("범위를 넘는 목록 페이지는 마지막 페이지를, 형식이 틀린 id는 404를 보여 준다", async ({ page }, testInfo) => {
  await page.goto("/admin?tab=events&page=99");
  await expect(eventItem(page, testInfo.project.name)).toBeVisible();

  // 관리자 화면은 loading.tsx로 스트리밍하므로 상태 코드는 200으로 고정된다(Next.js loading.md "Status codes").
  // 그래서 오류 화면이 아닌 "찾을 수 없음" 화면이 보이는지로 확인한다.
  for (const path of ["/admin/events/not-a-uuid", "/admin/places/not-a-uuid"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "페이지를 찾을 수 없어요." }), path).toBeVisible();
  }
});

test("재수집 제외 목록은 URL 식별 정보를 사람이 읽을 수 있는 주소로 보여 준다", async ({ page }) => {
  // DB는 퍼센트 인코딩 차이를 없애려고 URL 경로를 hex로 바꿔 비교한다. 화면에는 그 비교용 값 대신 원래 주소를 보여 준다(2026-11-07).
  await page.goto("/admin?tab=exclusions");
  const identities = page.getByRole("list", { name: "재수집 제외 식별 정보" }).first();
  await expect(identities).toBeVisible();
  await expect(identities).not.toContainText(/[0-9a-f]{20,}/);
});
