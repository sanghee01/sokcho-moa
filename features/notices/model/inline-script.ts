const INLINE_SCRIPT_ESCAPES: Record<string, string> = {
  "<": "\\u003C",
  ">": "\\u003E",
  "/": "\\u002F",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

/**
 * 인라인 script에 넣을 문자열 리터럴. JSON.stringify만으로는 `</script>`가 태그를 닫을 수 있어
 * `<`, `>`, `/`와 줄 구분 문자를 이스케이프한다.
 */
export function toInlineScriptExpression(value: string) {
  return JSON.stringify(value).replace(/[<>/\u2028\u2029]/g, (character) => INLINE_SCRIPT_ESCAPES[character] ?? character);
}
