import * as v from "valibot";

import { ALLOWED_PROTOCOLS, BLOCKED_HOST_REGEXES } from "@/constants/sourcehandler";

export const SourceUrlSchema = v.pipe(
  v.string(),
  v.trim(),
  v.url("Enter a valid URL."),
  v.check((raw) => {
    try {
      const parsed = new URL(raw);
      if (parsed.username.length > 0 || parsed.password.length > 0) {
        return false;
      }
      const allowedProtocol = (ALLOWED_PROTOCOLS as readonly string[]).includes(parsed.protocol);
      const blockedHost = BLOCKED_HOST_REGEXES.some((rx) => rx.test(parsed.hostname));
      return allowedProtocol && !blockedHost;
    } catch {
      return false;
    }
  }, "Only public http(s) URLs are allowed."),
);
