import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT_URL = new URL("../", import.meta.url);

/** "@/lib/env" → 저장소 루트의 lib/env.ts(또는 .tsx). 다른 import는 Node 기본 규칙을 따른다. */
export async function resolve(specifier, context, nextResolve) {
  if (!specifier.startsWith("@/")) return nextResolve(specifier, context);
  const base = new URL(specifier.slice(2), ROOT_URL);
  for (const extension of [".ts", ".tsx", ""]) {
    const candidate = fileURLToPath(base) + extension;
    if (existsSync(candidate)) return nextResolve(pathToFileURL(candidate).href, context);
  }
  return nextResolve(specifier, context);
}
