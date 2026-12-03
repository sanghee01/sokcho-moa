import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { BrowserContext } from "@playwright/test";
import { readLocalSupabaseEnv } from "@/tests/e2e/local-supabase";

// 방문자 로그인이 필요한 E2E(로그인·닉네임, 저장)가 함께 쓴다. 실제 카카오·구글 화면까지는 로컬에서 갈 수 없어 세션 쿠키를 직접 만든다.

export interface LocalVisitor { id: string; isDeleted: () => Promise<boolean>; cleanup: () => Promise<void> }

/** 로컬 Supabase에 방문자를 만들고, 앱이 쓰는 것과 같은 라이브러리로 세션 쿠키를 만들어 브라우저에 넣는다. */
export async function signInAsLocalVisitor(context: BrowserContext, baseURL: string): Promise<LocalVisitor> {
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
    /** 탈퇴 E2E가 계정이 Auth에서 실제로 지워졌는지 볼 때 쓴다. */
    async isDeleted() {
      const { data } = await admin.auth.admin.getUserById(userId);
      return data.user === null;
    },
    async cleanup() {
      // 사용자를 지우면 프로필·저장 행도 함께 지워진다(on delete cascade).
      await admin.auth.admin.deleteUser(userId);
    },
  };
}
