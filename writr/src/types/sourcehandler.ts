export interface SourceFetchOptions {
  url: string;
  signal?: AbortSignal;
}

export interface WebSourceMetadata {
  sourceUrl: string;
  fetchedAt: string;
}

export interface ImportedWebSource {
  title: string;
  content: string;
  metadata: WebSourceMetadata;
}
