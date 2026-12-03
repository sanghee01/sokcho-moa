import { z } from "zod";
import {
  hasReservedNicknameWord,
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  NICKNAME_PATTERN,
  normalizeNickname,
} from "@/features/auth/model/nickname";
import { OAUTH_PROVIDERS } from "@/features/auth/model/oauth-provider";

export const oauthProviderSchema = z.enum(OAUTH_PROVIDERS);

export const nicknameSchema = z
  .string()
  .transform(normalizeNickname)
  .pipe(
    z
      .string()
      .regex(NICKNAME_PATTERN, `한글·영문·숫자 ${NICKNAME_MIN_LENGTH}~${NICKNAME_MAX_LENGTH}자로 정해 주세요.`)
      .refine((value) => !hasReservedNicknameWord(value), "운영자로 보일 수 있는 낱말은 쓸 수 없어요."),
  );

export const nicknameFormSchema = z.object({ nickname: nicknameSchema });
