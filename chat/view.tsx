import { isAnthropic } from "./provider";
import { bounds, focus, viewport } from "ziran";
import { Accordion } from "ziran/mui/accordion";
import { Snackbar } from "ziran/mui/snackbar";
import { Dialog, DialogBody } from "ziran/ui/dialog";
import { languageDirections } from "ziran/i18n/languages";
import { Popover } from "ziran/ui/popover";
import { reactions } from "./session";
import type { Conversation } from "./session";
import { LumiSprite } from "../guide/sprite";
import "./view.css";

export { createChat } from "./session";
export type { ChatHost, Conversation, Transcription } from "./session";

function icon(path: string) {
  return (
    <svg
      width={21}
      height={21}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden={true}
    >
      <path d={path} />
    </svg>
  );
}

function sizeLabel(bytes: number) {
  return bytes < 1024
    ? String(bytes) + " B"
    : bytes < 1048576
      ? Math.ceil(bytes / 1024) + " KB"
      : Math.round(bytes / 104857.6) / 10 + " MB";
}
function bubble(
  content: string,
  user: boolean,
  id: string,
  rtl: boolean,
  listening?: () => boolean,
  image?: { name: string; size: number; stored: boolean },
  reuse?: () => void,
  chat?: Conversation,
  index = -1,
  reaction = "",
  voice?: { duration: number; size: number }
) {
  return (
    <div key={id} className={user ? "lumi-row lumi-user" : "lumi-row"}>
      {user ? undefined : <LumiSprite compact still={!listening} listening={listening} />}
      {user ? undefined : (
        <svg className="lumi-pointer" width={10} height={18} viewBox="0 0 10 18" aria-hidden={true}>
          <path d={rtl ? "M0 0L10 9L0 18Z" : "M10 0L0 9L10 18Z"} fill="currentColor" />
        </svg>
      )}
      <div className="lumi-bubble" id={id} tabIndex={chat ? 0 : undefined}
        onContextMenu={chat ? (event) => { chat.openMenu(index, event.clientX, event.clientY); focus("lumi-reaction-0"); return true; } : undefined}
        onKeyDown={chat ? (event) => {
          if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return false;
          const box = bounds(id);
          chat.openMenu(index, box?.x ?? 16, (box?.y ?? 16) + (box?.height ?? 0));
          focus("lumi-reaction-0");
          return true;
        } : undefined}>
        {user ? undefined : <span className="mui-caption lumi-author">Lumi</span>}
        {image ? (
          image.stored ? (
            <button className="mui-text lumi-file" onClick={reuse}>
              {image.name + " · " + sizeLabel(image.size)}
            </button>
          ) : (
            <p className="mui-caption">{image.name + " · " + sizeLabel(image.size)}</p>
          )
        ) : undefined}
        {content ? <p>{content}</p> : undefined}
        {voice && chat ? <button className="mui-text lumi-voice" onClick={() => chat.playVoice(index)} aria-label={chat.word("play_voice")}>{icon("M8 4L20 12L8 20Z")}{chat.word("voice_message") + " · " + Math.ceil(voice.duration) + " s · " + sizeLabel(voice.size)}</button> : undefined}
        {reaction && chat ? <button className="mui-tonal lumi-reaction" aria-label={chat.word("reactions")} onClick={() => { chat.openMenu(index, 16, 80); chat.react(reaction); }}>{reaction}</button> : undefined}
      </div>
    </div>
  );
}

