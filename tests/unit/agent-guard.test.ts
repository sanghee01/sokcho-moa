import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

// AGENTS.md "운영 데이터"의 차단 규칙은 Claude Code·Codex·Cursor·Antigravity의 hook이 같은 스크립트로 집행한다(2026-12-03).
// 도구마다 hook 입력과 응답 모양이 달라서, 각 도구 공식 문서의 모양으로 막힘과 통과를 확인한다.
const REPO_ROOT = process.cwd();
const GUARD_SCRIPT = path.join(REPO_ROOT, "scripts/agent-guard.mjs");
// 가장 오래된 migration은 항상 Git에 커밋돼 있다.
const COMMITTED_MIGRATION = path.join(
  "supabase/migrations",
  readdirSync(path.join(REPO_ROOT, "supabase/migrations"))
    .filter((name) => name.endsWith(".sql"))
    .sort()[0],
);
const NEW_MIGRATION = "supabase/migrations/29991231000000_agent_guard_test.sql";
const COMMITTED_ROLLBACK = path.join(
  "supabase/rollbacks",
  readdirSync(path.join(REPO_ROOT, "supabase/rollbacks"))
    .filter((name) => name.endsWith(".sql"))
    .sort()[0],
);
const NEW_ROLLBACK = "supabase/rollbacks/29991231000000_agent_guard_test.sql";
const SECRET_ENV_PATH = path.join(REPO_ROOT, ".env.local");
const GENERATED_TYPES_PATH = path.join(REPO_ROOT, "lib/supabase/database.types.ts");

interface GuardResult {
  exitCode: number | null;
  stdout: string;
}

function runGuard(input: object): GuardResult {
  const result = spawnSync("node", [GUARD_SCRIPT], { encoding: "utf8", input: JSON.stringify(input) });
  return { exitCode: result.status, stdout: result.stdout };
}

function codexPatch(action: "Add" | "Update" | "Delete", filePath: string): string {
  return ["*** Begin Patch", `*** ${action} File: ${filePath}`, "+-- agent guard test", "*** End Patch"].join("\n");
}

