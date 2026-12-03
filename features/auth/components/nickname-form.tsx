"use client";

import { useActionState, useState } from "react";
import { getButtonClassName } from "@/components/ui/button-styles";
import { FormField, getFieldControlProps } from "@/components/ui/form-field";
import { formContainerClassName, formErrorMessageClassName, getFormControlClassName } from "@/components/ui/form-styles";
import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { saveNicknameAction } from "@/features/auth/actions";
import { NICKNAME_MAX_LENGTH, NICKNAME_MIN_LENGTH } from "@/features/auth/model/nickname";
import { initialFormActionState } from "@/lib/action-state";

const NICKNAME_FIELD_ID = "nickname";

/**
 * 닉네임 정하기·바꾸기. 처음 정하는 사람에게는 추천 닉네임이 칸에 들어 있어 버튼만 눌러도 된다.
 * 규칙 검사는 서버(zod)와 DB 제약이 한다. 여기서는 글자 수만 브라우저 기본 검사에 맡긴다.
 */
export function NicknameForm({
  initialNickname,
  returnPath,
  submitLabel,
}: {
  initialNickname: string;
  returnPath: string;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(saveNicknameAction, initialFormActionState);
  // 저장에 실패해 폼이 다시 그려져도 입력한 값이 남게 상태로 둔다.
  const [nickname, setNickname] = useState(initialNickname);
  const fieldError = state.fieldErrors?.nickname;

  return (
    <form action={formAction} className={formContainerClassName}>
      <input type="hidden" name="next" value={returnPath} />
      <FormField
        id={NICKNAME_FIELD_ID}
        label="닉네임"
        help={`한글·영문·숫자 ${NICKNAME_MIN_LENGTH}~${NICKNAME_MAX_LENGTH}자. 나중에 바꿀 수 있어요.`}
        error={fieldError}
      >
        <input
          {...getFieldControlProps(NICKNAME_FIELD_ID, { hasHelp: true, error: fieldError })}
          required
          minLength={NICKNAME_MIN_LENGTH}
          maxLength={NICKNAME_MAX_LENGTH}
          name="nickname"
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          autoComplete="nickname"
          autoCapitalize="none"
          spellCheck={false}
          className={getFormControlClassName("input")}
        />
      </FormField>

      {state.error !== null && fieldError === undefined && (
        <p role="alert" className={formErrorMessageClassName}>
          {state.error}
        </p>
      )}

      <FormSubmitButton
        idleLabel={submitLabel}
        pendingLabel="저장 중…"
        className={getButtonClassName({ variant: "primary", size: "lg", width: "full" })}
      />
    </form>
  );
}
