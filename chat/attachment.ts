import { encodeBase64Url } from "ziran/bytes/base64url";
import { workspace } from "ziran/files/workspace";
import type { Workspace, FileReader } from "ziran/files/workspace";
import { importFile, poll, cancel } from "ziran/files/transfer";

export interface Attachment {
  name: string;
  mime: string;
  size: number;
  data: string;
}

const limit = 5 * 1024 * 1024;
function imageType(bytes: number[]): string {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (
    bytes[0] === 137 &&
    bytes[1] === 80 &&
    bytes[2] === 78 &&
    bytes[3] === 71 &&
    bytes[4] === 13 &&
    bytes[5] === 10 &&
    bytes[6] === 26 &&
    bytes[7] === 10
  )
    return "image/png";
  if (
    bytes[0] === 82 &&
    bytes[1] === 73 &&
    bytes[2] === 70 &&
    bytes[3] === 70 &&
    bytes[8] === 87 &&
    bytes[9] === 69 &&
    bytes[10] === 66 &&
    bytes[11] === 80
  )
    return "image/webp";
  return "";
}

// Read in multiples of three so only the final base64 fragment has padding.
export function imagePicker(
  word: (id: string) => string,
  finish: (file: Attachment | undefined, failed: boolean) => void
) {
  let folder: Workspace | undefined;
  let reader: FileReader | undefined;
  let ticket = -1;
  let name = "",
    mime = "",
    offset = 0;
  let fragments: string[] = [];
  function close() {
    if (ticket >= 0) cancel(ticket);
    ticket = -1;
    reader?.close();
    reader = undefined;
    folder?.close();
    folder = undefined;
    fragments = [];
    offset = 0;
  }
  function done(file: Attachment | undefined, failed: boolean) {
    close();
    finish(file, failed);
  }
  function open() {
    if (folder) return;
    try {
      folder = workspace("lumi-image");
      const result = importFile(
        {
          title: word("attach"),
          confirm: word("attach"),
          cancel: word("cancel"),
          types: ["image/png", "image/jpeg", "image/webp"]
        },
        folder.root(),
        "image",
        limit
      );
      if (result.state === "started") ticket = result.id;
      else done(undefined, result.state !== "cancelled");
    } catch {
      done(undefined, true);
    }
  }
  function frame(): boolean {
    if (!folder) return false;
    try {
      if (ticket >= 0) {
        const result = poll(ticket);
        if (result.state === "pending") return false;
        ticket = -1;
        if (result.state !== "done") {
          done(undefined, result.state !== "cancelled");
          return true;
        }
        name = result.name;
        reader = folder.open("image", limit);
      }
      if (!reader) return false;
      const size = reader.size();
      const bytes = reader.read(offset, Math.min(49152, size - offset));
      if (!offset) mime = imageType(bytes);
      if (
        !mime ||
        !bytes.length ||
        (offset + bytes.length < size && bytes.length % 3 !== 0)
      ) {
        done(undefined, true);
        return true;
      }
      const text = encodeBase64Url(bytes);
      if (!text) {
        done(undefined, true);
        return true;
      }
      const padding = bytes.length % 3 === 1 ? "==" : bytes.length % 3 === 2 ? "=" : "";
      fragments.push(text.split("-").join("+").split("_").join("/") + padding);
      offset += bytes.length;
      if (offset < size) return false;
      done({ name, mime, size, data: fragments.join("") }, false);
    } catch {
      done(undefined, true);
    }
    return true;
  }
  return { open, frame, close, active: () => folder !== undefined };
}
