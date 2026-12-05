import type { SUPPORTED_FILE_EXTENSIONS } from "@/constants/filehandler";

export type SupportedExtension = (typeof SUPPORTED_FILE_EXTENSIONS)[number];

export interface FileOptions {
  file: File;
  extension: SupportedExtension;
}

export interface ImportedFileSource {
  title: string;
  content: string;
  extension: SupportedExtension;
}
