import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// supabase/tests/database/10_schema_security_invariants.test.sql과 같은 철학으로,
// 앱·문서 계층의 예외 없는 규약이 깨지지 않는지 정적 불변식으로 검증한다(2027-01-01).
const REPO_ROOT = process.cwd();
const IGNORED_DIRS = new Set(["node_modules", ".next", ".git", "playwright-report", "test-results", "coverage"]);
const ROOT_AGENTS_MAX_BYTES = 12 * 1024;
const NESTED_AGENTS_MAX_BYTES = 6 * 1024;

function walkFiles(dirPath: string, predicate: (fullPath: string, name: string) => boolean): string[] {
  if (!existsSync(dirPath)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith(".next-")) continue;
      if (entry.name === "worktrees" && path.basename(dirPath) === ".claude") continue;
      results.push(...walkFiles(path.join(dirPath, entry.name), predicate));
    } else if (entry.isFile()) {
      const fullPath = path.join(dirPath, entry.name);
      if (predicate(fullPath, entry.name)) results.push(fullPath);
    }
  }
  return results.sort();
}

function toRelPath(fullPath: string): string {
  return path.relative(REPO_ROOT, fullPath).split(path.sep).join("/");
}

/** JS/TS 블록·줄 주석을 공백으로 바꿔 주석 안 문구로 인한 오탐을 막는다. 문자열 리터럴 안의 `//`는 유지한다. */
function stripJsComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/[^\n]*/g, (token) => {
    if (token.startsWith("/*") || token.startsWith("//")) return " ";
    return token;
  });
}

