import { describe, expect, it } from "bun:test";

import { createKeyedDebouncer } from "@/lib/debounce";

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("createKeyedDebouncer", () => {
  it("property: burst of N calls for same key fires once with latest payload", async () => {
    const seen: Array<{ key: string; value: number }> = [];
    const debouncer = createKeyedDebouncer<number>(35, (key, value) => {
      seen.push({ key, value });
    });

    for (let step = 1; step <= 12; step += 1) {
      debouncer.schedule("page-1", step);
    }

    expect(seen).toHaveLength(0);
    await wait(60);
    expect(seen).toEqual([{ key: "page-1", value: 12 }]);
  });

  it("isolates distinct document keys so switching chapters never drops pending reindex", async () => {
    const seen: Array<{ key: string; value: string }> = [];
    const debouncer = createKeyedDebouncer<string>(30, (key, value) => {
      seen.push({ key, value });
    });

    debouncer.schedule("page-a", "draft-a2");
    debouncer.schedule("page-b", "draft-b1");
    await wait(55);

    expect(seen).toEqual([
      { key: "page-a", value: "draft-a2" },
      { key: "page-b", value: "draft-b1" },
    ]);
  });

  it("supports immediate flush and cancel without firing cancelled timers", async () => {
    const seen: string[] = [];
    const debouncer = createKeyedDebouncer<string>(40, (_key, value) => {
      seen.push(value);
    });

    debouncer.schedule("p1", "flushed-now");
    debouncer.flush("p1");
    expect(seen).toEqual(["flushed-now"]);

    debouncer.schedule("p2", "cancelled-edit");
    debouncer.cancel("p2");
    await wait(60);
    expect(seen).toEqual(["flushed-now"]);
  });
});
