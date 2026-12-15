import Image from "next/image";
import type { PlacePhoto } from "@/features/places/model/place-photo";
import { toSafeHttpUrl } from "@/lib/url";

/**
 * 즐길거리 상세의 대표 사진과 출처 줄(.ai/DESIGN.md PlacePhoto).
 * 3:2 상자에 자리를 먼저 잡아 사진이 뜰 때 아래 내용이 밀리지 않게 한다. 첫 화면의 가장 큰 그림이라 바로 불러온다.
 * 파일은 올릴 때 크기를 줄여 두었으므로(폭 1200px WebP) next/image의 변환은 쓰지 않는다(행사 포스터와 같은 방식).
 * 출처 줄은 사진 바로 아래에 둔다. 재게시 조건이 출처 표시라 빼면 안 된다.
 */
export function PlacePhotoFigure({ photo }: { photo: PlacePhoto }) {
  const safeSourceUrl = toSafeHttpUrl(photo.sourceUrl);
  return (
    <figure className="mt-5">
      <div className="relative aspect-3/2 overflow-hidden rounded-card bg-surface-muted">
        <Image src={photo.url} alt={photo.alt} fill unoptimized loading="eager" fetchPriority="high" sizes="(min-width: 640px) 640px, 100vw" className="object-cover" />
      </div>
      <figcaption className="mt-2 flex justify-end text-right text-caption text-content-subtle">
        {safeSourceUrl !== null
          // 출처는 꼭 보여야 하지만 방문자가 자주 누르는 정보는 아니라 자리는 글자 높이만 차지하게 한다(2026-11-29).
          // 누르는 높이 44px은 링크 위아래로 넓힌 투명한 after 영역으로 지킨다. 고정 음수 margin은 긴 출처가 두 줄이 되면 사진에 붙었다.
          ? <a href={safeSourceUrl} target="_blank" rel="noreferrer" className="relative underline decoration-line-strong underline-offset-4 after:absolute after:inset-x-0 after:-inset-y-3.5">{photo.credit}<span className="sr-only">(새 창)</span></a>
          : <span>{photo.credit}</span>}
      </figcaption>
    </figure>
  );
}
