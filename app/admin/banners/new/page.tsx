import { AdminShell } from "@/app/admin/_components/admin-shell";
import { HomeBannerForm } from "@/features/banners/admin/components/home-banner-form";
import { requireAdmin } from "@/lib/auth/admin";

export default async function NewHomeBannerPage() {
  const admin = await requireAdmin();
  return <AdminShell email={admin.email}><h1 className="mb-5 text-title-2">새 배너 추가</h1><HomeBannerForm row={null} /></AdminShell>;
}
