export class ChpClient {
  constructor({ baseUrl, fetchImpl = globalThis.fetch }) {
    if (!baseUrl) throw new Error("baseUrl is required");
    if (!fetchImpl) throw new Error("fetch implementation is required");
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetch = fetchImpl;
  }

  create(contextPackage, createdBy) {
    return this.#request("POST", "/contexts", {
      package: contextPackage,
      created_by: createdBy
    });
  }

  get(contextId) {
    return this.#request("GET", `/contexts/${encodeURIComponent(contextId)}`);
  }

  append(contextId, node) {
    return this.#request("POST", `/contexts/${encodeURIComponent(contextId)}/nodes`, node);
  }

  verify(contextId) {
    return this.#request("POST", "/verify", {
      context_id: contextId
    });
  }

  replay(contextId, options = {}) {
    return this.#request("POST", `/contexts/${encodeURIComponent(contextId)}/replay`, options);
  }

  resolveRaw(request) {
    return this.#request("POST", "/raw/resolve", request);
  }

  async #request(method, path, data) {
    const response = await this.fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        "content-type": "application/chp+json;version=1.0",
        accept: "application/chp+json;version=1.0"
      },
      body: data === undefined ? undefined : JSON.stringify({ data })
    });

    const envelope = await response.json();
    if (!response.ok) {
      const error = new Error(envelope.error?.message ?? `CHP request failed with ${response.status}`);
      error.status = response.status;
      error.code = envelope.error?.code;
      error.details = envelope.error?.details ?? {};
      throw error;
    }
    return envelope.data;
  }
}
