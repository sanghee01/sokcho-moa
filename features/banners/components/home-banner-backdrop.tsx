import Image from "next/image";

/**
 * 배너 이미지 뒤에 까는 같은 이미지의 흐린 배경. 이미지는 자르지 않고 가운데에 두므로, 자리 비율과 다른 이미지의 남는 곳을 이 배경이 채운다
 * (2026-12-09 사용자 결정, 행사 포스터 배경과 같은 방식). 비율이 맞는 이미지는 위 그림이 꽉 덮어 보이지 않는다.
 * 홈 배너와 관리자 미리보기가 함께 써서 관리자가 실제 모습을 미리 본다.
 */
export function HomeBannerBackdrop({ src, title, className = "" }: { src: string; title: string; className?: string }) {
  return (
    // 화면 읽기 프로그램은 건너뛰되, 검색 수집 로봇의 빈 alt="" 경고를 막으려고 이름을 넣는다(2026-12-06 결정과 같음).
    <div aria-hidden="true" className={`absolute inset-0 ${className}`}>
      <div className="absolute inset-0 scale-125 blur-2xl">
        <Image src={src} alt={`${title} 배경`} fill unoptimized sizes="20vw" className="object-cover" />
      </div>
      <div className="absolute inset-0 bg-image-scrim" />
    </div>
  );
}
