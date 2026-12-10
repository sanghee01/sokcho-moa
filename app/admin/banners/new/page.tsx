import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { HomeBannerForm } from "@/features/banners/admin/components/home-banner-form";
import { requireAdmin } from "@/lib/auth/admin";

export default async function NewHomeBannerPage() {
  const admin = await requireAdmin();
  return <AdminShell email={admin.email} current="banners"><AdminPageHeader title="새 배너 추가" back={{ href: "/admin?tab=banners", label: "배너 목록" }} /><HomeBannerForm row={null} /></AdminShell>;
}
