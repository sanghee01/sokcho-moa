import {
  ACTIVITY_LIST_PATH,
  activityCategoryLabels,
  activityCategoryPath,
  activityPlacePath,
  type ActivityCategory,
} from "@/features/places/model/activity";
import type { ActivityPlace } from "@/features/places/model/place";
import { selectPlacePhoto } from "@/features/places/model/place-photo";
import { choiceOfRegion, DEFAULT_LIST_REGION, filterPlacesByRegion, getPlaceRegion, placeRegionHref, placeRegionLabels } from "@/features/places/model/region";
import { SITE_NAME } from "@/lib/seo/site-identity";
import { absoluteUrl } from "@/lib/url";

export const ACTIVITY_LIST_TITLE = "속초 가볼만한 곳";

/**
 * 목록 페이지의 검색 결과 설명. 화면에는 쓰지 않는 문장이라 여기에만 둔다(.ai/DESIGN.md Do's and Don'ts).
 * 예시 장소는 목록이 처음 보이는 지역(속초)에서 고른다. 제목 "속초 가볼만한 곳"과 화면에 맞춘다(2026-11-22).
 */
export function buildActivityListDescription(places: readonly ActivityPlace[], category?: ActivityCategory) {
  const defaultRegionPlaces = filterPlacesByRegion(places, DEFAULT_LIST_REGION);
  const names = (defaultRegionPlaces.length > 0 ? defaultRegionPlaces : places).slice(0, 4).map((place) => place.name).join(", ");
  const subject = category === undefined ? "속초 가볼만한 곳: 해변·호수 같은 명소와 워터파크, 전시, 전망대, 바다 레저, 소품·기념품, 책방·북카페·도서관" : `속초 ${activityCategoryLabels[category]}`;
  const examples = names ? ` ${names} 등의` : "";
  return `${subject} 정보를 모았습니다.${examples} 운영시간, 요금, 위치와 공식 홈페이지를 확인하세요.`;
}

/**
 * 분류 페이지(/places/category/*)의 검색 결과 제목. 그 분류의 속초 장소(목록이 처음 보이는 지역) 절반 이상에 있는 항목만 약속한다.
 * 예전에는 모든 분류가 "운영시간·요금 안내"였는데, 자연·명소는 대부분 운영시간이 없었다(2026-11-22 리뷰, 상세 제목과 같은 규칙).
 */
export function buildActivityCategorySeoTitle(places: readonly ActivityPlace[], category: ActivityCategory) {
  const inCategory = places.filter((place) => place.activityCategory === category);
  const defaultRegionPlaces = filterPlacesByRegion(inCategory, DEFAULT_LIST_REGION);
  const basis = defaultRegionPlaces.length > 0 ? defaultRegionPlaces : inCategory;
  const facts = [
    isCommonFact(basis, (place) => place.hoursSummary !== null) ? "운영시간" : null,
    isCommonFact(basis, (place) => place.priceSummary !== null) ? "요금" : null,
    "위치",
  ].filter((fact) => fact !== null).join("·");
  return `속초 ${activityCategoryLabels[category]} ${facts} 안내`;
}

/** 장소 절반 이상에 있는 항목인지 */
function isCommonFact(places: readonly ActivityPlace[], hasFact: (place: ActivityPlace) => boolean) {
  return places.length > 0 && places.filter(hasFact).length * 2 >= places.length;
}

/** 루트 layout의 " | 속초모아"(7자)를 합쳐 검색 결과 권장 길이(30~45자) 안에 들게 하는 제목 최대 길이 */
const MAX_PLACE_SEO_TITLE_LENGTH = 38;
/** 검색 결과 설명 권장 길이(80~140자)의 상한과 추가 소개를 붙일 기준 */
const MAX_PLACE_SEO_DESCRIPTION_LENGTH = 140;
const MIN_PLACE_SEO_DESCRIPTION_LENGTH = 85;
/** 시즌·공사 기간처럼 날짜가 적힌 문구를 골라낸다. 검색 결과에 지난 날짜가 남지 않게 하려는 것이다. */
const DATED_INFO_PATTERN = /\d{4}\.\d{1,2}\.\d{1,2}|\d{1,2}\.\d{1,2}\s*~\s*\d{1,2}\.\d{1,2}|\d{1,2}월\s*\d{1,2}일/;
const SEASONAL_HOURS_PREFIX_PATTERN = /^시즌별로\s*다름\.?/;

