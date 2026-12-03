import "server-only";
import { cache } from "react";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

export interface VisitorIdentity { id: string }

/**
 * 로그인한 방문자의 id. 로그인하지 않았으면 null이다. 한 요청 안에서 여러 번 불러도 한 번만 확인한다.
 * getClaims()는 출입증(access token)의 서명을 검증한다. 쿠키를 검증 없이 읽는 getSession()은 권한 판단에 쓰지 않는다(lib/AGENTS.md).
 * "로그인했다"는 뜻일 뿐이라, 무엇을 해도 되는지는 RLS(내 행만)가 정한다. 관리자 확인은 lib/auth/admin.ts를 쓴다.
 */
export const getVisitorIdentity = cache(async (): Promise<VisitorIdentity | null> => {
  const client = await createSessionSupabaseClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims.sub) return null;
  return { id: data.claims.sub };
});
