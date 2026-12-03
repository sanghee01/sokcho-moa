import { NextResponse } from "next/server";
import { SIGNED_OUT_SAVED_STATE, type SavedState } from "@/features/saved/model/saved-content";
import { getSavedIds } from "@/features/saved/queries";
import { getVisitorIdentity } from "@/lib/auth/user";

// 사람마다 다른 응답이라 브라우저·CDN 어디에도 저장하지 못하게 한다.
const PRIVATE_RESPONSE_HEADERS = { "Cache-Control": "private, no-store" };

/**
 * 내 상태: 로그인했는지와 저장한 장소·행사 id. 상세 화면은 모두에게 같은 HTML로 캐시되므로, 저장 버튼이 화면이 뜬 뒤 이 주소로 따로 받아 간다.
 * 브라우저는 로그인 쿠키가 있을 때만 부른다(features/saved/components/save-button.tsx).
 * route handler는 쿠키를 쓸 수 있어, 만료가 가까운 출입증(access token)이 이 요청에서 함께 갱신된다. 그래서 공개 페이지에 proxy를 돌리지 않는다.
 */
export async function GET() {
  const visitor = await getVisitorIdentity();
  if (!visitor) return NextResponse.json(SIGNED_OUT_SAVED_STATE, { headers: PRIVATE_RESPONSE_HEADERS });

  try {
    const state: SavedState = { isSignedIn: true, ...(await getSavedIds(visitor.id)) };
    return NextResponse.json(state, { headers: PRIVATE_RESPONSE_HEADERS });
  } catch (error) {
    // DB 오류 원문은 서버 로그에만 남긴다.
    console.error("Saved state lookup failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "저장 상태를 불러오지 못했습니다." }, { status: 500, headers: PRIVATE_RESPONSE_HEADERS });
  }
}
