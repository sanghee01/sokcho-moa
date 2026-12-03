import { z } from "zod";
import { SAVED_CONTENT_TYPES } from "@/features/saved/model/saved-content";

/** 저장 버튼이 보내는 값. user_id는 받지 않는다(세션에서만 얻는다). */
export const setSavedInputSchema = z.object({
  contentType: z.enum(SAVED_CONTENT_TYPES),
  id: z.string().uuid(),
  shouldSave: z.boolean(),
});
