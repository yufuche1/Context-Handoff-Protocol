import { createHash } from "node:crypto";

export function canonicalJson(value) {
  if (value === null) return "null";
  if (typeof value === "number" && !Number.isFinite(value)) throw new TypeError("CHP canonical JSON only supports finite numbers.");
  if (typeof value !== "object") {
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw new TypeError("CHP canonical JSON only supports JSON values.");
    return encoded;
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;

  return `{${Object.keys(value)
    .sort()
    .map((key) => {
      if (value[key] === undefined) throw new TypeError("CHP canonical JSON only supports JSON object values.");
      return `${JSON.stringify(key)}:${canonicalJson(value[key])}`;
    })
    .join(",")}}`;
}

export function sha256Tagged(tag, value) {
  return `sha256:${createHash("sha256").update(`${tag}\n${canonicalJson(value)}`).digest("hex")}`;
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
