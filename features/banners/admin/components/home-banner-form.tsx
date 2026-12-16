import { AdminActionForm } from "@/components/admin/admin-action-form";
import { getButtonClassName } from "@/components/ui/button-styles";
import { ConfirmDialog, ConfirmDialogActions } from "@/components/ui/confirm-dialog";
import { formFieldHelpTextClassName, formFieldLabelClassName, getFormControlClassName } from "@/components/ui/form-styles";
import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { deleteHomeBannerAction, saveHomeBannerAction } from "@/features/banners/admin/actions";
import { HomeBannerImageField } from "@/features/banners/admin/components/home-banner-image-field";
import { HOME_BANNER_LINK_MAX_LENGTH, HOME_BANNER_TITLE_MAX_LENGTH } from "@/features/banners/admin/schemas";
import type { Tables } from "@/lib/supabase/database.types";

/** 수정 화면에서 받은 DB 행. 새 배너는 null. */
type Row = Tables<"home_banners"> | null;
const input = getFormControlClassName("input");
const label = formFieldLabelClassName;

export function HomeBannerForm({ row }: { row: Row }) {
  const id = row?.id ?? "";
  return (
    <div className="space-y-6">
      <AdminActionForm action={saveHomeBannerAction} className="grid gap-5 rounded-card bg-surface p-5 ring-1 ring-line sm:p-8">
        {Boolean(id) && <input type="hidden" name="id" value={id} />}
        <HomeBannerImageField slot="mobile" name="mobileImageUrl" initialUrl={row?.mobile_image_url ?? ""} isRequired />
        <HomeBannerImageField slot="desktop" name="desktopImageUrl" initialUrl={row?.desktop_image_url ?? ""} isRequired={false} />
        <label className={label}>
          {/* 배너 위에 글자를 얹는 칸으로 오해하지 않게 "화면에는 안 보여요"를 이름에 붙인다(2026-12-09 사용자 결정). */}
          <span>배너 설명 <span className="font-normal text-content-subtle">(화면에는 안 보여요)</span></span>
          <input required name="title" maxLength={HOME_BANNER_TITLE_MAX_LENGTH} defaultValue={row?.title ?? ""} className={input} />
          <span className={`block ${formFieldHelpTextClassName}`}>이미지 속 글자를 그대로 적어 주세요. 이미지를 못 보는 분께 읽어 주고, 관리 목록과 GA에서 배너 이름으로 씁니다.</span>
        </label>
        <label className={label}>
          누르면 갈 주소
          <input required name="linkUrl" maxLength={HOME_BANNER_LINK_MAX_LENGTH} defaultValue={row?.link_url ?? ""} placeholder="https://… 또는 /notices/…" className={input} />
          <span className={`block ${formFieldHelpTextClassName}`}>https://로 시작하는 다른 사이트 주소나 /로 시작하는 속초모아 경로를 입력할 수 있고, 모두 같은 탭으로 열립니다.</span>
        </label>
        <div>
          <label className="flex min-h-11 items-center gap-2 text-label font-semibold text-content-strong"><input type="checkbox" name="isPublished" defaultChecked={row?.is_published === true} /> 홈에 공개</label>
          <p className={formFieldHelpTextClassName}>공개한 배너는 홈 위쪽에 최근에 공개한 것부터 보입니다. 내리려면 공개를 끄고 저장하세요.</p>
        </div>
        <FormSubmitButton idleLabel="배너 저장" pendingLabel="저장 중…" className={`${getButtonClassName({ variant: "primary", size: "lg" })} justify-self-start`} />
      </AdminActionForm>
      {Boolean(id) && (
        // 삭제 확인은 다른 관리자 화면과 같은 공통 확인 창으로 묻는다(.ai/DESIGN.md Dialog).
        <section className="space-y-3 rounded-card bg-danger-subtle p-5 ring-1 ring-danger-subtle sm:p-6">
          <p className="font-bold text-danger">배너 삭제</p>
          <p className="text-label font-normal text-danger">삭제한 배너와 이미지는 복구할 수 없습니다. 잠시 내리려면 공개를 끄고 저장하세요.</p>
          <ConfirmDialog
            triggerLabel="배너 삭제"
            triggerClassName={getButtonClassName({ variant: "secondary" })}
            title={`${row?.title ?? "배너"} 삭제`}
            description="삭제한 배너와 이미지는 복구할 수 없습니다."
          >
            <AdminActionForm action={deleteHomeBannerAction} className="space-y-3">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="confirmation" value="delete" />
              <ConfirmDialogActions>
                <FormSubmitButton idleLabel="배너 삭제" pendingLabel="삭제 중…" className={getButtonClassName({ variant: "danger" })} />
              </ConfirmDialogActions>
            </AdminActionForm>
          </ConfirmDialog>
        </section>
      )}
    </div>
  );
}
