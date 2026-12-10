import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button-styles";
import { TransitionLink } from "@/components/ui/transition-link";
import { getAdminHomeBanners } from "@/features/banners/admin/queries";

/** 관리자 대시보드의 "배너" 탭. 공개 배너는 방문자가 보는 순서대로 위에 있다. */
export async function AdminBannersTab() {
  const banners = await getAdminHomeBanners();
  return (
    <section className="mt-10" aria-labelledby="admin-banners-title">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 id="admin-banners-title" className="text-title-2 text-content-strong">배너 {banners.length}개</h1>
        <TransitionLink href="/admin/banners/new" showPendingIndicator={false} className={getButtonClassName({ variant: "tonal" })}>배너 추가</TransitionLink>
      </div>
      {banners.length === 0 && <p className="rounded-card bg-surface p-6 text-content-muted ring-1 ring-line">아직 등록한 배너가 없습니다. 공개한 배너가 없으면 홈 위쪽 배너 자리가 비어 있습니다.</p>}
      <div className="grid gap-3">
        {banners.map((row) => (
          <TransitionLink key={row.id} href={`/admin/banners/${row.id}`} className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-4 rounded-card bg-surface p-4 ring-1 ring-line hover:ring-primary">
            <div className="relative aspect-2/1 w-32 overflow-hidden rounded-control bg-surface-muted">
              <Image src={row.mobile_image_url} alt={row.title} fill unoptimized sizes="128px" className="object-cover" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={row.is_published ? "success" : "muted"}>{row.is_published ? "공개" : "비공개"}</Badge>
                {row.desktop_image_url === null && <span className="text-caption text-content-subtle">PC 이미지 없음</span>}
              </div>
              <p className="mt-2 truncate font-semibold text-content-strong">{row.title}</p>
              <p className="mt-1 truncate text-caption text-content-subtle">{row.link_url}</p>
            </div>
          </TransitionLink>
        ))}
      </div>
    </section>
  );
}
