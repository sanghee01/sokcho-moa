// 닉네임 규칙(2026-12-01 사용자 결정). DB 제약(profiles_nickname_format, profiles_nickname_not_reserved)과 같은 규칙이다.
// 로그인한 사람은 자기 token으로 DB API를 직접 부를 수 있어 규칙을 지키는 곳은 DB이고, 여기는 저장 전에 친절한 문장으로 알려 주려고 둔다.
// 규칙을 바꾸면 migration의 제약과 tests/unit/visitor-nickname.test.ts를 함께 바꾼다.

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 12;

/** 한글은 완성형(가~힣)만 받는다. "ㅋㅋ" 같은 낱자·공백·기호·이모지는 받지 않는다. */
export const NICKNAME_PATTERN = /^[가-힣a-zA-Z0-9]{2,12}$/;

/** 운영자를 사칭하는 낱말. 들어 있기만 해도, 영문 대소문자가 달라도 막는다. */
const RESERVED_NICKNAME_WORDS = ["관리자", "운영자", "속초모아", "admin"];

export function hasReservedNicknameWord(nickname: string) {
  const lowered = nickname.toLowerCase();
  return RESERVED_NICKNAME_WORDS.some((word) => lowered.includes(word));
}

/** 맥에서 입력한 한글은 자음·모음이 풀린 형태(NFD)로 올 수 있어 완성형(NFC)으로 바꾼 뒤 검사한다. */
export function normalizeNickname(value: string) {
  return value.normalize("NFC").trim();
}

const SUGGESTED_NICKNAME_PREFIXES = ["푸른", "맑은", "잔잔한", "반짝이는", "느긋한", "씩씩한"];
const SUGGESTED_NICKNAME_NOUNS = ["파도", "등대", "갈매기", "솔숲", "모래", "바다", "설악", "해변"];
const SUGGESTED_NICKNAME_NUMBER_COUNT = 9000;

/**
 * 첫 로그인 때 바로 저장하는 추천 닉네임(features/auth/oauth-callback.ts, 2026-12-03 사용자 결정).
 * 카카오·구글 이름은 실명인 경우가 많아 그대로 쓰지 않는다(2026-12-01 사용자 결정).
 * 가장 긴 조합이 "반짝이는갈매기" 7자 + 숫자 4자 = 11자라 12자를 넘지 않는다. 겹치는지는 저장할 때 DB가 확인한다.
 */
export function suggestNickname(random: () => number = Math.random) {
  const prefix = pickRandom(SUGGESTED_NICKNAME_PREFIXES, random);
  const noun = pickRandom(SUGGESTED_NICKNAME_NOUNS, random);
  const number = 1000 + Math.floor(random() * SUGGESTED_NICKNAME_NUMBER_COUNT);
  return `${prefix}${noun}${number}`;
}

function pickRandom(items: readonly string[], random: () => number) {
  return items[Math.floor(random() * items.length)];
}
