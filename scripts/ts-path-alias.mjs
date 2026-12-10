import { register } from "node:module";

// scripts/*.ts를 Node로 바로 돌릴 때 앱 코드의 "@/..." import를 저장소 루트의 .ts 파일로 찾아 준다(2026-12-09).
// Next.js·Vitest는 tsconfig paths를 알지만 Node는 모른다. 사용: node --import ./scripts/ts-path-alias.mjs scripts/<이름>.ts
register("./ts-path-alias-hooks.mjs", import.meta.url);
