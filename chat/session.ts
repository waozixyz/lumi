import type { Signal } from "ziran";
import { parseJson, readData, writeData, signal } from "ziran";
import { isObject } from "ziran/json/json";
import { start, poll, cancel } from "ziran/http/text";
import { scrollBy } from "ziran/scroll/index";
import { interpret } from "./commands";
import { t } from "./locale";

export interface ChatHost {
  scope: () => string;
  open: (id: string) => boolean;
  practice?: (id: string) => boolean;
  task?: (action: string, title: string) => () => string;
  habits?: () => string[] | undefined;
  checkIn?: (name: string) => () => string;
}

interface Message {
  role: string;
  content: string;
}

const pageSize = 20;
const store = "lumi";

function answer(body: string): string {
  const root = parseJson(body).value;
  if (isObject(root) && Array.isArray(root.choices)) {
    const choice: unknown = root.choices[0];
    if (
      isObject(choice) &&
      isObject(choice.message) &&
      typeof choice.message.content === "string"
    ) {
      return choice.message.content.trim();
    }
  }
  return "";
}

export function createChat(host: ChatHost): Conversation {
  const messages = signal<Message[]>([]);
  const draft = signal("");
  const mode = signal("system");
  const settings = signal(false);
  const suggestions = signal(false);
  const online = signal(false);
  const url = signal("");
  const model = signal("");
  const token = signal("");
  const error = signal("");
  const pending = signal(false);
  const first = signal(0);
  let scope = "";
  let count = 0;
  let request = -1;
  let scroll = false;
  let locale = 0;
  let nextPoll = 0;
  let choosingHabit = false;
  let receipt: (() => string) | undefined;
  const word = (id: string) => t(locale, id);
  const current = () => !!scope && scope === host.scope();
  const key = (name: string) => "chat." + scope + "." + name;
  function save(name: string, value: string): boolean {
    if (!current()) {
      return false;
    }
    writeData(store, key(name), value);
    if (readData<string>(store, key(name), "") !== value) {
      error.value = "failed";
      return false;
    }
    return true;
  }
  function earlier() {
    if (!current()) {
      return;
    }
    const start = Math.max(0, first.value - pageSize);
    const batch: Message[] = [];
    for (let i = start; i < first.value; i++) {
      const row = parseJson(readData(store, key("message." + i), "")).value;
      if (
        !isObject(row) ||
        typeof row.content !== "string" ||
        (row.role !== "user" && row.role !== "assistant")
      ) {
        error.value = "failed";
        return;
      }
      batch.push({ role: row.role as string, content: row.content as string });
    }
    first.value = start;
    messages.value = [...batch, ...messages.value];
  }
  function offline() {
    if (request >= 0) {
      cancel(request);
    }
    request = -1;
    pending.value = receipt !== undefined;
    online.value = false;
    token.value = "";
  }
  function select(language: number) {
    locale = language;
    const owner = host.scope();
    if (owner === scope) {
      return;
    }
    receipt = undefined;
    offline();
    choosingHabit = false;
    scope = owner;
    messages.value = [];
    draft.value = "";
    error.value = "";
    settings.value = false;
    suggestions.value = false;
    mode.value = scope ? readData<string>(store, key("mode"), "system") : "system";
    url.value = scope ? readData<string>(store, key("url"), "") : "";
    model.value = scope ? readData<string>(store, key("model"), "") : "";
    count = scope ? Number(readData<string>(store, key("count"), "0")) : 0;
    first.value = count;
    if (count > 0) {
      earlier();
    }
    scroll = true;
  }
  function append(role: string, content: string): boolean {
    const entry = { role, content };
    if (
      !save("message." + count, JSON.stringify(entry)) ||
      !save("count", String(count + 1))
    ) {
      return false;
    }
    count++;
    messages.value = [...messages.value, entry];
    scroll = true;
    return true;
  }
  function connect() {
    let address = url.value.trim();
    while (address.endsWith("/")) {
      address = address.slice(0, -1);
    }
    const local =
      address.startsWith("http://127.0.0.1:") ||
      address.startsWith("http://localhost:");
    if (
      (!address.startsWith("https://") && !local) ||
      !address.split("/")[2] ||
      address.includes("@") ||
      address.includes("?") ||
      address.includes("#") ||
      !model.value.trim()
    ) {
      error.value = "settings_invalid";
      return;
    }
    if (!save("url", address) || !save("model", model.value.trim())) {
      return;
    }
    url.value = address;
    error.value = "";
    settings.value = false;
    online.value = true;
  }
  function reply(text: string) {
    append("assistant", text);
  }
  function ask() {
    const headers = [{ name: "Content-Type", value: "application/json" }];
    if (token.value.trim()) {
      headers.push({ name: "Authorization", value: "Bearer " + token.value.trim() });
    }
    const base = url.value;
    const result = start({
      url: base.endsWith("/chat/completions") ? base : base + "/chat/completions",
      method: "POST",
      headers,
      body: JSON.stringify({
        model: model.value.trim(),
        messages: messages.value.slice(-4)
      }),
      timeout: 45000,
      maxBytes: 524288
    });
    if (result.state !== "started") {
      reply(word("online_unavailable"));
      return;
    }
    request = result.id;
    nextPoll = 0;
    pending.value = true;
  }
  function frame(time: number): boolean {
    if (scope !== host.scope()) {
      select(locale);
      return true;
    }
    if (scroll) {
      scroll = false;
      scrollBy(1000000, "lumi-history");
      return true;
    }
    if (receipt) {
      const result = receipt();
      if (!result) {
        return false;
      }
      receipt = undefined;
      pending.value = false;
      reply(word(result));
      return true;
    }
    if (request < 0 || time < nextPoll) {
      return false;
    }
    nextPoll = time + 100;
    const result = poll(request);
    if (result.state === "pending") {
      return false;
    }
    request = -1;
    pending.value = false;
    if (result.state === "done" && result.status >= 200 && result.status < 300) {
      const text = answer(result.body);
      reply(text || word("provider_rejected"));
    } else {
      reply(word(result.state === "done" ? "provider_rejected" : "online_unavailable"));
    }
    return true;
  }
  function send(input: string) {
    const message = input.trim();
    if (!message || pending.value || !current()) {
      return;
    }
    error.value = "";
    if (!append("user", message)) {
      return;
    }
    suggestions.value = false;
    draft.value = "";
    if (choosingHabit) {
      choosingHabit = false;
      if (
        message.toLowerCase() === word("cancel").toLowerCase() ||
        message.toLowerCase() === "cancel" ||
        message === "/cancel"
      ) {
        reply(word("cancelled"));
      } else if (host.checkIn) {
        receipt = host.checkIn(message);
        pending.value = true;
      }
      return;
    }
    const command = interpret(message, locale);
    if (!command) {
      if (online.value && !message.startsWith("/")) {
        ask();
      } else {
        reply(word("offline_unknown"));
      }
      return;
    }
    const action = command.action;
    const value = command.value;
    if (action === "reply") {
      reply(word(value));
    } else if (action === "help") {
      reply(
        word("help") +
          "\n" +
          word("open_habits") +
          " · " +
          word("open_practices") +
          " · " +
          word("open_diary") +
          "\n/dark · /light · /system · /theme forest"
      );
    } else if (action === "theme") {
      if (save("mode", value)) {
        mode.value = value;
        reply(word("settings_changed"));
      }
    } else if (action === "open") {
      if (value === "appearance") {
        suggestions.value = true;
        reply(word("theme"));
      } else if (value === "settings" && !host.open(value)) {
        settings.value = true;
        reply(word("settings_connection"));
      } else if (value === "settings") {
        reply(word("opened"));
      } else {
        reply(word(host.open(value) ? "opened" : "unavailable"));
      }
    } else if (action === "start") {
      reply(
        word(
          host.practice && host.practice(value === "sun" ? "sunsalutation" : value)
            ? "practice_started"
            : "unavailable"
        )
      );
    } else if (action === "habit") {
      const names = host.habits ? host.habits() : undefined;
      if (!names || !host.checkIn) {
        reply(word("unavailable"));
      } else if (!names.length) {
        reply(word("no_habits"));
      } else if (!value) {
        choosingHabit = true;
        reply(word("choose_habit") + "\n• " + names.join("\n• "));
      } else {
        receipt = host.checkIn(value);
        pending.value = true;
      }
    } else if (host.task) {
      receipt = host.task(action, value);
      pending.value = true;
    } else {
      reply(word("unavailable"));
    }
  }
  return {
    select,
    send,
    draft,
    messages,
    earlier,
    first,
    mode,
    settings,
    suggestions,
    online,
    url,
    model,
    token,
    connect,
    offline,
    pending,
    error,
    needsFrame: () => scroll || pending.value,
    frame,
    current,
    word
  };
}

export interface Conversation {
  select: (language: number) => void;
  send: (input: string) => void;
  draft: Signal<string>;
  messages: Signal<Message[]>;
  earlier: () => void;
  first: Signal<number>;
  mode: Signal<string>;
  settings: Signal<boolean>;
  suggestions: Signal<boolean>;
  online: Signal<boolean>;
  url: Signal<string>;
  model: Signal<string>;
  token: Signal<string>;
  connect: () => void;
  offline: () => void;
  pending: Signal<boolean>;
  error: Signal<string>;
  needsFrame: () => boolean;
  frame: (time: number) => boolean;
  current: () => boolean;
  word: (key: string) => string;
}
