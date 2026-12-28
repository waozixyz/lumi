import { bounds, viewport } from "ziran";
import type { Element } from "ziran";
import type { KeyEvent } from "ziran";
import {
  spotlightFocus,
  spotlightRadius,
  spotlightRegion,
  spotlightSide
} from "./layout";
import { scrollBy } from "ziran/scroll/index";
import "./spotlight.css";

export interface SpotlightProps {
  id: string;
  open: () => boolean;
  anchor: () => string;
  label: () => string;
  text: () => string;
  progress: () => string;
  previousLabel: () => string;
  nextLabel: () => string;
  closeLabel: () => string;
  hasPrevious: () => boolean;
  onPrevious: () => void;
  onNext: () => void;
  onClose: () => void;
  mascot?: Element;
  previousIcon?: Element;
  nextIcon?: Element;
  closeIcon?: Element;
  iconActions?: boolean;
  centerPanel?: () => boolean;
  topLeftPanel?: () => boolean;
  avoid?: () => string;
  shape?: () => "pill" | "rounded";
}

// The last reveal of each guide. A host can recreate its guide on every update,
// so an anchor that cannot scroll further must not be tried again.
const attemptedReveals = new Map<string, string>();

export function Spotlight(props: SpotlightProps): Element {
  const view = () => viewport();
  const compact = () => view().height < 220 ||
    (!!props.avoid && view().height <= 600 && region().below);
  const target = () => bounds(props.anchor());
  const focus = () =>
    spotlightFocus(
      target() ?? { x: 0, y: 0, width: 0, height: 0 },
      view().width,
      view().height
    );
  const side = props.mascot ? spotlightSide : 0;
  const region = () => {
    const area = spotlightRegion(
      focus(),
      view().width,
      view().height,
      side,
      props.topLeftPanel?.() === true
    );
    const avoid = props.avoid?.();
    const title = avoid ? bounds(avoid) : undefined;
    if (!area.below && title && title.y > area.top + 230) {
      area.height = Math.min(area.height, title.y - area.top - 28);
    }
    // Leave the toolbar below a highlighted tab strip unobstructed.
    if (props.avoid && area.below && area.height >= 278) {
      // On short phones use the compact card so its footer clears the title.
      const gap = view().height <= 600 ? 40 : 56;
      area.top += gap;
      area.height -= gap;
    } else if (props.avoid && area.below && view().width >= area.width + 200) {
      // In landscape the toolbar buttons flank the banner.
      area.x = Math.floor((view().width - area.width) / 2);
    }
    return area;
  };
  const offset = () => props.topLeftPanel?.() && region().height >= 180 ? 104 : 0;
  const panelWidth = () => region().width - side;
  const actionWidth = () => (props.iconActions ? 44 : (panelWidth() - 44) / 2);
  const radius = () =>
    spotlightRadius(focus(), props.shape ? props.shape() : "rounded");
  const visible = () =>
    props.open() &&
    view().width >= 200 &&
    view().height >= 156 &&
    !!target() &&
    focus().width > 0 &&
    focus().height > 0;
  function revealDelta(): number {
    const box = target();
    if (!box) {
      return 0;
    }
    if (props.topLeftPanel?.() && box.y < 240 && view().height >= box.height + 256) {
      return Math.floor(box.y - 240);
    }
    if (box.y < 16 || box.height > view().height - 32) {
      return Math.floor(box.y - 16);
    }
    return box.y + box.height > view().height - 16
      ? Math.ceil(box.y + box.height - view().height + 16)
      : 0;
  }
  function revealKey(): string {
    const box = target();
    return `${props.anchor()}:${view().width}:${view().height}:${box ? box.y : 0}:${box ? box.height : 0}`;
  }
  function needsReveal(): boolean {
    if (!props.open()) {
      attemptedReveals.delete(props.id);
      return false;
    }
    return revealDelta() !== 0 && attemptedReveals.get(props.id) !== revealKey();
  }
  function reveal(): boolean {
    attemptedReveals.set(props.id, revealKey());
    scrollBy(revealDelta());
    return true;
  }
  function keys(event: KeyEvent): boolean {
    if (event.ctrlKey || event.altKey) {
      return false;
    }
    if (event.key === "Escape") {
      props.onClose();
    } else if (event.key === "ArrowLeft") {
      props.onPrevious();
    } else if (event.key === "ArrowRight") {
      props.onNext();
    } else {
      return false;
    }
    return true;
  }
  return (
    <div>
      <div when={needsReveal()} onFrame={reveal} />
      <dialog
        id={props.id}
        className="lumi-spotlight"
        open={visible()}
        aria-label={props.label()}
        aria-describedby={`${props.id}-text`}
        width={view().width}
        height={view().height}
        style={`max-height:${view().height}px`}
        onCancel={props.onClose}
      >
        <svg className="lumi-spotlight-focus" width={view().width} height={view().height} aria-hidden={true}>
          <rect width={view().width} height={focus().y} fill="#091320" fill-opacity={0.62} />
          <rect y={focus().y} width={focus().x} height={focus().height} fill="#091320" fill-opacity={0.62} />
          <rect x={focus().x + focus().width} y={focus().y} width={view().width - focus().x - focus().width} height={focus().height} fill="#091320" fill-opacity={0.62} />
          <rect y={focus().y + focus().height} width={view().width} height={view().height - focus().y - focus().height} fill="#091320" fill-opacity={0.62} />
        </svg>
        <div className="lumi-spotlight-stage" height={view().height} style={`margin-top:-${view().height}px`}>
          <div className="lumi-spotlight-gap" height={region().top} />
          <div
            className={`lumi-spotlight-region${props.topLeftPanel?.() ? "" : props.centerPanel?.() ? " lumi-spotlight-center" : region().below ? "" : " lumi-spotlight-above"}`}
            height={region().height}
            style={`padding-left:${region().x}px`}
          >
            <div className="lumi-spotlight-row" width={region().width}>
              <div className="lumi-spotlight-mascot" when={!!props.mascot} style={`margin-top:${2 + offset()}px`}>
                {props.mascot}
              </div>
              <div
                className="lumi-spotlight-tail"
                style={`margin-top:${22 + offset()}px`}
                when={!!props.mascot}
                aria-hidden={true}
              >
                <svg
                  className="lumi-spotlight-tail-edge"
                  width={11}
                  height={18}
                  viewBox="0 0 11 18"
                >
                  <path
                    d="M11 0L0 9L11 18"
                    fill="none"
                    stroke="currentColor"
                    stroke-width={1}
                  />
                </svg>
                <svg
                  className="lumi-spotlight-tail-fill"
                  width={11}
                  height={18}
                  viewBox="0 0 11 18"
                >
                  <path d="M11 1L1.5 9L11 17Z" fill="currentColor" />
                </svg>
              </div>
              <section
                id={`${props.id}-panel`}
                key={props.progress()}
                className={`lumi-spotlight-panel${compact() ? " lumi-spotlight-compact" : ""}`}
                width={panelWidth()}
                style={`max-height:${region().height}px`}
              >
                <header id={`${props.id}-header`} className="lumi-spotlight-header">
                  <p aria-live="polite">{props.progress()}</p>
                  <div className="lumi-spotlight-space" />
                  <button
                    id={`${props.id}-close`}
                    className="lumi-spotlight-close mui-icon-button"
                    aria-label={props.closeLabel()}
                    onClick={() => {
                      props.onClose();
                      return true;
                    }}
                    onKeyDown={keys}
                  >
                    {props.closeIcon ?? "×"}
                  </button>
                </header>
                <p id={`${props.id}-text`} className="lumi-spotlight-text">
                  {props.text()}
                </p>
                <footer
                  id={`${props.id}-actions`}
                  className={`lumi-spotlight-actions${props.iconActions ? " lumi-spotlight-icons" : ""}`}
                >
                  <button
                    id={`${props.id}-previous`}
                    width={actionWidth()}
                    when={props.hasPrevious()}
                    className="mui-tonal"
                    aria-label={props.previousLabel()}
                    onClick={() => {
                      props.onPrevious();
                      return true;
                    }}
                    onKeyDown={keys}
                  >
                    <span
                      className="lumi-spotlight-action-icon"
                      when={!!props.previousIcon}
                    >
                      {props.previousIcon}
                    </span>
                    <span
                      when={!props.iconActions}
                      className="lumi-spotlight-action-label"
                    >
                      {props.previousLabel()}
                    </span>
                  </button>
                  <div when={!props.hasPrevious()} width={actionWidth()} />
                  <button
                    id={`${props.id}-next`}
                    width={actionWidth()}
                    className="lumi-spotlight-next mui-filled"
                    aria-label={props.nextLabel()}
                    autoFocus={true}
                    onClick={() => {
                      props.onNext();
                      return true;
                    }}
                    onKeyDown={keys}
                  >
                    <span
                      when={!props.iconActions}
                      className="lumi-spotlight-action-label"
                    >
                      {props.nextLabel()}
                    </span>
                    <span
                      className="lumi-spotlight-action-icon"
                      when={!!props.nextIcon}
                    >
                      {props.nextIcon}
                    </span>
                  </button>
                </footer>
              </section>
            </div>
          </div>
        </div>
        <svg
          className="lumi-spotlight-focus"
          width={view().width}
          height={view().height}
          style={`margin-top:-${view().height}px`}
          aria-hidden={true}
        >
          <rect
            id={`${props.id}-focus`}
            x={focus().x}
            y={focus().y}
            width={focus().width}
            height={focus().height}
            rx={radius()}
            fill="none"
            stroke="currentColor"
            stroke-width={2}
          />
        </svg>
      </dialog>
    </div>
  );
}
