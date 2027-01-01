import type { Signal } from "ziran";
import { parseJson, readData, writeData, signal } from "ziran";
import { isObject } from "ziran/json/json";
import { start, poll, cancel } from "ziran/http/text";
import { scrollBy } from "ziran/scroll/index";
import { answer, baseUrl, headers, isAnthropic, modelIds, payload } from "./provider";
import { imagePicker, type Attachment } from "./attachment";
import { interpret } from "./commands";
import { t } from "./locale";
import { timedClipboard } from "ziran/clipboard/timed";
import { voiceCapture, voicePlayer, type VoiceClip } from "./voice";

export interface Transcription {
  poll: () => { state: "pending" } | { state: "done"; text: string } | { state: "failed" };
  cancel: () => void;
}

export interface ChatHost {
  scope: () => string;
  open: (id: string) => boolean;
  practice?: (id: string) => boolean;
  task?: (action: string, title: string) => () => string;
  habits?: () => string[] | undefined;
  checkIn?: (name: string) => () => string;
  transcribe?: (audio: string) => Transcription;
  canTranscribe?: () => boolean;
  ask?: (messages: { role: string; content: string }[]) => Transcription;
  // Account-only disclosure replaces the ordinary message-only agreement.
  accountData?: { version: string; disclosure: (locale: number) => string };
  // Undefined means the account node has not returned a choice yet.
  agreement?: { read: () => string | undefined; save: (value: string) => boolean };
  guest?: () => boolean;
  canAsk?: () => boolean;
}

interface Message {
  role: string;
  content: string;
  reaction?: string;
  deleted?: boolean;
  voice?: { size: number; duration: number };
  image?: { name: string; size: number; mime: string; stored: boolean };
}

export const reactions = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
const pageSize = 20;
const store = "lumi";

