import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import type { Header } from "ziran/http/text";
import type { Attachment } from "./attachment";

export function baseUrl(input: string): string {
  let url = input.trim();
  while (url.endsWith("/")) url = url.slice(0, -1);
  const host = url.split("/")[2];
  if (
    !host ||
    url.includes("@") ||
    url.includes("?") ||
    url.includes("#") ||
    url.includes("\\") ||
    url.includes(" ")
  )
    return "";
  if (
    !url.startsWith("https://") &&
    !url.startsWith("http://127.0.0.1:") &&
    !url.startsWith("http://localhost:")
  )
    return "";
  for (const suffix of ["/chat/completions", "/messages", "/models"]) {
    if (url.endsWith(suffix)) url = url.slice(0, -suffix.length);
  }
  if (url === "https://api.anthropic.com" || url === "https://api.openai.com")
    url += "/v1";
  return url;
}

export function isAnthropic(input: string): boolean {
  const path = input.trim().toLowerCase();
  return (
    path.split("/")[2] === "api.anthropic.com" ||
    path.includes("/anthropic/") ||
    path.endsWith("/anthropic") ||
    path.endsWith("/messages") ||
    path.endsWith("/messages/")
  );
}

export function headers(anthropic: boolean, key: string): Header[] {
  const result = [{ name: "Content-Type", value: "application/json" }];
  if (anthropic) {
    result.push({ name: "anthropic-version", value: "2023-06-01" });
    result.push({ name: "anthropic-dangerous-direct-browser-access", value: "true" });
  }
  if (key.trim())
    result.push(
      anthropic
        ? { name: "x-api-key", value: key.trim() }
        : { name: "Authorization", value: "Bearer " + key.trim() }
    );
  return result;
}

export function modelIds(body: string): string[] {
  const root = parseJson(body).value;
  const result: string[] = [];
  if (isObject(root) && Array.isArray(root.data)) {
    for (const row of root.data) {
      if (
        isObject(row) &&
        typeof row.id === "string" &&
        row.id.trim() &&
        !result.includes(row.id)
      )
        result.push(row.id);
    }
  }
  return result;
}

export function payload(
  anthropic: boolean,
  model: string,
  history: { role: string; content: string }[],
  file: Attachment | undefined
): string {
  const messages: { role: string; content: unknown }[] = [];
  for (let i = Math.max(0, history.length - 4); i < history.length; i++) {
    const item = history[i];
    // Previous images, attachment names and storage metadata never enter context.
    if (i === history.length - 1 && file) {
      const parts: unknown[] = [];
      if (item.content) parts.push({ type: "text", text: item.content });
      parts.push(
        anthropic
          ? {
              type: "image",
              source: { type: "base64", media_type: file.mime, data: file.data }
            }
          : {
              type: "image_url",
              image_url: { url: "data:" + file.mime + ";base64," + file.data }
            }
      );
      messages.push({ role: "user", content: parts });
    } else if (item.content && (messages.length || item.role === "user")) {
      messages.push({ role: item.role, content: item.content });
    }
  }
  return JSON.stringify(
    anthropic ? { model, max_tokens: 2048, messages } : { model, messages }
  );
}

export function answer(body: string, anthropic: boolean): string {
  const root = parseJson(body).value;
  if (!isObject(root)) return "";
  if (anthropic && Array.isArray(root.content)) {
    const text: string[] = [];
    for (const part of root.content) {
      if (isObject(part) && part.type === "text" && typeof part.text === "string")
        text.push(part.text);
    }
    return text.join("\n").trim();
  }
  if (!anthropic && Array.isArray(root.choices)) {
    const choice: unknown = root.choices[0];
    if (
      isObject(choice) &&
      isObject(choice.message) &&
      typeof choice.message.content === "string"
    )
      return choice.message.content.trim();
  }
  return "";
}
