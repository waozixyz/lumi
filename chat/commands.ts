import { t } from "./locale";

// Lumi's fixed expressions use anchors, whitespace, character classes and
// repetition. The patterns are trusted constants. Match a whole request only.
// None of the repeated atoms overlaps the first atom following it.
function matches(pattern: string, input: string): boolean {
  let cursor = 0;
  for (let index = 1; index < pattern.length - 1; index++) {
    let atom = pattern[index];
    if (atom === "[") {
      const end = pattern.indexOf("]", index + 1);
      atom = pattern.slice(index + 1, end);
      index = end;
    } else if (atom === "\\") {
      index++;
      atom = " \t\n\r";
    }
    const repeat = pattern[index + 1];
    const several = repeat === "+" || repeat === "*";
    const optional = repeat === "?" || repeat === "*";
    if (several || optional) {
      index++;
    }
    const first = cursor;
    while (cursor < input.length && atom.includes(input[cursor])) {
      cursor++;
      if (!several) {
        break;
      }
    }
    if (cursor === first && !optional) {
      return false;
    }
  }
  return cursor === input.length;
}

const practicePatterns = [
  ["^start\\s+whm[.!?]*$", "whm"],
  ["^start\\s+wim\\s+hof$", "whm"],
  ["^start\\s+wim\\s+hof\\s+method$", "whm"],
  ["^start\\s+meditation[.!?]*$", "meditation"],
  ["^start\\s+sun\\s+salutations?[.!?]*$", "sun"],
  ["^start\\s+breathing\\s+patterns[.!?]*$", "patterns"],
  ["^start\\s+patterns[.!?]*$", "patterns"],
  ["^start\\s+tai\\s*chi[.!?]*$", "taichi"]
];
const phrases = ["greeting", "thanks", "wellbeing", "affection", "goodbye"];
const routes = ["habits", "practices", "diary", "lists", "settings", "appearance"];
const tasks = ["add", "complete", "reopen"];
const themes = ["light", "dark", "system"];

export interface Command {
  action: string;
  value: string;
}

export function interpret(message: string, locale: number): Command | undefined {
  const raw = message.trim();
  const slash = raw.startsWith("/");
  let line = (slash ? raw.slice(1) : raw).trim().toLowerCase();
  while (line.length && ".,!?。！？".includes(line[line.length - 1])) {
    line = line.slice(0, -1);
  }
  if (line[0] === "¿" || line[0] === "¡") {
    line = line.slice(1);
  }
  line = line.trim();
  if (!line) {
    return undefined;
  }
  const languages = locale === 0 ? [0] : [locale, 0];
  for (const lang of languages) {
    const word = (key: string) => t(lang, key).toLowerCase();
    if (!slash) {
      for (const name of phrases) {
        const key = "small_" + name;
        if (
          word(key + "_phrases")
            .split("¦")
            .includes(line)
        ) {
          return { action: "reply", value: key };
        }
      }
    }
    if (line === "help" || line === "commands" || line === word("commands")) {
      return { action: "help", value: "" };
    }
    for (const name of routes) {
      if (line === word("open_" + name) || line === name || line === "open " + name) {
        return { action: "open", value: name === "practices" ? "practice" : name };
      }
    }
    for (const mode of themes) {
      if (line === mode || line === word(mode)) {
        return { action: "theme", value: mode };
      }
    }
    if (
      line === word("theme") + " forest" ||
      line === "theme forest" ||
      line === "forest"
    ) {
      return { action: "theme", value: "forest" };
    }
    for (const key of ["whm", "meditation", "sun", "patterns", "taichi"]) {
      if (line === word("start_" + key)) {
        return { action: "start", value: key };
      }
    }
    const habit = word("complete_habit");
    if (line === habit || line === "complete habit" || line === "check in") {
      return { action: "habit", value: "" };
    }
    if (line.startsWith(habit + " ")) {
      return { action: "habit", value: line.slice(habit.length + 1).trim() };
    }
    for (const action of tasks) {
      const command = word(action);
      const prefix = line.startsWith(command + " ")
        ? command
        : slash && line.startsWith(action + " ")
          ? action
          : "";
      if (prefix) {
        return { action, value: raw.slice(prefix.length + (slash ? 1 : 0)).trim() };
      }
    }
  }
  if (line.startsWith("start")) {
    for (const pair of practicePatterns) {
      if (matches(pair[0], line)) {
        return { action: "start", value: pair[1] };
      }
    }
  }
  if (line === "practice" || line === "open practice") {
    return { action: "open", value: "practice" };
  }
  for (const id of ["library", "radio", "apps", "entity"]) {
    if (line === id || line === "open " + id) {
      return { action: "open", value: id };
    }
  }
  return undefined;
}
