import {
  accountOwner,
  askLumi,
  canUseLumi,
  canTranscribeVoice,
  transcribeVoice,
  profileTheme,
  startStandaloneAccounts
} from "waozi/entity/profile";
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
import { Chat, createChat } from "./chat/view";
import "./app.css";

const appearance = profileTheme();
let accounts: (() => boolean) | undefined;
function frame(time: number) {
  if (!accounts)
    accounts = startStandaloneAccounts(undefined, undefined, undefined, "lumi");
  const changed = accounts();
  return appearance.frame(time) || changed;
}
const locale = Math.max(0, languageCodes.indexOf(systemLanguage()));
const chat = createChat({
  scope: () => accountOwner.value || "local",
  guest: () => !accountOwner.value,
  ask: askLumi,
  canAsk: canUseLumi,
  transcribe: transcribeVoice,
  canTranscribe: canTranscribeVoice,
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
      onFrame={frame}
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
