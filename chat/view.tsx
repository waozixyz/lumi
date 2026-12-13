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

function bubble(content: string, user: boolean, id: string) {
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
        <p>{content}</p>
      </div>
    </div>
  );
}

function connection(chat: Conversation) {
  const text = chat.word;
  return (
    <section className="lumi-settings">
      <h2 className="mui-h6">{text("settings_connection")}</h2>
      <p>{text("settings_own_note")}</p>
      <label>{text("settings_url")}</label>
      <input
        type="url"
        aria-label={text("settings_url")}
        placeholder="https://"
        value={chat.url.value}
        onInput={(value) => {
          chat.url.value = value;
        }}
      />
      <label>{text("settings_model")}</label>
      <input
        aria-label={text("settings_model")}
        value={chat.model.value}
        onInput={(value) => {
          chat.model.value = value;
        }}
      />
      <label>{text("settings_key")}</label>
      <input
        type="password"
        aria-label={text("settings_key")}
        value={chat.token.value}
        onInput={(value) => {
          chat.token.value = value;
        }}
      />
      <h2 className="mui-h6">{text("agreement_title")}</h2>
      <p>{text("consent")}</p>
      <button className="mui-filled" onClick={chat.connect}>
        {text("agreement_agree")}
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
  const busy = chat.pending.value;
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
  const command = chat.suggestions.value || chat.draft.value.startsWith("/");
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
                "m" + (index + chat.first.value)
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
          <div className="lumi-composer">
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
            {chat.draft.value.trim() ? (
              <button
                className="mui-filled lumi-send"
                disabled={busy}
                aria-label={text("send")}
                onClick={() => chat.send(chat.draft.value)}
              >
                {icon("M3 3L22 12L3 21L6 12ZM6 12H21")}
              </button>
            ) : (
              <button
                className="mui-icon-button"
                aria-label={text("commands")}
                onClick={() => {
                  chat.suggestions.value = !chat.suggestions.value;
                }}
              >
                {icon(
                  "M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3ZM9 17L15 7"
                )}
              </button>
            )}
          </div>
        </div>
      )}
      {chat.error.value ? <p role="alert">{text(chat.error.value)}</p> : undefined}
    </section>
  );
}
