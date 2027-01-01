// AI 에이전트 도구의 실행 전 hook. AGENTS.md "운영 데이터"의 예외 없는 규칙을 문장 대신 실행 전에 막는다(2026-11-06).
// 막는 패턴의 원본은 이 파일 하나다. 도구별 설정 파일은 이 스크립트를 부르기만 한다(2026-12-03 사용자 결정).
//   Claude Code: .claude/settings.json  Codex: .codex/hooks.json  Cursor: .cursor/hooks.json  Antigravity: .agents/hooks.json
// Claude Code·Codex·Cursor는 exit 2를 "막음"으로 받고 이유는 stderr로 돌려준다. Antigravity는 stdout JSON의 decision으로 받는다.
// 사용자가 직접 터미널에서 실행하는 명령은 거치지 않는다.
// 결정 기록: docs/decisions/conventions.md "AI 지침 구조"
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";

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
// Claude Code(Bash·Read·Edit·Write·MultiEdit), Codex(Bash·apply_patch), Cursor(Shell·Read·Write·StrReplace·Edit·Delete), Antigravity(run_command·read_file·write_file·edit_file)
const SHELL_TOOL_NAMES = new Set(["Bash", "Shell", "run_command"]);
const READ_TOOL_NAMES = new Set(["Read", "read_file"]);
const EDIT_TOOL_NAMES = new Set(["Edit", "Write", "MultiEdit", "StrReplace", "Delete", "write_file", "edit_file"]);
const CODEX_PATCH_TOOL_NAME = "apply_patch";
// Codex apply_patch 본문에서 바꾸는 파일 경로를 담은 줄
const PATCH_FILE_HEADER_PATTERN = /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm;
const SHELL_GLOB_PATTERN = /[*?[\]{}]/;
// git 전역 옵션 중 뒤 인자 하나를 받는 옵션 목록
const GIT_GLOBAL_VALUE_FLAGS = new Set(["-c", "--git-dir", "--work-tree", "--namespace", "--config-env", "--super-prefix"]);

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

function findExistingAncestor(filePath) {
  let cursor = filePath;
  while (!existsSync(cursor)) {
    const parent = dirname(cursor);
    if (parent === cursor) return null;
    cursor = parent;
  }
  return cursor;
}

const repoRootCache = new Map();

