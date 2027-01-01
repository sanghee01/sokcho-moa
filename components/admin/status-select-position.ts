export type StatusSelectAlign = "left" | "right";

export interface PopoverTriggerRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
}

export interface PopoverSize {
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface PopoverPosition {
  top: number;
  left: number;
  placement: "bottom" | "top";
}

const POPOVER_GAP_PX = 6;
const VIEWPORT_MARGIN_PX = 8;

/**
 * 트리거 요소의 뷰포트 좌표와 팝오버 크기로 화면 안에 들어오는 fixed 위치를 계산한다.
 * overflow-x-auto 표 안에서도 잘리지 않도록 Portal + fixed로 띄우고, 아래 공간이 부족하면 위로 뒤집는다.
 */
export function computeStatusSelectPosition({
  triggerRect,
  menuSize,
  viewport,
  align,
}: {
  triggerRect: PopoverTriggerRect;
  menuSize: PopoverSize;
  viewport: ViewportSize;
  align: StatusSelectAlign;
}): PopoverPosition {
  const desiredLeft = align === "right" ? triggerRect.right - menuSize.width : triggerRect.left;
  const maxLeft = Math.max(VIEWPORT_MARGIN_PX, viewport.width - menuSize.width - VIEWPORT_MARGIN_PX);
  const left = Math.max(VIEWPORT_MARGIN_PX, Math.min(desiredLeft, maxLeft));

  const spaceBelow = viewport.height - triggerRect.bottom - POPOVER_GAP_PX - VIEWPORT_MARGIN_PX;
  const spaceAbove = triggerRect.top - POPOVER_GAP_PX - VIEWPORT_MARGIN_PX;
  const shouldOpenUpward = spaceBelow < menuSize.height && spaceAbove > spaceBelow;

  if (shouldOpenUpward) {
    const top = Math.max(VIEWPORT_MARGIN_PX, triggerRect.top - menuSize.height - POPOVER_GAP_PX);
    return { top, left, placement: "top" };
  }

  const maxTop = Math.max(VIEWPORT_MARGIN_PX, viewport.height - menuSize.height - VIEWPORT_MARGIN_PX);
  const top = Math.max(VIEWPORT_MARGIN_PX, Math.min(triggerRect.bottom + POPOVER_GAP_PX, maxTop));
  return { top, left, placement: "bottom" };
}

/** 스크롤로 트리거가 화면 밖으로 완전히 벗어났는지 판별한다. */
export function isTriggerOutsideViewport(triggerRect: PopoverTriggerRect, viewport: ViewportSize): boolean {
  return (
    triggerRect.bottom < 0
    || triggerRect.top > viewport.height
    || triggerRect.right < 0
    || triggerRect.left > viewport.width
  );
}
