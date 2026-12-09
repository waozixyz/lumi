import { signal } from "ziran";

export interface TourHost {
  count: number;
  scope: () => string | number;
  available: () => boolean;
  automatic: () => boolean;
  seen: () => boolean;
  complete: (onDurable: () => void) => boolean;
  prepare?: () => void;
  onStep?: (index: number) => void;
}
// One controller per embedded guide. Hosts own their content, persistence and
// navigation; Lumi owns progression, restart, dismissal and scope isolation.
export function createTour(host: TourHost) {
  const index = signal(0),
    manual = signal(false),
    dismissed = signal(false);
  let scope = host.scope(),
    generation = 0;
  const valid = () =>
    host.count > 0 && host.count <= 2147483647 && Math.floor(host.count) === host.count;
  function reset() {
    scope = host.scope();
    generation++;
    index.value = 0;
    manual.value = false;
    dismissed.value = false;
  }
  function current(): boolean {
    if (scope === host.scope()) {
      return true;
    }
    reset();
    return false;
  }
  function visible(): boolean {
    current();
    return (
      valid() &&
      host.available() &&
      !dismissed.value &&
      (manual.value || (host.automatic() && !host.seen()))
    );
  }
  function show(value: number) {
    index.value = value;
    if (host.onStep) {
      host.onStep(value);
    }
  }
  function restart() {
    if (host.prepare) {
      host.prepare();
    }
    reset();
    manual.value = true;
    show(0);
  }
  function dismiss(): boolean {
    if (!current() || !valid()) {
      return false;
    }
    const captured = scope,
      attempt = generation;
    const close = () => {
      if (captured === host.scope() && attempt === generation) {
        dismissed.value = true;
        index.value = 0;
        manual.value = false;
      }
    };
    const durable = host.complete(close);
    if (durable) {
      close();
    }
    return durable && captured === host.scope() && attempt === generation;
  }
  function next() {
    if (!visible()) {
      return;
    }
    if (index.value === host.count - 1) {
      dismiss();
    } else {
      show(index.value + 1);
    }
  }
  function previous() {
    if (visible() && index.value > 0) {
      show(index.value - 1);
    }
  }
  return { index, manual, dismissed, visible, reset, restart, dismiss, next, previous };
}