function MessageMenu(props: { chat: Conversation; inheritTheme?: boolean }) {
  const chat = props.chat;
  const item = chat.messages.value[chat.menu.value - chat.first.value];
  const width = Math.min(288, viewport().width - 16);
  const close = () => {
    const id = "m" + chat.menu.value;
    chat.closeMenu();
    focus(id);
  };
  return <Popover id="lumi-message-menu" open={() => !!item && chat.menu.value >= 0}
    width={width} className={"lumi-message-menu lumi-mode-" + (props.inheritTheme ? "system" : chat.mode.value)}
    position={() => ({ x: Math.max(8, Math.min(chat.menuPoint.value.x, viewport().width - width - 8)), y: Math.max(8, Math.min(chat.menuPoint.value.y, viewport().height - 260)) })}
    onClose={close}>
    <div role="menu" aria-label={chat.word("message_actions")} onKeyDown={(event) => {
      if (event.key === "Escape") { close(); return true; }
      return false;
    }}>
      <div className="lumi-reactions">
        {reactions.map((emoji, i) => <button id={"lumi-reaction-" + i} key={emoji} className="mui-icon-button" role="menuitemradio" aria-checked={item?.reaction === emoji} aria-label={emoji} onClick={() => { chat.react(emoji); }} onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") { focus("lumi-reaction-" + ((i + (event.key === "ArrowRight" ? 1 : 5)) % 6)); return true; }
          return false;
        }}>{emoji}</button>)}
      </div>
      {item?.content ? <button className="mui-text lumi-menu-action" role="menuitem" onClick={() => { chat.copyMessage(); }}>{icon("M9 9H21V21H9ZM15 5V3H3V15H5")}{chat.word("copy")}</button> : undefined}
      <button className="mui-text lumi-menu-action" role="menuitem" disabled={chat.pending.value || chat.picking.value} onClick={() => { chat.reuseMessage(); focus("lumi-compose"); }}>{icon("M4 12H20M10 6L4 12L10 18")}{chat.word("reuse_message")}</button>
      <button className="mui-text lumi-menu-action" role="menuitem" onClick={chat.deleteMessage}>{icon("M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6")}{chat.word(chat.confirmDelete.value ? "confirm_delete" : "delete_message")}</button>
      <button className="mui-text lumi-menu-action" role="menuitem" onClick={close}>{chat.word("cancel")}</button>
    </div>
  </Popover>;
}

