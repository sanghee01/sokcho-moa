import { INDEXNOW_KEY } from "@/lib/seo/indexnow";

// 고정된 키만 돌려주는 GET이므로 정적으로 생성한다.
export const dynamic = "force-static";

export function GET() {
  return new Response(INDEXNOW_KEY, {
    headers: {
      "cache-control": "public, max-age=86400, immutable",
      "content-type": "text/plain; charset=utf-8",
    },
  });
}
