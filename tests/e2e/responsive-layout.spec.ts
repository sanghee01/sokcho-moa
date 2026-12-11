import { devices, expect, test, type Page } from "@playwright/test";
import { currentSeoulMonth, SAMPLE_EVENT_PATH, SAMPLE_PHOTO_PLACE, SAMPLE_PLACE } from "@/tests/e2e/fixtures";

// 화면 폭 기준은 .ai/DESIGN.md의 "반응형 검증"이 원본이다.
// 412px(Pixel 7)와 데스크톱은 playwright 프로젝트로 public-event-flow.spec.ts가 확인하므로,
// 여기서는 프로젝트에 없는 360px(갤럭시 기본 폭)과 768px(태블릿)을 직접 지정한다.
const galaxy = devices["Galaxy S24"];

const viewports = [
  {
    name: "360px 모바일",
    options: {
      viewport: galaxy.viewport,
      userAgent: galaxy.userAgent,
      deviceScaleFactor: galaxy.deviceScaleFactor,
      isMobile: galaxy.isMobile,
      hasTouch: galaxy.hasTouch,
    },
  },
  {
    name: "768px 태블릿",
    options: { viewport: { width: 768, height: 1024 } },
  },
];

// 개편으로 제목 문구가 바뀌어도 깨지지 않게, 화면이 다 그려졌는지는 h1이 보이는지로만 확인한다.
const publicPages = ["/", "/events", "/topics/festival", currentSeoulMonth().path, SAMPLE_EVENT_PATH, "/report", "/feedback", "/privacy", "/places", SAMPLE_PLACE.path, SAMPLE_PHOTO_PLACE.path, "/notices"];

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
}

for (const { name, options } of viewports) {
  test.describe(name, () => {
    test.use(options);

    for (const path of publicPages) {
      test(`${path} 화면이 가로로 넘치지 않는다`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");

        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

        const widths = await horizontalOverflow(page);
        expect(widths.document).toBeLessThanOrEqual(widths.viewport + 1);
        expect(widths.body).toBeLessThanOrEqual(widths.viewport + 1);
      });

      // 2026-11-07 사용자 결정: 어느 페이지든 내려도 헤더(로고)가 화면 위에 남아 있어 홈으로 바로 갈 수 있다.
      test(`${path} 아래로 내려도 헤더가 화면 맨 위에 보인다`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");

        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));

        const header = page.getByRole("banner");
        await expect(header.getByRole("link", { name: "속초모아" })).toBeInViewport();
        const box = await header.boundingBox();
        expect(box).not.toBeNull();
        expect(Math.round(box!.y)).toBe(0);
      });
    }
  });
}