export function createChat(host: ChatHost): Conversation {
  const messages = signal<Message[]>([]);
  const draft = signal("");
  const mode = signal("system");
  const settings = signal(false);
  const details = signal(false);
  const suggestions = signal(false);
  const online = signal(false);
  const custom = signal(false);
  const url = signal("");
  const model = signal("");
  const anthropic = signal(false);
  const models = signal<string[]>([]);
  const discovering = signal(false);
  const confirmClear = signal(false);
  const picking = signal(false);
  const file = signal<Attachment | undefined>(undefined);
  const storedBytes = signal(0);
  const token = signal("");
  const error = signal("");
  const pending = signal(false);
  const first = signal(0);
  const menu = signal(-1);
  const menuPoint = signal({ x: 0, y: 0 });
  const confirmDelete = signal(false);
  const emojis = signal(false);
  const recording = signal(false);
  const recordingSeconds = signal(0);
  const voiceDraft = signal<VoiceClip | undefined>(undefined);
  const transcribing = signal(false);
  const capture = voiceCapture();
  const player = voicePlayer();
  let transcription: Transcription | undefined;
  let answerRequest: Transcription | undefined;
  let scope = "";
  let count = 0;
  let request = -1;
  let discovery = -1;
  let scroll = false;
  let locale = 0;
  let nextPoll = 0;
  let choosingHabit = false;
  let receipt: (() => string) | undefined;
  let copying = false;
  const word = (id: string) =>
    id === "agreement_sent" && host.accountData && !custom.value
      ? host.accountData.disclosure(locale) : t(locale, id);
  // The agreement names what is sent. An answer to an earlier text does not cover it.
  const agreed = () => host.accountData && !custom.value
    ? "account-data-" + host.accountData.version : "yes-2";
  const current = () => !!scope && scope === host.scope();
  const canTranscribe = () =>
    online.value && !!host.transcribe && (!host.canTranscribe || host.canTranscribe());
  function cancelVoice() {
    capture.cancel(); player.close();
    transcription?.cancel(); transcription = undefined;
    recording.value = false; transcribing.value = false;
    recordingSeconds.value = 0; voiceDraft.value = undefined;
  }
  function startVoice() {
    if (!current() || pending.value || picking.value || transcribing.value || file.value) return;
    error.value = "";
    voiceDraft.value = undefined;
    recordingSeconds.value = 0;
    capture.start(); recording.value = true;
  }
  function finishVoice() { capture.finish(); }
  function playVoice(index = -1) {
    if (!current()) return;
    const data = index < 0 ? voiceDraft.value?.data : readData<string>(store, key("voice." + (first.value + index)), "");
    if (data && !player.open(data)) error.value = "voice_failed";
  }
  function transcribeVoice() {
    if (!current() || !canTranscribe() || transcribing.value || !voiceDraft.value) return;
    let audio = voiceDraft.value.data.replaceAll("-", "+").replaceAll("_", "/");
    while (audio.length % 4) audio += "=";
    transcription = host.transcribe!(audio);
    transcribing.value = true;
  }
  function sendVoice() {
    if (!current() || pending.value || picking.value || transcribing.value || !voiceDraft.value) return;
    if (append("user", draft.value.trim(), undefined, voiceDraft.value)) {
      draft.value = ""; cancelVoice();
    }
  }
  const key = (name: string) => "chat." + scope + "." + name;
  const picker = imagePicker(word, (image, failed) => {
    picking.value = false;
    if (!current()) return;
    if (image) file.value = image;
    if (failed) error.value = "invalid_image";
  });
  function attach() {
    if (!current() || pending.value || picking.value) return;
    error.value = "";
    picking.value = true;
    picker.open();
  }
  function reuse(index: number) {
    if (!current() || pending.value || picking.value) return;
    const entry = messages.value[index];
    const image = entry.image;
    if (!image?.stored) return;
    const data = readData<string>(store, key("image." + (first.value + index)), "");
    if (data) {
      file.value = { name: image.name, size: image.size, mime: image.mime, data };
      if (!draft.value) draft.value = entry.content;
      scroll = true;
    }
  }
  function save(name: string, value: string): boolean {
    if (!current()) {
      return false;
    }
    try {
      writeData(store, key(name), value);
      if (readData<string>(store, key(name), "") === value) return true;
    } catch {
      // Keep the draft available when device storage is full or unavailable.
    }
    error.value = "failed";
    return false;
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
      const image = row.image;
      const entry: Message = {
        role: row.role as string,
        content: row.content as string
      };
      entry.deleted = row.deleted === true;
      if (isObject(row.voice) && typeof row.voice.size === "number" && typeof row.voice.duration === "number") entry.voice = {size: row.voice.size, duration: row.voice.duration};
      if (typeof row.reaction === "string" && reactions.includes(row.reaction)) entry.reaction = row.reaction;
      if (
        isObject(image) &&
        typeof image.name === "string" &&
        typeof image.size === "number" &&
        typeof image.mime === "string"
      ) {
        entry.image = {
          name: image.name,
          size: image.size,
          mime: image.mime,
          stored: image.stored === true
        };
      }
      batch.push(entry);
    }
    first.value = start;
    messages.value = [...batch, ...messages.value];
  }
  function closeMenu() {
    menu.value = -1;
    confirmDelete.value = false;
  }
  function copyMessage() {
    if (!current()) return;
    const item = messages.value[menu.value - first.value];
    if (!item || item.deleted || !item.content) return;
    const result = parseJson(timedClipboard(JSON.stringify({command: "write", value: item.content, seconds: 0})) ?? "").value;
    if (isObject(result) && (result.state === "done" || result.state === "pending")) {
      copying = result.state === "pending";
      closeMenu();
    } else error.value = "copy_failed";
  }
  function openMenu(index: number, x: number, y: number) {
    if (!current() || !messages.value[index] || messages.value[index].deleted) return;
    confirmDelete.value = false;
    menuPoint.value = { x, y };
    menu.value = first.value + index;
  }
  function react(emoji: string) {
    if (!current() || !reactions.includes(emoji)) return;
    const index = menu.value - first.value;
    const item = messages.value[index];
    if (!item || item.deleted) return;
    const entry = { ...item, reaction: item.reaction === emoji ? "" : emoji };
    if (!save("message." + menu.value, JSON.stringify(entry))) return;
    messages.value = messages.value.map((old, i) => i === index ? entry : old);
    closeMenu();
  }
  function reuseMessage() {
    if (!current()) return;
    const index = menu.value - first.value;
    const item = messages.value[index];
    if (!item || item.deleted || pending.value || picking.value) return;
    draft.value = item.content;
    if (item.image?.stored) reuse(index);
    if (item.voice) {
      const data = readData<string>(store, key("voice." + menu.value), "");
      if (data) voiceDraft.value = { ...item.voice, data };
    }
    closeMenu();
  }
  function deleteMessage() {
    if (!current()) return;
    const index = menu.value - first.value;
    const item = messages.value[index];
    if (!item || item.deleted) return;
    if (!confirmDelete.value) { confirmDelete.value = true; return; }
    // Tombstones preserve paging and attachment storage indices.
    const entry: Message = { role: item.role, content: "", deleted: true };
    if (item.voice && !save("voice." + menu.value, "")) return;
    if (!save("message." + menu.value, JSON.stringify(entry))) return;
    messages.value = messages.value.map((old, i) => i === index ? entry : old);
    if (item.voice) {
      storedBytes.value = Math.max(0, storedBytes.value - item.voice.size);
      save("imageBytes", String(storedBytes.value));
    }
    if (item.image?.stored && save("image." + menu.value, "")) {
      storedBytes.value = Math.max(0, storedBytes.value - item.image.size);
      save("imageBytes", String(storedBytes.value));
    }
    closeMenu();
  }
  function resetModels() {
    if (discovery >= 0) cancel(discovery);
    discovery = -1;
    discovering.value = false;
    models.value = [];
  }
  function cancelAnswer() {
    answerRequest?.cancel();
    answerRequest = undefined;
    if (request >= 0) cancel(request);
    request = -1;
  }
  function offline() {
    cancelAnswer();
    resetModels();
    confirmClear.value = false;
    pending.value = receipt !== undefined;
    online.value = false;
    token.value = "";
  }
  let seenChoice: string | undefined;
  function refreshAgreement() {
    if (!current() || custom.value || !host.agreement) return false;
    const choice = host.agreement.read();
    if (choice === seenChoice) return false;
    seenChoice = choice;
    if (choice !== agreed()) {
      cancelVoice();
      offline();
    }
    online.value = choice === agreed();
    settings.value = choice !== undefined && choice !== agreed() && choice !== "later";
    return true;
  }
  function remember(value: string) {
    if (custom.value || !host.agreement) return save("agreement", value);
    if (!host.agreement.save(value)) {
      error.value = "failed";
      return false;
    }
    seenChoice = value;
    return true;
  }
  function select(language: number) {
    locale = language;
    const owner = host.scope();
    if (owner === scope) {
      refreshAgreement();
      return;
    }
    closeMenu();
    emojis.value = false;
    cancelVoice();
    receipt = undefined;
    offline();
    picker.close();
    picking.value = false;
    file.value = undefined;
    choosingHabit = false;
    scope = owner;
    messages.value = [];
    draft.value = "";
    error.value = "";
    settings.value = false;
    custom.value = false;
    const previousCustom = scope && readData<string>(store, key("connection"), "account") === "custom";
    details.value = false;
    const agreement = previousCustom ? "" : scope && host.agreement
      ? host.agreement.read()
      : scope ? readData<string>(store, key("agreement"), "") : "";
    seenChoice = agreement;
    settings.value = !!scope && agreement !== undefined && agreement !== agreed() && agreement !== "later";
    online.value = !!scope && agreement === agreed() && !custom.value;
    suggestions.value = false;
    mode.value = scope ? readData<string>(store, key("mode"), "system") : "system";
    url.value = scope ? readData<string>(store, key("url"), "") : "";
    model.value = scope ? readData<string>(store, key("model"), "") : "";
    anthropic.value = scope
      ? readData<string>(
          store,
          key("provider"),
          isAnthropic(url.value) ? "anthropic" : "openai"
        ) === "anthropic"
      : false;
    storedBytes.value = scope
      ? Number(readData<string>(store, key("imageBytes"), "0"))
      : 0;
    count = scope ? Number(readData<string>(store, key("count"), "0")) : 0;
    first.value = count;
    if (count > 0) {
      earlier();
    }
    scroll = true;
  }
  function clearHistory() {
    if (!current()) return;
    closeMenu();
    cancelVoice();
    if (!confirmClear.value) {
      confirmClear.value = true;
      return;
    }
    cancelAnswer();
    receipt = undefined;
    pending.value = false;
    choosingHabit = false;
    picker.close();
    picking.value = false;
    file.value = undefined;
    suggestions.value = false;
    error.value = "";
    for (let i = count - 1; i >= 0; i--) {
      const item = parseJson(readData<string>(store, key("message." + i), "")).value;
      if (
        isObject(item) &&
        isObject(item.image) &&
        item.image.stored &&
        !save("image." + i, "")
      )
        return;
      if (!save("message." + i, "")) return;
      if (!save("voice." + i, "")) return;
    }
    if (!save("count", "0") || !save("imageBytes", "0")) return;
    count = 0;
    first.value = 0;
    messages.value = [];
    storedBytes.value = 0;
    confirmClear.value = false;
  }
  function append(role: string, content: string, attachment?: Attachment, voice?: VoiceClip): boolean {
    const entry: Message = { role, content };
    if (voice) {
      // Saved clips stay on this device. Drafts and transcription inputs do not
      // enter this path or contribute to the saved-attachment byte count.
      if (!save("voice." + count, voice.data)) return false;
      entry.voice = {size: voice.size, duration: voice.duration};
    }
    if (attachment) {
      // Direct online requests have no cloud file allocation. The request owns
      // the bytes until completion. Persist only the receipt in this case.
      const stored = !online.value;
      if (stored) {
        try {
          if (!save("image." + count, attachment.data)) return false;
        } catch {
          error.value = "failed";
          return false;
        }
      }
      entry.image = {
        name: attachment.name,
        size: attachment.size,
        mime: attachment.mime,
        stored
      };
    }
    if (
      !save("message." + count, JSON.stringify(entry)) ||
      !save("count", String(count + 1))
    ) {
      return false;
    }
    if (entry.image?.stored) {
      storedBytes.value += entry.image.size;
      save("imageBytes", String(storedBytes.value));
    }
    if (voice) {
      storedBytes.value += voice.size;
      save("imageBytes", String(storedBytes.value));
    }
    count++;
    messages.value = [...messages.value, entry];
    scroll = true;
    return true;
  }
  function discover() {
    const base = baseUrl(url.value);
    if (!current() || !base || discovering.value) return;
    resetModels();
    error.value = "";
    const result = start({
      url: base + "/models",
      method: "GET",
      headers: headers(anthropic.value, token.value),
      body: "",
      timeout: 15000,
      maxBytes: 524288
    });
    if (result.state !== "started") {
      error.value = "models_failed";
      return;
    }
    discovery = result.id;
    discovering.value = true;
    nextPoll = 0;
  }
  function connect() {
    if (!custom.value) {
      if (!current() || !host.ask || (host.canAsk && !host.canAsk())) {
        error.value = "online_unavailable";
        return;
      }
      if (!save("connection", "account") || !remember(agreed())) return;
      settings.value = false;
      error.value = "";
      online.value = true;
      return;
    }
    const address = baseUrl(url.value);
    if (!current() || !address) {
      error.value = "settings_invalid";
      return;
    }
    if (!model.value.trim()) {
      discover();
      return;
    }
    resetModels();
    if (!save("provider", anthropic.value ? "anthropic" : "openai")) return;
    if (!save("url", address) || !save("model", model.value.trim())) {
      return;
    }
    url.value = address;
    if (!save("connection", "custom") || !remember(agreed())) return;
    error.value = "";
    settings.value = false;
    online.value = true;
  }
  function later() {
    offline();
    error.value = "";
    if (current() && save("connection", "account") && remember("later")) settings.value = false;
  }
  function reply(text: string) {
    append("assistant", text);
  }
  function ask(attachment?: Attachment) {
    if (!custom.value) {
      if (!host.ask) {
        reply(word("online_unavailable"));
        return;
      }
      answerRequest = host.ask(
        messages.value
          .filter((item) => !item.deleted && item.content.trim() !== "")
          // The agreement allows the message and three earlier ones.
          .slice(-4)
          .map((item) => ({ role: item.role, content: item.content }))
      );
      pending.value = true;
      return;
    }
    const result = start({
      url: url.value + (anthropic.value ? "/messages" : "/chat/completions"),
      method: "POST",
      headers: headers(anthropic.value, token.value),
      body: payload(anthropic.value, model.value.trim(), messages.value.filter((item) => !item.deleted), attachment),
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
    if (answerRequest) {
      const result = answerRequest.poll();
      if (result.state === "pending") return false;
      answerRequest.cancel();
      answerRequest = undefined;
      pending.value = false;
      reply(result.state === "done" ? result.text : word("online_unavailable"));
      return true;
    }
    if (capture.active()) {
      const result = capture.poll();
      if (result.seconds !== undefined) recordingSeconds.value = result.seconds;
      if (result.state === "done") { voiceDraft.value = result.clip; recording.value = false; }
      if (result.state === "failed") { recording.value = false; error.value = "voice_failed"; }
      return true;
    }
    if (transcription) {
      const result = transcription.poll();
      if (result.state === "pending") return false;
      transcription.cancel(); transcription = undefined; transcribing.value = false;
      if (result.state === "done" && result.text.trim()) {
        draft.value = draft.value ? draft.value + " " + result.text : result.text;
        voiceDraft.value = undefined;
      } else error.value = "transcribe_failed";
      return true;
    }
    if (player.active()) {
      const state = player.poll();
      if (state === "failed") error.value = "voice_failed";
      return state !== "pending";
    }
    if (copying) {
      const result = parseJson(timedClipboard('{"command":"status"}') ?? "").value;
      if (isObject(result) && result.state === "pending") return false;
      copying = false;
      if (!isObject(result) || result.state !== "done") error.value = "copy_failed";
      return true;
    }
    if (scope !== host.scope()) {
      select(locale);
      return true;
    }
    if (picker.active()) return picker.frame();
    if (discovery >= 0 && time >= nextPoll) {
      nextPoll = time + 100;
      const result = poll(discovery);
      if (result.state === "pending") return false;
      discovery = -1;
      discovering.value = false;
      models.value =
        result.state === "done" && result.status >= 200 && result.status < 300
          ? modelIds(result.body)
          : [];
      if (models.value.length && !models.value.includes(model.value))
        model.value = models.value[0];
      if (!models.value.length) error.value = "models_failed";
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
      const text = answer(result.body, anthropic.value);
      reply(text || word("provider_rejected"));
    } else {
      reply(word(result.state === "done" ? "provider_rejected" : "online_unavailable"));
    }
    return true;
  }
  function send(input: string) {
    if (voiceDraft.value) { sendVoice(); return; }
    if (recording.value || transcribing.value) return;
    const message = input.trim();
    const attachment = file.value;
    if ((!message && !attachment) || picking.value || pending.value || !current()) {
      return;
    }
    error.value = "";
    if (attachment && online.value && !custom.value) {
      error.value = "image_provider";
      return;
    }
    if (!append("user", message, attachment)) {
      return;
    }
    suggestions.value = false;
    draft.value = "";
    if (attachment) {
      choosingHabit = false;
      file.value = undefined;
      if (online.value) ask(attachment);
      return;
    }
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
    recording, recordingSeconds, voiceDraft, transcribing, startVoice, finishVoice, cancelVoice, playVoice, transcribeVoice, canTranscribe,
    menu, menuPoint, confirmDelete, emojis, openMenu, closeMenu, react, reuseMessage, deleteMessage, copyMessage,
    select,
    send,
    draft,
    messages,
    earlier,
    first,
    mode,
    settings,
    details,
    guest: () => host.guest?.() === true,
    refreshAgreement,
    suggestions,
    online,
    custom,
    later,
    url,
    model,
    token,
    connect,
    offline,
    pending,
    error,
    anthropic,
    models,
    discover,
    discovering,
    resetModels,
    confirmClear,
    clearHistory,
    attach,
    picking,
    file,
    reuse,
    storedBytes,
    needsFrame: () => capture.active() || transcribing.value || player.active() || copying || scroll || pending.value || picking.value || discovering.value,
    frame,
    current,
    word
  };
}

export interface Conversation {
  recording: Signal<boolean>;
  recordingSeconds: Signal<number>;
  voiceDraft: Signal<VoiceClip | undefined>;
  transcribing: Signal<boolean>;
  startVoice: () => void;
  finishVoice: () => void;
  cancelVoice: () => void;
  playVoice: (index?: number) => void;
  transcribeVoice: () => void;
  canTranscribe: () => boolean;
  copyMessage: () => void;
  menu: Signal<number>;
  menuPoint: Signal<{ x: number; y: number }>;
  confirmDelete: Signal<boolean>;
  emojis: Signal<boolean>;
  openMenu: (index: number, x: number, y: number) => void;
  closeMenu: () => void;
  react: (emoji: string) => void;
  reuseMessage: () => void;
  deleteMessage: () => void;
  select: (language: number) => void;
  send: (input: string) => void;
  draft: Signal<string>;
  messages: Signal<Message[]>;
  earlier: () => void;
  first: Signal<number>;
  mode: Signal<string>;
  settings: Signal<boolean>;
  details: Signal<boolean>;
  guest: () => boolean;
  refreshAgreement: () => boolean;
  suggestions: Signal<boolean>;
  online: Signal<boolean>;
  custom: Signal<boolean>;
  later: () => void;
  url: Signal<string>;
  model: Signal<string>;
  token: Signal<string>;
  connect: () => void;
  offline: () => void;
  pending: Signal<boolean>;
  error: Signal<string>;
  anthropic: Signal<boolean>;
  models: Signal<string[]>;
  discover: () => void;
  discovering: Signal<boolean>;
  resetModels: () => void;
  clearHistory: () => void;
  confirmClear: Signal<boolean>;
  attach: () => void;
  file: Signal<Attachment | undefined>;
  picking: Signal<boolean>;
  reuse: (index: number) => void;
  storedBytes: Signal<number>;
  needsFrame: () => boolean;
  frame: (time: number) => boolean;
  current: () => boolean;
  word: (key: string) => string;
}
