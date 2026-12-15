import { isAnthropic } from "./provider";
import type { Conversation } from "./session";
import sprite from "../assets/guide-flight.webp";
import "./view.css";

export { createChat } from "./session";
export type { ChatHost, Conversation } from "./session";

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
  image?: { name: string; size: number; stored: boolean },
  reuse?: () => void
) {
  return (
    <div key={id} className={user ? "lumi-row lumi-user" : "lumi-row"}>
      {user ? undefined : (
        <img
          src={sprite}
          srcX={4}
          srcY={5}
          srcWidth={192}
          srcHeight={157}
          width={37}
          height={31}
          alt=""
        />
      )}
      <div className="lumi-bubble">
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
      </div>
    </div>
  );
}

function connection(chat: Conversation) {
  const text = chat.word;
  const switchProvider = (value: boolean) => {
    if (value !== chat.anthropic.value) {
      chat.resetModels();
      chat.anthropic.value = value;
      chat.model.value = "";
    }
  };
  return (
    <section className="lumi-settings">
      <h2 className="mui-h6">{text("settings_connection")}</h2>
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
      <h2 className="mui-h6">{text("agreement_title")}</h2>
      <p>{text("consent")}</p>
      <button className="mui-filled" onClick={chat.connect}>
        {text(chat.model.value.trim() ? "agreement_agree" : "models")}
      </button>
      <button
        className="mui-text"
        onClick={() => {
          chat.offline();
          chat.settings.value = false;
          chat.error.value = "";
        }}
      >
        {text("agreement_later")}
      </button>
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
    </section>
  );
}

export function Chat(props: {
  session: Conversation;
  locale: number;
  back?: () => void;
}) {
  const chat = props.session;
  chat.select(props.locale);
  const text = chat.word;
  const busy = chat.pending.value || chat.picking.value;
  const file = chat.file.value;
  const connected = chat.online.value;
  const editing = chat.settings.value;
  const toggle = () => {
    if (editing) {
      chat.offline();
      chat.error.value = "";
    } else if (connected) {
      chat.offline();
    }
    chat.settings.value = !editing;
  };
  const command = !file && (chat.suggestions.value || chat.draft.value.startsWith("/"));
  const mode = chat.mode.value;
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
              onClick={props.back}
            >
              {icon("M20 12H4M11 5L4 12L11 19")}
            </button>
          ) : undefined}
        </div>
        <h1 className="mui-subtitle1">Lumi</h1>
        <div className="lumi-tools lumi-end">
          {editing ? undefined : (
            <button
              className="mui-icon-button"
              aria-label={text(connected ? "toggle_online" : "toggle_offline")}
              title={text(connected ? "toggle_online" : "toggle_offline")}
              onClick={() => {
                if (connected) {
                  chat.offline();
                } else {
                  toggle();
                }
              }}
            >
              {icon(
                connected
                  ? "M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 20V19"
                  : "M3 3L21 21M2 8L4 7M9 5Q16 3 22 8M5 12L8 10M14 10L19 12M8 16Q12 12 16 16M12 20V19"
              )}
            </button>
          )}
          <button
            className="mui-icon-button"
            aria-label={text(editing ? "close" : "settings_connection")}
            onClick={toggle}
          >
            {icon(
              editing
                ? "M5 5L19 19M19 5L5 19"
                : "M14 6L18 10L21 7Q23 15 15 15L9 21Q6 23 4 20Q3 18 5 16L11 10Q9 2 17 3Z"
            )}
          </button>
        </div>
      </header>
      {editing ? (
        connection(chat)
      ) : (
        <div className="lumi-dialogue">
          <div id="lumi-history" className="lumi-history" role="log">
            {chat.first.value > 0 ? (
              <button className="mui-outlined mui-small" onClick={chat.earlier}>
                {text("earlier")}
              </button>
            ) : (
              bubble(text("greeting"), false, "welcome")
            )}
            {chat.messages.value.map((item, index) =>
              bubble(
                item.content,
                item.role === "user",
                "m" + (index + chat.first.value),
                item.image,
                () => chat.reuse(index)
              )
            )}
            {busy ? bubble("…", false, "thinking") : undefined}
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
          <div className="lumi-composer">
            <button
              className="mui-icon-button"
              aria-label={text("commands")}
              aria-expanded={command}
              disabled={busy || !!file}
              onClick={() => {
                chat.suggestions.value = !chat.suggestions.value;
              }}
            >
              {icon(
                "M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3ZM9 17L15 7"
              )}
            </button>
            <button
              className="mui-icon-button"
              aria-label={text("attach")}
              title={text("attach")}
              disabled={busy}
              onClick={chat.attach}
            >
              {icon(
                "M20 11L11 20A6 6 0 0 1 2.5 11.5L12 2A4 4 0 0 1 17.7 7.7L8 17.4A2 2 0 0 1 5.2 14.6L14 5.8"
              )}
            </button>
            <textarea
              id="lumi-compose"
              rows={2}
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
            {chat.draft.value.trim() || file ? (
              <button
                className="mui-filled lumi-send"
                disabled={busy}
                aria-label={text("send")}
                onClick={() => chat.send(chat.draft.value)}
              >
                {icon("M3 3L22 12L3 21L6 12ZM6 12H21")}
              </button>
            ) : undefined}
          </div>
        </div>
      )}
      {chat.error.value ? <p role="alert">{text(chat.error.value)}</p> : undefined}
    </section>
  );
}
