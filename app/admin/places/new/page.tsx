import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { PlaceForm } from "@/features/places/admin/components/place-form";
import { requireAdmin } from "@/lib/auth/admin";

export default async function NewPlacePage() {
  const admin = await requireAdmin();
  return <AdminShell email={admin.email} current="places"><AdminPageHeader title="새 장소 등록" back={{ href: "/admin?tab=places", label: "장소 목록" }} /><PlaceForm row={null} /></AdminShell>;
}
