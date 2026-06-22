import { Hono } from "https://deno.land/x/hono@v3.4.1/mod.ts";
import { HTTPException } from "https://deno.land/x/hono@v3.12.10/http-exception.ts";

const app = new Hono();

// In-memory storage for free tier (no KV required)
const store = new Map<string, any>();

// Helper function to get key string
function getKeyString(keyArray: string[]): string {
  return keyArray.join('/');
}

// Set a record by key
app.post("/kv/set/:key{.*}", async (c) => {
  checkToken(c);
  const key = c.req.param("key");
  const body = await c.req.json();
  const keyStr = getKeyString(key.split('/'));
  store.set(keyStr, body);
  return c.json({ ok: true, versionstamp: Date.now().toString() });
});

// Get a record by key
app.get("/kv/get/:key{.*}", async (c) => {
  checkToken(c);
  const key = c.req.param("key");
  const keyStr = getKeyString(key.split('/'));
  const value = store.get(keyStr);
  return c.json({ key: key.split('/'), value: value, versionstamp: null });
});

// List records with a key prefix
app.get("/kv/list/:key{.*}", async (c) => {
  checkToken(c);
  const key = c.req.param("key");
  const prefix = key;
  const records = [];
  for (const [k, v] of store.entries()) {
    if (k.startsWith(prefix)) {
      records.push({ key: k.split('/'), value: v, versionstamp: null });
    }
  }
  return c.json({ records: records, cursor: "" });
});

// Delete a record
app.delete("/kv/delete/:key{.*}", async (c) => {
  checkToken(c);
  const key = c.req.param("key");
  const keyStr = getKeyString(key.split('/'));
  store.delete(keyStr);
  return c.json({ ok: true });
});

// Delete a prefix
app.delete("/kv/delete_prefix/:key{.*}", async (c) => {
  checkToken(c);
  const prefix = c.req.param("key");
  const keysToDelete = [];
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) {
      keysToDelete.push(k);
    }
  }
  for (const k of keysToDelete) {
    store.delete(k);
  }
  return c.json({ keys: keysToDelete });
});

// Full database reset
app.delete("/kv/full_reset_42", async (c) => {
  checkToken(c);
  const keys = Array.from(store.keys());
  store.clear();
  return c.json({ keys: keys });
});

// Dump endpoint
app.all('/dump/*', async (c) => {
  return c.json({
    method: c.req.method,
    url: c.req.url,
    path: c.req.path,
    headers: Object.fromEntries(c.req.raw.headers.entries()),
    query: c.req.query(),
    body: null
  }, 200);
});

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.text(err.message, err.status);
  }
  return c.text('Internal Server Error', 500);
});

// Token set for autograder
function checkToken(c) {
  const token = c.req.query("token");
  if (token == '2609_15e4c3:9ca6a5') return true;
  throw new HTTPException(401, { message: 'Missing or invalid token' });
}

Deno.serve(app.fetch);