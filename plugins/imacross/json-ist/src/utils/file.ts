/**
 * File import/export helpers — native browser APIs only, no dependencies.
 */

export interface ImportedFile {
  /** File name without its extension, used as the tab title. */
  title: string;
  content: string;
}

const ACCEPT = ".json,.jsonl,.txt,application/json";
const MAX_IMPORT_BYTES = 50 * 1024 * 1024; // refuse anything past 50MB

export class FileTooLargeError extends Error {
  constructor(name: string) {
    super(`${name} is larger than 50MB`);
    this.name = "FileTooLargeError";
  }
}

function stripExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

export async function readFiles(files: Iterable<File>): Promise<ImportedFile[]> {
  const out: ImportedFile[] = [];
  for (const file of files) {
    if (file.size > MAX_IMPORT_BYTES) throw new FileTooLargeError(file.name);
    out.push({ title: stripExtension(file.name), content: await file.text() });
  }
  return out;
}

/** Open the native file picker and read the chosen files. */
export function pickJsonFiles(): Promise<ImportedFile[]> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ACCEPT;
    input.multiple = true;
    input.onchange = () => {
      const files = input.files ? Array.from(input.files) : [];
      readFiles(files).then(resolve, reject);
    };
    // Cancelling the picker never fires `change`; resolve empty on focus-back
    // is unreliable, so we simply let the promise hang — nothing leaks.
    input.click();
  });
}

/** JSON files dropped onto the page, ignoring directories and non-text items. */
export function filesFromDrop(dt: DataTransfer): File[] {
  return Array.from(dt.files).filter(
    (f) =>
      f.type === "application/json" ||
      f.type === "text/plain" ||
      /\.(json|jsonl|txt)$/i.test(f.name),
  );
}

/** True while the drag carries files (not text selections from the editor). */
export function dragHasFiles(dt: DataTransfer | null): boolean {
  return !!dt && Array.from(dt.types).includes("Files");
}

function sanitizeFilename(title: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|]/g, "_").trim();
  return cleaned.length > 0 ? cleaned : "document";
}

/** Download text as a file named after the tab title with the given extension. */
export function downloadText(title: string, content: string, ext: string, mime: string): void {
  const name = sanitizeFilename(title);
  const file = name.toLowerCase().endsWith(`.${ext}`) ? name : `${name}.${ext}`;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  URL.revokeObjectURL(url);
}

/** Download the given text as a .json file named after the tab title. */
export function downloadJson(title: string, content: string): void {
  downloadText(title, content, "json", "application/json");
}

/** Download raw bytes (e.g. a decoded image) as a binary file. */
export function downloadBytes(
  title: string,
  bytes: Uint8Array,
  ext: string,
  mime: string,
): void {
  const name = sanitizeFilename(title);
  const file = name.toLowerCase().endsWith(`.${ext}`) ? name : `${name}.${ext}`;
  // Copy into a fresh ArrayBuffer so Blob never sees a SharedArrayBuffer view.
  const blob = new Blob([bytes.slice()], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  URL.revokeObjectURL(url);
}
