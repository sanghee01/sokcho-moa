// AI 에이전트 도구의 실행 전 hook. AGENTS.md "운영 데이터"의 예외 없는 규칙을 문장 대신 실행 전에 막는다(2026-11-06).
// 막는 패턴의 원본은 이 파일 하나다. 도구별 설정 파일은 이 스크립트를 부르기만 한다(2026-12-03 사용자 결정).
//   Claude Code: .claude/settings.json  Codex: .codex/hooks.json  Cursor: .cursor/hooks.json  Antigravity: .agents/hooks.json
// Claude Code·Codex·Cursor는 exit 2를 "막음"으로 받고 이유는 stderr로 돌려준다. Antigravity는 stdout JSON의 decision으로 받는다.
// 사용자가 직접 터미널에서 실행하는 명령은 거치지 않는다.
// 결정 기록: docs/decisions/conventions.md "AI 지침 구조"
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, isAbsolute, resolve } from "node:path";

// 운영 DB에 닿는 Supabase CLI 사용. 로컬 DB는 pnpm db:reset·db:test·db:types로 다룬다.
const REMOTE_SUPABASE_PATTERN = /\bsupabase\b[^\n;&|]*(?:--remote|--linked|--db-url|--project-ref|\blink\b|\bdb\s+push\b|\bmigration\s+repair\b)/;
// psql·pg_dump로 Supabase 호스트에 직접 연결
const REMOTE_POSTGRES_PATTERN = /\b(?:psql|pg_dump|pg_restore)\b[^\n;&|]*supabase\.(?:co|com)\b/;
// .env, .env.local, .env.production.local 등 실제 비밀값 파일. .env.example만 허용한다.
const SECRET_ENV_FILE_PATTERN = /(?:^|[\s'"=/<>:])\.env(?!\.example\b)(?:\.[\w-]+)*(?=$|[\s'";|&)<>])/;
const SECRET_ENV_PATH_PATTERN = /(?:^|\/)\.env(?!\.example$)(?:\.[\w-]+)*$/;
const GENERATED_TYPES_SUFFIX = "/lib/supabase/database.types.ts";
// PR 머지는 사용자가 GitHub에서 한다(AGENTS.md Git). 조회·본문 수정은 막지 않는다.
const PR_MERGE_PATTERN = /\bgh\s+pr\s+merge\b|\bgh\s+api\b[^\n;&|]*\/pulls\/[^/\s]+\/merge\b/;

// 도구마다 같은 일을 하는 도구 이름이 다르다.
// Claude Code(Bash·Read·Edit·Write·MultiEdit), Codex(Bash·apply_patch), Cursor(Shell·Read·Write), Antigravity(run_command·read_file·write_file·edit_file)
const SHELL_TOOL_NAMES = new Set(["Bash", "Shell", "run_command"]);
const READ_TOOL_NAMES = new Set(["Read", "read_file"]);
const EDIT_TOOL_NAMES = new Set(["Edit", "Write", "MultiEdit", "StrReplace", "Delete", "write_file", "edit_file"]);
const CODEX_PATCH_TOOL_NAME = "apply_patch";
// Codex apply_patch 본문에서 바꾸는 파일 경로를 담은 줄
const PATCH_FILE_HEADER_PATTERN = /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm;

// 셸 직접 삭제(rm, git rm, unlink)로 보호 파일·폴더를 지우는 명령을 검사한다.
const SHELL_CD_COMMAND_PATTERN = /^\s*(?:builtin\s+)?cd\b(.*)$/;
const SHELL_DELETE_COMMAND_PATTERN = /^\s*(?:(?:sudo|command)\s+)?(?:git\s+rm|rm|unlink)\b(.*)$/;
const SHELL_GLOB_PATTERN = /[*?[\]{}]/;

/** 도구별 hook 입력을 { shellCommand, readPaths, editPaths, baseDirectory } 한 모양으로 바꾼다. */
function normalizeToolCall(input) {
  // Codex 패치처럼 상대 경로를 주는 도구가 있어 세션 작업 폴더 기준 절대 경로로 맞춘다.
  const baseDirectory = typeof input.cwd === "string" ? input.cwd : process.cwd();
  const toolCall = { shellCommand: null, readPaths: [], editPaths: [], baseDirectory };

  // Cursor 전용 이벤트는 tool_input 없이 바로 값을 준다.
  if (input.hook_event_name === "beforeShellExecution" && typeof input.command === "string") {
    toolCall.shellCommand = input.command;
    return toolCall;
  }
  if (input.hook_event_name === "beforeReadFile" && typeof input.file_path === "string") {
    toolCall.readPaths.push(toAbsolutePath(input.file_path, baseDirectory));
    return toolCall;
  }

  // Antigravity는 toolCall.name과 toolCall.args(명령은 CommandLine, 경로는 Path)로 준다.
  const toolName = input.toolCall?.name ?? input.tool_name ?? input.toolName;
  const toolInput = input.toolCall?.args ?? input.tool_input ?? input.toolArgs ?? {};
  const shellCommand = toolInput.command ?? toolInput.CommandLine;
  if (SHELL_TOOL_NAMES.has(toolName) && typeof shellCommand === "string") {
    toolCall.shellCommand = shellCommand;
  } else if (toolName === CODEX_PATCH_TOOL_NAME && typeof toolInput.command === "string") {
    for (const match of toolInput.command.matchAll(PATCH_FILE_HEADER_PATTERN)) {
      toolCall.editPaths.push(toAbsolutePath(match[1].trim(), baseDirectory));
    }
  } else if (READ_TOOL_NAMES.has(toolName)) {
    toolCall.readPaths.push(...getToolInputPaths(toolInput, baseDirectory));
  } else if (EDIT_TOOL_NAMES.has(toolName)) {
    toolCall.editPaths.push(...getToolInputPaths(toolInput, baseDirectory));
  }
  return toolCall;
}

function toAbsolutePath(filePath, baseDirectory) {
  return isAbsolute(filePath) ? filePath : resolve(baseDirectory, filePath);
}

/** 파일 도구 입력의 경로. 도구마다 칸 이름이 달라 알려진 이름을 모두 본다. */
function getToolInputPaths(toolInput, baseDirectory) {
  const paths = [toolInput.file_path, toolInput.path, toolInput.Path, toolInput.target_file];
  return paths
    .filter((value) => typeof value === "string" && value.length > 0)
    .map((filePath) => toAbsolutePath(filePath, baseDirectory));
}

/** Git에 이미 커밋된 파일인지. 새로 만드는 migration 파일은 막지 않기 위해 본다. */
function isTrackedByGit(filePath) {
  if (!existsSync(filePath)) return false;
  try {
    execFileSync("git", ["-C", dirname(filePath), "ls-files", "--error-unmatch", basename(filePath)], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** 셸 삭제 명령 인자 목록에서 옵션(-f 등)을 뺀 대상 경로를 꺼낸다. */
function extractDeleteTargets(argsText) {
  const tokens = [];
  for (const match of argsText.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) {
    tokens.push(match[1] ?? match[2] ?? match[3]);
  }
  const targets = [];
  let afterDoubleDash = false;
  for (const token of tokens) {
    if (!afterDoubleDash && token === "--") {
      afterDoubleDash = true;
      continue;
    }
    if (!afterDoubleDash && token.startsWith("-")) continue;
    targets.push(token);
  }
  return targets;
}

/** 셸 rm·git rm·unlink 명령이 커밋된 migration·rollback 또는 생성 타입을 지우려는지 확인한다. */
function findShellDeleteBlockReason(shellCommand, baseDirectory) {
  let currentDir = baseDirectory;
  for (const segment of shellCommand.split(/\s*(?:&&|\|\||[;|\n])\s*/)) {
    const cdMatch = segment.match(SHELL_CD_COMMAND_PATTERN);
    if (cdMatch) {
      const nextDir = extractDeleteTargets(cdMatch[1])[0];
      if (nextDir && nextDir !== "-" && !nextDir.startsWith("~") && !nextDir.startsWith("$")) {
        currentDir = toAbsolutePath(nextDir, currentDir);
      }
      continue;
    }
    const match = segment.match(SHELL_DELETE_COMMAND_PATTERN);
    if (!match) continue;
    for (const target of extractDeleteTargets(match[1])) {
      const hasGlob = SHELL_GLOB_PATTERN.test(target);
      const resolved = toAbsolutePath(target, currentDir);
      if (
        resolved.endsWith(GENERATED_TYPES_SUFFIX)
        || resolved.endsWith("/lib/supabase")
        || target.includes("database.types.ts")
        || (hasGlob && resolved.includes("/lib/supabase/"))
      ) {
        return "database.types.ts는 생성 파일입니다. migration을 바꾼 뒤 pnpm db:types로 다시 만드세요(supabase/AGENTS.md).";
      }
      if (
        resolved.endsWith("/supabase")
        || resolved.endsWith("/supabase/migrations")
        || (hasGlob && (resolved.includes("/supabase/migrations") || dirname(resolved).endsWith("/supabase")))
        || (resolved.includes("/supabase/migrations/") && isTrackedByGit(resolved))
      ) {
        return "이미 커밋된 migration은 삭제하거나 고치지 않습니다. pnpm exec supabase migration new <이름>으로 새 migration을 만드세요(supabase/AGENTS.md).";
      }
      if (
        resolved.endsWith("/supabase/rollbacks")
        || (hasGlob && resolved.includes("/supabase/rollbacks"))
        || (resolved.includes("/supabase/rollbacks/") && isTrackedByGit(resolved))
      ) {
        return "이미 커밋된 rollback SQL은 삭제하거나 고치지 않습니다. 새 migration에 대응하는 새 rollback 파일을 만드세요(supabase/AGENTS.md).";
      }
    }
  }
  return null;
}

/** 막을 이유. 막지 않으면 null. */
function findBlockReason({ shellCommand, readPaths, editPaths, baseDirectory }) {
  if (shellCommand !== null) {
    if (PR_MERGE_PATTERN.test(shellCommand)) {
      return "PR 머지는 사용자가 GitHub에서 합니다(AGENTS.md Git). gh pr merge는 실행하지 마세요.";
    }
    if (REMOTE_SUPABASE_PATTERN.test(shellCommand) || REMOTE_POSTGRES_PATTERN.test(shellCommand)) {
      return "운영 Supabase에 닿는 명령은 실행하지 않습니다(AGENTS.md 운영 데이터). 실행할 명령이나 읽기 전용 SQL을 사용자에게 보여 주고 사용자가 실행하게 하세요.";
    }
    if (SECRET_ENV_FILE_PATTERN.test(shellCommand)) {
      return "실제 비밀값 파일(.env, .env*.local)은 읽거나 쓰지 않습니다(AGENTS.md 운영 데이터). 변수 이름은 .env.example에서 확인하세요.";
    }
    const shellDeleteReason = findShellDeleteBlockReason(shellCommand, baseDirectory);
    if (shellDeleteReason !== null) return shellDeleteReason;
  }
  if (readPaths.some((filePath) => SECRET_ENV_PATH_PATTERN.test(filePath))) {
    return "실제 비밀값 파일(.env, .env*.local)은 읽지 않습니다(AGENTS.md 운영 데이터). 변수 이름은 .env.example에서 확인하세요.";
  }
  for (const filePath of editPaths) {
    if (filePath.endsWith(GENERATED_TYPES_SUFFIX)) {
      return "database.types.ts는 생성 파일입니다. migration을 바꾼 뒤 pnpm db:types로 다시 만드세요(supabase/AGENTS.md).";
    }
    if (SECRET_ENV_PATH_PATTERN.test(filePath)) {
      return "실제 비밀값 파일(.env, .env*.local)은 읽거나 쓰지 않습니다(AGENTS.md 운영 데이터).";
    }
    if (filePath.includes("/supabase/migrations/") && isTrackedByGit(filePath)) {
      return "이미 커밋된 migration은 고치지 않습니다. pnpm exec supabase migration new <이름>으로 새 migration을 만드세요(supabase/AGENTS.md).";
    }
    if (filePath.includes("/supabase/rollbacks/") && isTrackedByGit(filePath)) {
      return "이미 커밋된 rollback SQL은 고치지 않습니다. 새 migration에 대응하는 새 rollback 파일을 만드세요(supabase/AGENTS.md).";
    }
  }
  return null;
}

const input = JSON.parse(readFileSync(0, "utf8"));
const blockReason = findBlockReason(normalizeToolCall(input));

// Antigravity는 hook 응답을 stdout JSON의 decision으로만 읽는다(필드 이름이 camelCase라 hookEventName으로 구분).
if (typeof input.hookEventName === "string") {
  const response = blockReason === null ? { decision: "allow" } : { decision: "deny", reason: blockReason };
  process.stdout.write(JSON.stringify(response));
  process.exit(0);
}

// Cursor는 permission hook이 exit 0으로 끝날 때 JSON 응답이 없으면 작업을 막으므로 허용도 JSON으로 답한다.
const isCursorHook = typeof input.cursor_version === "string";

if (blockReason !== null) {
  if (isCursorHook) {
    process.stdout.write(JSON.stringify({ permission: "deny", user_message: blockReason, agent_message: blockReason }));
  }
  process.stderr.write(`[agent-guard] ${blockReason}\n`);
  process.exit(2);
}
if (isCursorHook) {
  process.stdout.write(JSON.stringify({ permission: "allow" }));
}
