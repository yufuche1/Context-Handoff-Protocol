import { createServer } from "node:http";
import { ChpError, createCore } from "./core.js";
import { createValidators } from "./schemas.js";
import { Store } from "./store.js";

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/chp+json;version=1.0",
    "content-length": Buffer.byteLength(payload)
  });
  res.end(payload);
}

function ok(res, data, status = 200) {
  send(res, status, { data, meta: {} });
}

function fail(res, error) {
  const status = error.status ?? 500;
  send(res, status, {
    error: {
      code: error.code ?? "chp.internal_error",
      message: error.message,
      details: error.details ?? {}
    },
    meta: {}
  });
}

async function readJson(req) {
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    return body ? JSON.parse(body) : {};
  } catch {
    throw new ChpError(400, "chp.invalid_request", "Request body must be valid JSON.");
  }
}

function requestData(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.hasOwn(body, "data") || !body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
    throw new ChpError(400, "chp.invalid_request", "Request envelope must include object data.");
  }
  return body.data;
}

export function createApp({ dataPath = "chp-store.json" } = {}) {
  const core = createCore(new Store(dataPath), createValidators());

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const method = req.method;

      if (method === "GET" && url.pathname === "/health") {
        ok(res, { status: "ok" });
        return;
      }

      const contextMatch = url.pathname.match(/^\/contexts\/([^/]+)$/);
      const nodesMatch = url.pathname.match(/^\/contexts\/([^/]+)\/nodes$/);
      const headsMatch = url.pathname.match(/^\/contexts\/([^/]+)\/heads$/);
      const replayMatch = url.pathname.match(/^\/contexts\/([^/]+)\/replay$/);

      if (method === "POST" && url.pathname === "/contexts") {
        const data = requestData(await readJson(req));
        ok(res, core.createContext(data.package, data.created_by), 201);
        return;
      }

      if (method === "GET" && contextMatch) {
        const contextId = decodeURIComponent(contextMatch[1]);
        ok(res, { context: core.getContext(contextId), head: core.getContext(contextId).heads.at(-1) });
        return;
      }

      if (method === "POST" && nodesMatch) {
        const data = requestData(await readJson(req));
        ok(res, core.appendNode(decodeURIComponent(nodesMatch[1]), data), 201);
        return;
      }

      if (method === "GET" && headsMatch) {
        ok(res, { heads: core.heads(decodeURIComponent(headsMatch[1])) });
        return;
      }

      if (method === "POST" && url.pathname === "/verify") {
        const data = requestData(await readJson(req));
        ok(res, core.verifyContext(data.context_id));
        return;
      }

      if (method === "POST" && replayMatch) {
        requestData(await readJson(req));
        const contextId = decodeURIComponent(replayMatch[1]);
        const replayed = core.replay(contextId);
        ok(res, { ...replayed, verification: core.verifyContext(contextId) });
        return;
      }

      if (method === "POST" && url.pathname === "/raw/resolve") {
        const data = requestData(await readJson(req));
        ok(res, core.resolveRaw(data));
        return;
      }

      throw new ChpError(404, "chp.not_found", "Endpoint not found.");
    } catch (error) {
      fail(res, error);
    }
  });
}
