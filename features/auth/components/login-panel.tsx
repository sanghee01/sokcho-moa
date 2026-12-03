import Link from "next/link";
import { formErrorMessageClassName } from "@/components/ui/form-styles";
import { textLinkClassName } from "@/components/ui/link-styles";
import { signInWithOAuthAction } from "@/features/auth/actions";
import { OAuthSignInButton } from "@/features/auth/components/oauth-sign-in-button";
import { OAUTH_PROVIDERS } from "@/features/auth/model/oauth-provider";

/**
 * 로그인 안내와 카카오·구글 버튼. /login과, 로그인하지 않고 연 /my 아래 화면이 그 자리에 그린다
 * (cacheComponents에서는 페이지의 redirect()가 200 + 브라우저 이동이라 다른 주소로 보내지 않는다, app/AGENTS.md).
 */
export function LoginPanel({
  returnPath,
  hasError,
  isInAppBrowser,
}: {
  returnPath: string;
  hasError: boolean;
  isInAppBrowser: boolean;
}) {
  // 구글은 앱에 끼워 넣은 브라우저(카카오톡·네이버 앱 등)의 로그인을 막는다(disallowed_useragent).
  // 눌러서 오류 화면을 보게 하지 않고, 버튼 대신 방법을 알려 준다.
  const providers = OAUTH_PROVIDERS.filter((provider) => provider !== "google" || !isInAppBrowser);

  // 왼쪽 정렬한 짧은 안내(2026-12-03 사용자 결정). 속초모아는 로그인 없이 다 볼 수 있어 환영 인사·앱 아이콘은 겉돈다고 보고 뺐다.
  // 제목은 "로그인"으로만 둔다. "저장하려면"처럼 기능 하나로 한정하면 기능이 늘 때마다 틀린 문구가 된다. 얻는 것은 아래 한 줄이 말한다.
  return (
    <div>
      <h1 className="text-title-1 text-content-strong lg:text-title-1-lg">로그인</h1>
      <p className="mt-3 text-body text-content-muted">가고 싶은 행사와 장소를 저장해 두고 다시 볼 수 있어요.</p>

      <div className="mt-8">
        {Boolean(hasError) && (
          <p role="alert" className={`mb-6 ${formErrorMessageClassName}`}>
            로그인을 마치지 못했어요. 다시 시도해 주세요.
          </p>
        )}

        <div className="space-y-3">
          {providers.map((provider) => (
            <form key={provider} action={signInWithOAuthAction}>
              <input type="hidden" name="provider" value={provider} />
              <input type="hidden" name="next" value={returnPath} />
              <OAuthSignInButton provider={provider} />
            </form>
          ))}
        </div>

        {Boolean(isInAppBrowser) && (
          <p className="mt-4 text-label font-normal text-content-muted">
            Google로 로그인하려면 Chrome이나 Safari에서 속초모아를 열어 주세요.
          </p>
        )}
      </div>

      {/* "로그인하면 동의한 것으로 본다"는 문장은 쓰지 않는다. 동의로 간주하는 문구는 동의가 아니고, 처리방침은 동의받는 문서가 아니라 알리는 문서다.
          무엇을 저장하는지 알리고 처리방침으로 잇는다. 법률 검토를 거친 문구는 아니다(2026-12-03). */}
      <p className="mt-6 text-caption text-content-subtle">만 14세 이상만 가입할 수 있어요. 가입하면 이메일과 닉네임을 저장해요.</p>
      <p>
        <Link href="/privacy" className={textLinkClassName}>개인정보 처리방침</Link>
      </p>
    </div>
  );
}
