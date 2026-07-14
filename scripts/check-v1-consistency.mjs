import { readdirSync, readFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const requiredFiles = [
  "SPEC.md",
  "GOVERNANCE.md",
  "SECURITY.md",
  "THREAT_MODEL.md",
  "docs/audit-events.md",
  "docs/authorization.md",
  "docs/extensions.md",
  "docs/security.md",
  "docs/profiles.md",
  "docs/implementer-guide.md",
  "docs/producer-guide.md",
  "docs/consumer-guide.md",
  "docs/release-checklist.md",
  "schemas/chp-v1-schema-set.json",
  "conformance/fixtures/manifest.json",
  "conformance/core-must-matrix.md"
];

for (const file of requiredFiles) {
  readFileSync(file, "utf8");
}

const forbiddenPhrases = [
  "CHP v0.1 is a draft protocol",
  "intentionally small for v0.1",
  "CHP v0.1 specifies"
];

for (const file of requiredFiles) {
  const text = readFileSync(file, "utf8");
  for (const phrase of forbiddenPhrases) {
    if (text.includes(phrase)) {
      throw new Error(`${file} contains stale phrase: ${phrase}`);
    }
  }
}

const normativeFiles = [
  "GOVERNANCE.md",
  "THREAT_MODEL.md",
  "docs/audit-events.md",
  "docs/authorization.md",
  "docs/extensions.md",
  "docs/history.md",
  "docs/object-model.md",
  "docs/operations.md",
  "docs/profiles.md",
  "docs/replay.md",
  "docs/security.md",
  "docs/trust-registry.md"
];

const lowercaseMust = /(^|[^A-Za-z0-9_-])must(?:\s+not)?([^A-Za-z0-9_-]|$)/;
for (const file of normativeFiles) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (lowercaseMust.test(line)) {
      throw new Error(`${file}:${index + 1} contains lowercase normative must/must not`);
    }
  }
}

function listJsonFiles(dir = ".") {
  const files = [];
  for (const entry of readdirSync(dir)) {
    if (entry === ".git" || entry === "node_modules") continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...listJsonFiles(path));
    } else if (path.endsWith(".json")) {
      files.push(path.replaceAll("\\", "/").replace(/^\.\//, ""));
    }
  }
  return files;
}

function trackedJsonFiles() {
  try {
    return execFileSync("git", ["ls-files", "*.json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
      .trim()
      .split(/\r?\n/)
      .filter(Boolean);
  } catch {
    return listJsonFiles();
  }
}

const jsonFiles = trackedJsonFiles();

for (const file of jsonFiles) {
  JSON.parse(readFileSync(file, "utf8"));
}

console.log(`checked ${requiredFiles.length} required files and ${jsonFiles.length} JSON files`);
