import type { Metadata } from "next";
import type { ReactNode } from "react";

// 관리자 주소는 robots.txt로 크롤을 막아도 바깥 링크로 주소만 색인될 수 있어 noindex, nofollow를 둔다.
// 루트 layout의 홈 canonical·공유 정보(og·twitter)를 물려받지 않게 null로 지운다(2026-12-11 PR #15 리뷰).
// 인가는 여기서 하지 않는다. 각 page.tsx가 requireAdmin()을 부른다(app/AGENTS.md).
export const metadata: Metadata = {
  title: "관리자",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
