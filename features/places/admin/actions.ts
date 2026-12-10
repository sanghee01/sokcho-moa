"use server";

import { adminResultHref } from "@/components/admin/admin-result";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  adminActionFailed,
  buttonActionFailed,
  invalidInput,
  type AdminActionState,
  type ButtonActionResult,
} from "@/lib/action-state";
import { requireAdmin } from "@/lib/auth/admin";
import { formString } from "@/lib/form-data";
import { notifyIndexNow } from "@/lib/seo/indexnow";
import { createSessionSupabaseClient } from "@/lib/supabase/server";
import { expirePublicPlaces, placeIndexNowPaths } from "@/features/places/cache";
import {
  cleanupUnusedPlaceImage,
  readPlaceImageFile,
  removePlaceImage,
  uploadPlaceImage,
} from "@/features/places/admin/image/storage";
import { placeDeleteSchema, placeFormSchema, placeHomeFeaturedSchema } from "@/features/places/admin/schemas";
import { HOME_FEATURED_PLACE_LIMIT, canTurnOnHomeFeatured } from "@/features/places/model/home-featured-places";

export async function savePlaceAction(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdmin();
  const uploadedImageUrl = formString(formData, "uploadedImageUrl");
  // 폼에서 미리 올린 사진이 있으면 그것을 쓰고, 없으면 이번 저장에서 함께 올린다.
  const selectedImage = uploadedImageUrl ? { file: null, error: null } : readPlaceImageFile(formData);
  if (selectedImage.error) return adminActionFailed(selectedImage.error);

  const parsed = placeFormSchema.safeParse({
    id: formString(formData, "id") || undefined,
    slug: formString(formData, "slug"),
    name: formString(formData, "name"),
    category: formString(formData, "category"),
    summary: formString(formData, "summary"),
    address: formString(formData, "address"),
    latitude: formString(formData, "latitude"),
    longitude: formString(formData, "longitude"),
    imageUrl: uploadedImageUrl || formString(formData, "imageUrl"),
    imageCredit: formString(formData, "imageCredit"),
    imageSourceUrl: formString(formData, "imageSourceUrl"),
    imageAlt: formString(formData, "imageAlt"),
    officialUrl: formString(formData, "officialUrl"),
    mapUrl: formString(formData, "mapUrl"),
    isPublished: formData.get("isPublished") === "on",
    activityCategory: formString(formData, "activityCategory"),
    tags: formData.getAll("tags").filter((value) => typeof value === "string"),
    description: formString(formData, "description"),
    hoursSummary: formString(formData, "hoursSummary"),
    closedSummary: formString(formData, "closedSummary"),
    priceSummary: formString(formData, "priceSummary"),
    phone: formString(formData, "phone"),
    parkingSummary: formString(formData, "parkingSummary"),
    cautions: formString(formData, "cautions"),
    bookingUrl: formString(formData, "bookingUrl"),
    // 예전 폼(운영 상태 칸이 없던 화면)에서 온 제출은 정상 운영으로 본다.
    operationStatus: formString(formData, "operationStatus") || "open",
    statusNote: formString(formData, "statusNote"),
    statusNoteUntil: formString(formData, "statusNoteUntil"),
    verifiedOn: formString(formData, "verifiedOn"),
  });
  if (!parsed.success) return invalidInput(parsed.error);
  // 파일을 고른 채 바로 저장할 때도 사진을 싣는 것이므로 Storage 업로드 전에 출처 문구를 확인한다.
  if (selectedImage.file && parsed.data.imageCredit === null) {
    return adminActionFailed("사진을 실으려면 출처 문구를 함께 적어 주세요.");
  }

  const place = parsed.data;
  const client = await createSessionSupabaseClient();

  let previousImageUrl: string | null = null;
  if (place.id) {
    const { data: previous, error: readError } = await client
      .from("places")
      .select("image_url")
      .eq("id", place.id)
      .maybeSingle();
    if (readError) {
      console.error("Place image read failed", readError.message);
      return adminActionFailed("수정 전 장소 정보를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
    if (!previous) {
      return adminActionFailed("이미 삭제되었거나 권한이 없는 항목입니다. 목록을 새로고침해 주세요.");
    }
    previousImageUrl = previous.image_url;
  }

  // 이번 저장에서 올린 사진만 DB 저장 실패 시 지운다. 폼에서 미리 올린 사진은 다시 시도할 수 있게 남긴다.
  let nextImageUrl = place.imageUrl;
  let newImagePath: string | null = null;
  if (selectedImage.file) {
    const upload = await uploadPlaceImage(client, selectedImage.file);
    if (upload.error || !upload.image) {
      return adminActionFailed(upload.error ?? "이미지를 업로드하지 못했습니다.");
    }
    nextImageUrl = upload.image.publicUrl;
    newImagePath = upload.image.path;
  }

  const payload = {
    slug: place.slug,
    name: place.name,
    category: place.category,
    summary: place.summary,
    address: place.address,
    latitude: place.latitude,
    longitude: place.longitude,
    image_url: nextImageUrl,
    image_credit: place.imageCredit,
    image_source_url: place.imageSourceUrl,
    image_alt: place.imageAlt,
    official_url: place.officialUrl,
    map_url: place.mapUrl,
    is_published: place.isPublished,
    activity_category: place.activityCategory,
    tags: place.tags,
    description: place.description,
    hours_summary: place.hoursSummary,
    closed_summary: place.closedSummary,
    price_summary: place.priceSummary,
    phone: place.phone,
    parking_summary: place.parkingSummary,
    cautions: place.cautions,
    booking_url: place.bookingUrl,
    operation_status: place.operationStatus,
    status_note: place.statusNote,
    status_note_until: place.statusNoteUntil,
    verified_on: place.verifiedOn,
  };

  const result = place.id
    ? await client.from("places").update(payload).eq("id", place.id).select("id").single()
    : await client.from("places").insert(payload).select("id").single();
  if (result.error) {
    await removePlaceImage(client, newImagePath);
    console.error("Place save failed", result.error.message);
    return adminActionFailed("장소를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }

  if (place.id) {
    await cleanupUnusedPlaceImage(client, previousImageUrl, nextImageUrl);
  }

  expirePublicPlaces();
  // 사이트에 보이는 장소(공개 + 가볼만한 곳 분류)만 네이버에 알린다. 행사만 알리던 때 출시 8일 동안 네이버가 장소 페이지를 수집하지 않았다(2026-11-30).
  // 응답을 늦추지 않도록 응답 뒤(after)에 보낸다.
  const { activityCategory } = place;
  if (place.isPublished && activityCategory !== null) {
    after(() => notifyIndexNow(placeIndexNowPaths(place.slug, activityCategory)));
  }
  // 저장하면 장소 목록으로 돌아간다. 배너와 같다(2026-12-09 사용자 결정).
  redirect(adminResultHref("/admin?tab=places", "place-saved"));
}

export async function deletePlaceAction(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdmin();
  const parsed = placeDeleteSchema.safeParse({
    id: formString(formData, "id"),
    confirmation: formString(formData, "confirmation"),
  });
  if (!parsed.success) return adminActionFailed("삭제 요청을 확인한 뒤 다시 시도해 주세요.");

  const client = await createSessionSupabaseClient();
  const { data: deleted, error } = await client.from("places").delete().eq("id", parsed.data.id).select("id, image_url");
  if (error) {
    console.error("Place delete failed", error.message);
    return adminActionFailed("장소를 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
  // RLS에 막히거나 이미 삭제된 행이면 오류 없이 0행이다.
  if (!deleted?.length) return adminActionFailed("이미 삭제되었거나 권한이 없는 항목입니다. 목록을 새로고침해 주세요.");

  await cleanupUnusedPlaceImage(client, deleted[0].image_url ?? null, null);
  expirePublicPlaces();
  redirect(adminResultHref("/admin?tab=places", "place-deleted"));
}

/**
 * 관리자 "홈 노출" 켜기·끄기(2026-12-10 사용자 결정). 홈 "요즘 속초 가볼만한 곳"에 먼저 싣는 장소를 고른다.
 * 최대 4곳이다. 화면이 다섯 번째 버튼을 막아도 action은 직접 부를 수 있어 여기서도 센다.
 * 두 관리자가 같은 순간에 서로 다른 곳을 켜면 5곳이 될 수 있지만, 홈은 4곳까지만 싣고(selectHomeFeaturedPlaces) 관리자 화면에 수가 보여 바로 고칠 수 있다.
 */
export async function setPlaceHomeFeaturedAction(input: unknown): Promise<ButtonActionResult> {
  await requireAdmin();
  const parsed = placeHomeFeaturedSchema.safeParse(input);
  if (!parsed.success) return buttonActionFailed("홈 노출을 바꿀 장소를 확인해 주세요.");
  const { id, featured } = parsed.data;

  const client = await createSessionSupabaseClient();
  if (featured) {
    const { count, error } = await client
      .from("places")
      .select("id", { count: "exact", head: true })
      .eq("home_featured", true)
      .neq("id", id);
    if (error) return buttonActionFailed("홈 노출 수를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.", error);
    if (!canTurnOnHomeFeatured(count ?? 0)) {
      return buttonActionFailed(`홈 노출은 ${HOME_FEATURED_PLACE_LIMIT}곳까지예요. 다른 곳의 홈 노출을 끈 뒤 다시 켜 주세요.`);
    }
  }

  const { data, error } = await client.from("places").update({ home_featured: featured }).eq("id", id).select("id");
  if (error) return buttonActionFailed("홈 노출을 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.", error);
  // RLS에 막히거나 이미 삭제된 행이면 오류 없이 0행이다.
  if (!data?.length) return buttonActionFailed("이미 삭제되었거나 권한이 없는 장소입니다. 목록을 새로고침해 주세요.");

  expirePublicPlaces();
  return { error: null };
}
