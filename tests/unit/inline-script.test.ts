import { describe, expect, it } from "vitest";
import { toInlineScriptExpression } from "@/features/notices/model/inline-script";

describe("toInlineScriptExpression", () => {
  it("script를 닫는 문자를 이스케이프한다", () => {
    expect(toInlineScriptExpression("</script>")).toBe("\"\\u003C\\u002Fscript\\u003E\"");
    expect(toInlineScriptExpression("notice-id")).toBe("\"notice-id\"");
  });
});