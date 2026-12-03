"use client";

import { useFormStatus } from "react-dom";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { ProviderLogo } from "@/features/auth/components/provider-logo";
import { oauthProviderLabels, type OAuthProvider } from "@/features/auth/model/oauth-provider";

// 두 회사의 버튼 가이드를 따른다(.ai/DESIGN.md OAuthButton, 2026-12-03 가이드 확인).
// 카카오: 바탕 #FEE500, 글자 검정 85%. 정해진 색 말고는 쓸 수 없어 hover 때 바탕색을 바꾸지 않는다.
// 구글(밝은 테마): 흰 바탕, 테두리 #747775 1px, 글자 #1F1F1F, 색 "G" 로고. 다른 로그인 버튼과 같은 크기여야 한다.
// 모서리는 카카오 가이드의 12px(rounded-oauth)로 두 버튼을 같게 하고, 높이(52px)·글자 크기는 속초모아 버튼과 같다.
const oauthButtonBaseClassName =
  "inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-oauth px-5 text-body font-semibold transition *:shrink-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:aria-busy:cursor-wait";

const oauthButtonClassNamesByProvider: Record<OAuthProvider, string> = {
  kakao: "bg-kakao text-on-kakao",
  google: "border border-google-line bg-surface text-on-google",
};

/** 누르면 카카오·구글 화면으로 넘어간다. 넘어가는 동안 다시 누르지 못하게 하고 로고 자리에 기다림 표시를 둔다. */
export function OAuthSignInButton({ provider }: { provider: OAuthProvider }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`${oauthButtonBaseClassName} ${oauthButtonClassNamesByProvider[provider]}`}
    >
      {pending ? <LoadingSpinner className="size-4" /> : <ProviderLogo provider={provider} />}
      <span>{oauthProviderLabels[provider]}</span>
    </button>
  );
}
