import { timingSafeEqual } from "node:crypto";
import { expireMonthBoundary } from "@/features/events/cache";
import { getCronSecret } from "@/lib/env.server";

// 매월 1일 00:00 UTC(09:00 KST)에 Vercel이 호출한다. 크론은 UTC만 받으므로 한국 자정보다 9시간 늦다.
// 그때는 이미 서울의 새 달이므로, 이번 달·다음 달 링크와 사이트맵을 그 날짜로 다시 만든다(2026-12-08).
export const dynamic = "force-dynamic";

function isCronAuthorized(authorization: string | null, secret: string | undefined) {
  if (!secret || authorization === null) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorization);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

export function GET(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"), getCronSecret())) {
    return new Response(null, { status: 401 });
  }
  expireMonthBoundary();
  return Response.json({ ok: true });
}
