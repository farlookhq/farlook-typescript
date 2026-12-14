# Farlook TypeScript SDK

ES module client for the Farlook REST API, for Node.js 20+.

```ts
import { Farlook } from "@farlook/sdk";

const client = new Farlook(process.env.FARLOOK_API_KEY!, process.env.FARLOOK_BASE_URL!);
console.log(await client.usage());
console.log(await client.extract("https://example.com/", { formats: ["text"] }));
```

Background operations return a job ID. Use `client.job(id)` to retrieve its
status and result. `FarlookError` exposes the HTTP status and response body.
Keep API keys in server-side environment variables.
