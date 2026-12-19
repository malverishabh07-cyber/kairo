/**
 * Chat attachments: reads a picked file in the browser into a payload the
 * assistant can actually use as context (extracted text, or base64 for the
 * multimodal models). Unsupported types come back with a friendly note so the
 * UI can say so inline instead of failing silently.
 */

export const ACCEPTED_ATTACHMENTS = ".pdf,.txt,.md,.csv,.docx,image/*";
const MAX_BYTES = 8 * 1024 * 1024;

export type AttachmentKind = "text" | "image" | "pdf" | "unsupported";

export type ChatAttachment = {
  name: string;
  mime: string;
  size: number;
  kind: AttachmentKind;
  /** Extracted plain text (text-like files only). */
  text?: string;
  /** `data:<mime>;base64,...` for images and PDFs. */
  dataUrl?: string;
  /** Friendly explanation shown in the chip when the file can't be read. */
  note?: string;
};

function isTextLike(file: File): boolean {
  return (
    file.type.startsWith("text/") ||
    /\.(txt|md|markdown|csv|json|rtf)$/i.test(file.name) ||
    file.type === "application/json"
  );
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export async function readAttachment(file: File): Promise<ChatAttachment> {
  const base = { name: file.name, mime: file.type || "application/octet-stream", size: file.size };

  if (file.size > MAX_BYTES) {
    return {
      ...base,
      kind: "unsupported",
      note: "That file is over 8 MB — attach a smaller file or paste the relevant section.",
    };
  }

  try {
    if (isTextLike(file)) {
      const text = (await file.text()).slice(0, 120_000);
      if (!text.trim()) {
        return { ...base, kind: "unsupported", note: "That file looks empty." };
      }
      return { ...base, kind: "text", text };
    }

    if (file.type.startsWith("image/")) {
      return { ...base, kind: "image", dataUrl: await readAsDataUrl(file) };
    }

    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      return { ...base, kind: "pdf", dataUrl: await readAsDataUrl(file) };
    }

    if (/\.(docx?|pptx?|xlsx?)$/i.test(file.name)) {
      return {
        ...base,
        kind: "unsupported",
        note: "I can't read Office files yet — export it as PDF or paste the text and I'll work with that.",
      };
    }

    return {
      ...base,
      kind: "unsupported",
      note: "I can read PDFs, images and text files. Try one of those formats.",
    };
  } catch {
    return { ...base, kind: "unsupported", note: "That file couldn't be read." };
  }
}

/** Wire shape sent to the server function (drops nothing it can't use). */
export function toServerAttachments(attachments: ChatAttachment[]) {
  return attachments
    .filter((a) => a.kind !== "unsupported")
    .map((a) => ({
      name: a.name,
      mime: a.mime,
      kind: a.kind as "text" | "image" | "pdf",
      ...(a.text ? { text: a.text } : {}),
      ...(a.dataUrl ? { dataUrl: a.dataUrl } : {}),
    }));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
