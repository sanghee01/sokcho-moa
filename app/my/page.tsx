import { Bookmark, Pencil } from "lucide-react";
import type { Metadata } from "next";
import { getButtonClassName } from "@/components/ui/button-styles";
import { iconProps } from "@/components/ui/icon";
import { TransitionLink } from "@/components/ui/transition-link";
import { LoginPanel } from "@/features/auth/components/login-panel";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { WithdrawControl } from "@/features/auth/components/withdraw-control";
import { readLoginRequest } from "@/features/auth/login-request";
import { nicknamePath } from "@/features/auth/model/return-path";
import { getOwnProfile } from "@/features/auth/queries";
import { EventCard, eventCardGridClassName } from "@/features/events/components/event-card";
import { getAllPublicEvents } from "@/features/events/queries";
import { ActivityPlaceRow, activityPlaceListClassName } from "@/features/places/components/activity-place-row";
import { isActivityPlace } from "@/features/places/model/activity";
import { getPublicPlaces } from "@/features/places/queries";
import { MY_PATH, selectSavedItems, splitSavedEvents } from "@/features/saved/model/saved-content";
import { getSavedIds } from "@/features/saved/queries";
import { getVisitorIdentity } from "@/lib/auth/user";
import { myPageMetadata } from "@/lib/seo/utility-page-metadata";

export const metadata: Metadata = myPageMetadata;

const pageClassName = "mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:pt-8";
// 로그인 안내는 /login과 같은 여백으로 그린다.
const loginPageClassName = "mx-auto max-w-md px-4 pb-16 pt-12 lg:pt-20";
const sectionTitleClassName = "text-title-2 text-content-strong";
// 닉네임 옆 연필. 글자 없는 아이콘이라 누르는 자리만 44×44px로 잡는다.
const editNicknameLinkClassName = "flex size-11 shrink-0 items-center justify-center rounded-control text-content-muted hover:bg-surface-subtle hover:text-content-strong";

/**
 * MY: 저장한 행사와 저장한 곳. 탭으로 나누지 않고 한 화면에 두 묶음을 세로로 두며, 저장한 것이 있는 묶음만 보인다(2026-12-01 결정).
 * 저장한 id만 개인 조회(RLS)로 읽고, 카드에 쓰는 내용은 모두가 함께 쓰는 공개 목록 캐시에서 고른다. 그래서 비공개로 바뀐 행사·장소는 빠진다.
 * feature끼리는 서로의 model만 가져올 수 있어 조립은 이 페이지가 한다(지도 탭과 같은 방식).
 */
