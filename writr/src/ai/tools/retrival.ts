import { tool } from "langchain";
import * as v from "valibot";
import { z } from "zod";

import { getManuscriptSnapshot } from "@/lib/manuscript-store";

import { invoke } from "@tauri-apps/api/core";

const RetrievalInputSchema = z.object({
  query: z.string().min(1).describe("Keywords, character, or topic"),
});

const ContextResponseSchema = v.object({
  context: v.string(),
  tokensUsed: v.number(),
});

interface Scopes {
  ownerId: string;
  bookId: string | null;
}

export interface RetrievalContextDeps {
  tokenBudget?: number;
  getScope: () => Scopes;
  searchArea: "draft" | "story_doc" | "library";
  invokeRetrieve: (payload: unknown) => Promise<unknown>;
}

export interface ToolContext {
  name: string;
  description: string;
}

const DEFAULT_TOKEN_BUDGET: Record<RetrievalContextDeps["searchArea"], number> = {
  story_doc: 400,
  draft: 600,
  library: 400,
};

export function createRetrievalContextTool(deps: RetrievalContextDeps, toolContext: ToolContext) {
  return tool(
    async (input) => {
      const { ownerId, bookId } = deps.getScope();
      const response = await deps.invokeRetrieve({
        ownerId,
        bookId,
        query: input.query,
        sourceType: deps.searchArea,
        tokenBudget: deps.tokenBudget ?? DEFAULT_TOKEN_BUDGET[deps.searchArea],
      });
      const parsed = v.parse(ContextResponseSchema, response);
      return parsed.context || "No matching entries found.";
    },
    {
      name: toolContext.name,
      description: toolContext.description,
      schema: RetrievalInputSchema,
    },
  );
}

function tauriRetrieve(payload: unknown): Promise<unknown> {
  return invoke("retrieve_context", { request: payload });
}

const baseDeps = {
  getScope: () => ({
    ownerId: "local",
    bookId: getManuscriptSnapshot().activeBookId,
  }),
  invokeRetrieve: tauriRetrieve,
};

export const storyBibleTool = createRetrievalContextTool(
  { ...baseDeps, searchArea: "story_doc" },
  {
    name: "get_story_bible",
    description: "Look up authoritative canon: characters, places, lore, and rules.",
  },
);

export const chaptersTool = createRetrievalContextTool(
  { ...baseDeps, searchArea: "draft" },
  {
    name: "search_chapters",
    description: "Search manuscript chapters and notes for plot events or past scenes.",
  },
);

export const libraryTool = createRetrievalContextTool(
  { ...baseDeps, searchArea: "library" },
  {
    name: "search_library",
    description: "Search saved research articles, craft guides, and reference notes.",
  },
);

export const retrievalTools = [storyBibleTool, chaptersTool, libraryTool];
