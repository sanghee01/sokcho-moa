"use server";

import { redirect } from "next/navigation";
import { adminResultHref } from "@/components/admin/admin-result";
import { cleanupUnusedHomeBannerImages } from "@/features/banners/admin/image/storage";
import { homeBannerDeleteSchema, homeBannerFormSchema } from "@/features/banners/admin/schemas";
import { expirePublicHomeBanners } from "@/features/banners/cache";
import { adminActionFailed, invalidInput, type AdminActionState } from "@/lib/action-state";
import { requireAdmin } from "@/lib/auth/admin";
import { formString } from "@/lib/form-data";
import { createSessionSupabaseClient } from "@/lib/supabase/server";

const HOME_BANNER_SAVE_FAILED_MESSAGE = "배너를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";
const HOME_BANNER_MISSING_MESSAGE = "이미 삭제되었거나 권한이 없는 배너입니다. 목록을 새로고침해 주세요.";

interface ExistingHomeBanner {
  is_published: boolean;
  published_at: string | null;
  mobile_image_url: string;
  desktop_image_url: string | null;
}

export async function saveHomeBannerAction(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdmin();
  const parsed = homeBannerFormSchema.safeParse({
    id: formString(formData, "id") || undefined,
    title: formString(formData, "title"),
    linkUrl: formString(formData, "linkUrl"),
    mobileImageUrl: formString(formData, "mobileImageUrl"),
    desktopImageUrl: formString(formData, "desktopImageUrl"),
    isPublished: formData.get("isPublished") === "on",
  });
  if (!parsed.success) return invalidInput(parsed.error);

  const banner = parsed.data;
  const client = await createSessionSupabaseClient();

  let existing: ExistingHomeBanner | null = null;
  if (banner.id) {
    const lookup = await client
      .from("home_banners")
      .select("is_published, published_at, mobile_image_url, desktop_image_url")
      .eq("id", banner.id)
      .maybeSingle();
    if (lookup.error) {
      console.error("Home banner lookup failed", lookup.error.message);
      return adminActionFailed(HOME_BANNER_SAVE_FAILED_MESSAGE);
    }
    // RLS에 막히거나 이미 삭제된 행이면 오류 없이 0행이다.
    if (!lookup.data) return adminActionFailed(HOME_BANNER_MISSING_MESSAGE);
    existing = lookup.data;
  }

  // 공개 배너는 최근에 공개한 것이 앞에 온다(2026-12-09 사용자 결정). 비공개였다가 다시 공개하면 앞으로 오고,
  // 공개한 채 글자·이미지만 고치면 순서가 바뀌지 않게 이전 시각을 둔다.
  const isNewlyPublished = banner.isPublished && existing?.is_published !== true;
  const publishedAt = isNewlyPublished ? new Date().toISOString() : existing?.published_at ?? null;

  const payload = {
    title: banner.title,
    link_url: banner.linkUrl,
    mobile_image_url: banner.mobileImageUrl,
    desktop_image_url: banner.desktopImageUrl,
    is_published: banner.isPublished,
    published_at: publishedAt,
  };
  const result = banner.id
    ? await client.from("home_banners").update(payload).eq("id", banner.id).select("id").maybeSingle()
    : await client.from("home_banners").insert(payload).select("id").maybeSingle();
  if (result.error) {
    console.error("Home banner save failed", result.error.message);
    return adminActionFailed(HOME_BANNER_SAVE_FAILED_MESSAGE);
  }
  if (!result.data) return adminActionFailed(HOME_BANNER_MISSING_MESSAGE);

  if (existing) {
    await cleanupUnusedHomeBannerImages(
      client,
      [existing.mobile_image_url, existing.desktop_image_url],
      [banner.mobileImageUrl, banner.desktopImageUrl],
    );
  }

  expirePublicHomeBanners();
  // 저장하면 배너 목록으로 돌아가 공개 상태와 순서를 바로 본다(2026-12-09 사용자 결정).
  redirect(adminResultHref("/admin?tab=banners", "banner-saved"));
}

export async function deleteHomeBannerAction(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdmin();
  const parsed = homeBannerDeleteSchema.safeParse({
    id: formString(formData, "id"),
    confirmation: formString(formData, "confirmation"),
  });
  if (!parsed.success) return adminActionFailed("삭제 요청을 확인한 뒤 다시 시도해 주세요.");

  const client = await createSessionSupabaseClient();
  const { data: deleted, error } = await client
    .from("home_banners")
    .delete()
    .eq("id", parsed.data.id)
    .select("mobile_image_url, desktop_image_url");
  if (error) {
    console.error("Home banner delete failed", error.message);
    return adminActionFailed("배너를 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
  // RLS에 막히거나 이미 삭제된 행이면 오류 없이 0행이다.
  if (!deleted?.length) return adminActionFailed(HOME_BANNER_MISSING_MESSAGE);

  await cleanupUnusedHomeBannerImages(client, deleted.flatMap((row) => [row.mobile_image_url, row.desktop_image_url]), []);

  expirePublicHomeBanners();
  redirect(adminResultHref("/admin?tab=banners", "banner-deleted"));
}
