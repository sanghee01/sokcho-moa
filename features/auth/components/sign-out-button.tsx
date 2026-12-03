import { getButtonClassName } from "@/components/ui/button-styles";
import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { signOutVisitorAction } from "@/features/auth/actions";

/**
 * 방문자 로그아웃. 세션 쿠키를 지우는 일이라 링크가 아니라 폼(server action)으로 보낸다.
 * width="content"는 목록 아래처럼 드물게 누르는 자리에서 글자 폭만 쓴다(MY).
 */
export function SignOutButton({ width = "full" }: { width?: "full" | "content" }) {
  return (
    <form action={signOutVisitorAction}>
      <FormSubmitButton
        idleLabel="로그아웃"
        pendingLabel="로그아웃 중…"
        className={getButtonClassName({ variant: "secondary", width })}
      />
    </form>
  );
}
