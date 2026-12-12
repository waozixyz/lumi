import { systemTheme } from "ziran/mui/system";
import {
  languageCodes,
  languageDirections,
  systemLanguage
} from "ziran/i18n/languages";
import { launchApp, requestInstalledContract } from "ziran/app/installed";
import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";
import "ziran/mui/platform.css";
import { Chat, createChat } from "./chat/view";
import "./app.css";

const appearance = systemTheme();
const locale = Math.max(0, languageCodes.indexOf(systemLanguage()));
const chat = createChat({
  scope: () => "local",
  practice: (key) =>
    requestInstalledContract(
      { id: "practice", api: 1 },
      "xyz.waozi.practice.sessions",
      1,
      "start-exercise:" + key,
      true
    ) === '{"status":"ok"}',
  open: (id) =>
    ["practice", "habits", "diary", "apps", "entity"].includes(id) &&
    launchApp("xyz.waozi." + id)
});

export function App() {
  return (
    <main
      className={appearance.className() + " lumi-app"}
      style={appearance.style()}
      lang={languageCodes[locale]}
      dir={languageDirections[locale]}
      onFrame={appearance.frame}
    >
      <Chat session={chat} locale={locale} />
    </main>
  );
}

export default (
  <window
    title="Lumi"
    w={520}
    h={760}
    bg={
      appearance.result.value.state === "ready"
        ? appearance.result.value.theme.colors.window
        : undefined
    }
  >
    {App()}
  </window>
);
