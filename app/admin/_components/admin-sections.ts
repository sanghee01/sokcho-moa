// 관리자 메뉴는 역할별 두 묶음이다: 운영자가 사이트에 올리는 "게시 관리"와 방문자가 보낸 글을 보는 "접수 확인"(2026-12-09 사용자 결정, 이름은 2026-12-10).
// 예전에는 탭 7개와 헤더 버튼이 한 줄에 섞여 어떤 메뉴가 무엇을 하는지 헷갈렸다.
export const adminContentSections = [
  { id: "events", label: "행사" },
  { id: "places", label: "장소" },
  { id: "notices", label: "공지" },
  { id: "banners", label: "배너" },
] as const;

export const adminInboxSections = [
  { id: "reports", label: "제보" },
  { id: "feedback", label: "의견" },
] as const;

export type AdminSection =
  | (typeof adminContentSections)[number]["id"]
  | (typeof adminInboxSections)[number]["id"];

/** 메뉴에 없는 탭. 재수집 제외는 행사 탭 안의 버튼으로 들어가고, 메뉴에서는 "행사"가 선택된다. */
export type AdminTab = AdminSection | "exclusions";

const adminTabs: readonly AdminTab[] = [
  ...adminContentSections.map((section) => section.id),
  ...adminInboxSections.map((section) => section.id),
  "exclusions",
];

export function isAdminTab(value?: string): value is AdminTab {
  return adminTabs.some((tab) => tab === value);
}

export function adminTabHref(tab: AdminTab) {
  return tab === "events" ? "/admin" : `/admin?tab=${tab}`;
}

export function getAdminSectionOfTab(tab: AdminTab): AdminSection {
  return tab === "exclusions" ? "events" : tab;
}
