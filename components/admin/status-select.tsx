"use client";

import { Check, ChevronDown, Loader2 } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import {
  computeStatusSelectPosition,
  isTriggerOutsideViewport,
  type PopoverPosition,
  type StatusSelectAlign,
} from "@/components/admin/status-select-position";
import { iconProps } from "@/components/ui/icon";

export type StatusSelectTone = "primary" | "success" | "danger" | "muted";

export interface StatusSelectOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
  tone: StatusSelectTone;
  disabled?: boolean;
}

const triggerToneClassNames: Record<StatusSelectTone, string> = {
  primary: "bg-primary-subtle text-primary-text ring-1 ring-inset ring-primary/30 hover:bg-primary-subtle-hover",
  success: "bg-success-subtle text-success ring-1 ring-inset ring-success/30 hover:ring-success/50",
  danger: "bg-danger-subtle text-danger ring-1 ring-inset ring-danger/30 hover:ring-danger/50",
  muted: "bg-surface-muted text-content-muted ring-1 ring-inset ring-line-strong hover:bg-surface-muted-hover",
};

const dotToneClassNames: Record<StatusSelectTone, string> = {
  primary: "bg-primary",
  success: "bg-success",
  danger: "bg-danger",
  muted: "bg-content-subtle",
};

const MIN_POPOVER_WIDTH_PX = 192;
const ESTIMATED_OPTION_HEIGHT_PX = 44;
const POPOVER_PADDING_PX = 12;

function findEnabledIndex<T extends string>(options: readonly StatusSelectOption<T>[], preferredIndex: number, direction: 1 | -1): number {
  const total = options.length;
  for (let step = 0; step < total; step += 1) {
    const index = (preferredIndex + step * direction + total) % total;
    if (!options[index]?.disabled) return index;
  }
  return -1;
}

function getInitialActiveIndex<T extends string>(options: readonly StatusSelectOption<T>[], currentValue: T, openDirection: "first" | "last" = "first"): number {
  if (openDirection === "last") {
    return findEnabledIndex(options, options.length - 1, -1);
  }
  const currentIndex = options.findIndex((option) => option.value === currentValue);
  if (currentIndex !== -1 && !options[currentIndex]?.disabled) return currentIndex;
  return findEnabledIndex(options, 0, 1);
}

/**
 * 관리자 색 틴트 상태 드롭다운(.ai/DESIGN.md Components > AdminStatusSelect).
 * 현재 상태를 색 틴트와 점으로 보여 주고, 열면 Portal 팝오버로 상태를 선택한다.
 */