function stripParentheses(value: string) {
  return value.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
}

function stripTrailingPunctuation(value: string) {
  return value.replace(/[.!?]+$/, "").trim();
}

function isFreeAdmission(priceSummary: string | null) {
  if (priceSummary === null) return false;
  return /^(?:입장\s*)?무료(?=$|[(\s,·])|^입장료\s*없음|^개인\s*무료/.test(priceSummary.trim());
}

function isSeasonalPrice(priceSummary: string | null) {
  if (priceSummary === null) return false;
  return DATED_INFO_PATTERN.test(priceSummary) || priceSummary.includes("시즌");
}

function isFreeParking(parkingSummary: string | null) {
  if (parkingSummary === null) return false;
  const trimmed = parkingSummary.trim();
  // 시간 제한·이용객 조건·만차 시 유료가 섞인 주차는 "무료주차"로 단정하지 않는다.
  if (/유료|시간\s*무료|지원\s*없음|만차|조건|이용객|참가자/.test(trimmed)) return false;
  return trimmed.includes("무료");
}

function getPlaceHoursLabel(hoursSummary: string | null) {
  if (hoursSummary === null) return null;
  if (hoursSummary.includes("입산")) return "입산시간";
  if (hoursSummary.includes("운행시간") || hoursSummary.includes("운항")) return "운행시간";
  return "운영시간";
}

function extractTitlePriceFact(priceSummary: string | null) {
  if (priceSummary === null) return null;
  if (isFreeAdmission(priceSummary)) return "입장 무료";
  if (isSeasonalPrice(priceSummary)) return null;
  const cleaned = stripParentheses(priceSummary);
  const match = /(?:대인|성인|어른|개인|일반|1인|편도|왕복)[^·,/.]*?(\d{1,3}(?:,\d{3})+원|\d+원)/.exec(cleaned);
  return match === null ? null : `요금 ${match[1]}`;
}

function extractShortHours(hoursSummary: string | null) {
  if (hoursSummary === null) return null;
  if (SEASONAL_HOURS_PREFIX_PATTERN.test(hoursSummary.trim())) return null;
  const sentences = hoursSummary
    .split(/\.\s+/)
    .map((sentence) => stripTrailingPunctuation(stripParentheses(sentence)))
    .filter((sentence) => sentence !== "" && !DATED_INFO_PATTERN.test(sentence));
  if (sentences.length === 0) return null;
  const primary = stripTrailingPunctuation(
    sentences[0].replace(/,\s*(?:마감\s*\d+분\s*전|입장|발권|매표|종료|예약).*$/, ""),
  );
  if (primary === "" || primary.length > 42 || /홈페이지|예약 시 확인|계절·날씨|변동|다름|대체로|전화/.test(primary)) {
    return null;
  }
  return primary;
}

function extractTitleShortHours(hoursSummary: string | null) {
  const shortHours = extractShortHours(hoursSummary);
  if (shortHours === null) return null;
  if (
    shortHours.length <= 16
    && /^(?:매일|평일|주말|[월화수목금토일]|\d{1,2}:)/.test(shortHours)
    && /\d{1,2}:\d{2}~\d{1,2}:\d{2}/.test(shortHours)
    && !/,|·/.test(shortHours)
  ) {
    return shortHours;
  }
  return null;
}

function extractDescriptionPrice(priceSummary: string | null) {
  if (priceSummary === null) return null;
  if (isFreeAdmission(priceSummary)) return "입장 무료";
  if (isSeasonalPrice(priceSummary)) return null;
  const cleaned = stripTrailingPunctuation(stripParentheses(priceSummary));
  const firstSentence = cleaned.split(/\.\s+/)[0]?.trim() ?? "";
  // 천 단위 쉼표(16,000원)를 자르지 않도록 쉼표 뒤에 공백이 있는 구분만 나눈다.
  const segments = firstSentence.split(/,\s+|\s+\/\s+/).map((segment) => segment.trim()).filter(Boolean);
  let chosen = segments[0] ?? "";
  if (chosen.length > 40) {
    chosen = chosen.split(/\s*·\s*/).filter(Boolean).slice(0, 2).join(" · ");
  } else if (segments.length > 1 && `${chosen}, ${segments[1]}`.length <= 40) {
    chosen = `${chosen}, ${segments[1]}`;
  }
  if (chosen === "" || chosen.length > 44) return null;
  if (/요금|입장료|무료/.test(chosen) || /^(?:입장|케이블카|온천욕|사우나|뮤지엄|통합|보트|입문|공예|해설사|퍼블릭|세일|종일권|주간권)/.test(chosen)) {
    return chosen;
  }
  return `요금 ${chosen}`;
}

function extractDescriptionParking(parkingSummary: string | null) {
  if (parkingSummary === null) return null;
  if (isFreeParking(parkingSummary)) return "무료 주차";
  const cleaned = stripTrailingPunctuation(stripParentheses(parkingSummary)).split(/\.\s+/)[0]?.trim() ?? "";
  if (cleaned !== "" && cleaned.length <= 26 && !/없어|이용해요|있어요|있어/.test(cleaned)) {
    if (cleaned === "유료") return "유료 주차";
    return cleaned.includes("주차") ? cleaned : `${cleaned} 주차`;
  }
  if (parkingSummary.includes("유료")) return "유료 주차";
  if (/주차장\s*있|주차\s*가능/.test(parkingSummary)) return "주차 가능";
  return null;
}

function extractDescriptionClosed(closedSummary: string | null, operationStatus: ActivityPlace["operationStatus"]) {
  if (operationStatus === "temporarily_closed") return "현재 임시 통제 중";
  if (operationStatus === "seasonal_closed") return "현재 시즌 휴장 중";
  if (closedSummary === null) return null;
  if (closedSummary.includes("출입 제한")) {
    const cleaned = stripTrailingPunctuation(closedSummary.trim());
    return cleaned.length <= 32 ? cleaned : "평소 일반인 출입 제한";
  }
  if (closedSummary.trim().startsWith("연중무휴")) return "연중무휴";
  const cleaned = stripTrailingPunctuation(stripParentheses(closedSummary));
  if (cleaned !== "" && cleaned.length <= 16 && !cleaned.includes("정기 휴무 없음")) {
    return /휴무|휴장|통제/.test(cleaned) ? cleaned : `${cleaned} 휴무`;
  }
  return null;
}

function extractFirstCleanSentence(description: string | null) {
  if (description === null) return null;
  const first = description.replace(/\n+/g, " ").trim().split(/(?<=[.!?])\s+/)[0]?.trim() ?? "";
  if (first === "" || DATED_INFO_PATTERN.test(first)) return null;
  return first;
}

/**
 * 장소 상세의 검색 결과 제목. 데이터에 실제로 있는 핵심 사실(입장 무료·상시 대표 요금·짧은 운영시간·무료주차·출입 제한 등)을
 * 먼저 드러내 클릭 판단을 돕고, 날짜가 든 시즌 요금·시간은 낡은 숫자 대신 "시즌별 요금"처럼 항목명으로 적는다(2026-12-06 SEO 개선).
 * 고성·양양 장소는 지역 이름으로 시작한다("고성 가진해변 …"). 속초 사이트라 지역이 없으면 속초 장소로 읽혔다(2026-11-30 SEO 점검).
 */
export function buildPlaceSeoTitle(place: ActivityPlace) {
  const region = getPlaceRegion(place);
  const regionLabel = region === null || region === "sokcho" ? null : placeRegionLabels[region];
  const name = PLACE_SEO_TITLE_NAMES[place.slug] ?? place.name;
  const subject = regionLabel === null || name.startsWith(regionLabel) ? name : `${regionLabel} ${name}`;

  if (place.operationStatus === "temporarily_closed") return `${subject} 통행 제한·운영 현황 안내`;
  if (place.operationStatus === "seasonal_closed") return `${subject} 시즌 휴장·운영 안내`;
  if (place.closedSummary?.includes("출입 제한") === true) return `${subject} 출입 제한·개방·위치 안내`;

  const priceFact = extractTitlePriceFact(place.priceSummary);
  const freeParking = isFreeParking(place.parkingSummary);
  const hoursLabel = getPlaceHoursLabel(place.hoursSummary);
  const titleHours = extractTitleShortHours(place.hoursSummary);

  const highlightParts: string[] = [];
  const restFacts: string[] = [];

  if (priceFact !== null) {
    highlightParts.push(priceFact);
  } else if (place.priceSummary !== null) {
    restFacts.push(isSeasonalPrice(place.priceSummary) ? "시즌별 요금" : "요금");
  }

  const canShowDirectHours = titleHours !== null
    && highlightParts.length === 1
    && place.bookingUrl === null
    && `${subject} ${highlightParts[0]} · ${titleHours} 안내`.length <= MAX_PLACE_SEO_TITLE_LENGTH;

  if (canShowDirectHours) {
    highlightParts.push(titleHours);
  } else if (hoursLabel !== null) {
    restFacts.push(hoursLabel);
  }

  if (place.bookingUrl !== null) {
    restFacts.push("예약");
  }

  if (freeParking) {
    if (priceFact === "입장 무료" && restFacts.length === 0 && highlightParts.length === 1) {
      highlightParts[0] = "입장·주차 무료";
    } else if (!canShowDirectHours) {
      restFacts.push("무료주차");
    } else if (`${subject} ${highlightParts.join(" · ")} · 무료주차 안내`.length <= MAX_PLACE_SEO_TITLE_LENGTH) {
      restFacts.push("무료주차");
    }
  } else if (place.parkingSummary !== null && !canShowDirectHours) {
    restFacts.push("주차");
  }

  if (restFacts.length === 0 && highlightParts.length === 0) {
    restFacts.push("위치");
  } else if (!canShowDirectHours) {
    const withLocation = [...restFacts, "위치"];
    const candidate = highlightParts.length > 0
      ? `${subject} ${highlightParts.join(" · ")} · ${withLocation.join("·")} 안내`
      : `${subject} ${withLocation.join("·")} 안내`;
    if (restFacts.length === 0 || (withLocation.length <= 4 && candidate.length <= MAX_PLACE_SEO_TITLE_LENGTH)) {
      restFacts.push("위치");
    }
  }

  if (highlightParts.length > 0 && restFacts.length > 0) {
    const trimmedFacts = [...restFacts];
    while (
      trimmedFacts.length > 1
      && `${subject} ${highlightParts.join(" · ")} · ${trimmedFacts.join("·")} 안내`.length > MAX_PLACE_SEO_TITLE_LENGTH
    ) {
      trimmedFacts.pop();
    }
    const candidate = `${subject} ${highlightParts.join(" · ")} · ${trimmedFacts.join("·")} 안내`;
    return candidate.length <= MAX_PLACE_SEO_TITLE_LENGTH
      ? candidate
      : `${subject} ${highlightParts.join(" · ")} 안내`;
  }
  if (highlightParts.length > 0) {
    return `${subject} ${highlightParts.join(" · ")} 안내`;
  }
  return `${subject} ${restFacts.join("·")} 안내`;
}

/**
 * 검색 결과 제목에서 장소 이름 대신 쓸 말(slug → 이름). Search Console에서 사람들이 다른 말과 함께 찾는 것이 확인된 장소만 둔다.
 * 장소가 하나뿐이라 DB 칸을 두지 않고 여기 둔다. 늘어나면 places 테이블의 칸으로 옮긴다(2026-11-30).
 */
const PLACE_SEO_TITLE_NAMES: Readonly<Record<string, string>> = {
  // "권금성" 노출 1,296회·클릭 0회, 함께 찾는 말 "권금성 케이블카 시간". 운영시간·요금도 케이블카 기준이다(2026-11-30 사용자 결정).
  gwongeumseong: "권금성 케이블카",
};

/**
 * 장소 상세의 검색 결과 설명(meta description).
 * "지역 + 이름: 소개." 뒤에 데이터에 실제로 있는 상시 요금·운영시간·휴무·주차 사실을 문장 단위로 140자 안에 담아
 * 숫자 중간 잘림과 낡은 시즌 날짜 없이 클릭에 필요한 핵심 정보를 보여 준다(2026-12-06 SEO 개선).
 */
export function buildPlaceSeoDescription(place: ActivityPlace) {
  const summary = place.summary?.trim() ?? "";
  // 고성·양양 장소는 그 지역 이름을 붙인다(2026-11-22). 이름이 이미 지역으로 시작하면("고성군 진부령미술관") 되풀이하지 않는다.
  const region = getPlaceRegion(place);
  const regionLabel = region === null ? "속초" : placeRegionLabels[region];
  const subject = place.name.startsWith(regionLabel) ? place.name : `${regionLabel} ${place.name}`;
  const lead = summary === "" ? `${subject}.` : `${subject}: ${/[.!?]$/.test(summary) ? summary : `${summary}.`}`;

  const isClosedNow = place.operationStatus === "temporarily_closed" || place.operationStatus === "seasonal_closed";
  const closedText = extractDescriptionClosed(place.closedSummary, place.operationStatus);
  const priceText = extractDescriptionPrice(place.priceSummary);
  const hoursText = isClosedNow ? null : extractShortHours(place.hoursSummary);
  const parkingText = extractDescriptionParking(place.parkingSummary);

  const snippets: string[] = [];
  if (isClosedNow && closedText !== null) snippets.push(closedText);
  if (priceText !== null) snippets.push(priceText);
  if (hoursText !== null) {
    const hasHoursKeyword = /(?:입산|운영|운행|사우나|전망대|실내|투어|출항)/.test(hoursText);
    snippets.push(hasHoursKeyword ? hoursText : `운영시간 ${hoursText}`);
  }
  if (!isClosedNow && closedText !== null) snippets.push(closedText);
  if (parkingText !== null) snippets.push(parkingText);

  const missingChecks: string[] = [];
  if (isClosedNow) {
    missingChecks.push("운영 현황");
  } else {
    const hoursLabel = getPlaceHoursLabel(place.hoursSummary);
    if (hoursLabel !== null && hoursText === null) missingChecks.push(hoursLabel);
  }
  if (place.priceSummary !== null && priceText === null) {
    missingChecks.push(isSeasonalPrice(place.priceSummary) ? "시즌별 요금" : "요금");
  }
  if (place.parkingSummary !== null && parkingText === null) missingChecks.push("주차");
  if (place.bookingUrl !== null) missingChecks.push("예약");
  missingChecks.push("위치");
  if (place.cautions.length > 0 && missingChecks.length <= 2) missingChecks.push("방문 팁");
  const cta = `${missingChecks.join("·")} 정보를 확인하세요.`;

  const usedSnippets: string[] = [];
  let factSentence = "";
  for (const snippet of snippets) {
    const candidateFact = `${[...usedSnippets, snippet].join(", ")}.`;
    if (`${lead} ${candidateFact} ${cta}`.length <= MAX_PLACE_SEO_DESCRIPTION_LENGTH) {
      usedSnippets.push(snippet);
      factSentence = candidateFact;
    }
  }

  const base = [lead, factSentence, cta].filter(Boolean).join(" ");
  if (base.length < MIN_PLACE_SEO_DESCRIPTION_LENGTH) {
    const extraSentence = extractFirstCleanSentence(place.description);
    if (extraSentence !== null) {
      const enriched = [lead, extraSentence, factSentence, cta].filter(Boolean).join(" ");
      if (enriched.length <= MAX_PLACE_SEO_DESCRIPTION_LENGTH) return enriched;
    }
  }
  return base;
}

/**
 * 장소의 구조화 데이터(schema.org TouristAttraction).
 * 운영시간(openingHoursSpecification)은 넣지 않는다. 시즌마다 바뀌는 값을 기계가 읽는 형태로 틀리게 두느니 빼는 편이 낫다.
 * 별점(aggregateRating)도 넣지 않는다. 직접 받은 후기가 없고, 다른 사이트의 평점을 모아 싣는 것은 구글 정책 위반이다(2026-11-21).
 */
export function buildPlaceStructuredData(place: ActivityPlace, siteUrl: string) {
  const pageUrl = absoluteUrl(activityPlacePath(place.slug), siteUrl);
  const photo = selectPlacePhoto(place);
  return {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    "@id": `${pageUrl}#place`,
    name: place.name,
    url: pageUrl,
    ...(place.description ?? place.summary ? { description: place.description ?? place.summary } : {}),
    ...(place.address ? { address: { "@type": "PostalAddress", streetAddress: place.address, addressCountry: "KR" } } : {}),
    geo: { "@type": "GeoCoordinates", latitude: place.latitude, longitude: place.longitude },
    ...(photo !== null ? { image: absoluteUrl(photo.url, siteUrl) } : {}),
    ...(place.phone ? { telephone: place.phone } : {}),
    ...(place.officialUrl ? { sameAs: [place.officialUrl] } : {}),
    ...(place.tags.includes("free") ? { isAccessibleForFree: true } : {}),
  };
}

/**
 * 가볼만한 곳 목록(/places)과 분류 목록(/places/category/*)의 구조화 데이터. 행사 분야 목록(features/events/topic-seo.ts)과 같은 모양으로,
 * 검색 결과에 "속초모아 › 속초 가볼만한 곳 › 속초 자연·명소" 같은 경로가 보이게 한다(2026-11-24). 목록이 처음 보이는 지역(속초)의 주소와 이름을 쓰고,
 * 장소 상세의 속초 경로(buildPlaceBreadcrumbItems)와 같다. places는 그 목록에 보이는 장소(selectActivityPlaces)다.
 */
export function buildActivityListStructuredData(places: readonly ActivityPlace[], siteUrl: string, category?: ActivityCategory) {
  const homeUrl = absoluteUrl("/", siteUrl);
  const listUrl = absoluteUrl(ACTIVITY_LIST_PATH, siteUrl);
  const pageUrl = category === undefined ? listUrl : absoluteUrl(activityCategoryPath(category), siteUrl);
  const name = category === undefined ? ACTIVITY_LIST_TITLE : `속초 ${activityCategoryLabels[category]}`;
  const breadcrumbId = `${pageUrl}#breadcrumb`;
  const crumbs = [
    { name: SITE_NAME, item: homeUrl },
    { name: ACTIVITY_LIST_TITLE, item: listUrl },
    ...(category === undefined ? [] : [{ name, item: pageUrl }]),
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#collection`,
        url: pageUrl,
        name,
        description: buildActivityListDescription(places, category),
        inLanguage: "ko-KR",
        isPartOf: { "@id": `${homeUrl}#website` },
        breadcrumb: { "@id": breadcrumbId },
      },
      {
        "@type": "BreadcrumbList",
        "@id": breadcrumbId,
        itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: crumb.item })),
      },
    ],
  };
}

