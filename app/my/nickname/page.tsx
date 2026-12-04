import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import { LoginPanel } from "@/features/auth/components/login-panel";
import { NicknameForm } from "@/features/auth/components/nickname-form";
import { readLoginRequest } from "@/features/auth/login-request";
import { suggestNickname } from "@/features/auth/model/nickname";
import { nicknamePath } from "@/features/auth/model/return-path";
import { getOwnProfile } from "@/features/auth/queries";
import { MY_PATH } from "@/features/saved/model/saved-content";
import { getVisitorIdentity } from "@/lib/auth/user";
import { nicknamePageMetadata } from "@/lib/seo/utility-page-metadata";

export const metadata: Metadata = nicknamePageMetadata;

const pageClassName = "mx-auto max-w-md px-4 pb-16 pt-1 lg:pt-6";
// 상세 맨 위 "‹ 목록으로 돌아가기"(BackToListLink)와 같은 모양의 글자 링크.
const backLinkClassName = "-ml-1.5 inline-flex min-h-11 items-center gap-0.5 rounded-control pr-2 text-label font-medium text-content-muted hover:text-content-strong";
// 로그인 안내는 /login과 같은 여백으로 그린다.
const loginPageClassName = "mx-auto max-w-md px-4 pb-16 pt-12 lg:pt-20";

export default async function NicknamePage({ searchParams }: PageProps<"/my/nickname">) {
  const params = await searchParams;
  const loginRequest = await readLoginRequest(params);
  // next 없이 주소로 바로 열면 저장·돌아가기는 MY로 간다. 홈으로 가면 바꾼 닉네임을 볼 곳이 없다(2026-12-04 리뷰).
  // 로그인 전 안내의 돌아올 주소는 그대로 이 화면이다.
  const backPath = params.next === undefined ? MY_PATH : loginRequest.returnPath;

  // 로그인하지 않았으면 다른 주소로 보내지 않고 이 자리에 로그인 안내를 그린다. 로그인하면 이 화면으로 돌아온다.
  if (!(await getVisitorIdentity())) {
    return (
      <main id="main-content" className={loginPageClassName}>
        <LoginPanel {...loginRequest} returnPath={nicknamePath(loginRequest.returnPath)} />
      </main>
    );
  }

  const profile = await getOwnProfile();
  const isFirstTime = profile === null;

  return (
    <main id="main-content" className={pageClassName}>
      {/* 저장하지 않고 나갈 길. 헤더·탭으로도 나갈 수 있지만 들어온 화면으로 돌아가는 길이 보여야 한다(2026-12-03 사용자 결정). */}
      <TransitionLink href={backPath} showPendingIndicator={false} className={backLinkClassName}>
        <ChevronLeft {...iconProps} size={18} />돌아가기
      </TransitionLink>
      <h1 className="mt-3 text-title-1 text-content-strong lg:text-title-1-lg">{isFirstTime ? "닉네임을 정해 주세요" : "닉네임 바꾸기"}</h1>
      {Boolean(isFirstTime) && <p className="mt-2 text-body text-content-muted">추천 닉네임 그대로 시작해도 돼요.</p>}
      <div className="mt-8">
        <NicknameForm
          initialNickname={profile?.nickname ?? suggestNickname()}
          returnPath={backPath}
          submitLabel={isFirstTime ? "시작하기" : "저장하기"}
        />
      </div>
    </main>
  );
}
