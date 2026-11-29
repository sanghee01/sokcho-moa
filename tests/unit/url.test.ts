import { describe, expect, it } from "vitest";
import { absoluteUrl, httpUrlSchema, isHttpUrl } from "@/lib/url";

describe("HTTP URL boundary", () => {
  it.each(["http://example.com/event", "https://example.com/event"])("%s 주소를 허용한다", (url) => {
    expect(isHttpUrl(url)).toBe(true);
    expect(httpUrlSchema.safeParse(url).success).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/plain,hello",
    "file:///tmp/event",
    "ftp://example.com/event",
    "not-a-url",
  ])("%s 주소를 거부한다", (url) => {
    expect(isHttpUrl(url)).toBe(false);
    expect(httpUrlSchema.safeParse(url).success).toBe(false);
  });
});

describe("absoluteUrl", () => {
  it("사이트 안 경로를 사이트 주소에 붙인다(끝 슬래시 유무와 상관없이)", () => {
    expect(absoluteUrl("/places/a", "https://sokchomoa.com")).toBe("https://sokchomoa.com/places/a");
    expect(absoluteUrl("/places/a", "https://sokchomoa.com/")).toBe("https://sokchomoa.com/places/a");
  });

  it("이미 절대 주소면 그대로 둔다", () => {
    expect(absoluteUrl("https://example.com/poster.jpg", "https://sokchomoa.com")).toBe("https://example.com/poster.jpg");
  });
});
