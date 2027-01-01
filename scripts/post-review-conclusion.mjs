import { sign } from "node:crypto";
import { constants } from "node:fs";
import { open, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const REPOSITORY = "sanghee01/sokcho-moa";
const CONFIG_DIRECTORY = join(homedir(), ".config", "sokcho-moa-review-bot");
const USAGE = "사용법: node scripts/post-review-conclusion.mjs --pr <번호> (--body-file <파일> | --verify)";

class ReviewBotError extends Error {}

function isPositiveId(value) {
  return /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

function readOptions() {
  try {
    const { values } = parseArgs({
      options: {
        pr: { type: "string" },
        "body-file": { type: "string" },
        verify: { type: "boolean", default: false },
      },
    });
    if (isPositiveId(values.pr) && (values.verify ? values["body-file"] === undefined : values["body-file"])) {
      return values;
    }
  } catch {
    // 잘못된 인자에 비밀값이 들어 있어도 출력하지 않도록 사용법만 표시합니다. (2027-01-01)
  }
  throw new ReviewBotError(USAGE);
}

async function createAppJwt() {
  try {
    const { appId, installationId } = JSON.parse(await readFile(join(CONFIG_DIRECTORY, "config.json"), "utf8"));
    if (!isPositiveId(appId) || !isPositiveId(installationId)) {
      throw new ReviewBotError("config.json의 appId와 installationId를 확인하세요.");
    }

    const keyFile = await open(join(CONFIG_DIRECTORY, "private-key.pem"), constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const keyInfo = await keyFile.stat();
      if (!keyInfo.isFile() || (keyInfo.mode & 0o777) !== 0o600) {
        throw new ReviewBotError("private-key.pem은 권한이 0600인 일반 파일이어야 합니다.");
      }
      const now = Math.floor(Date.now() / 1000);
      const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
      const payload = Buffer.from(JSON.stringify({
        iat: now - 60,
        exp: now + 540,
        iss: String(Number(appId)),
      })).toString("base64url");
      const unsignedJwt = `${header}.${payload}`;
      const signature = sign("RSA-SHA256", Buffer.from(unsignedJwt), await keyFile.readFile()).toString("base64url");
      return { jwt: `${unsignedJwt}.${signature}`, installationId: Number(installationId) };
    } finally {
      await keyFile.close();
    }
  } catch (error) {
    if (error instanceof ReviewBotError) throw error;
    throw new ReviewBotError("로컬 설정과 PEM 키를 읽거나 서명할 수 없습니다.");
  }
}

async function requestGitHub(path, credential, operation, body) {
  try {
    const response = await fetch(`https://api.github.com${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${credential}`,
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new ReviewBotError(`${operation} 실패 (HTTP ${response.status}).`);
    return await response.json();
  } catch (error) {
    if (error instanceof ReviewBotError) throw error;
    throw new ReviewBotError(`${operation} 응답을 확인할 수 없습니다.`);
  }
}

function hasExpectedPermissions(permissions, pullRequests) {
  return permissions?.pull_requests === pullRequests &&
    permissions.metadata === "read" &&
    Object.keys(permissions).length === 2;
}

async function getInstallationToken(isVerification) {
  const { jwt, installationId } = await createAppJwt();
  const installationPath = `/app/installations/${installationId}`;
  const installation = await requestGitHub(installationPath, jwt, "앱 설치 조회");
  if (installation.app_slug !== "pr-review-reporter" ||
      installation.repository_selection !== "selected" ||
      !hasExpectedPermissions(installation.permissions, "write")) {
    throw new ReviewBotError("앱 이름, 선택 저장소 설치 범위 또는 설치 권한이 예상과 다릅니다.");
  }

  const pullRequests = isVerification ? "read" : "write";
  const tokenScope = { permissions: { pull_requests: pullRequests, metadata: "read" } };
  if (!isVerification) tokenScope.repositories = ["sokcho-moa"];
  const { token, permissions } = await requestGitHub(
    `${installationPath}/access_tokens`, jwt, "설치 토큰 발급", tokenScope,
  );
  if (typeof token !== "string" || !token || !hasExpectedPermissions(permissions, pullRequests)) {
    throw new ReviewBotError("설치 토큰 또는 토큰 권한이 예상과 다릅니다.");
  }
  return token;
}

async function readCommentBody(path) {
  try {
    const body = await readFile(path, "utf8");
    if (body.trim()) return body;
  } catch {
    throw new ReviewBotError("결론 파일을 읽을 수 없습니다.");
  }
  throw new ReviewBotError("결론 파일이 비어 있습니다.");
}

async function main() {
  const options = readOptions();
  const pr = Number(options.pr);
  const body = options.verify ? undefined : await readCommentBody(options["body-file"]);
  const token = await getInstallationToken(options.verify);

  const { total_count: count, repositories } = await requestGitHub(
    "/installation/repositories", token, "설치 저장소 조회",
  );
  if (count !== 1 || repositories?.[0]?.full_name !== REPOSITORY) {
    throw new ReviewBotError("설치 토큰의 대상 저장소가 예상과 다릅니다.");
  }

  const repoPath = `/repos/${REPOSITORY}`;
  const pull = await requestGitHub(`${repoPath}/pulls/${pr}`, token, "PR 조회");
  if (pull.number !== pr || pull.base?.repo?.full_name !== REPOSITORY) {
    throw new ReviewBotError("조회한 PR이 지정한 대상과 다릅니다.");
  }

  if (options.verify) {
    console.log(`검증 완료: ${REPOSITORY} #${pr}, 설치 저장소 1개, 설치 권한 Pull requests 쓰기 및 Metadata 읽기, 검증 토큰 읽기 전용`);
    return;
  }

  const comment = await requestGitHub(`${repoPath}/issues/${pr}/comments`, token, "결론 코멘트 게시", { body });
  if (!isPositiveId(comment.id)) {
    throw new ReviewBotError("코멘트 번호를 확인할 수 없습니다. 다시 실행하기 전에 PR을 확인하세요.");
  }
  console.log(`https://github.com/${REPOSITORY}/pull/${pr}#issuecomment-${Number(comment.id)}`);
}

main().catch((error) => {
  console.error(error instanceof ReviewBotError ? error.message : "리뷰 봇 실행에 실패했습니다.");
  process.exitCode = 1;
});