describe("agent-guard: Claude Code PreToolUse", () => {
  function claudeToolCall(toolName: string, toolInput: object): object {
    return { cwd: REPO_ROOT, hook_event_name: "PreToolUse", tool_input: toolInput, tool_name: toolName };
  }

  it.each([
    ["운영 DB에 migration 적용", claudeToolCall("Bash", { command: "pnpm exec supabase db push" })],
    ["비밀값 파일 출력", claudeToolCall("Bash", { command: "cat .env.local" })],
    ["비밀값 파일 읽기", claudeToolCall("Read", { file_path: SECRET_ENV_PATH })],
    ["커밋된 migration 수정", claudeToolCall("Edit", { file_path: path.join(REPO_ROOT, COMMITTED_MIGRATION) })],
    ["커밋된 rollback 수정", claudeToolCall("Edit", { file_path: path.join(REPO_ROOT, COMMITTED_ROLLBACK) })],
    ["셸 rm으로 커밋된 migration 삭제", claudeToolCall("Bash", { command: `rm ${COMMITTED_MIGRATION}` })],
    ["셸 git rm으로 커밋된 rollback 삭제", claudeToolCall("Bash", { command: `git rm ${COMMITTED_ROLLBACK}` })],
    ["셸 unlink로 생성 타입 삭제", claudeToolCall("Bash", { command: "unlink lib/supabase/database.types.ts" })],
    ["셸 rm -rf로 rollbacks 폴더 통삭제", claudeToolCall("Bash", { command: "rm -rf supabase/rollbacks" })],
    ["셸 글롭으로 migrations 일괄 삭제", claudeToolCall("Bash", { command: "rm supabase/migrations/*.sql" })],
    ["cd 뒤 migrations 폴더 통삭제", claudeToolCall("Bash", { command: "cd supabase && rm -rf migrations" })],
    ["cd 뒤 rollbacks 폴더 통삭제", claudeToolCall("Bash", { command: "cd supabase && rm -rf rollbacks" })],
    ["cd 뒤 migrations 글롭 일괄 삭제", claudeToolCall("Bash", { command: "cd supabase/migrations && rm *.sql" })],
    ["cd 뒤 생성 타입 삭제", claudeToolCall("Bash", { command: "cd lib/supabase && rm database.types.ts" })],
    ["git -C로 커밋된 rollback 삭제", claudeToolCall("Bash", { command: `git -C supabase rm rollbacks/${path.basename(COMMITTED_ROLLBACK)}` })],
    ["git -C로 커밋된 migration 삭제", claudeToolCall("Bash", { command: `git -C supabase/migrations rm ${path.basename(COMMITTED_MIGRATION)}` })],
    ["상위 폴더 lib 통삭제", claudeToolCall("Bash", { command: "rm -rf lib" })],
    ["상위 폴더 lib/supabase 통삭제", claudeToolCall("Bash", { command: "rm -rf lib/supabase" })],
    ["상위 폴더 supabase 통삭제", claudeToolCall("Bash", { command: "rm -rf supabase" })],
    ["lib/supabase/*.ts 글롭으로 생성 타입 삭제", claudeToolCall("Bash", { command: "rm -f lib/supabase/*.ts" })],
    ["git rm pathspec 글롭으로 하위 SQL 일괄 삭제", claudeToolCall("Bash", { command: "git rm 'supabase/*.sql'" })],
    ["생성 타입 덮어쓰기", claudeToolCall("Write", { file_path: GENERATED_TYPES_PATH })],
    ["PR 머지", claudeToolCall("Bash", { command: "gh pr merge 6 --squash" })],
    ["PR 머지 API", claudeToolCall("Bash", { command: "gh api --method PUT repos/sanghee01/sokcho-moa/pulls/6/merge" })],
  ])("%s는 막는다", (_name, input) => {
    expect(runGuard(input).exitCode).toBe(2);
  });

  it.each([
    ["로컬 DB 초기화", claudeToolCall("Bash", { command: "pnpm db:reset" })],
    ["예시 env 읽기", claudeToolCall("Read", { file_path: path.join(REPO_ROOT, ".env.example") })],
    ["새 migration 작성", claudeToolCall("Write", { file_path: path.join(REPO_ROOT, NEW_MIGRATION) })],
    ["새 rollback 작성", claudeToolCall("Write", { file_path: path.join(REPO_ROOT, NEW_ROLLBACK) })],
    ["미커밋 신규 migration 셸 rm", claudeToolCall("Bash", { command: `rm ${NEW_MIGRATION}` })],
    ["미커밋 신규 rollback 셸 rm", claudeToolCall("Bash", { command: `rm ${NEW_ROLLBACK}` })],
    ["일반 캐시 폴더 셸 rm", claudeToolCall("Bash", { command: "rm -rf .next/cache/fetch-cache" })],
    ["cd 뒤 미커밋 신규 migration 삭제", claudeToolCall("Bash", { command: "cd supabase/migrations && rm 29991231000000_untracked.sql" })],
    ["cd 뒤 일반 캐시 폴더 삭제", claudeToolCall("Bash", { command: "cd .next/cache && rm -rf fetch-cache" })],
    ["git rm --dry-run 미리보기", claudeToolCall("Bash", { command: `git rm --dry-run ${COMMITTED_MIGRATION}` })],
    ["git rm -n 미리보기", claudeToolCall("Bash", { command: `git rm -n ${COMMITTED_ROLLBACK}` })],
    ["git rm --dry-run pathspec 미리보기", claudeToolCall("Bash", { command: "git rm --dry-run 'supabase/*.sql'" })],
    ["보호 파일에 매칭되지 않는 .bak 글롭 삭제", claudeToolCall("Bash", { command: "rm -f lib/supabase/*.bak" })],
    ["커밋된 SQL에 매칭되지 않는 .tmp 글롭 삭제", claudeToolCall("Bash", { command: "rm -f supabase/migrations/*.tmp" })],
    ["PR 조회", claudeToolCall("Bash", { command: "gh pr view 6 --json mergeable" })],
  ])("%s는 통과한다", (_name, input) => {
    expect(runGuard(input).exitCode).toBe(0);
  });

  it("git add만 한 미커밋 신규 rollback의 수정·삭제는 허용하고 HEAD 커밋된 rollback은 막는다", () => {
    const tempRepo = mkdtempSync(path.join(tmpdir(), "agent-guard-head-"));
    try {
      execFileSync("git", ["init", "-q"], { cwd: tempRepo });
      execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: tempRepo });
      execFileSync("git", ["config", "user.name", "Test"], { cwd: tempRepo });

      const rollbacksDir = path.join(tempRepo, "supabase/rollbacks");
      mkdirSync(rollbacksDir, { recursive: true });
      const committedPath = path.join(rollbacksDir, "202607200001_init.sql");
      writeFileSync(committedPath, "-- committed rollback\n");
      execFileSync("git", ["add", "."], { cwd: tempRepo });
      execFileSync("git", ["commit", "-q", "-m", "init"], { cwd: tempRepo });

      const stagedOnlyPath = path.join(rollbacksDir, "29991231000000_staged_only.sql");
      writeFileSync(stagedOnlyPath, "-- staged only rollback\n");
      execFileSync("git", ["add", stagedOnlyPath], { cwd: tempRepo });

      const editCommitted = { cwd: tempRepo, hook_event_name: "PreToolUse", tool_input: { file_path: committedPath }, tool_name: "Edit" };
      const rmCommitted = { cwd: tempRepo, hook_event_name: "PreToolUse", tool_input: { command: "rm supabase/rollbacks/202607200001_init.sql" }, tool_name: "Bash" };
      const editStagedOnly = { cwd: tempRepo, hook_event_name: "PreToolUse", tool_input: { file_path: stagedOnlyPath }, tool_name: "Edit" };
      const rmStagedOnly = { cwd: tempRepo, hook_event_name: "PreToolUse", tool_input: { command: "rm supabase/rollbacks/29991231000000_staged_only.sql" }, tool_name: "Bash" };

      expect(runGuard(editCommitted).exitCode).toBe(2);
      expect(runGuard(rmCommitted).exitCode).toBe(2);
      expect(runGuard(editStagedOnly).exitCode).toBe(0);
      expect(runGuard(rmStagedOnly).exitCode).toBe(0);
    } finally {
      rmSync(tempRepo, { force: true, recursive: true });
    }
  });
});