function extractRelativeMarkdownLinks(content: string): { line: number; target: string }[] {
  const results: { line: number; target: string }[] = [];
  let activeFence: { char: string; length: number } | null = null;
  const lines = content.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch !== null) {
      const marker = fenceMatch[1];
      if (activeFence === null) {
        activeFence = { char: marker[0], length: marker.length };
      } else if (marker[0] === activeFence.char && marker.length >= activeFence.length && /^\s*(`{3,}|~{3,})\s*$/.test(line)) {
        activeFence = null;
      }
      continue;
    }
    if (activeFence !== null) continue;

    // 인라인 코드(`...`) 안의 예시 링크는 건너뛴다.
    const withoutInlineCode = line.replace(/`[^`]*`/g, "");
    for (const match of withoutInlineCode.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
      const raw = match[1].trim().replace(/^<|>$/g, "");
      // `[text](path "title")` 형태에서 경로 부분만 꺼낸다.
      const withoutTitle = raw.split(/\s+/)[0];
      if (
        withoutTitle === ""
        || withoutTitle.startsWith("#")
        || /^(?:https?:|mailto:|tel:|collection:|data:)/i.test(withoutTitle)
      ) {
        continue;
      }
      results.push({ line: index + 1, target: withoutTitle });
    }
  }
  return results;
}

describe("repo-invariants: 앱·문서 계층 불변식", () => {
  it("관리자 페이지(login 제외)와 관리자 server action은 모두 requireAdmin()을 호출한다", () => {
    const adminPages = walkFiles(
      path.join(REPO_ROOT, "app/admin"),
      (fullPath, name) => name === "page.tsx" && toRelPath(fullPath) !== "app/admin/login/page.tsx",
    );
    const adminActions = walkFiles(
      path.join(REPO_ROOT, "features"),
      (fullPath, name) => name === "actions.ts" && toRelPath(fullPath).includes("/admin/"),
    );

    expect(adminPages.length).toBeGreaterThan(0);
    expect(adminActions.length).toBeGreaterThan(0);

    const missing: string[] = [];
    for (const fullPath of [...adminPages, ...adminActions]) {
      const code = stripJsComments(readFileSync(fullPath, "utf8"));
      if (!/\brequireAdmin\s*\(/.test(code)) {
        missing.push(toRelPath(fullPath));
      }
    }
    expect(missing, `requireAdmin() 호출 누락: ${missing.join(", ")}`).toEqual([]);
  });

  it("features/**/queries.ts와 lib/supabase/*.ts(생성 타입 제외)는 import \"server-only\"를 선언한다", () => {
    const queryFiles = walkFiles(path.join(REPO_ROOT, "features"), (_fullPath, name) => name === "queries.ts");
    const supabaseFiles = walkFiles(
      path.join(REPO_ROOT, "lib/supabase"),
      (_fullPath, name) => name.endsWith(".ts") && name !== "database.types.ts",
    );

    expect(queryFiles.length).toBeGreaterThan(0);
    expect(supabaseFiles.length).toBeGreaterThan(0);

    const missing: string[] = [];
    for (const fullPath of [...queryFiles, ...supabaseFiles]) {
      const code = stripJsComments(readFileSync(fullPath, "utf8"));
      if (!/^\s*import\s+["']server-only["'];?/m.test(code)) {
        missing.push(toRelPath(fullPath));
      }
    }
    expect(missing, `import "server-only" 누락: ${missing.join(", ")}`).toEqual([]);
  });

  it("supabase/migrations/*.sql과 supabase/rollbacks/*.sql은 파일명이 1:1로 일치한다", () => {
    const migrations = readdirSync(path.join(REPO_ROOT, "supabase/migrations"))
      .filter((name) => name.endsWith(".sql"))
      .sort();
    const rollbacks = readdirSync(path.join(REPO_ROOT, "supabase/rollbacks"))
      .filter((name) => name.endsWith(".sql"))
      .sort();

    const migrationSet = new Set(migrations);
    const rollbackSet = new Set(rollbacks);
    const missingRollbacks = migrations.filter((name) => !rollbackSet.has(name));
    const orphanRollbacks = rollbacks.filter((name) => !migrationSet.has(name));

    expect(missingRollbacks, `rollback 파일 누락: ${missingRollbacks.join(", ")}`).toEqual([]);
    expect(orphanRollbacks, `대응 migration 없는 rollback 파일: ${orphanRollbacks.join(", ")}`).toEqual([]);
  });

  it("GA4 이벤트 계약(lib/analytics/events.ts)과 문서(docs/analytics-events.md)가 100% 일치한다", () => {
    const eventsSource = readFileSync(path.join(REPO_ROOT, "lib/analytics/events.ts"), "utf8");
    const mapMatch = eventsSource.match(/const\s+analyticsEventNames\s*=\s*\{([\s\S]*?)\}\s*satisfies\s+Record<AnalyticsEvent,\s*true>/);
    expect(mapMatch, "lib/analytics/events.ts에서 analyticsEventNames를 찾을 수 없습니다.").not.toBeNull();

    const codeEvents = new Set<string>();
    for (const match of (mapMatch?.[1] ?? "").matchAll(/^\s*([a-z0-9_]+)\s*:\s*true\s*,/gm)) {
      codeEvents.add(match[1]);
    }
    expect(codeEvents.size).toBeGreaterThan(0);

    const docSource = readFileSync(path.join(REPO_ROOT, "docs/analytics-events.md"), "utf8");
    const sectionStart = docSource.indexOf("## 이벤트 계약");
    expect(sectionStart, "docs/analytics-events.md에서 '## 이벤트 계약' 절을 찾을 수 없습니다.").toBeGreaterThanOrEqual(0);

    const docEvents = new Set<string>();
    const afterHeading = docSource.slice(sectionStart).split("\n").slice(1);
    let inTable = false;
    for (const line of afterHeading) {
      if (line.startsWith("|")) {
        inTable = true;
        if (line.startsWith("| `")) {
          const firstCell = line.split("|")[1] ?? "";
          for (const match of firstCell.matchAll(/`([a-z0-9_]+)`/g)) {
            docEvents.add(match[1]);
          }
        }
      } else if (inTable) {
        break;
      }
    }

    const inCodeOnly = [...codeEvents].filter((name) => !docEvents.has(name)).sort();
    const inDocOnly = [...docEvents].filter((name) => !codeEvents.has(name)).sort();
    expect(inCodeOnly, `코드에만 있고 docs/analytics-events.md 표에 없는 이벤트: ${inCodeOnly.join(", ")}`).toEqual([]);
    expect(inDocOnly, `docs/analytics-events.md 표에만 있고 코드에 없는 이벤트: ${inDocOnly.join(", ")}`).toEqual([]);
  });

  it("AGENTS.md 크기 상한(루트 12KiB, 하위 6KiB)과 마크다운 상대 경로 링크가 유효하다", () => {
    const rootAgentsBytes = statSync(path.join(REPO_ROOT, "AGENTS.md")).size;
    expect(
      rootAgentsBytes,
      `루트 AGENTS.md가 12KiB(${ROOT_AGENTS_MAX_BYTES}B) 상한을 초과했습니다: ${rootAgentsBytes}B`,
    ).toBeLessThanOrEqual(ROOT_AGENTS_MAX_BYTES);

    const nestedAgents = walkFiles(
      REPO_ROOT,
      (fullPath, name) => name === "AGENTS.md" && toRelPath(fullPath) !== "AGENTS.md",
    );
    const oversizedNested: string[] = [];
    for (const fullPath of nestedAgents) {
      const bytes = statSync(fullPath).size;
      if (bytes > NESTED_AGENTS_MAX_BYTES) {
        oversizedNested.push(`${toRelPath(fullPath)} (${bytes}B > ${NESTED_AGENTS_MAX_BYTES}B)`);
      }
    }
    expect(oversizedNested, `하위 AGENTS.md 6KiB 상한 초과: ${oversizedNested.join(", ")}`).toEqual([]);

    const mdFiles = walkFiles(REPO_ROOT, (_fullPath, name) => name.endsWith(".md"));
    const brokenLinks: string[] = [];
    for (const mdPath of mdFiles) {
      const relMd = toRelPath(mdPath);
      const links = extractRelativeMarkdownLinks(readFileSync(mdPath, "utf8"));
      for (const { line, target } of links) {
        const filePart = target.split("#")[0];
        if (filePart === "") continue;
        const resolved = path.resolve(path.dirname(mdPath), decodeURIComponent(filePart));
        if (!existsSync(resolved)) {
          brokenLinks.push(`${relMd}:${line} -> ${target}`);
        }
      }
    }
    expect(brokenLinks, `깨진 마크다운 상대 경로 링크: ${brokenLinks.join(", ")}`).toEqual([]);
  });

  it("barrel(index.ts/tsx) 파일과 금지 Tailwind 클래스가 코드에 없다", () => {
    const barrelDirs = ["app", "components", "features", "lib"];
    const barrels = barrelDirs.flatMap((dir) =>
      walkFiles(path.join(REPO_ROOT, dir), (_fullPath, name) => name === "index.ts" || name === "index.tsx"),
    );
    expect(barrels.map(toRelPath), `barrel 파일 금지 위반: ${barrels.map(toRelPath).join(", ")}`).toEqual([]);

    const uiDirs = ["app", "components", "features"];
    const uiFiles = uiDirs.flatMap((dir) =>
      walkFiles(path.join(REPO_ROOT, dir), (_fullPath, name) => name.endsWith(".ts") || name.endsWith(".tsx")),
    );
    const forbiddenClassPattern = /(?:^|[\s"'`:])(font-extrabold|font-black|rounded-2xl|rounded-3xl)(?=$|[\s"'`])/;
    const violations: string[] = [];
    for (const fullPath of uiFiles) {
      const code = stripJsComments(readFileSync(fullPath, "utf8"));
      const lines = code.split("\n");
      for (let index = 0; index < lines.length; index += 1) {
        const match = lines[index].match(forbiddenClassPattern);
        if (match !== null) {
          violations.push(`${toRelPath(fullPath)}:${index + 1} (${match[1]})`);
        }
      }
    }
    expect(violations, `금지 Tailwind 클래스 사용: ${violations.join(", ")}`).toEqual([]);
  });
});
