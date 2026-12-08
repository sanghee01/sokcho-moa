import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { AnalyticsMountTracking } from "@/components/analytics/analytics-mount-tracking";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { textLinkClassName } from "@/components/ui/link-styles";
import { BackToListLink } from "@/components/ui/back-to-list-link";
import { TransitionLink } from "@/components/ui/transition-link";
import { EventCard } from "@/features/events/components/event-card";
import { selectEventsNearPlace } from "@/features/events/model/location";
import { getAllPublicEvents } from "@/features/events/queries";
import { ActivityPlaceRow } from "@/features/places/components/activity-place-row";
import { PlaceActionBar } from "@/features/places/components/place-action-bar";
import { PlaceFactList } from "@/features/places/components/place-fact-list";
import { PlacePhotoFigure } from "@/features/places/components/place-photo";
import { PlaceStatusNote } from "@/features/places/components/place-status-note";
import {
  activityListPathForPlace,
  activityCategoryLabels,
  activityPlacePath,
  activityTagLabels,
  formatVerifiedOn,
  isActivityPlace,
  operationStatusLabels,
  selectSimilarPlaces,
} from "@/features/places/model/activity";
import { getPlacePhotoSize, selectPlacePhoto } from "@/features/places/model/place-photo";
import { getPlaceRegion } from "@/features/places/model/region";
import { getPublicPlaces } from "@/features/places/queries";
import {
  buildPlaceBreadcrumbItems,
  buildPlaceBreadcrumbStructuredData,
  buildPlaceSeoDescription,
  buildPlaceSeoTitle,
  buildPlaceStructuredData,
} from "@/features/places/seo";
import { getPublicEnv } from "@/lib/env";
import { withEmptyStaticParam } from "@/lib/static-params";
import { INDEXABLE_ROBOTS, SITE_NAME, SITE_OPEN_GRAPH_IMAGES } from "@/lib/seo/site-identity";

async function getActivityPlace(slug: string) {
  const place = (await getPublicPlaces()).find((item) => item.slug === slug);
  return place !== undefined && isActivityPlace(place) ? place : null;
}

export async function generateStaticParams() {
  return withEmptyStaticParam((await getPublicPlaces()).filter(isActivityPlace).map((place) => ({ slug: place.slug })), "slug");
}

export async function generateMetadata({ params }: PageProps<"/places/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const place = await getActivityPlace(slug);
  if (place === null) return { title: "장소를 찾을 수 없습니다" };
  const title = buildPlaceSeoTitle(place);
  const description = buildPlaceSeoDescription(place);
  const path = activityPlacePath(place.slug);
  const photo = selectPlacePhoto(place);
  // 사진이 없으면 사이트 기본 공유 이미지를 쓴다(행사 상세와 같은 이유: openGraph를 새로 정하면 루트의 기본 이미지를 물려받지 못한다).
  // 우리 사이트에 올린 사진은 크기를 함께 알려, 공유 미리보기가 사진을 받기 전에 자리를 잡게 한다(2026-11-30).
  const images = photo !== null
    ? [{ url: photo.url, alt: photo.alt, ...getPlacePhotoSize(photo.url) }]
    : SITE_OPEN_GRAPH_IMAGES;
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: INDEXABLE_ROBOTS,
    openGraph: { type: "website", locale: "ko_KR", url: path, siteName: SITE_NAME, title: place.name, description, images },
    twitter: { card: "summary_large_image", title: place.name, description, images },
  };
}

const sectionTitleClassName = "text-title-2 text-content-strong";
// 640px 한 단 안에서 쓰는 아래 목록 모양. 공용 목록(md 2열)·행사 카드 격자(md 3열·lg 4열)는 넓은 목록 화면용이라 이 화면에서만 줄인다(2026-11-22).
const similarPlaceListClassName = "border-t border-line";
const nearbyEventGridClassName = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4";

const sectionClassName = "mt-12";