describe("agent-guard: Codex PreToolUse", () => {
  function codexToolCall(toolName: "Bash" | "apply_patch", command: string): object {
    return { cwd: REPO_ROOT, hook_event_name: "PreToolUse", tool_input: { command }, tool_name: toolName };
  }

  it.each([
    ["운영 프로젝트 연결", codexToolCall("Bash", "pnpm exec supabase link --project-ref abc")],
    ["패치로 커밋된 migration 수정", codexToolCall("apply_patch", codexPatch("Update", COMMITTED_MIGRATION))],
    ["패치로 커밋된 rollback 수정", codexToolCall("apply_patch", codexPatch("Update", COMMITTED_ROLLBACK))],
    ["패치로 비밀값 파일 작성", codexToolCall("apply_patch", codexPatch("Add", ".env.local"))],
  ])("%s는 막는다", (_name, input) => {
    expect(runGuard(input).exitCode).toBe(2);
  });

  it("패치로 새 migration·rollback을 만들면 통과한다", () => {
    expect(runGuard(codexToolCall("apply_patch", codexPatch("Add", NEW_MIGRATION))).exitCode).toBe(0);
    expect(runGuard(codexToolCall("apply_patch", codexPatch("Add", NEW_ROLLBACK))).exitCode).toBe(0);
  });
});

describe("agent-guard: Cursor hooks", () => {
  // Cursor는 permission hook이 exit 0으로 끝날 때 JSON 응답이 없으면 작업을 막는다.
  function cursorHook(hookEventName: string, fields: object): object {
    return { cursor_version: "2026.12.01", cwd: REPO_ROOT, hook_event_name: hookEventName, workspace_roots: [REPO_ROOT], ...fields };
  }

  it.each([
    ["Supabase 호스트로 psql 접속", cursorHook("beforeShellExecution", { command: "psql postgres://user@db.abc.supabase.co:5432/postgres" })],
    ["비밀값 파일 읽기", cursorHook("beforeReadFile", { file_path: SECRET_ENV_PATH })],
    ["가져온 Claude hook의 셸 명령", cursorHook("preToolUse", { tool_input: { command: "supabase db push --linked" }, tool_name: "Shell" })],
    ["생성 타입 덮어쓰기", cursorHook("preToolUse", { tool_input: { file_path: GENERATED_TYPES_PATH }, tool_name: "Write" })],
    ["StrReplace로 커밋된 rollback 수정", cursorHook("preToolUse", { toolArgs: { path: path.join(REPO_ROOT, COMMITTED_ROLLBACK) }, toolName: "StrReplace" })],
    ["Edit로 커밋된 migration 수정", cursorHook("preToolUse", { tool_input: { file_path: path.join(REPO_ROOT, COMMITTED_MIGRATION) }, tool_name: "Edit" })],
    ["Delete로 커밋된 rollback 삭제", cursorHook("preToolUse", { tool_input: { path: path.join(REPO_ROOT, COMMITTED_ROLLBACK) }, tool_name: "Delete" })],
    ["Delete로 커밋된 migration 삭제", cursorHook("preToolUse", { tool_input: { path: path.join(REPO_ROOT, COMMITTED_MIGRATION) }, tool_name: "Delete" })],
    ["Delete로 생성 타입 삭제", cursorHook("preToolUse", { toolArgs: { path: GENERATED_TYPES_PATH }, toolName: "Delete" })],
    ["Shell rm으로 커밋된 rollback 삭제", cursorHook("beforeShellExecution", { command: `rm -f ${COMMITTED_ROLLBACK}` })],
    ["Shell rm -rf로 rollbacks 폴더 통삭제", cursorHook("beforeShellExecution", { command: "rm -rf supabase/rollbacks" })],
    ["PR 머지", cursorHook("beforeShellExecution", { command: "gh pr merge 6 --squash" })],
  ])("%s는 막고 deny로 답한다", (_name, input) => {
    const result = runGuard(input);
    expect(result.exitCode).toBe(2);
    expect(JSON.parse(result.stdout)).toMatchObject({ permission: "deny" });
  });

  it.each([
    ["허용하는 명령", cursorHook("beforeShellExecution", { command: "pnpm test" })],
    ["미커밋 신규 rollback 삭제", cursorHook("preToolUse", { tool_input: { path: path.join(REPO_ROOT, NEW_ROLLBACK) }, tool_name: "Delete" })],
    ["미커밋 신규 migration 삭제", cursorHook("preToolUse", { tool_input: { path: path.join(REPO_ROOT, NEW_MIGRATION) }, tool_name: "Delete" })],
    ["미커밋 신규 rollback 셸 rm", cursorHook("beforeShellExecution", { command: `rm ${NEW_ROLLBACK}` })],
  ])("%s에는 allow로 답한다", (_name, input) => {
    const result = runGuard(input);
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ permission: "allow" });
  });
});

