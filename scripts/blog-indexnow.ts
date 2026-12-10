import { blogIndexNowPaths } from "@/features/blog/seo";
import { sendIndexNow, buildIndexNowPayload } from "@/lib/seo/indexnow";
import { slugPattern } from "@/lib/slug";

// 블로그 글을 발행·수정한 뒤 네이버 IndexNow에 /blog와 그 글 주소를 알린다(2026-12-09 오너 결정: 수동 실행).
// 글은 관리자 저장이 아니라 머지·배포로 발행돼, 행사·장소처럼 저장 직후 자동으로 보낼 자리가 없다.
// 사용: pnpm blog:indexnow <slug> [<slug> ...]  (보내지 않고 확인만: --dry-run)
// 운영 주소만 보낸다. 보내기 전에 모든 주소가 운영에서 200으로 열리는지 확인해, 배포가 끝나기 전에 보내는 일을 막는다.

const PRODUCTION_SITE_URL = "https://sokchomoa.com";

async function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes("--dry-run");
  const slugs = args.filter((arg) => arg !== "--dry-run");
  const invalid = slugs.filter((slug) => !slugPattern.test(slug));
  if (invalid.length > 0) {
    console.error(`slug 형식이 아닙니다(영문 소문자·숫자·하이픈): ${invalid.join(", ")}`);
    process.exitCode = 1;
    return;
  }
  if (slugs.length === 0) console.warn("slug 없이 실행해 블로그 목록(/blog)만 보냅니다.");

  const paths = blogIndexNowPaths(slugs);
  const payload = buildIndexNowPayload(paths, PRODUCTION_SITE_URL);
  for (const url of payload.urlList) {
    const response = await fetch(url, { method: "HEAD", redirect: "manual" });
    if (response.status !== 200) {
      console.error(`${url} 가 ${response.status}입니다. 배포가 끝났는지, slug가 맞는지 확인하세요. 아무것도 보내지 않았습니다.`);
      process.exitCode = 1;
      return;
    }
  }

  if (isDryRun) {
    console.log("보낼 내용(--dry-run이라 보내지 않음):", JSON.stringify(payload, null, 2));
    return;
  }
  const isSent = await sendIndexNow(paths, PRODUCTION_SITE_URL);
  if (!isSent) {
    process.exitCode = 1;
    return;
  }
  console.log(`IndexNow에 ${payload.urlList.length}개 주소를 보냈습니다:\n${payload.urlList.join("\n")}`);
}

await main();