test.describe("360×740 첫 화면", () => {
  test.use({ ...viewports[0].options, viewport: { width: 360, height: 740 } });

  // 2026-11-06 사용자 결정: 포스터를 크게 보이도록 2열 포스터 카드로 바꿨다. 그 대가로 한 화면의 행사 수가 줄어서
  // 기준을 "제목 3개"에서 "카드 2개(이미지와 제목)가 끝까지 보임"으로 바꿨다.
  // 2026-12-09 홈 개편으로 행사 목록이 홈(/)에서 /events로 옮겨 가 이 기준도 /events에서 본다(2026-12-11 사용자 결정). 홈 첫 화면은 home.spec.ts가 본다.
  test("행사 목록 첫 화면에 행사 카드가 2개 이상 이미지와 제목까지 보인다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");

    await page.goto("/events");
    const list = page.getByRole("region", { name: "행사 목록" });
    await expect(list.getByRole("article").first()).toBeVisible();
    // 새 공지 띠(45px)는 공개 후 14일만 뜨고 닫으면 다시 뜨지 않는다. 평소 첫 화면을 재려고 닫은 뒤 확인한다(2026-11-21 사용자 결정).
    const noticeClose = page.getByRole("button", { name: "공지 닫기" });
    if (await noticeClose.isVisible()) await noticeClose.click();

    const visibleCards = await list.getByRole("article").evaluateAll((articles) => (
      articles.filter((article) => {
        const title = article.querySelector("h3, h4");
        return title !== null && title.getBoundingClientRect().bottom <= window.innerHeight;
      }).length
    ));
    expect(visibleCards).toBeGreaterThanOrEqual(2);
  });

  // 홈이 사이트 요약 화면이 되어 모바일 하단 탭 맨 앞에 "홈"을 더했다(2026-12-11 사용자 결정). 4칸이어도 360px에서 라벨이 한 줄로 보여야 한다.
  test("하단 탭은 홈·행사·가볼만한 곳·지도 4칸이고 360px에서 라벨이 한 줄로 보이며, 홈에서는 홈 탭이 켜진다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");

    await page.goto("/");
    const bottomTabs = page.getByRole("navigation", { name: "주요 메뉴" });
    await expect(bottomTabs.getByRole("link")).toHaveText(["홈", "행사", "가볼만한 곳", "지도"]);
    await expect(bottomTabs.locator('a[aria-current="page"]')).toHaveText("홈");
    for (const link of await bottomTabs.getByRole("link").all()) {
      await expect(link).toBeInViewport();
      // 라벨은 링크의 마지막 글자 노드다. 줄이 바뀌면 글자 상자가 두 줄로 나뉜다.
      const labelLineCount = await link.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element.lastChild ?? element);
        return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      });
      expect(labelLineCount).toBe(1);
    }
  });

  test("토픽 페이지 첫 화면에는 홈 배너 없이 토픽 탭과 해당 토픽 행사 목록이 바로 보인다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");

    await page.goto("/topics/experience");
    const noticeClose = page.getByRole("button", { name: "공지 닫기" });
    if (await noticeClose.isVisible()) await noticeClose.click();

    await expect(page.getByRole("region", { name: "홈 배너" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "행사 분야" }).locator('a[aria-current="page"]')).toHaveText("체험");

    const visibleCards = await page.getByRole("region", { name: "행사 목록" }).getByRole("article").evaluateAll((articles) => (
      articles.filter((article) => {
        const title = article.querySelector("h3, h4");
        return title !== null && title.getBoundingClientRect().bottom <= window.innerHeight;
      }).length
    ));
    expect(visibleCards).toBeGreaterThanOrEqual(2);
  });

  // .ai/DESIGN.md 원칙 1: 상세는 검색 유입의 실제 첫 화면이라 360×740 안에서 제목·날짜·장소·주요 버튼을 답해야 한다.
  test("상세 첫 화면에 제목, 날짜, 장소, 행사 안내 버튼이 보인다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");

    await page.goto(SAMPLE_EVENT_PATH);
    const facts = page.getByRole("region", { name: "핵심 정보" });
    function factValue(label: string) {
      return facts.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
    }
    const firstScreen = [
      page.getByRole("heading", { level: 1 }),
      factValue("날짜"),
      factValue("장소"),
      page.getByRole("link", { name: /행사 안내/ }),
    ];

    for (const locator of firstScreen) {
      await expect(locator).toBeVisible();
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(740);
    }
  });

  // 모바일 상세는 행동 버튼이 화면 아래에 고정되어 있어, 페이지 끝까지 내려도 푸터 마지막 줄이 그 바에 가려지면 안 된다.
  test("상세를 끝까지 내리면 푸터 마지막 줄이 하단 행동 바에 가려지지 않는다", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "화면 폭을 직접 지정하므로 프로젝트마다 반복하지 않는다");

    await page.goto(SAMPLE_EVENT_PATH);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));

    const lastFooterLine = page.getByRole("contentinfo").getByText(/All rights reserved/);
    await expect(lastFooterLine).toBeInViewport();
    const lineBox = await lastFooterLine.boundingBox();
    const barBox = await page.locator("[data-bottom-action-bar]").boundingBox();
    expect(lineBox).not.toBeNull();
    expect(barBox).not.toBeNull();
    expect(lineBox!.y + lineBox!.height).toBeLessThanOrEqual(barBox!.y);
  });
});