// 없는 장소와 가볼만한 곳 분류가 없는 장소는 여기서 404로 끝낸다. 정적 생성(SSG) + 온디맨드 갱신이고, 운영 안내 기한과 근처 행사 상태는 브라우저 시각으로 보정한다(2026-12-08).
export default async function PlaceDetailPage({ params }: PageProps<"/places/[slug]">) {
  const { slug } = await params;
  const [places, events] = await Promise.all([getPublicPlaces(), getAllPublicEvents()]);
  const found = places.find((item) => item.slug === slug);
  if (found === undefined || !isActivityPlace(found)) notFound();
  const place = found;

  const siteUrl = getPublicEnv().NEXT_PUBLIC_SITE_URL;
  const renderedAt = new Date().toISOString();
  const nearbyEvents = selectEventsNearPlace(place, events);
  const similarPlaces = selectSimilarPlaces(place, places);
  const verifiedLabel = formatVerifiedOn(place.verifiedOn);
  const photo = selectPlacePhoto(place);
  const categoryLabel = activityCategoryLabels[place.activityCategory];
  const meta = [categoryLabel, ...place.tags.map((tag) => activityTagLabels[tag])].join(" · ");

  return (
    // PC도 가운데 한 단이다(본문 폭 640px + 좌우 여백, 2026-11-22 사용자 결정). 예전에는 main이 1152px이고 본문만 640px라 왼쪽에 붙고
    // 오른쪽이 비었으며, 아래 목록은 전체 폭·맨 아래 버튼은 가운데라 정렬이 셋으로 갈렸다. 행사 상세의 2단과 달리 글을 읽는 화면이다.
    <main id="main-content" className="mx-auto w-full max-w-172 px-4 pb-16 pt-6 sm:px-6 lg:pt-8">
      {/* 행사 상세(event_detail_viewed)와 같이 보일 때마다 센다. 예전에는 같은 장소를 연달아 보면 한 번만 셌다(onceKey, 2026-11-24 사용자 결정으로 통일). */}
      <AnalyticsMountTracking name="place_detail_viewed" properties={{ place_slug: place.slug, place_category: place.activityCategory, place_region: getPlaceRegion(place) ?? "unknown" }} shouldCountEachView />
      <JsonLd data={buildPlaceStructuredData(place, siteUrl)} />
      <JsonLd data={buildPlaceBreadcrumbStructuredData(place, siteUrl)} />
      {/* 맨 위의 "‹ 목록으로 돌아가기"(행사 상세와 같음, 2026-11-21 사용자 결정). 경로는 화면 읽기 프로그램용으로만 두되,
          안의 링크에 Tab 초점이 들어오면 보이게 한다(WCAG 2.4.7: 보이지 않는 곳에 초점이 머물지 않게). */}
      <div className="-mt-4 mb-3">
        <BackToListLink href={activityListPathForPlace(place)} pendingLabel="가볼만한 곳 목록 불러오는 중" />
      </div>
      <nav aria-label="현재 위치" className="sr-only text-label font-normal text-content-subtle focus-within:not-sr-only focus-within:mb-3 focus-within:block">
        {buildPlaceBreadcrumbItems(place).map((item) => (
          <Fragment key={item.path}>
            <TransitionLink href={item.path} showPendingIndicator={false} className="text-primary-text hover:underline">{item.name}</TransitionLink>{" "}
            <span aria-hidden="true">/</span>{" "}
          </Fragment>
        ))}
        {place.name}
      </nav>

      {/* 글을 읽는 화면이라 본문 최대 폭 40rem. 제목 → 사진 → 핵심 정보 순서다(버튼은 하단 행동 바). 사진을 맨 위에 두지 않는 이유:
          사진 없는 장소와 윗부분이 같아지고, 검색으로 들어온 방문자가 제목으로 맞는 페이지인지 먼저 확인하며,
          이 화면의 목표가 핵심 정보와 공식 사이트로 가는 버튼이기 때문이다(2026-11-21). */}
      <article>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <p className="text-caption font-medium text-primary-text">{meta}</p>
          {place.operationStatus !== "open" && <Badge tone={place.operationStatus === "closed" ? "muted" : "danger"}>{operationStatusLabels[place.operationStatus]}</Badge>}
        </div>
        <h1 className="mt-2 text-title-1 text-content-strong lg:text-title-1-lg">{place.name}</h1>
        {place.summary !== null && <p className="mt-2 text-body text-content-muted">{place.summary}</p>}
        <PlaceStatusNote statusNote={place.statusNote} statusNoteUntil={place.statusNoteUntil} renderedAt={renderedAt} />
        {/* 행사 상세와 같은 하단 행동 바다. 모바일은 화면 아래에 고정되고 lg에서는 이 자리(제목 아래)에 놓인다(2026-11-29 사용자 결정). */}
        <PlaceActionBar place={place} />
        {photo !== null && <PlacePhotoFigure photo={photo} />}
        <PlaceFactList place={place} />

        {place.description !== null && (
          <section aria-labelledby="introduction-title" className={sectionClassName}>
            <h2 id="introduction-title" className={sectionTitleClassName}>소개</h2>
            <p className="mt-3 whitespace-pre-line text-body text-content">{place.description}</p>
          </section>
        )}

        {place.cautions.length > 0 && (
          <section aria-labelledby="cautions-title" className={sectionClassName}>
            <h2 id="cautions-title" className={sectionTitleClassName}>가기 전에 확인하세요</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-body text-content">
              {place.cautions.map((caution) => <li key={caution}>{caution}</li>)}
            </ul>
          </section>
        )}

        {/* 상시 정보는 조용히 낡는다. 언제 확인한 값인지와 바로잡을 길을 한 줄로 둔다(2026-11-21, Stanford Web Credibility Guidelines 8번).
            "운영시간과 요금은 시즌에 따라 바뀝니다…" 문장은 거의 모든 장소에 되풀이되고 목록 위 안내 띠와 같은 말이라 뺐다(2026-11-21 사용자 결정). */}
        <p className="mt-10 flex flex-wrap items-center gap-x-2 text-caption text-content-subtle">
          {verifiedLabel !== null && <span className="font-medium text-content-muted">{verifiedLabel}</span>}
          <TransitionLink href="/feedback" showPendingIndicator={false} className={textLinkClassName}>정보가 다른가요? 알려 주세요</TransitionLink>
        </p>
      </article>

      {nearbyEvents.length > 0 && (
        <section aria-labelledby="nearby-events-title" className={sectionClassName}>
          <h2 id="nearby-events-title" className={sectionTitleClassName}>근처에서 열리는 행사</h2>
          <div className={`mt-4 ${nearbyEventGridClassName}`}>{nearbyEvents.map((event) => <EventCard key={event.id} event={event} contentSource="place_detail" renderedAt={renderedAt} />)}</div>
        </section>
      )}

      {similarPlaces.length > 0 && (
        <section aria-labelledby="similar-title" className={sectionClassName}>
          <h2 id="similar-title" className={sectionTitleClassName}>{categoryLabel} 다른 곳</h2>
          <ul className={`mt-3 ${similarPlaceListClassName}`}>
            {similarPlaces.map((item) => <ActivityPlaceRow key={item.id} place={item} showCategory={false} contentSource="similar_places" />)}
          </ul>
        </section>
      )}

      {/* 행사 상세처럼 맨 아래에도 목록으로 돌아가는 버튼을 둔다(2026-11-21 사용자 결정). */}
      <div className={`${sectionClassName} flex justify-center`}>
        <BackToListLink href={activityListPathForPlace(place)} pendingLabel="가볼만한 곳 목록 불러오는 중" appearance="button" />
      </div>
    </main>
  );
}
