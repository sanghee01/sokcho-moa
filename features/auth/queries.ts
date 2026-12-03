import "server-only";
import { getVisitorIdentity } from "@/lib/auth/user";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

export interface OwnProfile { nickname: string }

/** 로그인한 방문자 자신의 프로필. 닉네임을 아직 정하지 않았으면 null이다. RLS가 내 행만 읽게 하지만 id 조건도 함께 건다. */
export async function getOwnProfile(): Promise<OwnProfile | null> {
  const visitor = await getVisitorIdentity();
  if (!visitor) return null;

  const client = await createSessionSupabaseClient();
  const { data, error } = await client.from("profiles").select("nickname").eq("id", visitor.id).maybeSingle();
  if (error) throw new Error(`Failed to load own profile: ${error.message}`);
  return data;
}
