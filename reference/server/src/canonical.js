import { createHash } from "node:crypto";

export function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;

  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
    .join(",")}}`;
}

export function sha256Tagged(tag, value) {
  return `sha256:${createHash("sha256").update(`${tag}\n${canonicalJson(value)}`).digest("hex")}`;
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