export default async function MyPage({ searchParams }: PageProps<"/my">) {
  const loginRequest = await readLoginRequest(await searchParams, MY_PATH);
  const visitor = await getVisitorIdentity();

  // 로그인하지 않았으면 다른 주소로 보내지 않고 이 자리에 로그인 안내를 그린다. 로그인하면 이 화면으로 돌아온다.
  if (!visitor) {
    return (
      <main id="main-content" className={loginPageClassName}>
        <LoginPanel {...loginRequest} />
      </main>
    );
  }

  const [savedIds, events, places, profile] = await Promise.all([
    getSavedIds(visitor.id),
    getAllPublicEvents(),
    getPublicPlaces(),
    getOwnProfile(),
  ]);
  const savedEvents = splitSavedEvents(selectSavedItems(savedIds.eventIds, events));
  const savedPlaces = selectSavedItems(savedIds.placeIds, places).filter(isActivityPlace);
  const hasSavedEvents = savedEvents.current.length > 0 || savedEvents.past.length > 0;
  const hasSavedPlaces = savedPlaces.length > 0;

  return (
    <main id="main-content" className={pageClassName}>
      {/* 프로필 머리(2026-12-03 사용자 결정, 시안 A): 내 화면임을 닉네임으로 먼저 보이고, 바로 옆 연필로 닉네임을 바꾼다.
          처음에는 오른쪽 끝에 "계정" 아이콘을 뒀는데, 가서 할 수 있는 일이 닉네임 바꾸기뿐이라 연필로 바꿨다(2026-12-03 사용자 결정).
          화면 이름("저장 목록")은 하단 탭이 이미 알려 주므로 화면 읽기 프로그램용으로만 둔다(.ai/DESIGN.md 페이지 제목 규칙).
          프로필 사진은 두지 않는다(카카오·구글 사진을 쓰지 않기로 함). */}
      <h1 className="sr-only">저장 목록</h1>
      <div className="flex items-center gap-1">
        {/* 닉네임은 Clarity 녹화에서 가린다. MY 화면은 녹화하되 누구인지 알 수 있는 글자만 뺀다(2026-12-03 사용자 결정). 닉네임 화면의 입력칸은 Clarity가 늘 가린다. */}
        <p data-clarity-mask="true" className="min-w-0 break-all text-title-1 text-content-strong lg:text-title-1-lg">
          {profile === null ? "닉네임을 정해 주세요" : `${profile.nickname} 님`}
        </p>
        <TransitionLink href={nicknamePath(MY_PATH)} showPendingIndicator={false} aria-label={profile === null ? "닉네임 정하기" : "닉네임 바꾸기"} className={editNicknameLinkClassName}>
          <Pencil {...iconProps} size={18} />
        </TransitionLink>
      </div>

      {!hasSavedEvents && !hasSavedPlaces && (
        <div className="mx-auto mt-12 max-w-xs text-center">
          <Bookmark {...iconProps} size={28} className="mx-auto text-content-subtle" />
          <p className="mt-3 text-title-2 text-content-strong">가고 싶은 곳을 모아 보세요</p>
          <p className="mt-2 text-body text-content-muted">행사나 장소 화면에서 저장을 누르면 여기에 모여요.</p>
          {/* 두 버튼을 색으로 구분한다(2026-12-03 사용자 요청). 이 화면의 주된 다음 행동인 행사는 primary, 나란한 보조 행동인 가볼만한 곳은 tonal이다(.ai/DESIGN.md Button). */}
          <div className="mt-6 flex flex-col gap-2">
            <TransitionLink href="/" pendingLabel="행사 목록 불러오는 중" showPendingIndicator={false} className={getButtonClassName({ variant: "primary", width: "full" })}>행사 보러 가기</TransitionLink>
            <TransitionLink href="/places" pendingLabel="가볼만한 곳 목록 불러오는 중" showPendingIndicator={false} className={getButtonClassName({ variant: "tonal", width: "full" })}>가볼만한 곳 보러 가기</TransitionLink>
          </div>
        </div>
      )}

      {Boolean(hasSavedEvents) && (
        <section aria-labelledby="saved-events-title" className="mt-8">
          <h2 id="saved-events-title" className={sectionTitleClassName}>저장한 행사</h2>
          {savedEvents.current.length > 0 && (
            <div className={`mt-4 ${eventCardGridClassName}`}>
              {savedEvents.current.map((event) => <EventCard key={event.id} event={event} contentSource="saved_list" />)}
            </div>
          )}
          {savedEvents.past.length > 0 && (
            <>
              <h3 className="mt-8 text-label font-semibold text-content-muted">지난 행사</h3>
              <div className={`mt-3 ${eventCardGridClassName}`}>
                {savedEvents.past.map((event) => <EventCard key={event.id} event={event} contentSource="saved_list" headingLevel={4} />)}
              </div>
            </>
          )}
        </section>
      )}

      {Boolean(hasSavedPlaces) && (
        <section aria-labelledby="saved-places-title" className="mt-12">
          <h2 id="saved-places-title" className={sectionTitleClassName}>저장한 곳</h2>
          <ul className={`mt-3 ${activityPlaceListClassName}`}>
            {savedPlaces.map((place) => <ActivityPlaceRow key={place.id} place={place} contentSource="saved_list" />)}
          </ul>
        </section>
      )}

      {/* 로그아웃은 MY 맨 아래에 둔다(2026-12-03 사용자 결정: 닉네임 화면 안에만 있어 찾기 어려웠음). 드물게 누르는 버튼이라 글자 폭으로 작게 둔다.
          탈퇴도 여기에 둔다(2026-12-03 사용자 결정: 계정 화면을 따로 만들지 않음). 실수로 누르지 않게 글자 링크로 낮추고 확인 창을 거친다. */}
      <div className="mt-16 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-6">
        <SignOutButton width="content" />
        <WithdrawControl />
      </div>
    </main>
  );
}
