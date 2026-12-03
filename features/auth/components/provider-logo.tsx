import Image from "next/image";
import type { OAuthProvider } from "@/features/auth/model/oauth-provider";
import googleLogo from "@/public/brand/google-g.png";

// 카카오·구글 로고는 두 회사의 로그인 버튼 가이드가 정한 모양이라 Lucide 아이콘 규칙의 예외다(.ai/DESIGN.md OAuthButton, 2026-12-01 사용자 결정).
// 글자가 옆에 있어 화면 읽기 프로그램에는 숨긴다.
const PROVIDER_LOGO_SIZE_PX = 18;
// 잘라 낸 그림은 "G"(20px) 둘레에 흰 여백 1px씩을 포함한다. 공식 버튼의 "G"와 같은 20px로 보인다.
const GOOGLE_LOGO_SIZE_PX = 22;

export function ProviderLogo({ provider }: { provider: OAuthProvider }) {
  if (provider === "kakao") {
    return (
      // 카카오 공식 버튼 파일(developers.kakao.com 도구 > 리소스 다운로드 > 카카오 로그인, login-complete-ko.svg)의 심볼 path 그대로다.
      // 가이드: 심볼의 형태·비율·색상은 바꿀 수 없다. viewBox는 버튼 그림(224×46) 안에서 심볼이 놓인 자리다(2026-12-03 확인).
      <svg aria-hidden="true" width={PROVIDER_LOGO_SIZE_PX} height={PROVIDER_LOGO_SIZE_PX} viewBox="61.5225 16.5225 12.9555 12.9555" fill="#000000">
        <path d="M68.001 16.5225C64.4222 16.5225 61.5225 19.0037 61.5225 22.0641C61.5225 24.0312 62.7219 25.7596 64.5292 26.7423L63.9181 29.2113C63.8954 29.285 63.9132 29.364 63.9619 29.4184C63.9975 29.457 64.0461 29.478 64.0931 29.478C64.1337 29.478 64.1742 29.464 64.2082 29.4341L66.834 27.5144C67.2117 27.5723 67.6007 27.6039 67.9994 27.6039C71.5767 27.6039 74.478 25.1226 74.478 22.0623C74.478 19.002 71.5783 16.5225 68.001 16.5225Z" />
      </svg>
    );
  }
  // Google 공식 버튼 묶음(developers.google.com/identity/branding-guidelines의 signin-assets.zip, 2026-12-03 받음)의
  // 밝은 테마 아이콘 버튼(4배 크기 PNG)에서 "G"가 있는 가운데 88px만 잘라 낸 파일이다. 가이드가 직접 만든 아이콘과 색·모양 변경을 금지한다.
  // 예전의 네 가지 단색 "G"가 아니라 색이 이어지는 새 로고라, path로 옮기지 않고 그림 그대로 쓴다. 흰 바탕 위에만 둔다.
  return <Image src={googleLogo} alt="" width={GOOGLE_LOGO_SIZE_PX} height={GOOGLE_LOGO_SIZE_PX} unoptimized />;
}
