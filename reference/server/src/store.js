import { existsSync, readFileSync, writeFileSync } from "node:fs";

export class Store {
  constructor(dataPath = null) {
    this.dataPath = dataPath;
    this.data = dataPath && existsSync(dataPath)
      ? JSON.parse(readFileSync(dataPath, "utf8"))
      : { contexts: {} };
  }

  save() {
    if (this.dataPath) {
      writeFileSync(this.dataPath, JSON.stringify(this.data, null, 2));
    }
  }

  getContext(contextId) {
    return this.data.contexts[contextId] ?? null;
  }

  putContext(contextId, record) {
    this.data.contexts[contextId] = record;
    this.save();
  }
}
