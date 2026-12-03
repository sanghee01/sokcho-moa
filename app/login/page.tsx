import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginPanel } from "@/features/auth/components/login-panel";
import { readLoginRequest } from "@/features/auth/login-request";
import { getVisitorIdentity } from "@/lib/auth/user";
import { loginPageMetadata } from "@/lib/seo/utility-page-metadata";

export const metadata: Metadata = loginPageMetadata;

// 제목과 버튼 두 개뿐인 짧은 화면이라 위 여백을 넉넉히 둔다.
const loginPageClassName = "mx-auto max-w-md px-4 pb-16 pt-12 lg:pt-20";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const loginRequest = await readLoginRequest(await searchParams);
  // 이미 로그인한 사람이 다시 들어오면(뒤로 가기 등) 보던 화면으로 돌려보낸다.
  if (await getVisitorIdentity()) redirect(loginRequest.returnPath);

  return (
    <main id="main-content" className={loginPageClassName}>
      <LoginPanel {...loginRequest} />
    </main>
  );
}