function findRepoRoot(dirOrFilePath) {
  const existing = findExistingAncestor(dirOrFilePath);
  if (existing === null) return null;
  if (repoRootCache.has(existing)) return repoRootCache.get(existing);
  try {
    const topLevel = execFileSync("git", ["-C", existing, "rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    repoRootCache.set(existing, topLevel);
    return topLevel;
  } catch {
    repoRootCache.set(existing, null);
    return null;
  }
}

function resolveWithRealAncestors(filePath) {
  const existing = findExistingAncestor(filePath);
  if (existing === null) return filePath;
  const realExisting = realpathSync(existing);
  const remainder = relative(existing, filePath);
  return remainder === "" ? realExisting : resolve(realExisting, remainder);
}

/** HEAD 커밋에 이미 들어 있는 파일인지. git add만 한 미커밋 신규 migration·rollback은 막지 않기 위해 HEAD 기준으로 본다. */
function isCommittedInHead(filePath) {
  const realPath = resolveWithRealAncestors(filePath);
  const repoRoot = findRepoRoot(dirname(realPath));
  if (repoRoot === null) return false;
  const relPath = relative(repoRoot, realPath).split(sep).join("/");
  if (relPath === "" || relPath.startsWith("..")) return false;
  try {
    execFileSync("git", ["-C", repoRoot, "cat-file", "-e", `HEAD:${relPath}`], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function listHeadCommittedFiles(repoRoot, subdirs) {
  try {
    const stdout = execFileSync("git", ["-C", repoRoot, "ls-tree", "-r", "--name-only", "HEAD", "--", ...subdirs], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return stdout
      .split("\n")
      .filter((relPath) => relPath.length > 0)
      .map((relPath) => resolve(repoRoot, relPath));
  } catch {
    return [];
  }
}

function tokenizeShellSegment(segment) {
  const tokens = [];
  for (const match of segment.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) {
    tokens.push(match[1] ?? match[2] ?? match[3]);
  }
  return tokens;
}

/** 옵션(-f 등)을 뺀 위치 인자 목록을 꺼낸다. */
function extractPositionalArgs(tokens) {
  const args = [];
  let afterDoubleDash = false;
  for (const token of tokens) {
    if (!afterDoubleDash && token === "--") {
      afterDoubleDash = true;
      continue;
    }
    if (!afterDoubleDash && token.startsWith("-")) continue;
    args.push(token);
  }
  return args;
}

function isDryRunGitRm(tokens) {
  for (const token of tokens) {
    if (token === "--") break;
    if (token === "--dry-run" || /^-[a-zA-Z]*n[a-zA-Z]*$/.test(token)) return true;
  }
  return false;
}

function isSameOrParentPath(candidatePath, protectedPath) {
  return candidatePath === protectedPath || protectedPath.startsWith(`${candidatePath}/`);
}

function getAncestorPaths(filePath) {
  const ancestors = [];
  let cursor = dirname(filePath);
  while (cursor !== dirname(cursor)) {
    ancestors.push(cursor);
    cursor = dirname(cursor);
  }
  return ancestors;
}

/** 단순 셸 글롭(*, ?, [...], {a,b})을 정규식으로 바꿔 실제 보호 대상 매칭 여부를 판별한다. */
function globToRegExp(globPath, { starMatchesSlash = false } = {}) {
  let pattern = "^";
  for (let index = 0; index < globPath.length; index += 1) {
    const ch = globPath[index];
    if (ch === "*") {
      if (globPath[index + 1] === "*") {
        pattern += ".*";
        index += 1;
      } else {
        pattern += starMatchesSlash ? ".*" : "[^/]*";
      }
    } else if (ch === "?") {
      pattern += "[^/]";
    } else if (ch === "[") {
      const closeIndex = globPath.indexOf("]", index + 1);
      if (closeIndex !== -1) {
        let body = globPath.slice(index + 1, closeIndex);
        if (body.startsWith("!")) body = `^${body.slice(1)}`;
        pattern += `[${body}]`;
        index = closeIndex;
      } else {
        pattern += "\\[";
      }
    } else if (ch === "{") {
      const closeIndex = globPath.indexOf("}", index + 1);
      if (closeIndex !== -1) {
        const parts = globPath.slice(index + 1, closeIndex).split(",").map((part) => part.replace(/[.+^$|()\\]/g, "\\$&"));
        pattern += `(?:${parts.join("|")})`;
        index = closeIndex;
      } else {
        pattern += "\\{";
      }
    } else if (/[.+^$|()\\]/.test(ch)) {
      pattern += `\\${ch}`;
    } else {
      pattern += ch;
    }
  }
  pattern += "$";
  return new RegExp(pattern);
}

/** 단일 삭제 대상(파일·폴더·글롭)이 보호 대상을 지우려는지 확인한다. */
function findDeleteTargetBlockReason(target, targetBaseDir, { isGitPathspec = false } = {}) {
  const hasGlob = SHELL_GLOB_PATTERN.test(target);
  const resolved = resolveWithRealAncestors(toAbsolutePath(target, targetBaseDir));
  const repoRoot = findRepoRoot(targetBaseDir);
  const generatedTypesPath = repoRoot !== null ? resolve(repoRoot, "lib/supabase/database.types.ts") : null;
  const migrationsDir = repoRoot !== null ? resolve(repoRoot, "supabase/migrations") : null;
  const rollbacksDir = repoRoot !== null ? resolve(repoRoot, "supabase/rollbacks") : null;

  if (!hasGlob) {
    if (
      resolved.endsWith(GENERATED_TYPES_SUFFIX)
      || (generatedTypesPath !== null && isSameOrParentPath(resolved, generatedTypesPath))
    ) {
      return "database.types.ts는 생성 파일입니다. migration을 바꾼 뒤 pnpm db:types로 다시 만드세요(supabase/AGENTS.md).";
    }
    if (
      (migrationsDir !== null && isSameOrParentPath(resolved, migrationsDir))
      || (resolved.includes("/supabase/migrations/") && isCommittedInHead(resolved))
    ) {
      return "이미 커밋된 migration은 삭제하거나 고치지 않습니다. pnpm exec supabase migration new <이름>으로 새 migration을 만드세요(supabase/AGENTS.md).";
    }
    if (
      (rollbacksDir !== null && isSameOrParentPath(resolved, rollbacksDir))
      || (resolved.includes("/supabase/rollbacks/") && isCommittedInHead(resolved))
    ) {
      return "이미 커밋된 rollback SQL은 삭제하거나 고치지 않습니다. 새 migration에 대응하는 새 rollback 파일을 만드세요(supabase/AGENTS.md).";
    }
    return null;
  }

  // git rm은 pathspec 규칙상 *가 디렉터리 구분자(/)까지 포함해 매칭한다.
  const globRegex = globToRegExp(resolved, { starMatchesSlash: isGitPathspec });
  if (generatedTypesPath !== null) {
    const typesTargets = [generatedTypesPath, ...getAncestorPaths(generatedTypesPath)];
    if (typesTargets.some((candidate) => globRegex.test(candidate))) {
      return "database.types.ts는 생성 파일입니다. migration을 바꾼 뒤 pnpm db:types로 다시 만드세요(supabase/AGENTS.md).";
    }
  }
  if (repoRoot !== null && migrationsDir !== null && rollbacksDir !== null) {
    const headMigrations = listHeadCommittedFiles(repoRoot, ["supabase/migrations"]);
    const migrationTargets = [migrationsDir, ...getAncestorPaths(migrationsDir), ...headMigrations];
    if (migrationTargets.some((candidate) => globRegex.test(candidate))) {
      return "이미 커밋된 migration은 삭제하거나 고치지 않습니다. pnpm exec supabase migration new <이름>으로 새 migration을 만드세요(supabase/AGENTS.md).";
    }
    const headRollbacks = listHeadCommittedFiles(repoRoot, ["supabase/rollbacks"]);
    const rollbackTargets = [rollbacksDir, ...getAncestorPaths(rollbacksDir), ...headRollbacks];
    if (rollbackTargets.some((candidate) => globRegex.test(candidate))) {
      return "이미 커밋된 rollback SQL은 삭제하거나 고치지 않습니다. 새 migration에 대응하는 새 rollback 파일을 만드세요(supabase/AGENTS.md).";
    }
  }
  return null;
}

/** 셸 rm·git rm·unlink 명령이 커밋된 migration·rollback 또는 생성 타입을 지우려는지 확인한다. */
function findShellDeleteBlockReason(shellCommand, baseDirectory) {
  let currentDir = baseDirectory;
  for (const segment of shellCommand.split(/\s*(?:&&|\|\||[;|\n])\s*/)) {
    const tokens = tokenizeShellSegment(segment);
    if (tokens.length === 0) continue;

    let index = 0;
    while (index < tokens.length && (tokens[index] === "sudo" || tokens[index] === "command" || tokens[index] === "builtin")) {
      index += 1;
    }
    const cmd = tokens[index];
    if (cmd === undefined) continue;

    if (cmd === "cd") {
      const nextDir = extractPositionalArgs(tokens.slice(index + 1))[0];
      if (nextDir && nextDir !== "-" && !nextDir.startsWith("~") && !nextDir.startsWith("$")) {
        currentDir = toAbsolutePath(nextDir, currentDir);
      }
      continue;
    }

    let deleteBaseDir = currentDir;
    let deleteTargets = [];
    let isGitPathspec = false;
    if (cmd === "rm" || cmd === "unlink") {
      deleteTargets = extractPositionalArgs(tokens.slice(index + 1));
    } else if (cmd === "git") {
      let gitIndex = index + 1;
      while (gitIndex < tokens.length && tokens[gitIndex].startsWith("-")) {
        const flag = tokens[gitIndex];
        if (flag === "-C" && gitIndex + 1 < tokens.length) {
          deleteBaseDir = toAbsolutePath(tokens[gitIndex + 1], deleteBaseDir);
          gitIndex += 2;
        } else if (flag.startsWith("-C") && flag.length > 2) {
          deleteBaseDir = toAbsolutePath(flag.slice(2), deleteBaseDir);
          gitIndex += 1;
        } else if (GIT_GLOBAL_VALUE_FLAGS.has(flag) && gitIndex + 1 < tokens.length) {
          gitIndex += 2;
        } else {
          gitIndex += 1;
        }
      }
      if (tokens[gitIndex] !== "rm") continue;
      const rmTokens = tokens.slice(gitIndex + 1);
      if (isDryRunGitRm(rmTokens)) continue;
      isGitPathspec = true;
      deleteTargets = extractPositionalArgs(rmTokens);
    } else {
      continue;
    }

    for (const target of deleteTargets) {
      const reason = findDeleteTargetBlockReason(target, deleteBaseDir, { isGitPathspec });
      if (reason !== null) return reason;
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
    if (filePath.includes("/supabase/migrations/") && isCommittedInHead(filePath)) {
      return "이미 커밋된 migration은 고치지 않습니다. pnpm exec supabase migration new <이름>으로 새 migration을 만드세요(supabase/AGENTS.md).";
    }
    if (filePath.includes("/supabase/rollbacks/") && isCommittedInHead(filePath)) {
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
