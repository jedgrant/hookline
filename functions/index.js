// Generated from functions/src/index.ts. Run npm run build; do not edit.
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var src_exports = {};
__export(src_exports, {
  generateConcepts: () => generateConcepts
});
module.exports = __toCommonJS(src_exports);
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
var import_https = require("firebase-functions/v2/https");
var import_params = require("firebase-functions/params");
var import_app = require("firebase-admin/app");
var import_firestore = require("firebase-admin/firestore");
(0, import_app.initializeApp)();
const secret = (0, import_params.defineSecret)("ANTHROPIC_API_KEY");
const model = (0, import_params.defineString)("ANTHROPIC_MODEL");
const prompt = (0, import_node_fs.readFileSync)((0, import_node_path.join)(__dirname, "prompts/concepts-v1.txt"), "utf8");
const fields = ["title", "angle", "domain", "approach"];
const properties = Object.fromEntries(
  fields.map((k) => [k, { type: "string" }])
);
properties.hooks = {
  type: "array",
  items: { type: "string" },
  minItems: 3,
  maxItems: 3
};
const schema = {
  type: "object",
  properties: {
    concepts: {
      type: "array",
      items: { type: "object", properties, required: [...fields, "hooks"] }
    }
  },
  required: ["concepts"]
};
const record = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const strings = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");
function requestInput(value) {
  return record(value) && JSON.stringify(value).length <= 16e3 && typeof value.count === "number" && Number.isInteger(value.count) && value.count >= 1 && value.count <= 8 && strings(value.domains) && strings(value.approaches) && strings(value.excluded);
}
function validConcept(value, input) {
  if (!record(value) || !fields.every((key) => typeof value[key] === "string" && value[key].trim()))
    return false;
  return input.domains.includes(String(value.domain)) && input.approaches.includes(String(value.approach)) && !input.excluded.includes(String(value.title)) && strings(value.hooks) && value.hooks.length === 3 && value.hooks.every((h) => h.trim());
}
function conceptsFromResponse(value) {
  if (!record(value) || !Array.isArray(value.content)) return void 0;
  const block = value.content.find(
    (b) => record(b) && b.type === "tool_use" && b.name === "return_concepts"
  );
  return record(block) && record(block.input) ? block.input.concepts : void 0;
}
const generateConcepts = (0, import_https.onCall)(
  { secrets: [secret], maxInstances: 2, timeoutSeconds: 60 },
  async (req) => {
    if (!req.auth) throw new import_https.HttpsError("unauthenticated", "Sign in first.");
    const db = (0, import_firestore.getFirestore)();
    if (!(await db.doc("workspaces/default/members/" + req.auth.uid).get()).exists)
      throw new import_https.HttpsError(
        "permission-denied",
        "Workspace membership required."
      );
    const input = req.data;
    if (!requestInput(input))
      throw new import_https.HttpsError("invalid-argument", "Invalid concept request.");
    const usage = db.doc(
      "workspaces/default/usage/" + (/* @__PURE__ */ new Date()).toISOString().slice(0, 7)
    );
    const cap = Number(process.env.MONTHLY_GENERATION_LIMIT || 100);
    await db.runTransaction(async (tx) => {
      const count = Number((await tx.get(usage)).data()?.requests || 0);
      if (count >= cap)
        throw new import_https.HttpsError(
          "resource-exhausted",
          "Monthly generation limit reached."
        );
      tx.set(usage, { requests: count + 1 }, { merge: true });
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: AbortSignal.timeout(24e3),
        headers: {
          "content-type": "application/json",
          "x-api-key": secret.value(),
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: model.value(),
          max_tokens: 3e3,
          system: prompt,
          messages: [{ role: "user", content: JSON.stringify(input) }],
          tools: [
            {
              name: "return_concepts",
              description: "Structured concept candidates",
              input_schema: schema
            }
          ],
          tool_choice: { type: "tool", name: "return_concepts" }
        })
      });
      if (!response.ok)
        throw new import_https.HttpsError("unavailable", "Generation unavailable.");
      const list = conceptsFromResponse(await response.json());
      if (Array.isArray(list) && list.length === input.count && list.every((c) => validConcept(c, input)) && new Set(list.map((c) => c.title)).size === list.length)
        return { concepts: list };
    }
    throw new import_https.HttpsError(
      "data-loss",
      "Could not validate suggestions. Try again."
    );
  }
);
