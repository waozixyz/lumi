import { bounds, viewport } from "ziran/ui";
import type { Element } from "ziran";
import type { KeyEvent } from "ziran/ui";
import {
  spotlightFocus,
  spotlightPanel,
  spotlightRadius,
  spotlightScrim
} from "./layout";
import { fitText } from "../../../../modules/ui/text-fit";
import { scrollBy } from "../../../../modules/scroll";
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
  previousIcon?: Element;
  nextIcon?: Element;
  closeIcon?: Element;
  shape?: () => "pill" | "rounded";
}

export function Spotlight(props: SpotlightProps): Element {
  let attemptedReveal = "";
  const view = () => viewport();
  const panelWidth = () => Math.min(320, view().width - 24);
  const compact = () => view().height < 220;
  // Measure scaled headings and actions before reserving space for the text.
  const panelChrome = () => {
    const header = bounds(props.id + "-header");
    const actions = bounds(props.id + "-actions");
    return (
      Math.max(48, header ? header.height : 0) +
      Math.max(44, actions ? actions.height : 0) +
      (compact() ? 16 : 40)
    );
  };
  function actionNeedsWidth(name: string): boolean {
    const label = bounds(`${props.id}-${name}-label`);
    const icon = bounds(`${props.id}-${name}-icon`);
    return (
      !!label &&
      label.width + (icon ? icon.width + 8 : 0) + 24 > (panelWidth() - 44) / 2
    );
  }
  const stackedActions = () =>
    actionNeedsWidth("next") || (props.hasPrevious() && actionNeedsWidth("previous"));
  const actionWidth = () =>
    stackedActions() ? panelWidth() - 32 : (panelWidth() - 44) / 2;
  const paragraph = fitText(
    props.id + "-text",
    props.text,
    () => panelWidth() - 32,
    () => {
      const available = view().height - 24 - panelChrome();
      // If controls fill the viewport, scroll the whole panel, including its text.
      return available > 0 ? available : view().height - 24;
    },
    13,
    12,
    (size) => `var(--mui-font-${size})`
  );
  const paragraphOverflows = () => {
    const layout = paragraph.layout();
    return layout.naturalHeight > layout.height;
  };
  const target = () => bounds(props.anchor());
  const focus = () =>
    spotlightFocus(
      target() ?? { x: 0, y: 0, width: 0, height: 0 },
      view().width,
      view().height
    );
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
      attemptedReveal = "";
      return false;
    }
    return revealDelta() !== 0 && attemptedReveal !== revealKey();
  }
  function reveal(): boolean {
    attemptedReveal = revealKey();
    scrollBy(revealDelta());
    return true;
  }
  function panel() {
    return spotlightPanel(
      focus(),
      view().width,
      view().height,
      paragraph.layout().height + panelChrome()
    );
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
        <svg width={view().width} height={view().height} aria-hidden={true}>
          <path
            id={`${props.id}-scrim`}
            d={spotlightScrim(focus(), view().width, view().height, radius())}
            fill="#000000"
            fill-opacity={0.52}
          />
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
        <section
          id={`${props.id}-panel`}
          className={`lumi-spotlight-panel${compact() ? " lumi-spotlight-compact" : ""}`}
          width={panel().width}
          style={`margin-left:${panel().x}px;margin-top:${panel().y - view().height}px;max-height:${view().height - 24}px`}
          onClick={() => {
            props.onNext();
            return true;
          }}
        >
          <header id={`${props.id}-header`} className="lumi-spotlight-header">
            <div className="lumi-spotlight-heading">
              <strong>{props.label()}</strong>
              <p aria-live="polite">{props.progress()}</p>
            </div>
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
          {paragraph.measurements}
          <div
            key={props.text()}
            className="lumi-spotlight-text"
            height={paragraph.layout().height}
            tabIndex={paragraphOverflows() ? 0 : -1}
            onClick={paragraphOverflows}
          >
            <p
              id={`${props.id}-text`}
              className="ziran-fitted-text"
              style={paragraph.style()}
            >
              {props.text()}
            </p>
          </div>
          <footer
            id={`${props.id}-actions`}
            className={`lumi-spotlight-actions${stackedActions() ? " lumi-spotlight-actions-stacked" : ""}`}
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
                id={`${props.id}-previous-icon`}
                className="lumi-spotlight-action-icon"
                when={!!props.previousIcon}
              >
                {props.previousIcon}
              </span>
              <span id={`${props.id}-previous-label`}>{props.previousLabel()}</span>
            </button>
            <div
              when={!props.hasPrevious() && !stackedActions()}
              width={(panelWidth() - 44) / 2}
            />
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
              <span id={`${props.id}-next-label`}>{props.nextLabel()}</span>
              <span
                id={`${props.id}-next-icon`}
                className="lumi-spotlight-action-icon"
                when={!!props.nextIcon}
              >
                {props.nextIcon}
              </span>
            </button>
          </footer>
        </section>
      </dialog>
    </div>
  );
}
