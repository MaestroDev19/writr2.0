import * as v from "valibot";

import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_BYTES,
  SUPPORTED_FILE_EXTENSIONS,
} from "@/constants/filehandler";

export const SupportedExtensionSchema = v.picklist(SUPPORTED_FILE_EXTENSIONS);

export const FileOptionsSchema = v.pipe(
  v.object({
    file: v.pipe(
      v.instance(File, "Expected a File instance."),
      v.check((file) => file.size > 0, "File is empty."),
      v.check((file) => file.size <= MAX_FILE_BYTES, "File exceeds the 10 MB size limit."),
    ),
    extension: SupportedExtensionSchema,
  }),
  v.check((options) => {
    const mime = options.file.type.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!mime) {
      return true;
    }
    return ALLOWED_MIME_TYPES[options.extension].includes(mime);
  }, "File MIME type does not match the selected extension."),
);
