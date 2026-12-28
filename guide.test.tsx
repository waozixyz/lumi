import { signal } from "ziran";
import { App } from "./app";
import { Guide } from "./guide/view";

const opened = signal(false);
export default (
  <window title="Lumi guide" w={420} h={720}>
    <div
      when={!opened.value}
      onFrame={() => {
        opened.value = true;
        return true;
      }}
    />
    {App()}
    <div className="mui">
      {opened.value ? (
        <Guide
          id="tour"
          open={() => opened.value}
          anchor={() => "lumi-compose"}
          text={() => "Type a message here to chat with Lumi."}
          index={() => 0}
          count={2}
          labels={{
            title: () => "Lumi",
            previous: () => "Back",
            next: () => "Next",
            finish: () => "Done",
            close: () => "Close",
            progress: (i, n) => `${i} / ${n}`,
          }}
          onPrevious={() => {}}
          onNext={() => {}}
          onClose={() => {}}
        />
      ) : undefined}
    </div>
  </window>
);
