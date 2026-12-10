import { systemTheme } from "ziran/mui/system";

const appearance = systemTheme();
import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";
import "ziran/mui/selection.css";
import "ziran/mui/surfaces.css";
import "ziran/mui/navigation.css";
import "ziran/mui/layout.css";
import "ziran/mui/progress.css";
import "ziran/mui/accordion.css";
import "ziran/mui/platform.css";
import "./app.css";
import { signal, readData, writeData } from "ziran";
import { languageCodes, languageNames, languageDirections } from "ziran/i18n/languages";
import { filled } from "ziran/text/format";
import { createTour } from "./guide/tour";
import { Guide } from "./guide/view";
import { t } from "./locale";

const locale = signal<number>(readData("lumi", "language", 0));
const seen = signal<number>(readData("lumi", "guide.seen", 0));
const tour = createTour({
  count: 3,
  scope: () => "lumi",
  available: () => true,
  automatic: () => true,
  seen: () => seen.value === 1,
  complete: () => {
    writeData("lumi", "guide.seen", 1);
    if (Number(readData("lumi", "guide.seen", 0)) !== 1) {
      return false;
    }
    seen.value = 1;
    return true;
  }
});
const anchors = ["lumi-introduction", "lumi-replay", "lumi-language"];
const steps = ["introduction", "replay_help", "language_help"];

function setLocale(value: string) {
  for (let i = 0; i < languageCodes.length; i++) {
    if (String(i) === value) {
      locale.value = i;
      writeData("lumi", "language", i);
      return;
    }
  }
}

export function App() {
  return (
    <main
      className={appearance.className() + " lumi-app"}
      style={appearance.style()}
      onFrame={appearance.frame}
      lang={languageCodes[locale.value]}
      dir={languageDirections[locale.value]}
    >
      <header className="lumi-app-header">
        <h1>Lumi</h1>
        <select
          id="lumi-language"
          aria-label={t(locale.value, "language_label")}
          value={String(locale.value)}
          onChange={setLocale}
        >
          {languageNames.map((name, index) => (
            <option
              key={languageCodes[index]}
              value={String(index)}
              lang={languageCodes[index]}
              dir={languageDirections[index]}
            >
              {name}
            </option>
          ))}
        </select>
      </header>
      <div className="lumi-app-content">
        <section id="lumi-introduction" className="mui-card lumi-app-card">
          <h2>{t(locale.value, "welcome")}</h2>
          <p>{t(locale.value, "introduction")}</p>
        </section>
        <section className="mui-card lumi-app-card">
          <h2>{t(locale.value, "replay_title")}</h2>
          <p>{t(locale.value, "replay_help")}</p>
          <button id="lumi-replay" className="mui-filled" onClick={tour.restart}>
            {t(locale.value, "guide_title")}
          </button>
        </section>
      </div>
      <Guide
        id="lumi-guide"
        open={tour.visible}
        anchor={() => anchors[tour.index.value]}
        index={() => tour.index.value}
        count={3}
        text={() => t(locale.value, steps[tour.index.value])}
        shape={() => (tour.index.value === 0 ? "rounded" : "pill")}
        labels={{
          title: () => t(locale.value, "guide_title"),
          previous: () => t(locale.value, "back_button"),
          next: () => t(locale.value, "next_button"),
          finish: () => t(locale.value, "finish_button"),
          close: () => t(locale.value, "close_button"),
          progress: (current, total) =>
            filled(t(locale.value, "tutorial_step_progress"), current, total)
        }}
        onPrevious={tour.previous}
        onNext={tour.next}
        onClose={() => {
          tour.dismiss();
        }}
      />
    </main>
  );
}

export default (
  <window
    title="Lumi"
    w={700}
    h={800}
    bg={
      appearance.result.value.state === "ready"
        ? appearance.result.value.theme.colors.window
        : undefined
    }
  >
    <App />
  </window>
);
