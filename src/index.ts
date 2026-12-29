export type Format = "markdown" | "text" | "html";
export type Formats = { formats?: Format[] };
export type SnapshotOptions = {
  summary?: boolean | { query?: string; schema?: Record<string, unknown> };
  highlights?: boolean | { query?: string; semantic?: boolean; maxCharacters?: number };
};
export type Snapshot = {
  url: string; sample: boolean; title?: string | null; author?: string | null;
  publishedDate?: string | null; summary?: string | Record<string, unknown> | null;
  summarySource?: "ai" | "extractive" | "unavailable"; highlights?: string[];
  highlightsSource?: "semantic" | "lexical";
};
export type ContentsResponse = {
  requestId: string; usage: { credits: number }; results: (Snapshot & { id: string; capturedAt: string; text?: string })[];
  statuses: ({ id: string } & ({ status: "success" } | { status: "error"; error: { tag: string; httpStatusCode: number } }))[];
};
export type RewindOptions = SnapshotOptions & { snapshotAsOf?: string; compareAsOf?: string; formats?: ("markdown" | "html" | "timeline" | "diff")[] };
export type RewindResponse = Snapshot & { request_id: string; usage: { credits: number }; captured_at?: string; markdown?: string; html?: string; timeline?: string[]; from?: string; to?: string; diff?: string };
export type ExtractOptions = Formats & SnapshotOptions & { snapshotAsOf?: string; include_raw_html?: boolean; schema?: Record<string, unknown> };
export type SearchOptions = Formats & { max_results?: number; search_depth?: "basic" | "advanced" };
export type JobOptions = Formats & { include_raw_html?: boolean; max_pages?: number };
export type Job = { id: string; type: string; status: "pending" | "running" | "succeeded" | "failed" | "cancelled"; credits_reserved: number; credits_charged: number; result?: unknown; error?: string };
export type JobResponse = { job: Job };
export type Usage = {
  credits: number; currency: "USD"; usd_balance_cents: number; plan: string;
  key_expires_at: string | null;
  key_credit_limit: number | null;
  key_credits_used: number | null;
};

export class FarlookError extends Error {
  constructor(public readonly status: number, public readonly body: unknown) {
    super(`Farlook API returned HTTP ${status}`);
  }
}

export type DataFilters = { category?: string; platform?: string; q?: string; limit?: number; cursor?: string | null };
export type DataPage = { has_more: boolean; next_cursor: string | null };
export type DataCategory = { id: string; name: string };
export type DataPlatform = DataCategory & { categories: string[] };
export type DataMethod = {
  id: string; platform: string; method: string; categories: string[]; scope: string;
  available: boolean; status: string; description: string; version: string | null;
  price: { credits: number; page_credits: number; empty_credits: number } | null;
  input_schema: Record<string, unknown> | null; output_schema: Record<string, unknown> | null;
  limits: { start_per_month: number | null; ttl_seconds: number | null };
  pagination: string | null; examples: Record<string, unknown>[]; response_examples: unknown[];
};
export type DataResult<T = Record<string, unknown> | Record<string, unknown>[]> = {
  request_id: string; data: T; pagination: DataPage; usage: { credits: number }; meta: Record<string, unknown>;
};

function methodPath(id: string) {
  if (!/^[a-z][a-z0-9_]{0,39}\.[a-z][a-z0-9_]{0,79}$/.test(id)) throw new Error("Expected platform.method");
  return id.replace(".", "/");
}