/**
 * 장소 상세의 경로(목록 → 분류). 장소 지역의 목록을 거친다: 고성 장소는 "고성 가볼만한 곳 / 고성 자연·명소"(2026-11-22 리뷰).
 * 예전에는 모든 장소가 "속초 …"를 거쳐 고성 장소의 경로가 속초를 말했다. 화면 읽기용 경로와 구조화 데이터가 함께 쓴다.
 */
export function buildPlaceBreadcrumbItems(place: ActivityPlace) {
  const region = getPlaceRegion(place);
  const regionLabel = region === null ? "전체" : placeRegionLabels[region];
  const choice = choiceOfRegion(region);
  return [
    { name: `${regionLabel} 가볼만한 곳`, path: placeRegionHref(ACTIVITY_LIST_PATH, choice) },
    { name: `${regionLabel} ${activityCategoryLabels[place.activityCategory]}`, path: placeRegionHref(activityCategoryPath(place.activityCategory), choice) },
  ];
}

/**
 * 구조화 데이터의 경로 주소는 정식 주소(canonical)만 쓴다. ?region= 주소는 canonical이 속초 목록이라 구글 권장과 어긋났다(2026-11-30 사용자 결정).
 * 이름은 장소 지역("고성 가볼만한 곳")을 그대로 쓰고, 화면의 경로 링크(buildPlaceBreadcrumbItems)는 지역 목록을 연다.
 */
export function buildPlaceBreadcrumbStructuredData(place: ActivityPlace, siteUrl: string) {
  const pageUrl = absoluteUrl(activityPlacePath(place.slug), siteUrl);
  const [listItem, categoryItem] = buildPlaceBreadcrumbItems(place);
  const items = [
    { name: SITE_NAME, path: "/" },
    { name: listItem.name, path: ACTIVITY_LIST_PATH },
    { name: categoryItem.name, path: activityCategoryPath(place.activityCategory) },
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${pageUrl}#breadcrumb`,
    itemListElement: [
      ...items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: absoluteUrl(item.path, siteUrl) })),
      { "@type": "ListItem", position: items.length + 1, name: place.name, item: pageUrl },
    ],
  };
}