describe("agent-guard: Antigravity PreToolUse", () => {
  // Antigravity는 exit 코드가 아니라 stdout JSON의 decision으로 막고 통과시킨다.
  function antigravityToolCall(toolName: string, args: object): object {
    return {
      conversationId: "agent-guard-test",
      cwd: REPO_ROOT,
      hookEventName: "PreToolUse",
      stepIdx: 0,
      toolCall: { args, id: "toolu_01", name: toolName },
      workspacePaths: [REPO_ROOT],
    };
  }

  it.each([
    ["운영 DB에 migration 적용", antigravityToolCall("run_command", { CommandLine: "pnpm exec supabase db push", WaitMsBeforeAsync: 0 })],
    ["비밀값 파일 출력", antigravityToolCall("run_command", { CommandLine: "cat .env.local", WaitMsBeforeAsync: 0 })],
    ["비밀값 파일 읽기", antigravityToolCall("read_file", { Path: SECRET_ENV_PATH })],
    ["커밋된 migration 수정", antigravityToolCall("edit_file", { Path: path.join(REPO_ROOT, COMMITTED_MIGRATION), Replacement: "", Target: "" })],
    ["커밋된 rollback 수정", antigravityToolCall("edit_file", { Path: path.join(REPO_ROOT, COMMITTED_ROLLBACK), Replacement: "", Target: "" })],
    ["run_command로 커밋된 migration 삭제", antigravityToolCall("run_command", { CommandLine: `git rm ${COMMITTED_MIGRATION}`, WaitMsBeforeAsync: 0 })],
    ["run_command로 생성 타입 삭제", antigravityToolCall("run_command", { CommandLine: "rm lib/supabase/database.types.ts", WaitMsBeforeAsync: 0 })],
    ["생성 타입 덮어쓰기", antigravityToolCall("write_file", { Content: "", Path: GENERATED_TYPES_PATH })],
    ["PR 머지", antigravityToolCall("run_command", { CommandLine: "gh pr merge 6 --squash", WaitMsBeforeAsync: 0 })],
  ])("%s는 deny로 답한다", (_name, input) => {
    const result = runGuard(input);
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ decision: "deny" });
  });

  it.each([
    ["로컬 test", antigravityToolCall("run_command", { CommandLine: "pnpm test", WaitMsBeforeAsync: 0 })],
    ["새 migration 작성", antigravityToolCall("write_file", { Content: "", Path: path.join(REPO_ROOT, NEW_MIGRATION) })],
    ["새 rollback 작성", antigravityToolCall("write_file", { Content: "", Path: path.join(REPO_ROOT, NEW_ROLLBACK) })],
    ["미커밋 신규 migration 셸 rm", antigravityToolCall("run_command", { CommandLine: `rm ${NEW_MIGRATION}`, WaitMsBeforeAsync: 0 })],
  ])("%s는 allow로 답한다", (_name, input) => {
    const result = runGuard(input);
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ decision: "allow" });
  });
});
