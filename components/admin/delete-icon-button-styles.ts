// 관리자 목록 행·카드의 분리된 삭제 아이콘 버튼 스타일(.ai/DESIGN.md Components > AdminStatusSelect).
// 확인 창을 열기만 하므로 평상시에는 중립 색을 쓰고, hover 때만 danger 틴트로 파괴적 동작임을 드러낸다(2026-12-31).
export const adminDeleteIconButtonClassName =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-control text-content-subtle transition-colors hover:bg-danger-subtle hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";
