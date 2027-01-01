import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";

const source = (
  await Promise.all(
    ["provider.ts", "session.ts"].map(async (name) =>
      stripTypeScriptTypes(
        await readFile(new URL("./" + name, import.meta.url), "utf8")
      )
        .replace(/^import[\s\S]*?from "[^"]+";\s*/gm, "")
        .replace(/\bexport /g, "")
    )
  )
).join(String.fromCharCode(10));

function fixture() {
  const data = new Map(),
    calls = [];
  let owner = "first",
    cancelled = 0,
    result = { state: "pending" };
  const host = {
    scope: () => owner,
    open: () => false,
    canAsk: () => true,
    transcribe: () => ({ poll: () => ({ state: "pending" }), cancel() {} }),
    ask: (messages) => {
      calls.push(messages);
      return { poll: () => result, cancel: () => cancelled++ };
    }
  };
  const services = {
    signal: (value) => ({ value }),
    parseJson: (text) => {
      try {
        return { value: JSON.parse(text) };
      } catch {
        return {};
      }
    },
    readData: (store, key, initial) => data.get(store + key) ?? initial,
    writeData: (store, key, value) => data.set(store + key, value),
    isObject: (value) => !!value && typeof value === "object" && !Array.isArray(value),
    voiceCapture: () => ({ cancel() {}, active: () => false }),
    voicePlayer: () => ({ close() {}, active: () => false }),
    imagePicker: () => ({ close() {}, active: () => false }),
    interpret: () => undefined,
    t: (_, key) => key,
    scrollBy() {},
    start: () => {
      throw Error("custom networking was not selected");
    },
    cancel() {}
  };
  const createChat = new Function(
    ...Object.keys(services),
    source + ";return createChat;"
  )(...Object.values(services));
  const chat = createChat(host);
  chat.select(0);
  return {
    chat,
    calls,
    host,
    reopen: () => {
      const next = createChat(host);
      next.select(0);
      return next;
    },
    changeOwner: () => {
      owner = "second";
    },
    respond: (text) => {
      result = { state: "done", text };
    },
    cancelled: () => cancelled
  };
}

test("account server is the default and consent is remembered per owner", () => {
  const f = fixture(),
    chat = f.chat;
  assert.equal(chat.custom.value, false);
  assert.equal(chat.settings.value, true);
  chat.connect();
  assert.equal(chat.online.value, true);
  assert.equal(chat.settings.value, false);
  assert.equal(f.reopen().online.value, true);
  chat.send("A question for the account server");
  assert.deepEqual(f.calls, [
    [{ role: "user", content: "A question for the account server" }]
  ]);
  f.respond("An answer");
  chat.frame(1);
  assert.equal(chat.messages.value.at(-1).content, "An answer");
  f.changeOwner();
  chat.frame(2);
  assert.equal(chat.online.value, false);
  assert.equal(chat.settings.value, true);
  assert.equal(chat.messages.value.length, 0);
});

test("Not now stays quiet on reopening and sends no remote request", () => {
  const f = fixture();
  f.chat.later();
  const chat = f.reopen();
  assert.equal(chat.settings.value, false);
  assert.equal(chat.online.value, false);
  chat.send("A local question");
  assert.equal(f.calls.length, 0);
});

test("only the message and three earlier ones are sent, as the agreement says", () => {
  const f = fixture(),
    chat = f.chat;
  chat.connect();
  for (let i = 0; i < 4; i++) {
    chat.send("Question " + i);
    f.respond("Answer " + i);
    chat.frame(i + 1);
  }
  assert.deepEqual(
    f.calls.at(-1).map((message) => message.content),
    ["Answer 1", "Question 2", "Answer 2", "Question 3"]
  );
});

test("withdrawing goes offline, stays offline and stops transcription", () => {
  const f = fixture(),
    chat = f.chat;
  assert.equal(chat.canTranscribe(), false);
  chat.connect();
  assert.equal(chat.canTranscribe(), true);
  chat.later();
  assert.equal(chat.online.value, false);
  assert.equal(chat.canTranscribe(), false);
  const reopened = f.reopen();
  assert.equal(reopened.online.value, false);
  assert.equal(reopened.settings.value, false);
});

