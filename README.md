![Farlook](https://raw.githubusercontent.com/farlookhq/farlook-typescript/main/banner.png)

# Farlook for TypeScript

Search the web, turn pages into Markdown, and build reports with source links from TypeScript.

**Node.js 20+** · [API reference](https://farlook.dev/docs/search) · [Client methods](src/index.ts) · [Releases](https://github.com/farlookhq/farlook-typescript/releases) · [Other SDKs](https://farlook.dev/docs/sdks)

## Connect your workspace

Create a [workspace key](https://farlook.dev/dashboard/keys) with the `usage` scope.
The first example reads your remaining credits without spending any.

```bash
export FARLOOK_BASE_URL="https://farlook.dev"
export FARLOOK_API_KEY="your-workspace-key"
```

Keep the key on your server. The client adds `/v1` to the base URL.

## Install

```bash
npm install https://github.com/farlookhq/farlook-typescript/releases/download/v0.1.0/farlook-sdk-0.1.0.tgz
```

## Read your balance

```typescript
import { Farlook } from "@farlook/sdk";

const client = new Farlook(process.env.FARLOOK_API_KEY!, process.env.FARLOOK_BASE_URL!);
const { credits, plan } = await client.usage();
console.log(`${plan}: ${credits} credits remaining`);
```

## Find documentation

With the `search` scope, request three matches. This costs **2 credits**.

```typescript
const result = await client.search("PostgreSQL JSONB indexing", { max_results: 3 });
console.log(result.results);
```

Catch `FarlookError` to inspect the HTTP `status` and response `body`.

## What you can build

| Task | TypeScript methods | Returns |
| :--- | :--- | :--- |
| [Find relevant pages](https://farlook.dev/docs/search) | `search` | Ranked results and excerpts |
| [Read one page](https://farlook.dev/docs/extract) | `extract` | Markdown, text, HTML or structured JSON |
| [Discover URLs](https://farlook.dev/docs/map) | `map` | Background job |
| [Read multiple pages](https://farlook.dev/docs/crawl) | `crawl` · `batchExtract` | Background job |
| [Write a sourced report](https://farlook.dev/docs/research) | `research` | Background job |
| [Manage jobs](https://farlook.dev/docs/async-jobs) | `jobs` · `job` · `cancelJob` | Status, results or cancellation |
| [Track delivery](https://farlook.dev/docs/register-webhook) | `registerWebhook` · `webhookStatus` | Webhook delivery status |
| [Check usage](https://farlook.dev/docs/usage) | `usage` · `logs` | Balance and request history |

## Working with jobs

Save `job.id` from the submission. Poll `job` with that ID and a delay between requests,
or register a webhook. Read `job.result` on `succeeded`. Stop polling on `failed` or `cancelled`.
The key needs the `jobs` scope to read a job.

## Troubleshooting

| HTTP | What to check |
| --- | --- |
| `401` / `403` | Verify the key is active and has the [required scope](https://farlook.dev/docs/authentication). |
| `402` | Check the workspace balance and [credit costs](https://farlook.dev/docs/credits). |
| `429` | Wait for `Retry-After` before retrying. |

For retries of the same submission, reuse its `Idempotency-Key` and keep the payload identical.
Use a fresh key for a new submission. [Error reference](https://farlook.dev/docs/errors)
