import type { Metadata } from "next";
import { LoginPanel } from "@/features/auth/components/login-panel";
import { NicknameForm } from "@/features/auth/components/nickname-form";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { readLoginRequest } from "@/features/auth/login-request";
import { suggestNickname } from "@/features/auth/model/nickname";
import { nicknamePath } from "@/features/auth/model/return-path";
import { getOwnProfile } from "@/features/auth/queries";
import { getVisitorIdentity } from "@/lib/auth/user";
import { nicknamePageMetadata } from "@/lib/seo/utility-page-metadata";

export const metadata: Metadata = nicknamePageMetadata;

const pageClassName = "mx-auto max-w-md px-4 pb-16 pt-8 lg:pt-12";
// 로그인 안내는 /login과 같은 여백으로 그린다.
const loginPageClassName = "mx-auto max-w-md px-4 pb-16 pt-12 lg:pt-20";

export default async function NicknamePage({ searchParams }: PageProps<"/my/nickname">) {
  const loginRequest = await readLoginRequest(await searchParams);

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
      <h1 className="text-title-1 text-content-strong lg:text-title-1-lg">{isFirstTime ? "닉네임을 정해 주세요" : "닉네임 바꾸기"}</h1>
      {Boolean(isFirstTime) && <p className="mt-2 text-body text-content-muted">추천 닉네임 그대로 시작해도 돼요.</p>}
      <div className="mt-8">
        <NicknameForm
          initialNickname={profile?.nickname ?? suggestNickname()}
          returnPath={loginRequest.returnPath}
          submitLabel={isFirstTime ? "시작하기" : "저장하기"}
        />
      </div>
      {/* 계정 화면(/my/account)이 생기기 전까지 로그아웃할 곳이 여기뿐이다. 계정 화면을 만들면 그쪽으로 옮긴다(2026-12-03). */}
      <div className="mt-10 border-t border-line pt-6">
        <SignOutButton />
      </div>
    </main>
  );
}
