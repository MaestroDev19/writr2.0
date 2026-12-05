export const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
export const DOCX_DOCUMENT_PATH = "word/document.xml";
export const DOCX_CONTENT_TYPES_PATH = "[Content_Types].xml";
export const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04] as const;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_DOCX_XML_BYTES = 20 * 1024 * 1024;
export const MAX_EXTRACTED_CHARS = 4_000_000;
export const STREAM_UNZIP_SLICE_BYTES = 64 * 1024;
export const SUPPORTED_FILE_EXTENSIONS = ["txt", "md", "docx"] as const;

export const ALLOWED_MIME_TYPES: Record<
  (typeof SUPPORTED_FILE_EXTENSIONS)[number],
  readonly string[]
> = {
  txt: ["text/plain"],
  md: ["text/markdown", "text/x-markdown", "text/plain"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
};
