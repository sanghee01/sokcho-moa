// 방문자 로그인 수단(2026-12-01 사용자 결정: 카카오 + 구글, 애플은 iOS 앱을 낼 때).
// 순서가 화면의 버튼 순서다. 주민이 가장 많이 쓰고 앱 안 브라우저에서도 되는 카카오를 위에 둔다.
export const OAUTH_PROVIDERS = ["kakao", "google"] as const;

export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

// 버튼 글자는 두 회사의 가이드가 정한 문구다(2026-12-03 가이드 확인). 카카오는 "카카오 로그인"·"로그인" 둘 중 하나만 쓸 수 있고,
// 구글은 "Google 계정으로 로그인·가입·계속" 가운데 하나를 권한다.
export const oauthProviderLabels: Record<OAuthProvider, string> = {
  kakao: "카카오 로그인",
  google: "Google 계정으로 로그인",
};

// 어느 수단으로 로그인을 시작했는지 callback이 알 수 있게 적어 두는 쿠키(GA의 login·sign_up method, 2026-12-03).
// Supabase 사용자 정보의 provider는 처음 가입한 수단이라, 같은 이메일로 다른 수단을 쓰면 틀린다. 보던 화면 쿠키와 같은 경로·수명을 쓴다.
export const OAUTH_PROVIDER_COOKIE_NAME = "auth-provider";