for (const action of ["offline", "clearHistory", "owner"]) {
  test(action + " cancels the pending answer without restoring old messages", () => {
    const f = fixture(),
      chat = f.chat;
    chat.connect();
    chat.send("Pending question");
    if (action === "owner") {
      f.changeOwner();
      chat.frame(1);
    } else if (action === "clearHistory") {
      chat.clearHistory();
      chat.clearHistory();
    } else chat.offline();
    assert.equal(f.cancelled(), 1);
    f.respond("Late answer");
    chat.frame(2);
    assert.equal(
      chat.messages.value.some((message) => message.content === "Late answer"),
      false
    );
  });
}

test("account image rejection preserves the draft and attachment", () => {
  const f = fixture(),
    chat = f.chat;
  chat.connect();
  chat.draft.value = "Image question";
  chat.file.value = { name: "photo.png", size: 1, mime: "image/png", data: "x" };
  chat.send(chat.draft.value);
  assert.equal(chat.error.value, "image_provider");
  assert.equal(chat.draft.value, "Image question");
  assert.equal(chat.file.value.name, "photo.png");
  assert.equal(f.calls.length, 0);
});

test("a previous custom connection never grants consent to use the default service", () => {
  const f = fixture(),
    chat = f.chat;
  chat.custom.value = true;
  chat.url.value = "https://api.openai.com/";
  chat.model.value = "chosen-model";
  chat.token.value = "temporary-test-key";
  chat.connect();
  assert.equal(chat.online.value, true);
  const reopened = f.reopen();
  assert.equal(reopened.custom.value, false);
  assert.equal(reopened.settings.value, true);
  assert.equal(reopened.url.value, "https://api.openai.com/v1");
  assert.equal(reopened.model.value, "chosen-model");
  assert.equal(reopened.online.value, false);
  assert.equal(reopened.token.value, "");
  assert.equal(f.calls.length, 0);
});

test("local voice-only history does not send invalid empty chat messages", () => {
  const f = fixture(), chat = f.chat;
  chat.connect();
  chat.voiceDraft.value = { data: "local-clip", size: 10, duration: 1 };
  chat.send("");
  chat.send("Question after a voice clip");
  assert.deepEqual(f.calls, [[{ role: "user", content: "Question after a voice clip" }]]);
});

test("local account tools require fresh consent and respect withdrawal", () => {
  const f = fixture();
  f.chat.connect();
  f.host.accountData = { version: "1", disclosure: () => "Saved habits" };
  const chat = f.reopen();
  assert.equal(chat.online.value, false);
  assert.equal(chat.settings.value, true);
  assert.equal(chat.word("agreement_sent"), "Saved habits");
  chat.send("before");
  assert.equal(f.calls.length, 0);
  chat.connect();
  assert.equal(f.reopen().online.value, true);
  chat.send("after");
  assert.equal(f.calls.length, 1);
  chat.later();
  assert.equal(f.cancelled(), 1);
  assert.equal(f.reopen().online.value, false);
  chat.custom.value = true;
  assert.equal(chat.word("agreement_sent"), "agreement_sent");
});

test("account decisions arrive without a repeat prompt and withdrawal stops online use", () => {
  const f = fixture();
  let decision;
  f.host.accountData = { version: "1", disclosure: () => "Saved habits" };
  f.host.agreement = { read: () => decision, save: value => { decision = value; return true; } };
  const chat = f.reopen();
  assert.equal(chat.settings.value, false);
  assert.equal(chat.online.value, false);
  chat.draft.value = "keep me";
  decision = "account-data-1";
  chat.refreshAgreement();
  assert.equal(chat.online.value, true);
  assert.equal(chat.draft.value, "keep me");
  assert.equal(chat.settings.value, false);
  decision = "later";
  chat.refreshAgreement();
  assert.equal(chat.online.value, false);
  decision = "account-data-0";
  chat.refreshAgreement();
  assert.equal(chat.settings.value, true);
  chat.connect();
  assert.equal(decision, "account-data-1");
  assert.equal(f.reopen().online.value, true);
  chat.later();
  assert.equal(decision, "later");
  assert.equal(f.reopen().online.value, false);
});
