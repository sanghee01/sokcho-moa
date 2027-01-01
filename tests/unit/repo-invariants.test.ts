import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// supabase/tests/database/10_schema_security_invariants.test.sql과 같은 철학으로,
// 앱·문서 계층의 예외 없는 규약이 깨지지 않는지 정적 불변식으로 검증한다(2027-01-01).
const REPO_ROOT = process.cwd();
const ROOT_AGENTS_MAX_BYTES = 12 * 1024;
const NESTED_AGENTS_MAX_BYTES = 6 * 1024;

/** Git 추적 파일 + .gitignore 제외가 아닌 신규 파일만 반환해 CI와 로컬 스캔 범위를 일치시킨다. */
function listRepoFiles(): string[] {
  const stdout = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  return stdout
    .split("\0")
    .filter((relPath) => relPath.length > 0 && existsSync(path.join(REPO_ROOT, relPath)))
    .sort();
}

function readRepoFile(relPath: string): string {
  return readFileSync(path.join(REPO_ROOT, relPath), "utf8");
}

/** JS/TS 블록·줄 주석을 공백으로 바꿔 주석 안 문구로 인한 오탐을 막는다. 문자열 리터럴 안의 `//`는 유지한다. */
function stripJsComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/[^\n]*/g, (token) => {
    if (token.startsWith("/*") || token.startsWith("//")) return " ";
    return token;
  });
}

