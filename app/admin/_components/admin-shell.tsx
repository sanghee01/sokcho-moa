import type { ReactNode } from "react";
import { InternalTrafficMarker } from "@/components/analytics/internal-traffic-marker";
import { getButtonClassName } from "@/components/ui/button-styles";
import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { AdminNav } from "@/app/admin/_components/admin-nav";
import type { AdminSection } from "@/app/admin/_components/admin-sections";
import { signOutAction } from "@/features/auth/actions";

// 위쪽 상자에는 계정과 로그아웃만 둔다. 등록 버튼은 각 탭 안에, 메뉴는 아래 AdminNav에 있다(2026-12-09 사용자 결정).
export function AdminShell({ email, current, children }: { email: string; current: AdminSection; children: ReactNode }) {
  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* 이 기기의 GA 이벤트를 운영자 방문으로 표시해 GA 내부 트래픽 필터로 뺀다(2026-11-07). */}
      <InternalTrafficMarker />
      <header className="mb-4 flex items-center justify-between gap-4 rounded-card bg-surface-subtle p-5 ring-1 ring-line">
        <div className="min-w-0">
          <p className="text-label font-bold text-primary-text">속초모아 운영자</p>
          <p className="mt-1 truncate text-label font-normal text-content-subtle">{email}</p>
        </div>
        <form action={signOutAction} className="shrink-0">
          <FormSubmitButton idleLabel="로그아웃" pendingLabel="로그아웃 중…" className={getButtonClassName({ variant: "secondary" })} />
        </form>
      </header>
      <AdminNav current={current} />
      {children}
    </main>
  );
}
