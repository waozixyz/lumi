import { viewport } from "ziran";
import { Spotlight } from "./spotlight";
import { LumiSprite } from "./sprite";
import type { Element } from "ziran";

export interface GuideLabels {
  title: () => string;
  previous: () => string;
  next: () => string;
  finish: () => string;
  close: () => string;
  progress: (current: number, total: number) => string;
}

export interface GuideProps {
  id: string;
  open: () => boolean;
  anchor: () => string;
  text: () => string;
  index: () => number;
  count: number;
  labels: GuideLabels;
  iconActions?: boolean;
  centerPanel?: () => boolean;
  topLeftPanel?: () => boolean;
  shape?: () => "pill" | "rounded";
  onPrevious: () => void;
  onNext: () => void;
  onClose: () => void;
}

function Arrow(props: { back?: boolean }): Element {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden={true}>
      <path
        d={props.back ? "M19 12L5 12M12 5L5 12L12 19" : "M5 12L19 12M12 5L19 12L12 19"}
        fill="none"
        stroke="currentColor"
        stroke-width={2}
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function Guide(props: GuideProps): Element {
  return (
    <Spotlight
      id={props.id}
      open={props.open}
      anchor={props.anchor}
      text={props.text}
      shape={props.shape}
      iconActions={props.iconActions}
      centerPanel={props.centerPanel}
      topLeftPanel={props.topLeftPanel}
      label={props.labels.title}
      progress={() => props.labels.progress(props.index() + 1, props.count)}
      previousLabel={props.labels.previous}
      nextLabel={() =>
        props.index() === props.count - 1 ? props.labels.finish() : props.labels.next()
      }
      closeLabel={props.labels.close}
      hasPrevious={() => props.index() > 0}
      mascot={<LumiSprite size={Math.min(168, Math.max(96, Math.floor(viewport().height * 0.25)))} />}
      previousIcon={<Arrow back />}
      nextIcon={
        <div>
          <div when={props.index() < props.count - 1}>
            <Arrow />
          </div>
          <div when={!!props.iconActions && props.index() === props.count - 1}>
            <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden={true}>
              <path
                d="M4 12L10 18L20 6"
                fill="none"
                stroke="currentColor"
                stroke-width={2}
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
        </div>
      }
      closeIcon={
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
          <path
            d="M6 6L18 18M18 6L6 18"
            fill="none"
            stroke="currentColor"
            stroke-width={2}
            stroke-linecap="round"
          />
        </svg>
      }
      onPrevious={props.onPrevious}
      onNext={props.onNext}
      onClose={props.onClose}
    />
  );
}
