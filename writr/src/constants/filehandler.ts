export const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
export const DOCX_DOCUMENT_PATH = "word/document.xml";
export const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04] as const;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const SUPPORTED_FILE_EXTENSIONS = ["txt", "md", "docx"] as const;
