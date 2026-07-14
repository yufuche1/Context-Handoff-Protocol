import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");

function readSchema(path) {
  return JSON.parse(readFileSync(resolve(root, path), "utf8"));
}

export function createValidators() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);

  const claim = readSchema("schemas/chp-claim.schema.json");
  const rawRef = readSchema("schemas/chp-rawref.schema.json");
  const policy = readSchema("schemas/chp-policy.schema.json");
  const provenance = readSchema("schemas/chp-provenance.schema.json");
  const node = readSchema("schemas/chp-node.schema.json");
  const pkg = readSchema("schemas/chp-package.schema.json");

  for (const schema of [claim, rawRef, policy, provenance, node, pkg]) {
    ajv.addSchema(schema);
  }

  return {
    package: ajv.getSchema(pkg.$id),
    claim: ajv.getSchema(claim.$id),
    node: ajv.getSchema(node.$id),
    rawRef: ajv.getSchema(rawRef.$id),
    errors(validate) {
      return (validate.errors ?? []).map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ");
    }
  };
}
