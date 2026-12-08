---
name: pr-review
description: 속초모아 PR을 구현 세션과 분리해 .ai/review/REVIEW.md 기준으로 리뷰하고 gh pr comment 하나에 남긴다. pr-review, PR 리뷰, 독립 리뷰를 요청할 때 쓴다.
disable-model-invocation: true
---

# 독립 PR 리뷰

코드를 작성한 세션은 이 스킬로 자기 변경을 통과 처리하지 않습니다. 작성 과정의 대화가 없는 새 세션이 diff와 [REVIEW.md](../../../.ai/review/REVIEW.md)만 보고 채점합니다. 구현에 쓴 모델과 다른 모델이면 더 좋습니다.

지적 기준의 원본은 REVIEW.md입니다. 이 스킬에 규칙을 복사하지 않습니다.

## 절차

1. PR 번호가 없으면 현재 브랜치의 열린 PR을 찾습니다. `gh pr view`, `gh pr diff`로 본문과 diff를 읽습니다.
2. 위험도를 나눕니다. 문서·문구만이면 Low입니다. `supabase/`, `actions.ts`, `app/api`, `lib/supabase`, 인증·환경변수가 있으면 High입니다. 그 외는 Standard입니다.
3. REVIEW.md `반드시 지적할 것`의 일곱 절을 모두 대조합니다. 기억으로 요약하지 않습니다. diff에 그 주제가 없으면 `해당 없음`입니다. 보지 못했으면 `미확인`이고, 이유를 적습니다.
4. High는 호출부, client 종류(publishable·authenticated·service-role), 최종 migration의 policy·grant, 증명 테스트까지 확인합니다. Standard는 diff와 직접 호출부·테스트를 확인합니다.
5. 코드를 고치지 않습니다. 수정은 구현 세션이 합니다. 같은 PR의 재검사는 3회까지입니다. 3회 안에 끝나지 않거나 트레이드오프가 있으면 선택지를 `[결정 필요]`에 적고, 리뷰 세션은 고르지 않습니다.
6. `gh pr comment`로 코멘트를 하나만 남깁니다. 이것이 사용자가 검수하는 원본입니다. 구현 채팅에 리뷰 본문을 다시 쓰지 않습니다.
7. [notion-task-sync](../notion-task-sync/SKILL.md)로 같은 PR의 노션 카드에 상태, 위험도, 결정 필요, 체크리스트를 맞춥니다. `확인`과 `이해한 것`은 쓰지 않습니다.

## 코멘트

REVIEW.md `리뷰 실행`의 코멘트 순서를 따릅니다. 결정 필요, 백엔드 세 줄, 일곱 줄 체크리스트, 지적 순입니다.

`통과`의 근거는 `파일:줄` 또는 연 검색입니다. "확인함"만 적힌 통과는 남기지 않고 `미확인`으로 바꿉니다. 서버·DB·인증·환경변수가 없으면 백엔드 세 줄은 `해당 없음`입니다.

## 하지 않을 일

- PR을 머지하지 않습니다. 사용자가 GitHub에서 squash merge합니다.
- 운영 DB를 읽거나 쓰지 않습니다. 로컬 테스트가 필요하면 저장소의 `pnpm db:test`만 사용합니다.
- lint·typecheck가 잡는 항목, REVIEW.md `지적하지 말 것`에 있는 항목은 지적하지 않습니다.
- 인라인 코멘트를 여러 개로 나누지 않습니다.
