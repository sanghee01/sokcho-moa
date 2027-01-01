import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { getButtonClassName } from "@/components/ui/button-styles";
import { getFilterChipClassName } from "@/components/ui/filter-chip-styles";
import { TransitionLink } from "@/components/ui/transition-link";
import { toAdminEventListItem } from "@/features/events/admin/mappers";
import { EventReviewCard, EventReviewRow } from "@/features/events/admin/components/event-review-row";
import { ADMIN_EVENT_PAGE_SIZE, getAdminEvents, getAdminEventStatusCounts } from "@/features/events/admin/queries";
import { eventReviewStatuses, eventReviewStatusLabels, type EventReviewStatus } from "@/features/events/model/review-status";

function adminPageHref(page: number, status?: string) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin?${query}` : "/admin";
}

// 페이지 이동 버튼: 누를 수 있는 곳은 회색 보조 버튼, 지금 페이지는 연한 파랑, 갈 수 없는 이전·다음은 흐리게(높이 44px, 2026-11-07).
const pageLinkClassName = `${getButtonClassName({ variant: "neutral" })} min-w-11`;
const currentPageClassName = `${getButtonClassName({ variant: "tonal" })} min-w-11`;
const unavailablePageClassName = `${pageLinkClassName} pointer-events-none opacity-60`;

interface EventStatusFilter {
  /** 없으면 "전체" */
  status?: EventReviewStatus;
  label: string;
  count: number;
}

function paginationPages(currentPage: number, totalPages: number) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);

  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  if (currentPage <= 3) pages.add(4);
  if (currentPage >= totalPages - 2) pages.add(totalPages - 3);
  return [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
}

/** 관리자 대시보드의 "행사 관리" 탭: 검수 상태별 개수, 행사 표, 페이지 이동 */
export async function AdminEventsTab({ status, requestedPage }: { status?: EventReviewStatus; requestedPage: number }) {
  const [statusCounts, initialEventPage] = await Promise.all([
    getAdminEventStatusCounts(),
    getAdminEvents({ status, page: requestedPage }),
  ]);
  let eventPage = initialEventPage;
  const totalPages = Math.max(1, Math.ceil(eventPage.totalCount / ADMIN_EVENT_PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  // 범위를 넘는 페이지 번호는 마지막 페이지로 보여 준다.
  if (currentPage !== requestedPage) {
    eventPage = await getAdminEvents({ status, page: currentPage });
  }
  const { events } = eventPage;
  const eventItems = events.map(toAdminEventListItem);
  const statusFilters: EventStatusFilter[] = [
    { label: "전체", count: eventReviewStatuses.reduce((sum, key) => sum + statusCounts[key], 0) },
    ...eventReviewStatuses.map((key) => ({ status: key, label: eventReviewStatusLabels[key], count: statusCounts[key] })),
  ];

  return (
    <>
      <section aria-labelledby="admin-events-title">
        {/* 행사를 넣는 길(직접 등록·후보 JSON)과 재수집 제외를 행사 탭 안에 모은다(2026-12-09 사용자 결정). 직접 등록이 이 화면의 primary다. */}
        {/* 버튼 모양 링크라 모서리 스피너를 끈다. 44px 버튼에서는 글자 옆에 붙어 "["처럼 보였다(2026-11-07 사용자 결정). */}
        <AdminPageHeader
          title="행사 관리"
          titleId="admin-events-title"
          actions={<>
            <TransitionLink href="/admin/events/new" prefetch={false} showPendingIndicator={false} className={getButtonClassName({ variant: "primary" })}>행사 등록</TransitionLink>
            <TransitionLink href="/admin/import" prefetch={false} showPendingIndicator={false} className={getButtonClassName({ variant: "neutral" })}>후보 JSON</TransitionLink>
            <TransitionLink href="/admin?tab=exclusions" prefetch={false} showPendingIndicator={false} className={getButtonClassName({ variant: "neutral" })}>재수집 제외</TransitionLink>
          </>}
        />
        {/* 검수 상태 필터. 예전의 큰 숫자 카드 3개는 행사 탭에만 있어 탭을 바꿀 때마다 제목 줄이 오르내렸고 자리도 많이 차지했다.
            공개 화면 분야 칩(FilterChip)과 같은 모양의 한 줄로 바꿔 제목 줄을 다른 탭과 같은 자리에 둔다(2026-12-10 사용자 피드백). */}
        <nav aria-label="검수 상태" className="mb-4 flex flex-wrap gap-x-2">
          {statusFilters.map((filter) => {
            const isSelected = filter.status === status;
            return (
              <TransitionLink
                key={filter.status ?? "all"}
                href={adminPageHref(1, filter.status)}
                showPendingIndicator={false}
                aria-current={isSelected ? "page" : undefined}
                className="group inline-flex min-h-11 items-center"
              >
                <span className={`${getFilterChipClassName(isSelected)} gap-1.5`}>
                  {filter.label}
                  <span className="tabular-nums">{filter.count.toLocaleString("ko-KR")}</span>
                </span>
              </TransitionLink>
            );
          })}
        </nav>
        <div className="hidden overflow-x-auto rounded-card bg-surface ring-1 ring-line md:block">
          <table className="min-w-full text-left text-label">
            <thead className="bg-surface-subtle text-content-muted">
              <tr>
                <th className="px-4 py-3">행사</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">조회수</th>
                <th className="whitespace-nowrap px-4 py-3">출처</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">상태 · 삭제</th>
              </tr>
            </thead>
            <tbody>
              {eventItems.map((item) => <EventReviewRow key={item.id} event={item} />)}
              {eventItems.length === 0 && <tr><td colSpan={4} className="px-4 py-12 text-center text-content-subtle">이 상태의 행사가 없습니다.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="space-y-3 md:hidden">
          {eventItems.map((item) => <EventReviewCard key={item.id} event={item} />)}
          {eventItems.length === 0 && (
            <p className="rounded-card bg-surface px-4 py-12 text-center text-content-subtle ring-1 ring-line">
              이 상태의 행사가 없습니다.
            </p>
          )}
        </div>
        {eventPage.totalCount > 0 && (
          <nav aria-label="행사 목록 페이지 이동" className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-label font-medium text-content-muted">총 {eventPage.totalCount.toLocaleString("ko-KR")}건 · {currentPage} / {totalPages}페이지</p>
            <div className="flex items-center gap-1">
              {currentPage > 1 ? (
                <TransitionLink href={adminPageHref(currentPage - 1, status)} className={pageLinkClassName} aria-label="이전 페이지">이전</TransitionLink>
              ) : (
                <span className={unavailablePageClassName} aria-disabled="true">이전</span>
              )}
              {paginationPages(currentPage, totalPages).map((item, index, pages) => (
                <div key={item} className="contents">
                  {index > 0 && item - pages[index - 1] > 1 && <span className="px-1 text-content-subtle" aria-hidden="true">…</span>}
                  {item === currentPage ? (
                    <span className={currentPageClassName} aria-current="page">{item}</span>
                  ) : (
                    <TransitionLink href={adminPageHref(item, status)} className={pageLinkClassName}>{item}</TransitionLink>
                  )}
                </div>
              ))}
              {currentPage < totalPages ? (
                <TransitionLink href={adminPageHref(currentPage + 1, status)} className={pageLinkClassName} aria-label="다음 페이지">다음</TransitionLink>
              ) : (
                <span className={unavailablePageClassName} aria-disabled="true">다음</span>
              )}
            </div>
          </nav>
        )}
      </section>
    </>
  );
}
