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
  const headerId = `${props.id}-heading`;
  function panelChrome(): number {
    const header = bounds(headerId);
    // Include vertical padding, the margins around the paragraph and the footer.
    return (compact() ? 16 : 40) + (header ? header.height : 44) + 44;
  }
  const paragraph = fitText(
    props.id + "-text",
    props.text,
    () => panelWidth() - 32,
    () => view().height - 24 - panelChrome(),
    13,
    12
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
          style={`margin-left:${panel().x}px;margin-top:${panel().y - view().height}px`}
          onClick={() => {
            props.onNext();
            return true;
          }}
        >
          <header id={headerId} className="lumi-spotlight-header">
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
              style={`font-size:${paragraph.layout().size}px`}
            >
              {props.text()}
            </p>
          </div>
          <footer className="lumi-spotlight-actions">
            <button
              id={`${props.id}-previous`}
              width={(panelWidth() - 44) / 2}
              when={props.hasPrevious()}
              className="mui-tonal"
              aria-label={props.previousLabel()}
              onClick={() => {
                props.onPrevious();
                return true;
              }}
              onKeyDown={keys}
            >
              {props.previousIcon}
              <span>{props.previousLabel()}</span>
            </button>
            <div when={!props.hasPrevious()} width={(panelWidth() - 44) / 2} />
            <button
              id={`${props.id}-next`}
              width={(panelWidth() - 44) / 2}
              className="lumi-spotlight-next mui-filled"
              aria-label={props.nextLabel()}
              autoFocus={true}
              onClick={() => {
                props.onNext();
                return true;
              }}
              onKeyDown={keys}
            >
              <span>{props.nextLabel()}</span>
              {props.nextIcon}
            </button>
          </footer>
        </section>
      </dialog>
    </div>
  );
}
