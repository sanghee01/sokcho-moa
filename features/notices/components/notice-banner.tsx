import { Megaphone } from "lucide-react";
import Link from "next/link";
import { iconProps } from "@/components/ui/icon";
import { NoticeBannerFrame } from "@/features/notices/components/notice-banner-frame";
import {
  DISMISSED_NOTICE_STORAGE_KEY,
  NOTICE_BANNER_DAYS,
  noticeKindLabels,
  noticePath,
} from "@/features/notices/model/notice";
import { getBannerNotice } from "@/features/notices/queries";
import { analyticsData } from "@/lib/analytics/events";
import { DAY_MS } from "@/lib/seoul-time";
import { toInlineScriptExpression } from "@/features/notices/model/inline-script";
import { isUuid } from "@/lib/uuid";

/**
 * 새 공지를 헤더 아래 한 줄로 알린다(.ai/DESIGN.md NoticeBanner). 공개한 지 14일이 지나지 않은 가장 최근 글 하나만 보인다.
 * 닫은 방문자나 14일 노출 기한이 지난 경우 화면이 덜컹거리지 않도록, 띠 바로 뒤의 inline script가 첫 그리기 전에 숨긴다(2026-12-08).
 * 전역 layout에 있어 시간 기반 ISR을 걸면 모든 페이지가 주기적으로 재검증되므로, 공지 저장 시 온디맨드 갱신 + 클라이언트 만료 숨김을 쓴다.
 * 홈·분야 목록에서도 같은 띠로 알린다. 위쪽 배너는 "지금 많이 보는 행사"만 둔다(2026-11-21 사용자 결정).
 */
export async function NoticeBanner() {
  const notice = await getBannerNotice();
  // id를 script 안에 넣으므로 uuid 모양일 때만 그린다.
  if (notice === null || !isUuid(notice.id)) return null;
  const publishedMs = Date.parse(notice.publishedAt);
  const expiresAtMs = Number.isNaN(publishedMs) ? 0 : publishedMs + NOTICE_BANNER_DAYS * DAY_MS;
  const hideBeforePaintScript = `(function(){try{var el=document.currentScript.previousElementSibling;if(!el)return;if(Date.now()>=${expiresAtMs}||window.localStorage.getItem(${toInlineScriptExpression(DISMISSED_NOTICE_STORAGE_KEY)})===${toInlineScriptExpression(notice.id)}){el.hidden=true}}catch(e){}})()`;

  return (
    <>
      <NoticeBannerFrame noticeId={notice.id} noticeKind={notice.kind}>
        <Link href={noticePath(notice.id)} {...analyticsData("notice_banner_clicked", { notice_id: notice.id, notice_kind: notice.kind })} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-label text-content-strong">
          <Megaphone {...iconProps} size={16} className="shrink-0 text-primary-text" />
          <span className="shrink-0 font-semibold text-primary-text">{noticeKindLabels[notice.kind]}</span>
          <span className="truncate font-medium">{notice.title}</span>
        </Link>
      </NoticeBannerFrame>
      <script dangerouslySetInnerHTML={{ __html: hideBeforePaintScript }} />
    </>
  );
}