export class Farlook {
  private readonly baseUrl: string;
  constructor(private readonly apiKey: string, baseUrl: string, private readonly timeoutMs = 150_000) {
    const url = new URL(baseUrl);
    if (!apiKey || url.username || url.password || url.search || url.hash ||
        (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
      throw new Error("Provide an API key and HTTPS base URL (local HTTP is supported).");
    }
    this.baseUrl = url.href.replace(/\/+$/, "");
  }

  private async request<T>(method: string, path: string, payload?: object, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.apiKey}`, Accept: "application/json" };
    if (payload !== undefined) headers["Content-Type"] = "application/json";
    if (idempotencyKey !== undefined) headers["Idempotency-Key"] = idempotencyKey;
    const response = await fetch(this.baseUrl + path, { method, headers, body: payload === undefined ? undefined : JSON.stringify(payload), redirect: "error", signal: AbortSignal.timeout(this.timeoutMs) });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new FarlookError(response.status, body);
    return body as T;
  }
  private catalog<T>(kind: string, filters: DataFilters = {}) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value != null) query.set(key, String(value));
    }
    return this.request<{ data: T[]; pagination: DataPage }>("GET", `/v1/data/${kind}${query.size ? "?" + query : ""}`);
  }
  readonly data = {
    categories: (filters?: DataFilters) => this.catalog<DataCategory>("categories", filters),
    platforms: (filters?: DataFilters) => this.catalog<DataPlatform>("platforms", filters),
    methods: (filters?: DataFilters) => this.catalog<DataMethod>("methods", filters),
    platform: (id: string) => {
      if (!/^[a-z][a-z0-9_]{0,39}$/.test(id)) throw new Error("Invalid platform");
      return this.request<{ data: DataPlatform }>("GET", `/v1/data/platforms/${id}`);
    },
    method: (id: string) => this.request<{ data: DataMethod }>("GET", `/v1/data/methods/${methodPath(id)}`),
    call: <T = DataResult["data"]>(id: string, params: Record<string, unknown>, idempotencyKey?: string) => {
      if (!params || typeof params !== "object" || Array.isArray(params)) throw new Error("Data input must be an object");
      return this.request<DataResult<T>>("POST", `/v1/data/${methodPath(id)}`, params, idempotencyKey);
    },
  };
  search(query: string, options: SearchOptions = {}, idempotencyKey?: string) {
    return this.request<Record<string, unknown>>("POST", "/v1/search", { query, ...options }, idempotencyKey);
  }
  extract(url: string, options: ExtractOptions = {}, idempotencyKey?: string) {
    return this.request<Record<string, unknown>>("POST", "/v1/extract", { url, ...options }, idempotencyKey);
  }
  contents(ids: string[], snapshotAsOf: string, options: SnapshotOptions & { text?: boolean } = {}, idempotencyKey?: string) {
    return this.request<ContentsResponse>("POST", "/v1/contents", { ...options, ids, snapshotAsOf }, idempotencyKey);
  }
  rewind(url: string, options: RewindOptions, idempotencyKey?: string) {
    return this.request<RewindResponse>("POST", "/v1/rewind", { ...options, url }, idempotencyKey);
  }
  batchExtract(urls: string[], options: Formats & { include_raw_html?: boolean } = {}, idempotencyKey?: string) {
    return this.request<JobResponse>("POST", "/v1/batch-extract", { urls, ...options }, idempotencyKey);
  }
  map(url: string, options: Formats = {}, idempotencyKey?: string) {
    return this.request<JobResponse>("POST", "/v1/map", { url, ...options }, idempotencyKey);
  }
  crawl(url: string, options: JobOptions = {}, idempotencyKey?: string) {
    return this.request<JobResponse>("POST", "/v1/crawl", { url, ...options }, idempotencyKey);
  }
  research(query: string, options: Formats & { mode?: "mini" | "pro" } = {}, idempotencyKey?: string) {
    return this.request<JobResponse>("POST", "/v1/research", { query, ...options }, idempotencyKey);
  }
  private jobPath(id: string) {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("Invalid job ID");
    return `/v1/jobs/${id}`;
  }
  job(id: string) { return this.request<JobResponse>("GET", this.jobPath(id)); }
  cancelJob(id: string) { return this.request<JobResponse & { cancelled: boolean }>("POST", `${this.jobPath(id)}/cancel`); }
  registerWebhook(id: string, url: string, secret: string) { return this.request("POST", `${this.jobPath(id)}/webhook`, { url, secret }); }
  webhookStatus(id: string) { return this.request("GET", `${this.jobPath(id)}/webhook`); }
  usage() { return this.request<Usage>("GET", "/v1/usage"); }
  jobs(filters: Record<string, string> = {}) { return this.request<{ jobs: Job[]; next_cursor: string | null }>("GET", `/v1/jobs?${new URLSearchParams(filters)}`); }
  logs(filters: Record<string, string> = {}) { return this.request("GET", `/v1/logs?${new URLSearchParams(filters)}`); }
}
