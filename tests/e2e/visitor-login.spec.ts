import { expect, test } from "@playwright/test";
import { analyticsEventParams } from "@/tests/e2e/fixtures";
import { signInAsLocalVisitor } from "@/tests/e2e/local-visitor";

// 실제 카카오·구글 화면까지는 로컬에서 갈 수 없다(키가 운영 Supabase에만 있다). 그래서 여기서는 로그인 전 화면과,
// 로컬 Supabase에 직접 만든 방문자의 세션 쿠키로 "로그인한 뒤" 화면을 본다. 카카오·구글 왕복은 운영에서 손으로 확인한다.

const KAKAOTALK_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 KAKAOTALK/11.0.0";

test("로그인 화면은 카카오 버튼을 구글 위에 두고 검색엔진에 올리지 않는다", async ({ page }) => {
  await page.goto("/login");

  const kakao = page.getByRole("button", { name: "카카오 로그인" });
  const google = page.getByRole("button", { name: "Google 계정으로 로그인" });
  await expect(kakao).toBeVisible();
  await expect(google).toBeVisible();
  const [kakaoBox, googleBox] = await Promise.all([kakao.boundingBox(), google.boundingBox()]);
  expect(kakaoBox && googleBox && kakaoBox.y < googleBox.y).toBe(true);

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("link", { name: "개인정보 처리방침" }).first()).toBeVisible();
});

test("다른 사이트로 돌려보내려는 next는 버리고 홈으로 돌아가게 한다", async ({ page }) => {
  await page.goto("/login?next=https%3A%2F%2Fevil.example%2Fsteal");
  await expect(page.locator('input[name="next"]').first()).toHaveValue("/");

  await page.goto("/login?next=%2Fplaces%2Fseorak-waterpia");
  await expect(page.locator('input[name="next"]').first()).toHaveValue("/places/seorak-waterpia");
});

test("로그인을 마치지 못하고 돌아오면 다시 시도하라고 알린다", async ({ page }) => {
  // code 없이 callback에 들어온 경우(로그인 화면에서 취소 등)
  await page.goto("/auth/callback");
  await expect(page).toHaveURL(/\/login\?error=1$/);
  await expect(page.getByRole("alert").filter({ hasText: "로그인을 마치지 못했어요" })).toBeVisible();
});

test.describe("앱 안 브라우저", () => {
  test.use({ userAgent: KAKAOTALK_USER_AGENT });

  test("구글 버튼 대신 다른 브라우저로 열라고 안내한다", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "카카오 로그인" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Google 계정으로 로그인" })).toHaveCount(0);
    await expect(page.getByText("Chrome이나 Safari에서")).toBeVisible();
  });
});

test("로그인하지 않고 닉네임 화면을 열면 그 자리에 로그인 안내가 보이고, 로그인하면 닉네임 화면으로 돌아온다", async ({ page }) => {
  await page.goto("/my/nickname");
  await expect(page).toHaveURL(/\/my\/nickname$/);
  await expect(page.getByRole("button", { name: "카카오 로그인" })).toBeVisible();
  await expect(page.locator('input[name="next"]').first()).toHaveValue("/my/nickname");
});

test("로그인·가입을 마치고 도착한 화면에서 GA 이벤트를 한 번 보내고 표시를 지운다", async ({ page, context, baseURL }) => {
  // 서버(/auth/callback)가 남기는 표시를 직접 넣는다. 카카오·구글 왕복은 로컬에서 갈 수 없다.
  await context.addCookies([{ name: "auth-event", value: "sign_up.kakao", url: baseURL ?? "" }]);
  await page.goto("/places");

  await expect.poll(() => analyticsEventParams(page, "sign_up")).toEqual([{ method: "kakao" }]);
  expect((await context.cookies()).some((cookie) => cookie.name === "auth-event")).toBe(false);

  // 표시를 지웠으므로 다음 화면에서는 다시 보내지 않는다.
  await page.goto("/");
  await expect.poll(() => analyticsEventParams(page, "page_view")).toHaveLength(1);
  expect(await analyticsEventParams(page, "sign_up")).toEqual([]);
});

test.describe("로그인한 방문자", () => {
  test("닉네임 화면을 주소로 바로 열어도 돌아가기는 MY로 간다", async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "DB에 사용자를 만드는 test라 한 브라우저 설정에서만 실행한다");
    const visitor = await signInAsLocalVisitor(context, baseURL ?? "");
    try {
      await page.goto("/my/nickname");
      await page.getByRole("link", { name: "돌아가기" }).click();
      await expect(page).toHaveURL(/\/my$/);
    } finally {
      await visitor.cleanup();
    }
  });

  test("추천 닉네임으로 시작하고, 규칙에 어긋난 닉네임은 칸 아래에서 알려 주고, 저장하면 보던 화면으로 간다", async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "DB에 사용자를 만드는 test라 한 브라우저 설정에서만 실행한다");
    const visitor = await signInAsLocalVisitor(context, baseURL ?? "");
    try {
      await page.goto("/my/nickname?next=%2Fplaces");
      await expect(page.getByRole("heading", { level: 1, name: "닉네임을 정해 주세요" })).toBeVisible();
      const field = page.getByLabel("닉네임");
      await expect(field).toHaveValue(/^[가-힣]+\d{4}$/);

      await field.fill("속초운영자");
      await page.getByRole("button", { name: "시작하기" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "운영자로 보일 수 있는" })).toBeVisible();
      await expect(field).toHaveValue("속초운영자");

      const nickname = `바다${Date.now().toString().slice(-8)}`;
      await field.fill(nickname);
      await page.getByRole("button", { name: "시작하기" }).click();
      await expect(page).toHaveURL(/\/places$/);

      // 다시 들어오면 정한 닉네임이 들어 있고, 바꾸는 화면이 된다.
      await page.goto("/my/nickname");
      await expect(page.getByRole("heading", { level: 1, name: "닉네임 바꾸기" })).toBeVisible();
      await expect(page.getByLabel("닉네임")).toHaveValue(nickname);

      // 이미 로그인한 사람이 로그인 화면을 열면 보던 화면으로 돌아간다.
      await page.goto("/login?next=%2Fmy%2Fnickname");
      await expect(page).toHaveURL(/\/my\/nickname$/);

      // 닉네임 화면은 MY의 연필로 들어오고, 저장하지 않고 돌아갈 수 있다. 로그아웃은 MY에 있다.
      await page.goto("/my");
      await page.getByRole("link", { name: "닉네임 바꾸기" }).click();
      await expect(page).toHaveURL(/\/my\/nickname\?next=%2Fmy$/);
      await page.getByRole("link", { name: "돌아가기" }).click();
      await expect(page).toHaveURL(/\/my$/);

      await page.getByRole("button", { name: "로그아웃" }).click();
      await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
      await page.goto("/my/nickname");
      await expect(page.getByRole("button", { name: "카카오 로그인" })).toBeVisible();
    } finally {
      await visitor.cleanup();
    }
  });
});