function connection(chat: Conversation) {
  const text = chat.word;
  const part = (name: string, body: string) => (
    <section className="lumi-term">
      <h3>{text(name + "_title")}</h3>
      <p>{text(body)}</p>
    </section>
  );
  const terms = (where: string) => (
    <div className="lumi-agreement">
      <p>{text("agreement_sent")}</p>
      <p>{text(chat.custom.value ? where : "agreement_summary")}</p>
      <Accordion
        id="lumi-privacy"
        label={() => text("agreement_details")}
        expanded={() => chat.details.value}
        onChange={(expanded) => { chat.details.value = expanded; }}
      >
        <div className="lumi-agreement">
          <p>{text("agreement_intro")}</p>
          {chat.custom.value ? undefined : part("agreement_where", where)}
          {part("agreement_kept", "agreement_kept")}
          {part("agreement_choice", "agreement_choice")}
        </div>
      </Accordion>
    </div>
  );
  if (!chat.custom.value)
    return (
      <div className="lumi-settings">
        {terms("agreement_where")}
        <button
          id="lumi-custom-server"
          className="mui-text"
          onClick={() => {
            chat.offline();
            chat.custom.value = true;
          }}
        >
          {text("custom_server")}
        </button>
      </div>
    );
  const switchProvider = (value: boolean) => {
    if (value !== chat.anthropic.value) {
      chat.resetModels();
      chat.anthropic.value = value;
      chat.model.value = "";
    }
  };
  return (
    <div className="lumi-settings">
      <button
        className="mui-text"
        onClick={() => {
          chat.offline();
          chat.custom.value = false;
        }}
      >
        {text("default_server")}
      </button>
      <label>{text("settings_url")}</label>
      <input
        type="url"
        aria-label={text("settings_url")}
        placeholder="https://"
        value={chat.url.value}
        onInput={(value) => {
          chat.resetModels();
          chat.token.value = "";
          chat.model.value = "";
          chat.url.value = value;
          switchProvider(isAnthropic(value));
        }}
      />
      <div className="lumi-providers">
        <button
          className={chat.anthropic.value ? "mui-outlined" : "mui-tonal"}
          aria-pressed={!chat.anthropic.value}
          onClick={() => switchProvider(false)}
        >
          OpenAI
        </button>
        <button
          className={chat.anthropic.value ? "mui-tonal" : "mui-outlined"}
          aria-pressed={chat.anthropic.value}
          onClick={() => switchProvider(true)}
        >
          Anthropic
        </button>
      </div>
      <label>{text("settings_key")}</label>
      <input
        type="password"
        aria-label={text("settings_key")}
        value={chat.token.value}
        onInput={(value) => {
          chat.resetModels();
          chat.token.value = value;
        }}
      />
      <label>{text("settings_model")}</label>
      <div className="lumi-model">
        {chat.models.value.length ? (
          <select
            aria-label={text("settings_model")}
            value={chat.model.value}
            onChange={(value) => {
              chat.model.value = value;
              if (!value) chat.resetModels();
            }}
          >
            <option value="">{text("manual")}</option>
            {chat.models.value.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        ) : (
          <input
            aria-label={text("settings_model")}
            value={chat.model.value}
            onInput={(value) => {
              chat.model.value = value;
            }}
          />
        )}
        <button
          className="mui-icon-button"
          aria-label={text("models")}
          title={text("models")}
          disabled={chat.discovering.value || !chat.url.value.trim()}
          onClick={chat.discover}
        >
          {chat.discovering.value
            ? "…"
            : icon("M20 4V10H14M4 20V14H10M20 10A8 8 0 0 0 5 8M4 14A8 8 0 0 0 19 16")}
        </button>
      </div>
      {terms("agreement_where_own")}
      <div className="lumi-clear">
        <button
          className="mui-text"
          onClick={chat.clearHistory}
          disabled={!chat.messages.value.length}
        >
          {text(chat.confirmClear.value ? "confirm_clear" : "clear_history")}
        </button>
        {chat.confirmClear.value ? (
          <button
            className="mui-text"
            onClick={() => {
              chat.confirmClear.value = false;
            }}
          >
            {text("cancel")}
          </button>
        ) : chat.storedBytes.value > 0 ? (
          <span>{sizeLabel(chat.storedBytes.value)}</span>
        ) : undefined}
      </div>
    </div>
  );
}

// The online agreement and the provider settings, on top of the conversation.
function ConnectionDialog(props: { chat: Conversation }) {
  const chat = props.chat;
  const text = chat.word;
  const title = () => text(chat.custom.value ? "settings_connection" : "agreement_title");
  const close = () => {
    if (chat.online.value) {
      chat.settings.value = false;
    } else {
      chat.later();
    }
  };
  return (
    <Dialog
      id="lumi-connection"
      open={() => chat.settings.value}
      label={title}
      closeLabel={() => text("close")}
      width={() => Math.min(680, viewport().width - 32)}
      scrollable
      onCancel={close}
    >
      <h2>{title()}</h2>
      <DialogBody>{connection(chat)}</DialogBody>
      <div className={viewport().width >= 660 ? "lumi-connection-actions wide" : "lumi-connection-actions"}>
        <button id="lumi-connection-later" className="mui-outlined" onClick={chat.later}>
          {text(chat.online.value ? "agreement_withdraw" : "agreement_later")}
        </button>
        {chat.online.value && !chat.custom.value ? (
          <button id="lumi-connection-close" className="mui-filled" onClick={close}>
            {text("close")}
          </button>
        ) : (
          <button id="lumi-connection-agree" className="mui-filled" onClick={chat.connect}>
            {text(
              chat.custom.value && !chat.model.value.trim() ? "models" : "agreement_agree"
            )}
          </button>
        )}
      </div>
    </Dialog>
  );
}

export function Chat(props: {
  session: Conversation;
  locale: number;
  back?: () => void;
  inheritTheme?: boolean;
}) {
  const chat = props.session;
  const rtl = languageDirections[props.locale] === "rtl";
  chat.select(props.locale);
  const text = chat.word;
  const busy = chat.pending.value || chat.picking.value || chat.recording.value || chat.transcribing.value;
  const file = chat.file.value;
  const connected = chat.online.value;
  const settings = () => {
    chat.cancelVoice();
    chat.settings.value = true;
  };
  const command = !file && (chat.suggestions.value || chat.draft.value.startsWith("/"));
  function latestReply() {
    const messages = chat.messages.value;
    let index = messages.length - 1;
    while (index >= 0 && (messages[index].deleted || messages[index].role === "user")) {
      index--;
    }
    return index;
  }
  const listening = () => chat.draft.value.length > 0 || chat.recording.value;
  const waiting = () => chat.pending.value || chat.picking.value;
  const mode = props.inheritTheme ? "system" : chat.mode.value;
  return (
    <section
      className={"lumi-chat lumi-mode-" + mode}
      onFrame={chat.needsFrame() ? chat.frame : undefined}
    >
      <header className="lumi-toolbar">
        <div className="lumi-tools">
          {props.back ? (
            <button
              className="mui-icon-button"
              aria-label={text("back")}
              onClick={() => { chat.cancelVoice(); props.back?.(); }}
            >
              {icon("M20 12H4M11 5L4 12L11 19")}
            </button>
          ) : undefined}
        </div>
        <h1 className="mui-subtitle1">Lumi</h1>
        <div className="lumi-tools lumi-end">
          <button
            className="mui-icon-button"
            aria-label={text(connected ? "toggle_online" : "toggle_offline")}
            title={text(connected ? "toggle_online" : "toggle_offline")}
            onClick={connected ? chat.later : settings}
          >
            {icon(
              connected
                ? "M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 20V19"
                : "M3 3L21 21M2 8L4 7M9 5Q16 3 22 8M5 12L8 10M14 10L19 12M8 16Q12 12 16 16M12 20V19"
            )}
          </button>
          <button
            className="mui-icon-button"
            aria-label={text("settings_connection")}
            title={text("settings_connection")}
            onClick={settings}
          >
            {icon(
              "M14 6L18 10L21 7Q23 15 15 15L9 21Q6 23 4 20Q3 18 5 16L11 10Q9 2 17 3Z"
            )}
          </button>
        </div>
      </header>
      <div className="lumi-dialogue">
        <div id="lumi-history" className="lumi-history" role="log">
          {chat.first.value > 0 ? (
            <button className="mui-outlined mui-small" onClick={chat.earlier}>
              {text("earlier")}
            </button>
          ) : (
            bubble(text("greeting"), false, "welcome", rtl, !waiting() && latestReply() < 0 ? listening : undefined)
          )}
          {chat.messages.value.map((item, index) =>
            item.deleted ? undefined : bubble(
              item.content,
              item.role === "user",
              "m" + (index + chat.first.value),
              rtl,
              !waiting() && index === latestReply() ? listening : undefined,
              item.image,
              () => chat.reuse(index), chat, index, item.reaction, item.voice
            )
          )}
          {waiting() ? bubble("…", false, "thinking", rtl, listening) : undefined}
        </div>
        {command ? (
          <div className="lumi-commands">
            {[
              "/help",
              "/habits",
              "/practice",
              "/start meditation",
              "/start tai chi",
              "/diary",
              "/dark",
              "/light",
              "/system",
              "/theme forest"
            ]
              .filter((value) =>
                value.startsWith(
                  chat.draft.value.startsWith("/")
                    ? chat.draft.value.toLowerCase()
                    : ""
                )
              )
              .map((value) => (
                <button
                  className="mui-outlined mui-small"
                  key={value}
                  onClick={() => chat.send(value)}
                >
                  {value}
                </button>
              ))}
          </div>
        ) : undefined}
        {file ? (
          <div className="lumi-attachment">
            <p>{file.name + " · " + sizeLabel(file.size)}</p>
            <button
              aria-label={text("remove_image")}
              className="mui-icon-button"
              onClick={() => {
                chat.file.value = undefined;
              }}
            >
              {icon("M6 6L18 18M6 18L18 6")}
            </button>
          </div>
        ) : undefined}
        {chat.recording.value || chat.voiceDraft.value ? <div className="lumi-attachment lumi-voice-draft">
          <button className="mui-icon-button" aria-label={text("cancel")} onClick={chat.cancelVoice}>{icon("M6 6L18 18M6 18L18 6")}</button>
          <p>{text(chat.recording.value ? "recording" : "voice_message") + " · " + Math.floor(chat.voiceDraft.value?.duration ?? chat.recordingSeconds.value) + " s"}</p>
          {chat.voiceDraft.value ? <button className="mui-icon-button" aria-label={text("play_voice")} onClick={() => chat.playVoice()}>{icon("M8 4L20 12L8 20Z")}</button> : undefined}
          {chat.voiceDraft.value && chat.canTranscribe() ? <button className="mui-text" disabled={chat.transcribing.value} onClick={chat.transcribeVoice}>{text(chat.transcribing.value ? "transcribing" : "transcribe")}</button> : undefined}
        </div> : undefined}
        <div className="lumi-composer">
          <button
            className="mui-icon-button"
            aria-label={text("attach")}
            title={text("attach")}
            disabled={busy || !!chat.voiceDraft.value}
            onClick={chat.attach}
          >
            {icon(
              "M20 11L11 20A6 6 0 0 1 2.5 11.5L12 2A4 4 0 0 1 17.7 7.7L8 17.4A2 2 0 0 1 5.2 14.6L14 5.8"
            )}
          </button>
          <textarea
            id="lumi-compose"
            rows={1}
            placeholder={text("placeholder")}
            aria-label={text("placeholder")}
            value={chat.draft.value}
            onInput={(value) => {
              chat.draft.value = value;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                chat.send(chat.draft.value);
                return true;
              }
              return false;
            }}
          />
          <button className="mui-icon-button" aria-label={text("commands")} aria-expanded={command} disabled={busy || !!file} onClick={() => { chat.suggestions.value = !chat.suggestions.value; }}>{icon("M9 19L15 5")}</button>
          <button className="mui-icon-button" aria-label={text("emoji")} aria-expanded={chat.emojis.value} onClick={() => { chat.emojis.value = !chat.emojis.value; }}>{icon("M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M8 9H8.01M16 9H16.01M7 14Q12 20 17 14")}</button>
          {chat.recording.value ? <button className="mui-icon-button" aria-label={text("finish_recording")} onClick={chat.finishVoice}>{icon("M6 6H18V18H6Z")}</button> : chat.draft.value.trim() || file || chat.voiceDraft.value ? (
            <button
              className="mui-filled lumi-send"
              disabled={busy}
              aria-label={text("send")}
              onClick={() => chat.send(chat.draft.value)}
            >
              {icon("M3 3L22 12L3 21L6 12ZM6 12H21")}
            </button>
          ) : <button className="mui-icon-button" aria-label={text("record_voice")} disabled={busy} onClick={chat.startVoice}>{icon("M9 5A3 3 0 0 1 15 5V12A3 3 0 0 1 9 12ZM5 10V12A7 7 0 0 0 19 12V10M12 19V22M8 22H16")}</button>}
        </div>
      </div>
      {chat.settings.value ? (
        <ConnectionDialog chat={chat} />
      ) : undefined}
      {chat.emojis.value ? <div className="lumi-commands" role="group" aria-label={text("emoji")}>{reactions.map((emoji) => <button className="mui-icon-button" key={emoji} onClick={() => { chat.draft.value += emoji; chat.emojis.value = false; focus("lumi-compose"); }}>{emoji}</button>)}</div> : undefined}
      <MessageMenu chat={chat} inheritTheme={props.inheritTheme} />
      <Snackbar
        id="lumi-chat-error"
        open={() => chat.error.value !== ""}
        message={() => (chat.error.value ? text(chat.error.value) : "")}
        closeLabel={() => text("close_button")}
        autoHideDuration={8000}
        onClose={() => {
          chat.error.value = "";
        }}
      />
    </section>
  );
}
