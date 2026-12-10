"use client";

import Image from "next/image";
import { startTransition, useActionState, useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { getButtonClassName } from "@/components/ui/button-styles";
import { formFieldHelpTextClassName, formFieldLabelClassName } from "@/components/ui/form-styles";
import { uploadHomeBannerImageAction } from "@/features/banners/admin/image/actions";
import { HOME_BANNER_IMAGE_ACCEPT, HOME_BANNER_IMAGE_MAX_MB, validateHomeBannerImage } from "@/features/banners/admin/image/rules";
import { initialHomeBannerImageUploadState } from "@/features/banners/admin/image/upload-state";
import { HomeBannerBackdrop } from "@/features/banners/components/home-banner-backdrop";
import { homeBannerImageSpecs, type HomeBannerImageSlot } from "@/features/banners/model/home-banner";

/**
 * 배너 이미지 한 칸(모바일 또는 PC). 파일을 고르고 "이미지 업로드"를 누르면 최적화해 미리 올리고,
 * 올린 주소를 숨은 입력(name)에 넣어 배너 저장 때 함께 보낸다. 장소 대표 사진 업로드 칸과 같은 흐름이다.
 * 파일을 고를 때마다 selectionToken을 새로 만들어, 늦게 도착한 이전 업로드 결과가 지금 고른 파일의 결과로 보이지 않게 한다.
 */
export function HomeBannerImageField({
  slot,
  name,
  initialUrl,
  isRequired,
}: {
  slot: HomeBannerImageSlot;
  name: string;
  initialUrl: string;
  isRequired: boolean;
}) {
  const spec = homeBannerImageSpecs[slot];
  const inputId = useId();
  const helpId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [uploadState, uploadAction, isUploading] = useActionState(uploadHomeBannerImageAction, initialHomeBannerImageUploadState);
  const [localObjectUrl, setLocalObjectUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [selectionToken, setSelectionToken] = useState("");
  const [clientValidationError, setClientValidationError] = useState<string | null>(null);
  // PC 이미지는 선택이라 지울 수 있다. 지우면 저장할 때 빈 값이 가서 모바일 이미지가 PC에도 쓰인다.
  const [isCleared, setIsCleared] = useState(false);

  const isCurrentUpload = Boolean(selectionToken) && uploadState.selectionToken === selectionToken;
  const uploadedUrl = isCurrentUpload ? uploadState.publicUrl : null;
  const savedUrl = isCleared ? "" : initialUrl;
  // 파일만 고르고 아직 올리지 않았으면 저장 값은 이전 이미지 그대로다(PC 이미지가 모르게 비워지지 않게). 상태 줄이 업로드하라고 알린다.
  const effectiveUrl = uploadedUrl ?? savedUrl;
  const previewUrl = localObjectUrl ?? effectiveUrl;
  const uploadError = clientValidationError ?? (isCurrentUpload ? uploadState.error : null);
  const uploadNotice = isCurrentUpload ? uploadState.notice : null;
  const isWaitingForUpload = Boolean(fileName) && !uploadedUrl;

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  function replaceObjectUrl(next: string | null) {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = next;
    setLocalObjectUrl(next);
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateHomeBannerImage(file);
    if (validationError) {
      event.target.value = "";
      replaceObjectUrl(null);
      setFileName("");
      setSelectionToken("");
      setClientValidationError(validationError);
      return;
    }

    replaceObjectUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setSelectionToken(crypto.randomUUID());
    setClientValidationError(null);
    setIsCleared(false);
  }

  function handleUpload() {
    const file = inputRef.current?.files?.[0];
    if (!file || !selectionToken || isUploading) return;
    const formData = new FormData();
    formData.set("slot", slot);
    formData.set("image", file);
    formData.set("imageSelectionToken", selectionToken);
    if (uploadState.uploadedPath) formData.set("previousUploadedImagePath", uploadState.uploadedPath);
    startTransition(() => uploadAction(formData));
  }

  function handleClear() {
    if (inputRef.current) inputRef.current.value = "";
    replaceObjectUrl(null);
    setFileName("");
    setSelectionToken("");
    setClientValidationError(null);
    setIsCleared(true);
  }

  const statusText = uploadError
    ?? (fileName
      ? `${fileName} · ${uploadedUrl ? `업로드 완료${uploadNotice ? `. ${uploadNotice}` : ""}` : isUploading ? "업로드 중" : "업로드 대기(올려야 저장에 반영됩니다)"}`
      : effectiveUrl ? "현재 등록된 이미지" : "선택된 파일 없음");

  return (
    <fieldset className="rounded-card border border-line-strong bg-primary-subtle p-4" aria-describedby={helpId}>
      <legend className={`${formFieldLabelClassName} px-1`}>
        {spec.label} <span className="font-normal text-content-subtle">({spec.aspectLabel}{isRequired ? "" : ", 선택"})</span>
      </legend>
      <input type="hidden" name={name} value={effectiveUrl} />
      <div className={`relative mt-2 w-full overflow-hidden rounded-control border border-line-strong bg-surface ${slot === "mobile" ? "aspect-2/1 max-w-80" : "aspect-4/1"}`}>
        {/* 홈과 같게 자르지 않고 가운데에 두고 남는 곳은 흐린 배경으로 채워, 비율이 다른 이미지가 어떻게 보일지 미리 보여 준다(2026-12-09). */}
        {previewUrl ? (
          <>
            <HomeBannerBackdrop src={previewUrl} title={`${spec.label} 미리보기`} />
            <Image src={previewUrl} alt={`${spec.label} 미리보기`} fill unoptimized sizes="(min-width: 768px) 640px, 100vw" className="object-contain" />
          </>
        ) : (
          <div role="img" aria-label={`${spec.label} 미리보기 없음`} className="flex h-full items-center justify-center bg-surface-muted px-2 text-center text-caption font-medium text-content-subtle">
            미리보기 없음
          </div>
        )}
      </div>
      <input ref={inputRef} id={inputId} type="file" accept={HOME_BANNER_IMAGE_ACCEPT} onChange={handleImageChange} aria-label={`${spec.label} 파일`} className="sr-only" />
      <div className="mt-3 flex flex-wrap gap-2">
        {/* 폼 저장 버튼이 이 화면의 primary라 업로드 단계 버튼은 보조 색으로 둔다(.ai/DESIGN.md Button). */}
        <button type="button" onClick={() => inputRef.current?.click()} className={getButtonClassName({ variant: "secondary" })}>
          파일 선택
        </button>
        <button type="button" disabled={!isWaitingForUpload || isUploading} onClick={handleUpload} className={getButtonClassName({ variant: "tonal" })}>
          {isUploading ? "업로드 중…" : uploadedUrl ? "업로드 완료" : "이미지 업로드"}
        </button>
        {!isRequired && Boolean(effectiveUrl || fileName) && (
          <button type="button" onClick={handleClear} className={getButtonClassName({ variant: "secondary" })}>
            이미지 빼기
          </button>
        )}
      </div>
      <p aria-live="polite" className={`mt-2 text-caption font-normal leading-5 ${uploadError ? "text-danger" : "text-content-muted"}`}>{statusText}</p>
      <p id={helpId} className={formFieldHelpTextClassName}>
        가로:세로 {spec.aspectLabel}, 권장 {spec.recommendedWidthPx}×{spec.recommendedHeightPx}px. 비율이 다르면 자르지 않고 가운데에 두고 남는 곳은 흐린 배경으로 채웁니다. JPG·PNG·WebP, 최대 {HOME_BANNER_IMAGE_MAX_MB}MB. 파일 선택 후 ‘이미지 업로드’를 누르세요.
        {slot === "mobile" ? " 1024px보다 좁은 화면(휴대폰·태블릿)에 보입니다. 아래쪽 가운데에는 넘김 점이 겹칩니다." : " 1024px 이상 화면에 보입니다. 없으면 PC에서도 모바일 이미지를 같은 방식으로 가운데에 보여 줍니다."}
      </p>
    </fieldset>
  );
}
