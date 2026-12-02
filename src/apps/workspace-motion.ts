/**
 * Zero-JS Motion を補完する最小限の機能検出・フォールバックヘルパー。
 * 外部ライブラリ非依存・Reduced Motion 優先・トップレイヤー干渉回避。
 */

interface ScopedViewTransition {
  ready: Promise<void>;
}

type ScopedTransitionElement = HTMLElement & {
  startViewTransition: (updateCallback: () => void) => ScopedViewTransition;
};

/**
 * ユーザーが動きの抑制（prefers-reduced-motion: reduce）を有効にしているか判定する。
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Element-scoped View Transitions（element.startViewTransition）が利用可能か判定する。
 * document.startViewTransition() へのフォールバックは固定ヘッダーや [popover] を遮るため行わない。
 */
export function supportsScopedViewTransition(): boolean {
  return typeof Element !== "undefined" && "startViewTransition" in Element.prototype;
}

/**
 * コンポーネントルート単位の View Transition を安全に実行する。
 * 非対応ブラウザ・動きの抑制時はアニメーションなしで即時 DOM 更新を行う。
 */
export function runScopedTransition(scopeEl: HTMLElement | null, updateDom: () => void): void {
  if (!scopeEl || prefersReducedMotion() || !supportsScopedViewTransition()) {
    updateDom();
    return;
  }
  try {
    const transition = (scopeEl as ScopedTransitionElement).startViewTransition(() => {
      updateDom();
    });
    transition.ready.catch(() => {
      // 連続操作により前のトランジションがスキップされた場合の拒否を吸収する
    });
  } catch {
    updateDom();
  }
}

/**
 * CSS Anchor Positioning（position-area）が利用可能か判定する。
 */
export function supportsAnchorPositioning(): boolean {
  return (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("position-area", "bottom")
  );
}

/**
 * position-area 非対応環境向けにトリガー要素直下へポップオーバー座標を補正する。
 */
export function applyPopoverPositionFallback(
  triggerEl: HTMLElement | null,
  popoverEl: HTMLElement | null,
): void {
  if (!triggerEl || !popoverEl || supportsAnchorPositioning()) {
    return;
  }
  const rect = triggerEl.getBoundingClientRect();
  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 768;
  const maxWidth = 340;
  const left = Math.max(8, Math.min(rect.left, viewportWidth - maxWidth - 8));
  const top = Math.max(8, Math.min(rect.bottom + 6, viewportHeight - 160));
  popoverEl.style.position = "fixed";
  popoverEl.style.inset = "auto";
  popoverEl.style.margin = "0";
  popoverEl.style.top = `${Math.round(top)}px`;
  popoverEl.style.left = `${Math.round(left)}px`;
}
