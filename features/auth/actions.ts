"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { formString } from "@/lib/form-data";
import { adminActionFailed, type AdminActionState } from "@/lib/action-state";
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

  // Supabase 계정은 맞아도 관리자 허용 목록(admin_users)에 없으면 세션을 끊는다.
  // 비밀번호 오입력과 같은 문구를 써서 비관리자 계정의 존재·비밀번호 유추를 막는다(2026-12-14).
  const { data: isAdmin, error: adminError } = await client.rpc("is_admin");
  if (adminError || isAdmin !== true) {
    if (adminError) console.error("Admin check after sign-in failed", adminError.message);
    await client.auth.signOut();
    return adminActionFailed(adminError
      ? "관리자 권한을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요."
      : "이메일 또는 비밀번호가 올바르지 않습니다.");
  }
  redirect("/admin");
}

export async function signOutAction() {
  const client = await createSessionSupabaseClient();
  await client.auth.signOut();
  redirect("/admin/login");
}
