import type { Tables } from "@/lib/supabase/database.types";
import type { HomeBanner } from "@/features/banners/model/home-banner";

/** 공개한 배너 행 → HomeBanner. */
export function mapHomeBannerRow(row: Tables<"home_banners">): HomeBanner {
  return {
    id: row.id,
    title: row.title,
    linkUrl: row.link_url,
    mobileImageUrl: row.mobile_image_url,
    desktopImageUrl: row.desktop_image_url,
  };
}
