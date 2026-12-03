import type { Metadata } from "next";

export const reportPageMetadata: Metadata = {
  title: "제보하기",
  description: "속초모아에 아직 없는 행사·축제나 가볼만한 곳을 제보해 주세요.",
  alternates: { canonical: "/report" },
  robots: { index: false, follow: true },
};

export const contactPageMetadata: Metadata = {
  title: "문의",
  description: "속초모아에 행사를 제보하거나, 의견을 보내거나, 카카오톡으로 물어보세요.",
  alternates: { canonical: "/contact" },
  robots: { index: false, follow: true },
};

export const privacyPageMetadata: Metadata = {
  title: "개인정보 처리방침",
  description: "속초모아가 처리하는 정보, Google Analytics 사용과 쿠키 거부 방법, 문의처를 안내합니다.",
  alternates: { canonical: "/privacy" },
  robots: { index: false, follow: true },
};

export const feedbackPageMetadata: Metadata = {
  title: "의견 보내기",
  description: "속초모아를 사용하며 느낀 불편한 점, 개선 아이디어와 사용평을 보내 주세요.",
  alternates: { canonical: "/feedback" },
  robots: { index: false, follow: true },
};

// 로그인·개인 화면은 사람마다 내용이 다르고 검색으로 들어올 화면이 아니라 검색엔진에 올리지 않는다(2026-12-03).
export const loginPageMetadata: Metadata = {
  title: "로그인",
  description: "카카오나 Google 계정으로 속초모아에 로그인해 가고 싶은 행사와 장소를 저장하세요.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: true },
};

export const myPageMetadata: Metadata = {
  title: "저장 목록",
  description: "속초모아에서 저장한 행사와 가볼만한 곳을 다시 봅니다.",
  alternates: { canonical: "/my" },
  robots: { index: false, follow: true },
};

export const nicknamePageMetadata: Metadata = {
  title: "닉네임",
  description: "속초모아에서 쓸 닉네임을 정합니다.",
  alternates: { canonical: "/my/nickname" },
  robots: { index: false, follow: true },
};
