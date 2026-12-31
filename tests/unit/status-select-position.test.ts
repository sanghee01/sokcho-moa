import { describe, expect, it } from "vitest";
import { computeStatusSelectPosition, isTriggerOutsideViewport } from "@/components/admin/status-select-position";

describe("AdminStatusSelect 팝오버 위치 계산", () => {
  const viewport = { width: 1280, height: 800 };
  const menuSize = { width: 200, height: 150 };

  it("아래 공간이 충분하면 트리거 아래에 왼쪽 정렬로 배치한다", () => {
    const position = computeStatusSelectPosition({
      triggerRect: { top: 200, bottom: 244, left: 40, right: 170, width: 130 },
      menuSize,
      viewport,
      align: "left",
    });

    expect(position).toEqual({ top: 250, left: 40, placement: "bottom" });
  });

  it("right 정렬이면 팝오버 오른쪽 끝을 트리거 오른쪽 끝에 맞춘다", () => {
    const position = computeStatusSelectPosition({
      triggerRect: { top: 200, bottom: 244, left: 1000, right: 1130, width: 130 },
      menuSize,
      viewport,
      align: "right",
    });

    expect(position).toEqual({ top: 250, left: 930, placement: "bottom" });
  });

  it("테이블 마지막 행처럼 하단 공간이 부족하면 위로 자동 플립한다", () => {
    const position = computeStatusSelectPosition({
      triggerRect: { top: 720, bottom: 764, left: 1000, right: 1130, width: 130 },
      menuSize,
      viewport,
      align: "right",
    });

    expect(position).toEqual({ top: 564, left: 930, placement: "top" });
  });

  it("좁은 모바일 화면에서도 좌우 여백 안으로 좌표를 제한한다", () => {
    const position = computeStatusSelectPosition({
      triggerRect: { top: 120, bottom: 164, left: 250, right: 350, width: 100 },
      menuSize,
      viewport: { width: 360, height: 740 },
      align: "left",
    });

    expect(position.left).toBe(152);
    expect(position.left + menuSize.width).toBeLessThanOrEqual(352);
  });

  it("트리거가 스크롤로 뷰포트를 완전히 벗어나면 감지한다", () => {
    expect(isTriggerOutsideViewport({ top: -50, bottom: -6, left: 40, right: 170, width: 130 }, viewport)).toBe(true);
    expect(isTriggerOutsideViewport({ top: 810, bottom: 854, left: 40, right: 170, width: 130 }, viewport)).toBe(true);
    expect(isTriggerOutsideViewport({ top: 100, bottom: 144, left: 40, right: 170, width: 130 }, viewport)).toBe(false);
  });
});
