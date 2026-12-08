"use client";

import Image from "next/image";
import { startTransition, useActionState, useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { getButtonClassName } from "@/components/ui/button-styles";
import { formFieldLabelClassName, getFormControlClassName } from "@/components/ui/form-styles";
import { uploadPlaceImageAction } from "@/features/places/admin/image/actions";
import { PLACE_IMAGE_ACCEPT, PLACE_IMAGE_MAX_MB, validatePlaceImage } from "@/features/places/admin/image/rules";
import type { PlaceImageUploadState } from "@/features/places/admin/image/upload-state";

const inputClassName = getFormControlClassName("input");

const initialImageUploadState: PlaceImageUploadState = {
  error: null,
  publicUrl: null,
  uploadedPath: null,
  selectionToken: null,
  fileName: null,
};

function PlaceImageHelp({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "warning" }) {
  return (
    <span className={`mt-1 block text-caption font-normal leading-5 ${tone === "warning" ? "text-danger" : "text-content-subtle"}`}>
      {children}
    </span>
  );
}

/**
 * 장소 대표 사진을 폼 저장 전에 미리 올린다. 파일을 고를 때마다 selectionToken을 새로 만들어,
 * 늦게 도착한 이전 업로드 결과가 지금 고른 파일의 결과로 보이지 않게 한다.
 */
export function PlaceImageUploadField({
  initialUrl,
  manualUrl = null,
  onUploaded,
}: {
  initialUrl: string;
  manualUrl?: string | null;
  onUploaded: (url: string) => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [uploadState, uploadAction, isUploading] = useActionState(uploadPlaceImageAction, initialImageUploadState);
  const [localObjectUrl, setLocalObjectUrl] = useState<string | null>(null);
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [selectionToken, setSelectionToken] = useState("");
  const [clientValidationError, setClientValidationError] = useState<string | null>(null);

  const isUploaded = Boolean(fileName) && uploadState.selectionToken === selectionToken && Boolean(uploadState.publicUrl);
  // 미리 업로드한 뒤 관리자가 주소 칸을 직접 비우거나 다른 주소로 바꿨으면 그 입력을 존중한다.
  const isUploadedUrlOverridden = isUploaded
    && manualUrl !== null
    && manualUrl.trim() !== uploadState.publicUrl;
  const activeUploadedUrl = isUploaded && !isUploadedUrlOverridden ? uploadState.publicUrl : null;
  const effectiveUrl = (manualUrl ?? activeUploadedUrl ?? initialUrl).trim();
  const previewUrl = (!isUploadedUrlOverridden && localObjectUrl) ? localObjectUrl : effectiveUrl;
  const hasPreview = Boolean(previewUrl) && failedPreviewUrl !== previewUrl;
  const uploadError = clientValidationError || (uploadState.selectionToken === selectionToken ? uploadState.error : null);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  useEffect(() => {
    if (isUploaded && uploadState.publicUrl) onUploaded(uploadState.publicUrl);
  }, [isUploaded, onUploaded, uploadState.publicUrl]);

  useEffect(() => {
    if (isUploadedUrlOverridden && inputRef.current) {
      inputRef.current.value = "";
    }
  }, [isUploadedUrlOverridden]);

  function revokeObjectUrl() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setLocalObjectUrl(null);
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    revokeObjectUrl();

    const file = event.target.files?.[0];
    if (!file) {
      setFileName("");
      setSelectionToken("");
      setClientValidationError(null);
      setFailedPreviewUrl(null);
      return;
    }

    const validationError = validatePlaceImage(file);
    if (validationError) {
      event.target.value = "";
      setFileName("");
      setSelectionToken("");
      setClientValidationError(validationError);
      setFailedPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;
    setLocalObjectUrl(objectUrl);
    setFileName(file.name);
    setSelectionToken(crypto.randomUUID());
    setClientValidationError(null);
    setFailedPreviewUrl(null);
  }

  function handleUpload() {
    const file = inputRef.current?.files?.[0];
    if (!file || !selectionToken || isUploading) return;
    const formData = new FormData();
    formData.set("image", file);
    formData.set("imageSelectionToken", selectionToken);
    if (uploadState.uploadedPath) formData.set("previousUploadedImagePath", uploadState.uploadedPath);
    startTransition(() => uploadAction(formData));
  }

  const hasActiveFile = Boolean(fileName) && !isUploadedUrlOverridden;
  const isUploadCompleted = Boolean(activeUploadedUrl);

  return (
    <div className="rounded-card border border-line-strong bg-primary-subtle p-4 sm:col-span-2">
      <p className={formFieldLabelClassName}>대표 사진 파일 업로드</p>
      <input type="hidden" name="uploadedImageUrl" value={activeUploadedUrl ?? ""} />
      <div data-testid="place-image-upload-panel" className="mt-3 grid min-h-24 grid-cols-[7rem_minmax(0,1fr)] items-center gap-4">
        <div className="relative aspect-3/2 w-28 overflow-hidden rounded-control border border-line-strong bg-surface">
          {hasPreview ? (
            <Image
              src={previewUrl}
              alt="대표 사진 미리보기"
              fill
              unoptimized
              sizes="112px"
              onError={() => setFailedPreviewUrl(previewUrl)}
              className="object-cover"
            />
          ) : (
            <div role="img" aria-label="대표 사진 미리보기 없음" className="flex h-full items-center justify-center bg-surface-muted px-2 text-center text-caption font-medium leading-4 text-content-subtle">
              미리보기 없음
            </div>
          )}
        </div>
        <div className="min-w-0">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            name="image"
            accept={PLACE_IMAGE_ACCEPT}
            onChange={handleImageChange}
            className="sr-only"
          />
          <div className="flex flex-wrap gap-2">
            {/* 폼 저장 버튼이 이 화면의 primary라 업로드 단계 버튼은 보조 색으로 둔다(.ai/DESIGN.md Button). */}
            <button type="button" onClick={() => inputRef.current?.click()} className={getButtonClassName({ variant: "secondary" })}>
              파일 선택
            </button>
            <button type="button" disabled={!hasActiveFile || isUploading || isUploadCompleted} onClick={handleUpload} className={getButtonClassName({ variant: "tonal" })}>
              {isUploading ? "업로드 중…" : isUploadCompleted ? "업로드 완료" : "이미지 업로드"}
            </button>
          </div>
          <p aria-live="polite" className={`mt-2 min-h-10 text-caption font-normal leading-5 ${uploadError ? "text-danger" : "text-content-muted"}`}>
            {uploadError || (hasActiveFile
              ? `${fileName} · ${isUploadCompleted ? "업로드 완료" : "업로드 대기"}`
              : effectiveUrl ? "현재 등록된 이미지" : "선택된 파일 없음")}
          </p>
        </div>
      </div>
      <PlaceImageHelp>JPG·PNG·WebP, 최대 {PLACE_IMAGE_MAX_MB}MB. 파일 선택 후 ‘이미지 업로드’를 누르세요. 업로드한 파일은 상세용(3:2 WebP)과 목록 썸네일(240×240 WebP)로 최적화되며, 위의 대표 사진 주소보다 우선 사용합니다.</PlaceImageHelp>
      <PlaceImageHelp tone="warning">공개 라이선스(CC0·CC BY·CC BY-SA, 공공누리 제1유형) 또는 공식 누리집 대표 사진만 업로드하고, 사진 출처 문구를 반드시 함께 입력하세요.</PlaceImageHelp>
    </div>
  );
}

/**
 * PlaceForm은 Server Component로 유지하고, 업로드 결과로 바뀌는 대표 사진 주소 입력과 파일 업로드 칸만 Client Component로 묶는다.
 */
export function PlaceImageFields({ initialUrl }: { initialUrl: string }) {
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [manualUrl, setManualUrl] = useState<string | null>(null);
  const imageUrl = manualUrl ?? uploadedUrl ?? initialUrl;

  function handleUploaded(url: string) {
    setUploadedUrl(url);
    setManualUrl(null);
  }

  return (
    <>
      {/* type="url"을 쓰지 않는다. 우리 사이트에 올린 정적 사진은 "/places/…webp" 경로라 브라우저의 URL 검사에 걸린다. 서버가 검증한다. */}
      <label className={`${formFieldLabelClassName} sm:col-span-2`}>
        대표 사진 주소 <span className="font-normal text-content-subtle">(http 주소 또는 /places/…webp)</span>
        <input name="imageUrl" value={imageUrl} onChange={(event) => setManualUrl(event.target.value)} className={inputClassName} />
      </label>
      <PlaceImageUploadField initialUrl={initialUrl} manualUrl={manualUrl} onUploaded={handleUploaded} />
    </>
  );
}