export function AdminStatusSelect<T extends string>({
  value,
  options,
  onChange,
  itemTitle,
  isPending = false,
  align = "left",
}: {
  value: T;
  options: readonly StatusSelectOption<T>[];
  onChange: (nextValue: T) => void;
  itemTitle: string;
  isPending?: boolean;
  align?: StatusSelectAlign;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<PopoverPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();

  const currentOption = options.find((option) => option.value === value) ?? options[0];
  const isMenuVisible = isOpen && !isPending;

  function closeMenu({ restoreFocus }: { restoreFocus: boolean }) {
    setIsOpen(false);
    setPosition(null);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }

  function openMenu(openDirection: "first" | "last" = "first") {
    if (isPending) return;
    setActiveIndex(getInitialActiveIndex(options, value, openDirection));
    setIsOpen(true);
  }

  function handleTriggerClick() {
    if (isMenuVisible) {
      closeMenu({ restoreFocus: false });
      return;
    }
    openMenu("first");
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (isPending) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openMenu("first");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openMenu("last");
    }
  }

  function handleSelectOption(option: StatusSelectOption<T>) {
    if (option.disabled) return;
    closeMenu({ restoreFocus: true });
    if (option.value !== value) {
      onChange(option.value);
    }
  }

  function handleOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = findEnabledIndex(options, index + 1, 1);
      if (next !== -1) {
        setActiveIndex(next);
        optionRefs.current[next]?.focus();
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = findEnabledIndex(options, index - 1, -1);
      if (prev !== -1) {
        setActiveIndex(prev);
        optionRefs.current[prev]?.focus();
      }
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      const first = findEnabledIndex(options, 0, 1);
      if (first !== -1) {
        setActiveIndex(first);
        optionRefs.current[first]?.focus();
      }
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      const last = findEnabledIndex(options, options.length - 1, -1);
      if (last !== -1) {
        setActiveIndex(last);
        optionRefs.current[last]?.focus();
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu({ restoreFocus: true });
      return;
    }
    if (event.key === "Tab") {
      closeMenu({ restoreFocus: false });
    }
  }

  // 팝오버가 열리면 실제 크기를 측정해 뷰포트 안에서 잘리지 않는 fixed 좌표를 맞춘다.
  useLayoutEffect(() => {
    if (!isMenuVisible) return;

    function updatePosition() {
      const triggerEl = triggerRef.current;
      if (!triggerEl) return;
      const triggerRect = triggerEl.getBoundingClientRect();
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      if (isTriggerOutsideViewport(triggerRect, viewport)) {
        setIsOpen(false);
        setPosition(null);
        return;
      }
      const measuredRect = menuRef.current?.getBoundingClientRect();
      const menuSize = {
        width: measuredRect && measuredRect.width > 0 ? measuredRect.width : Math.max(triggerRect.width, MIN_POPOVER_WIDTH_PX),
        height: measuredRect && measuredRect.height > 0 ? measuredRect.height : options.length * ESTIMATED_OPTION_HEIGHT_PX + POPOVER_PADDING_PX,
      };
      setPosition(computeStatusSelectPosition({ triggerRect, menuSize, viewport, align }));
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [align, isMenuVisible, options.length]);

  // 열릴 때 활성 옵션으로 초점을 옮겨 키보드 탐색이 바로 이어지게 한다.
  useEffect(() => {
    if (!isMenuVisible || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.focus({ preventScroll: true });
  }, [activeIndex, isMenuVisible]);

  // 바깥 클릭과 전역 Escape로 닫는다. 다른 버튼·링크를 누른 경우가 아니면 트리거로 초점을 되돌린다.
  useEffect(() => {
    if (!isMenuVisible) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      const isInteractiveTarget = target instanceof HTMLElement
        && target.closest("button, a, input, select, textarea, [tabindex]") !== null;
      closeMenu({ restoreFocus: !isInteractiveTarget });
    }

    function handleWindowKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu({ restoreFocus: true });
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleWindowKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleWindowKeyDown);
    };
  }, [isMenuVisible]);

  if (!currentOption) return null;

  return (
    <div className="inline-flex items-center">
      <button
        ref={triggerRef}
        type="button"
        disabled={isPending}
        aria-haspopup="listbox"
        aria-expanded={isMenuVisible}
        aria-controls={isMenuVisible ? listboxId : undefined}
        aria-busy={isPending}
        aria-label={`${itemTitle} 상태 변경, 현재 ${currentOption.label}`}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        className={`inline-flex min-h-11 min-w-32 items-center justify-between gap-2 rounded-control px-3 text-label font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${triggerToneClassNames[currentOption.tone]} ${isPending ? "cursor-wait opacity-70" : ""}`}
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          {isPending ? (
            <Loader2 {...iconProps} size={14} className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
          ) : (
            <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${dotToneClassNames[currentOption.tone]}`} />
          )}
          <span>{currentOption.label}</span>
        </span>
        <ChevronDown
          {...iconProps}
          size={16}
          className={`size-4 shrink-0 opacity-70 transition-transform ${isMenuVisible ? "rotate-180" : ""}`}
        />
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {isPending ? "변경 사항을 저장하고 있습니다." : ""}
      </span>
      {Boolean(isMenuVisible) && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id={listboxId}
          role="listbox"
          aria-label={`${itemTitle} 상태 선택`}
          style={position !== null ? { top: position.top, left: position.left } : { top: 0, left: 0, visibility: "hidden" }}
          className="fixed z-40 min-w-48 rounded-card bg-surface p-1.5 shadow-floating ring-1 ring-line"
        >
          {options.map((option, index) => {
            const isCurrent = option.value === value;
            const isDisabled = Boolean(option.disabled);
            return (
              <button
                key={option.value}
                ref={(node) => {
                  optionRefs.current[index] = node;
                }}
                type="button"
                role="option"
                aria-selected={isCurrent}
                aria-disabled={isDisabled}
                disabled={isDisabled}
                tabIndex={index === activeIndex ? 0 : -1}
                onClick={() => handleSelectOption(option)}
                onKeyDown={(event) => handleOptionKeyDown(event, index)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-control px-2.5 py-2 text-left text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                  isDisabled
                    ? "cursor-not-allowed text-content-strong opacity-45"
                    : isCurrent
                      ? "bg-surface-subtle font-semibold text-content-strong hover:bg-surface-subtle"
                      : "font-medium text-content-strong hover:bg-surface-subtle"
                }`}
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${dotToneClassNames[option.tone]}`} />
                  <span>
                    {option.label}
                    {option.hint !== undefined && (
                      <span className="ml-1 text-caption font-normal text-content-subtle">{option.hint}</span>
                    )}
                  </span>
                </span>
                {Boolean(isCurrent) && <Check {...iconProps} size={16} className="size-4 shrink-0 text-primary-text" />}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
