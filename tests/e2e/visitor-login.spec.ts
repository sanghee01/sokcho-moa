import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type BrowserContext } from "@playwright/test";
import { readLocalSupabaseEnv } from "@/tests/e2e/local-supabase";

// 실제 카카오·구글 화면까지는 로컬에서 갈 수 없다(키가 운영 Supabase에만 있다). 그래서 여기서는 로그인 전 화면과,
// 로컬 Supabase에 직접 만든 방문자의 세션 쿠키로 "로그인한 뒤" 화면을 본다. 카카오·구글 왕복은 운영에서 손으로 확인한다.

const KAKAOTALK_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 KAKAOTALK/11.0.0";

interface LocalVisitor { id: string; cleanup: () => Promise<void> }

/** 로컬 Supabase에 방문자를 만들고, 앱이 쓰는 것과 같은 라이브러리로 세션 쿠키를 만들어 브라우저에 넣는다. */
async function signInAsLocalVisitor(context: BrowserContext, baseURL: string): Promise<LocalVisitor> {
  const env = readLocalSupabaseEnv();
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const email = `visitor-${randomUUID()}@sokcho-moa.test`;
  const password = randomUUID();
  const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (createError || !created.user) throw new Error(`로컬 방문자를 만들지 못했습니다: ${createError?.message}`);
  const userId = created.user.id;

  const jar = new Map<string, string>();
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) jar.set(name, value);
      },
    },
  });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`로컬 방문자로 로그인하지 못했습니다: ${signInError.message}`);

  await context.addCookies(Array.from(jar, ([name, value]) => ({ name, value, url: baseURL })).filter((cookie) => cookie.value !== ""));
  return {
    id: userId,
    async cleanup() {
      // 사용자를 지우면 프로필 행도 함께 지워진다(on delete cascade).
      await admin.auth.admin.deleteUser(userId);
    },
  };
}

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

test.describe("로그인한 방문자", () => {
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

      await page.getByRole("button", { name: "로그아웃" }).click();
      await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
      await page.goto("/my/nickname");
      await expect(page.getByRole("button", { name: "카카오 로그인" })).toBeVisible();
    } finally {
      await visitor.cleanup();
    }
  });
});
