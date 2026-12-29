import { test } from "node:test";
import assert from "node:assert/strict";
import { Farlook } from "../dist/index.js";

test("Data discovery, variable fields and cursors", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ data: [] }));
  const { data } = new Farlook("fixture", "https://farlook.invalid");
  await data.categories();
  await data.platforms({ category: "demo" });
  await data.platform("store");
  await data.methods({ q: "a&b", cursor: "25" });
  await data.method("store.item");
  await data.call("store.item", { sku: "001", cursor: "a+b=" }, "demo");
  await data.call("twitter.search", {});
  assert.deepEqual(fetch.mock.calls.map(c => c.arguments[0].split("/v1/data/")[1]), [
    "categories", "platforms?category=demo", "platforms/store", "methods?q=a%26b&cursor=25",
    "methods/store/item", "store/item", "twitter/search",
  ]);
  const init = fetch.mock.calls[5].arguments[1];
  assert.equal(init.headers["Idempotency-Key"], "demo");
  assert.deepEqual(JSON.parse(init.body), { sku: "001", cursor: "a+b=" });
  assert.equal(fetch.mock.calls[6].arguments[1].body, "{}");
  assert.throws(() => data.call("store../usage", {}));
  assert.throws(() => data.call("store.item", []));
  assert.equal(fetch.mock.calls.length, 7);
});
