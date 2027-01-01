# 관리자 화면 명세

관리자 화면(`app/admin/`, `components/admin/`, `features/*/admin/components/`)의 화면 규칙입니다.
토큰·타이포·공통 원칙은 [DESIGN.md](../DESIGN.md), 상태 드롭다운(`AdminStatusSelect`)·별 토글(`HomeFeaturedToggle`)·버튼·폼 규칙은 [components.md](components.md)를 함께 봅니다.

---

## 레이아웃과 반응형

- 데스크톱 기준으로 만들되, **360·768·1280px에서 가로로 넘치지 않게** 둡니다(E2E `tests/e2e/admin-responsive.spec.ts`).
- 색·글자·모서리는 공개 화면과 같은 역할 토큰을 씁니다.
- 행사 목록은 `md` 미만에서 카드 리스트로, `md` 이상에서 4열 표(`행사 | 조회수 | 출처 | 상태 · 삭제`)로 보여주며 넓은 표는 `overflow-x-auto`로 자기 안에서만 밀립니다(2026-12-31).
- 머리글은 밝은 회색 띠(`surface-subtle`)입니다(예전의 어두운 반투명 머리글에서 변경, 2026-11-06).
- 관리자 폼·로그인 폼도 공개 폼과 같은 `components/ui/form-styles.ts`·`components/ui/button-styles.ts`를 써서 입력 글자 16px, 버튼 높이 44px을 지킵니다(2026-11-07).

---

## 상태 색 4축 통일 (2026-12-31)

관리자 전 탭의 상태 드롭다운(`AdminStatusSelect`)과 배지(`Badge` `dot` prop)는 아래 4축 톤으로 통일합니다.

| 톤 | 대상 상태 |
| --- | --- |
| `primary` | 처리 필요·주의 (`검수 대기` · `검토 대기` · `분류 없음`) |
| `success` | 정상 노출·완료 (`공개` · `검토 완료`) |
| `danger` | `반려` |
| `muted` | `비공개` · `철회` |

- 행사 목록·행사 수정 헤더·제보·의견 카드의 상태 변경과 삭제 아이콘 버튼 세부 명세는 [components.md의 AdminStatusSelect](components.md#공통-컴포넌트-목록)를 따릅니다.
- 장소 목록·수정 화면의 "홈 노출" 별 토글 세부 명세는 [components.md의 HomeFeaturedToggle](components.md#공통-컴포넌트-목록)을 따릅니다.
- 각 수정 페이지 하단 위험 구역(`bg-danger-subtle`)의 삭제 버튼은 `secondary` 텍스트 버튼을 유지하고, 실제 삭제 확정은 `ConfirmDialog` 안의 `danger` 버튼에서만 수행합니다.
