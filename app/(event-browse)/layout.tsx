import type { ReactNode } from "react";
import { CategoryNavigation } from "@/features/events/components/browse/category-navigation";

/**
 * 행사 목록(/events)과 분야(주제) 목록이 함께 쓰는 틀. 분야 탭을 여기에 두어 탭을 바꿀 때 아래 목록만 다시 불러온다.
 * 관리자 홈 배너는 홈(/)에만 둔다(2026-12-11 사용자 결정). 홈 개편(2026-12-09) 때 목록을 따라 /events에도 남겼다가 뺐다.
 * 이 묶음에는 loading.tsx를 두지 않는다. 있으면 제목(h1)과 행사 목록이 HTML의 푸터 뒤 숨김 영역으로 가서
 * JS를 실행하지 않는 크롤러가 못 읽을 수 있다. 탭을 바꾸는 동안에는 이전 목록이 남고, 누른 분야 탭이 먼저 선택된다(2026-11-15).
 */
export default function EventBrowseLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-2 sm:px-6 lg:pt-3">
        <CategoryNavigation />
      </div>
      {children}
    </>
  );
}
