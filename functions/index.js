// Generated from functions/src/index.ts. Run npm run build; do not edit.
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var src_exports = {};
__export(src_exports, {
  assist: () => assist
});
module.exports = __toCommonJS(src_exports);
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
var import_sdk = __toESM(require("@anthropic-ai/sdk"));
var import_https = require("firebase-functions/v2/https");
var import_params = require("firebase-functions/params");
var import_app = require("firebase-admin/app");
var import_firestore = require("firebase-admin/firestore");
(0, import_app.initializeApp)();
const apiKey = (0, import_params.defineSecret)("ANTHROPIC_API_KEY");
const model = (0, import_params.defineString)("ANTHROPIC_MODEL", { default: "claude-opus-5-5" });
const effort = (0, import_params.defineString)("ANTHROPIC_EFFORT", { default: "medium" });
const prompt = (name) => (0, import_node_fs.readFileSync)((0, import_node_path.join)(__dirname, "prompts", name + ".txt"), "utf8");
const str = { type: "string" };
const strs = { type: "array", items: str };
const obj = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false
});
const status = { type: "string", enum: ["good", "warn", "todo"] };
const schemas = {
  directions: obj({
    directions: {
      type: "array",
      items: obj({
        purpose: str,
        approach: str,
        hookStyle: str,
        filmingStyle: str,
        title: str,
        angle: str,
        hook: str,
        why: str,
        outline: { type: "array", items: obj({ label: str, line: str }) }
      })
    }
  }),
  askReview: obj({
    verdict: str,
    summary: str,
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          status,
          text: str,
          detail: str,
          fix: obj({ label: str, field: str, value: str })
        },
        required: ["status", "text"],
        additionalProperties: false
      }
    }
  }),
  suggestHooks: obj({ hooks: strs, styles: strs }),
  planShots: obj({
    shots: { type: "array", items: obj({ shot: str, direction: str, reason: str }) },
    notes: strs
  }),
  draftScript: obj({ lines: strs, screens: strs }),
  draftCaption: obj({ caption: str, cover: str })
};
const record = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const efforts = ["low", "medium", "high", "xhigh", "max"];
const assist = (0, import_https.onCall)(
  { secrets: [apiKey], maxInstances: 3, timeoutSeconds: 90 },
  async (req) => {
    if (!req.auth) throw new import_https.HttpsError("unauthenticated", "Sign in first.");
    const db = (0, import_firestore.getFirestore)();
    if (!(await db.doc("workspaces/default/members/" + req.auth.uid).get()).exists)
      throw new import_https.HttpsError(
        "permission-denied",
        "Workspace membership required."
      );
    const data = req.data;
    if (!record(data) || typeof data.kind !== "string" || !schemas[data.kind] || JSON.stringify(data.input ?? null).length > 2e4)
      throw new import_https.HttpsError("invalid-argument", "Invalid suggestion request.");
    const kind = data.kind;
    const usage = db.doc(
      "workspaces/default/usage/" + (/* @__PURE__ */ new Date()).toISOString().slice(0, 7)
    );
    const cap = Number(process.env.MONTHLY_GENERATION_LIMIT || 300);
    await db.runTransaction(async (tx) => {
      const count = Number((await tx.get(usage)).data()?.requests || 0);
      if (count >= cap)
        throw new import_https.HttpsError(
          "resource-exhausted",
          "Monthly suggestion limit reached."
        );
      tx.set(usage, { requests: count + 1 }, { merge: true });
    });
    const client = new import_sdk.default({ apiKey: apiKey.value(), maxRetries: 1 });
    const level = efforts.includes(effort.value()) ? effort.value() : "medium";
    let response;
    try {
      response = await client.beta.messages.create(
        {
          model: model.value(),
          max_tokens: 8e3,
          // Thinking is always on for Opus 5.5; effort sets its depth.
          output_config: {
            effort: level,
            format: { type: "json_schema", schema: schemas[kind] }
          },
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: prompt("system") + "\n\n" + prompt(kind),
          messages: [{ role: "user", content: JSON.stringify(data.input) }]
        },
        { timeout: 8e4 }
      );
    } catch (error) {
      console.error("assist request failed", kind, error);
      throw new import_https.HttpsError("unavailable", "Suggestions are unavailable.");
    }
    if (response.stop_reason === "refusal")
      throw new import_https.HttpsError("failed-precondition", "No suggestion for this.");
    const text = response.content.map((b) => b.type === "text" ? b.text : "").join("");
    try {
      const parsed = JSON.parse(text);
      if (!record(parsed)) throw Error("Not an object");
      return parsed;
    } catch {
      throw new import_https.HttpsError("data-loss", "Could not read suggestions.");
    }
  }
);
