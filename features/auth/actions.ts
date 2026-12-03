"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  loginErrorPath,
  parseReturnPath,
  RETURN_PATH_COOKIE_MAX_AGE_SECONDS,
  RETURN_PATH_COOKIE_NAME,
  RETURN_PATH_COOKIE_PATH,
} from "@/features/auth/model/return-path";
import { nicknameFormSchema, oauthProviderSchema } from "@/features/auth/schemas";
import { formString } from "@/lib/form-data";
import {
  actionFailed,
  adminActionFailed,
  fieldFailed,
  invalidFormInput,
  type AdminActionState,
  type FormActionState,
} from "@/lib/action-state";
import { getPublicEnv, getRuntimeEnv } from "@/lib/env";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export async function signInAction(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const parsed = credentialsSchema.safeParse({
    email: formString(formData, "email"),
    password: formString(formData, "password"),
  });
  if (!parsed.success) return adminActionFailed("이메일과 8자 이상의 비밀번호를 확인해 주세요.");

  const client = await createSessionSupabaseClient();

  const { error } = await client.auth.signInWithPassword(parsed.data);
  if (error) return adminActionFailed("이메일 또는 비밀번호가 올바르지 않습니다.");

  // Supabase 계정은 맞아도 관리자 허용 목록(admin_users)에 없으면 /admin이 다시 로그인 화면으로 보낸다.
  // 그러면 사용자는 이유를 모른 채 로그인 상태로 남으므로, 여기서 확인하고 세션을 끊은 뒤 이유를 알려 준다.
  const { data: isAdmin, error: adminError } = await client.rpc("is_admin");
  if (adminError || isAdmin !== true) {
    if (adminError) console.error("Admin check after sign-in failed", adminError.message);
    await client.auth.signOut();
    return adminActionFailed(adminError
      ? "관리자 권한을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요."
      : "관리자 권한이 없는 계정입니다.");
  }
  redirect("/admin");
}

export async function signOutAction() {
  const client = await createSessionSupabaseClient();
  await client.auth.signOut();
  redirect("/admin/login");
}

/**
 * 방문자 로그인 시작(카카오·구글). Supabase가 만들어 준 카카오·구글 로그인 주소로 브라우저를 보낸다.
 * 비밀번호는 카카오·구글만 다루고, 우리는 돌아온 code를 app/auth/callback/route.ts에서 세션으로 바꾼다.
 */
export async function signInWithOAuthAction(formData: FormData) {
  const returnPath = parseReturnPath(formString(formData, "next"));
  const provider = oauthProviderSchema.safeParse(formString(formData, "provider"));
  if (!provider.success) redirect(loginErrorPath(returnPath));

  const client = await createSessionSupabaseClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: provider.data,
    // 돌아올 주소는 요청의 Host가 아니라 설정값으로 만든다(Host는 요청자가 바꿔 보낼 수 있다).
    // 보던 화면(next)을 여기에 붙이지 않는 이유: Supabase는 Redirect URLs 목록과 주소를 통째로 비교해, 쿼리가 붙으면 목록에 없는 주소가 될 수 있다.
    options: { redirectTo: new URL("/auth/callback", getPublicEnv().NEXT_PUBLIC_SITE_URL).toString() },
  });
  if (error || !data.url) {
    if (error) console.error("OAuth sign-in start failed", error.message);
    redirect(loginErrorPath(returnPath));
  }

  // 보던 화면은 서버만 읽는 쿠키에 적어 두고 callback이 읽은 뒤 지운다. 읽을 때 한 번 더 검증한다.
  const cookieStore = await cookies();
  cookieStore.set(RETURN_PATH_COOKIE_NAME, returnPath, {
    httpOnly: true,
    sameSite: "lax",
    secure: getRuntimeEnv().isProduction,
    path: RETURN_PATH_COOKIE_PATH,
    maxAge: RETURN_PATH_COOKIE_MAX_AGE_SECONDS,
  });
  redirect(data.url);
}

/** 방문자 로그아웃. 관리자 화면의 로그아웃(signOutAction)은 관리자 로그인 화면으로 보내고, 이쪽은 홈으로 보낸다. */
export async function signOutVisitorAction() {
  const client = await createSessionSupabaseClient();
  await client.auth.signOut();
  redirect("/");
}

const NICKNAME_FIELD = "nickname";
const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";
const nicknameSaveFailedMessage = "닉네임을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.";

function nicknameWriteFailed(error: { code?: string; message: string }): FormActionState {
  if (error.code === UNIQUE_VIOLATION) return fieldFailed(NICKNAME_FIELD, "이미 다른 분이 쓰고 있는 닉네임이에요.");
  if (error.code === CHECK_VIOLATION) return fieldFailed(NICKNAME_FIELD, "쓸 수 없는 닉네임이에요. 다른 닉네임으로 정해 주세요.");
  // DB 오류 원문에는 table·제약 이름이 담겨 있어 서버 로그에만 남긴다.
  console.error("Nickname save failed", error.message);
  return actionFailed(nicknameSaveFailedMessage);
}

/**
 * 닉네임 정하기·바꾸기. 프로필 행의 id는 폼이 아니라 세션에서만 얻는다. 남의 행을 쓰려 해도 RLS(내 행만)가 막는다.
 * 쓰기 권한이 칸 단위(insert는 id·nickname, update는 nickname)라 upsert를 쓸 수 없어 처음은 insert, 변경은 update로 나눈다
 * (supabase/migrations/20261201074637_add_profiles_and_saved_items.sql).
 */
export async function saveNicknameAction(_previousState: FormActionState, formData: FormData): Promise<FormActionState> {
  const client = await createSessionSupabaseClient();
  const { data: claimsData, error: claimsError } = await client.auth.getClaims();
  const userId = claimsError ? undefined : claimsData?.claims.sub;
  if (!userId) return actionFailed("로그인이 풀렸어요. 다시 로그인한 뒤 정해 주세요.");

  const parsed = nicknameFormSchema.safeParse({ nickname: formString(formData, NICKNAME_FIELD) });
  if (!parsed.success) return invalidFormInput(parsed.error);
  const { nickname } = parsed.data;

  const { data: profile, error: lookupError } = await client.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (lookupError) return nicknameWriteFailed(lookupError);

  if (profile === null) {
    const { error } = await client.from("profiles").insert({ id: userId, nickname });
    if (error) return nicknameWriteFailed(error);
  } else {
    const { data: updated, error } = await client.from("profiles").update({ nickname }).eq("id", userId).select("id");
    if (error) return nicknameWriteFailed(error);
    // RLS에 막힌 update는 오류 없이 0행으로 끝난다. 바뀐 행이 없으면 저장된 것으로 넘기지 않는다.
    if (updated.length === 0) return actionFailed(nicknameSaveFailedMessage);
  }

  redirect(parseReturnPath(formString(formData, "next")));
}