function hasRequireAdminCall(node: ts.Node): boolean {
  let found = false;
  function visit(current: ts.Node) {
    if (found) return;
    if (ts.isCallExpression(current) && ts.isIdentifier(current.expression) && current.expression.text === "requireAdmin") {
      found = true;
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return found;
}

interface ExportedFunctionEntry {
  name: string;
  body: ts.Node;
}

function collectExportedFunctions(sourceFile: ts.SourceFile): ExportedFunctionEntry[] {
  const localFunctions = new Map<string, ts.Node>();
  const exported: ExportedFunctionEntry[] = [];

  for (const stmt of sourceFile.statements) {
    const isExported = ts.canHaveModifiers(stmt)
      && (ts.getModifiers(stmt)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false);

    if (ts.isFunctionDeclaration(stmt) && stmt.body !== undefined) {
      const name = stmt.name?.text ?? "default";
      if (stmt.name !== undefined) localFunctions.set(stmt.name.text, stmt.body);
      if (isExported) exported.push({ name, body: stmt.body });
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name)
          && decl.initializer !== undefined
          && (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
        ) {
          localFunctions.set(decl.name.text, decl.initializer.body);
          if (isExported) exported.push({ name: decl.name.text, body: decl.initializer.body });
        }
      }
    } else if (ts.isExportDeclaration(stmt) && stmt.exportClause !== undefined && ts.isNamedExports(stmt.exportClause)) {
      for (const spec of stmt.exportClause.elements) {
        const localName = (spec.propertyName ?? spec.name).text;
        const body = localFunctions.get(localName);
        if (body !== undefined) exported.push({ name: spec.name.text, body });
      }
    }
  }
  return exported;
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
  const repoFiles = listRepoFiles();

  it("관리자 페이지(login 제외)와 관리자 server action의 모든 exported 함수는 requireAdmin()을 호출한다", () => {
    const adminPages = repoFiles.filter(
      (relPath) => relPath.startsWith("app/admin/") && relPath.endsWith("/page.tsx") && relPath !== "app/admin/login/page.tsx",
    );
    const adminActions = repoFiles.filter(
      (relPath) => relPath.startsWith("features/") && relPath.includes("/admin/") && relPath.endsWith("/actions.ts"),
    );

    expect(adminPages.length).toBeGreaterThan(0);
    expect(adminActions.length).toBeGreaterThan(0);

    const missingPages: string[] = [];
    for (const relPath of adminPages) {
      const sourceFile = ts.createSourceFile(relPath, readRepoFile(relPath), ts.ScriptTarget.Latest, true);
      const exported = collectExportedFunctions(sourceFile);
      const hasAdminGuard = exported.some((fn) => hasRequireAdminCall(fn.body));
      if (!hasAdminGuard) missingPages.push(relPath);
    }
    expect(missingPages, `관리자 페이지 requireAdmin() 누락: ${missingPages.join(", ")}`).toEqual([]);

    const missingActions: string[] = [];
    for (const relPath of adminActions) {
      const sourceFile = ts.createSourceFile(relPath, readRepoFile(relPath), ts.ScriptTarget.Latest, true);
      const exported = collectExportedFunctions(sourceFile);
      if (exported.length === 0) {
        missingActions.push(`${relPath} (exported 액션 함수 없음)`);
        continue;
      }
      for (const fn of exported) {
        if (!hasRequireAdminCall(fn.body)) {
          missingActions.push(`${relPath}#${fn.name}`);
        }
      }
    }
    expect(missingActions, `관리자 액션 requireAdmin() 누락: ${missingActions.join(", ")}`).toEqual([]);
  });

  it("features/**/queries.ts와 lib/supabase/*.ts(생성 타입 제외)는 import \"server-only\"를 선언한다", () => {
    const queryFiles = repoFiles.filter(
      (relPath) => relPath.startsWith("features/") && relPath.endsWith("/queries.ts"),
    );
    const supabaseFiles = repoFiles.filter(
      (relPath) => relPath.startsWith("lib/supabase/") && relPath.endsWith(".ts") && relPath !== "lib/supabase/database.types.ts",
    );

    expect(queryFiles.length).toBeGreaterThan(0);
    expect(supabaseFiles.length).toBeGreaterThan(0);

    const missing: string[] = [];
    for (const relPath of [...queryFiles, ...supabaseFiles]) {
      const code = stripJsComments(readRepoFile(relPath));
      if (!/^\s*import\s+["']server-only["'];?/m.test(code)) {
        missing.push(relPath);
      }
    }
    expect(missing, `import "server-only" 누락: ${missing.join(", ")}`).toEqual([]);
  });

  it("supabase/migrations/*.sql과 supabase/rollbacks/*.sql은 파일명이 1:1로 일치한다", () => {
    const migrations = repoFiles
      .filter((relPath) => /^supabase\/migrations\/[^/]+\.sql$/.test(relPath))
      .map((relPath) => path.basename(relPath));
    const rollbacks = repoFiles
      .filter((relPath) => /^supabase\/rollbacks\/[^/]+\.sql$/.test(relPath))
      .map((relPath) => path.basename(relPath));

    const migrationSet = new Set(migrations);
    const rollbackSet = new Set(rollbacks);
    const missingRollbacks = migrations.filter((name) => !rollbackSet.has(name));
    const orphanRollbacks = rollbacks.filter((name) => !migrationSet.has(name));

    expect(missingRollbacks, `rollback 파일 누락: ${missingRollbacks.join(", ")}`).toEqual([]);
    expect(orphanRollbacks, `대응 migration 없는 rollback 파일: ${orphanRollbacks.join(", ")}`).toEqual([]);
  });

  it("GA4 이벤트 이름 목록(lib/analytics/events.ts)과 문서(docs/analytics-events.md)가 100% 일치한다", () => {
    const eventsSource = readRepoFile("lib/analytics/events.ts");
    const mapMatch = eventsSource.match(/const\s+analyticsEventNames\s*=\s*\{([\s\S]*?)\}\s*satisfies\s+Record<AnalyticsEvent,\s*true>/);
    expect(mapMatch, "lib/analytics/events.ts에서 analyticsEventNames를 찾을 수 없습니다.").not.toBeNull();

    const codeEvents = new Set<string>();
    for (const match of (mapMatch?.[1] ?? "").matchAll(/^\s*([a-z0-9_]+)\s*:\s*true\s*,/gm)) {
      codeEvents.add(match[1]);
    }
    expect(codeEvents.size).toBeGreaterThan(0);

    const docSource = readRepoFile("docs/analytics-events.md");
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

    const nestedAgents = repoFiles.filter((relPath) => relPath.endsWith("/AGENTS.md"));
    const oversizedNested: string[] = [];
    for (const relPath of nestedAgents) {
      const bytes = statSync(path.join(REPO_ROOT, relPath)).size;
      if (bytes > NESTED_AGENTS_MAX_BYTES) {
        oversizedNested.push(`${relPath} (${bytes}B > ${NESTED_AGENTS_MAX_BYTES}B)`);
      }
    }
    expect(oversizedNested, `하위 AGENTS.md 6KiB 상한 초과: ${oversizedNested.join(", ")}`).toEqual([]);

    const mdFiles = repoFiles.filter((relPath) => relPath.endsWith(".md"));
    const brokenLinks: string[] = [];
    for (const relMd of mdFiles) {
      const fullMdPath = path.join(REPO_ROOT, relMd);
      const links = extractRelativeMarkdownLinks(readRepoFile(relMd));
      for (const { line, target } of links) {
        const filePart = target.split("#")[0];
        if (filePart === "") continue;
        const resolved = path.resolve(path.dirname(fullMdPath), decodeURIComponent(filePart));
        if (!existsSync(resolved)) {
          brokenLinks.push(`${relMd}:${line} -> ${target}`);
        }
      }
    }
    expect(brokenLinks, `깨진 마크다운 상대 경로 링크: ${brokenLinks.join(", ")}`).toEqual([]);
  });

  it("barrel(index.ts/tsx) 파일과 금지 Tailwind 클래스가 코드에 없다", () => {
    const barrels = repoFiles.filter(
      (relPath) => /^(?:app|components|features|lib)\//.test(relPath) && /\/index\.tsx?$/.test(relPath),
    );
    expect(barrels, `barrel 파일 금지 위반: ${barrels.join(", ")}`).toEqual([]);

    const uiFiles = repoFiles.filter(
      (relPath) => /^(?:app|components|features)\//.test(relPath) && /\.tsx?$/.test(relPath),
    );
    const forbiddenClassPattern = /(?:^|[\s"'`:])(font-extrabold|font-black|rounded-2xl|rounded-3xl)(?=$|[\s"'`])/;
    const violations: string[] = [];
    for (const relPath of uiFiles) {
      const code = stripJsComments(readRepoFile(relPath));
      const lines = code.split("\n");
      for (let index = 0; index < lines.length; index += 1) {
        const match = lines[index].match(forbiddenClassPattern);
        if (match !== null) {
          violations.push(`${relPath}:${index + 1} (${match[1]})`);
        }
      }
    }
    expect(violations, `금지 Tailwind 클래스 사용: ${violations.join(", ")}`).toEqual([]);
  });
});
