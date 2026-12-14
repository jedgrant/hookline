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
const ALLOWED_MODELS = ["claude-opus-5-5"];
const ALLOWED_EFFORTS = ["low", "medium"];
const model = (0, import_params.defineString)("ANTHROPIC_MODEL", { default: "claude-opus-5-5" });
const effort = (0, import_params.defineString)("ANTHROPIC_EFFORT", { default: "medium" });
const MAX_TOKENS = {
  directions: 7e3,
  planShots: 5e3,
  askReview: 4e3,
  draftScript: 4e3,
  suggestHooks: 2500,
  draftCaption: 2e3,
  consult: 3e3,
  iterate: 7e3
};
const limits = {
  perMinute: Number(process.env.USER_REQUESTS_PER_MINUTE || 6),
  perDay: Number(process.env.USER_REQUESTS_PER_DAY || 60),
  monthlyRequests: Number(process.env.MONTHLY_GENERATION_LIMIT || 300),
  // Input + output tokens per workspace per month. Cache reads count at 10%.
  monthlyTokens: Number(process.env.MONTHLY_TOKEN_LIMIT || 2e6)
};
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
    ruleSuggestion: str,
    directions: {
      type: "array",
      items: obj({
        purpose: str,
        approach: str,
        hookStyle: str,
        filmingStyle: str,
        format: str,
        title: str,
        angle: str,
        hooks: { type: "array", items: obj({ style: str, text: str, cover: str }) },
        ruleBreak: str,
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
  draftCaption: obj({ caption: str, cover: str }),
  iterate: {},
  consult: obj({
    reply: str,
    ruleSuggestion: str,
    recs: {
      type: "array",
      items: obj({
        kind: { type: "string", enum: ["approach", "format", "hookStyle", "hook", "filming", "purpose", "field", "act", "open", "develop", "idea"] },
        value: str,
        label: str,
        why: str,
        field: str
      })
    }
  })
};
schemas.iterate = schemas.directions;
const record = (value) => !!value && typeof value === "object" && !Array.isArray(value);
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
    if (record(data) && data.kind === "ping") {
      let keySet = false;
      try {
        keySet = !!apiKey.value();
      } catch {
        keySet = false;
      }
      if (!keySet) throw new import_https.HttpsError("failed-precondition", "The Anthropic API key isn't set on the server.");
      return { ok: true, model: ALLOWED_MODELS.includes(model.value()) ? model.value() : ALLOWED_MODELS[0] };
    }
    if (!record(data) || typeof data.kind !== "string" || !schemas[data.kind] || JSON.stringify(data.input ?? null).length > 24e3)
      throw new import_https.HttpsError("invalid-argument", "Invalid suggestion request.");
    const kind = data.kind;
    const now = /* @__PURE__ */ new Date();
    const month = now.toISOString().slice(0, 7), day = now.toISOString().slice(0, 10), minute = now.toISOString().slice(0, 16);
    const usage = db.doc("workspaces/default/usage/" + month);
    const mine = db.doc("workspaces/default/usage/" + month + "_" + req.auth.uid);
    await db.runTransaction(async (tx) => {
      const [u, m] = [(await tx.get(usage)).data() || {}, (await tx.get(mine)).data() || {}];
      if (Number(u.requests || 0) >= limits.monthlyRequests)
        throw new import_https.HttpsError("resource-exhausted", "Monthly suggestion limit reached.");
      if (Number(u.tokens || 0) >= limits.monthlyTokens)
        throw new import_https.HttpsError("resource-exhausted", "Monthly token budget reached.");
      const dayCount = m.day === day ? Number(m.dayCount || 0) : 0;
      const minuteCount = m.minute === minute ? Number(m.minuteCount || 0) : 0;
      if (dayCount >= limits.perDay)
        throw new import_https.HttpsError("resource-exhausted", "Daily suggestion limit reached.");
      if (minuteCount >= limits.perMinute)
        throw new import_https.HttpsError("resource-exhausted", "Too many requests. Wait a minute.");
      tx.set(usage, { requests: Number(u.requests || 0) + 1 }, { merge: true });
      tx.set(mine, { day, dayCount: dayCount + 1, minute, minuteCount: minuteCount + 1 }, { merge: true });
    });
    const client = new import_sdk.default({ apiKey: apiKey.value(), maxRetries: 1 });
    const level = ALLOWED_EFFORTS.includes(effort.value()) ? effort.value() : "medium";
    const modelId = ALLOWED_MODELS.includes(model.value()) ? model.value() : ALLOWED_MODELS[0];
    if (modelId !== model.value())
      console.warn("ANTHROPIC_MODEL is not allow-listed; using", modelId);
    const input = { ...data.input };
    const library = input.library ?? input.shots;
    delete input.library;
    if (kind === "planShots") delete input.shots;
    const content = [];
    if (library)
      content.push({
        type: "text",
        text: JSON.stringify({ library }),
        cache_control: { type: "ephemeral" }
      });
    content.push({ type: "text", text: JSON.stringify(input) });
    let response;
    try {
      response = await client.beta.messages.create(
        {
          model: modelId,
          max_tokens: MAX_TOKENS[kind] || 3e3,
          // Thinking is always on for Opus 5.5; effort sets its depth.
          output_config: {
            effort: level,
            format: { type: "json_schema", schema: schemas[kind] }
          },
          system: [
            { type: "text", text: prompt("system"), cache_control: { type: "ephemeral" } },
            { type: "text", text: prompt(kind) }
          ],
          messages: [{ role: "user", content }]
        },
        { timeout: 8e4 }
      );
    } catch (error) {
      console.error("assist request failed", kind, error);
      const status2 = Number(error?.status || 0);
      const text2 = String(error?.message || "");
      if (status2 === 401 || status2 === 403)
        throw new import_https.HttpsError("failed-precondition", "The Anthropic API key was rejected. Check the ANTHROPIC_API_KEY secret.");
      if (/credit balance/i.test(text2))
        throw new import_https.HttpsError("failed-precondition", "The Anthropic account is out of credit.");
      if (status2 === 404)
        throw new import_https.HttpsError("failed-precondition", "The Claude model isn't available to this API key.");
      if (status2 === 429 || status2 === 529)
        throw new import_https.HttpsError("unavailable", "Claude is busy right now. Try again in a minute.");
      if (/timeout|timed out/i.test(text2))
        throw new import_https.HttpsError("deadline-exceeded", "Claude took too long to answer.");
      throw new import_https.HttpsError("unavailable", "Claude couldn't be reached" + (status2 ? " (error " + status2 + ")" : "") + ".");
    }
    const used = response.usage;
    const tokens = (used.input_tokens || 0) + (used.output_tokens || 0) + (used.cache_creation_input_tokens || 0) + Math.round((used.cache_read_input_tokens || 0) * 0.1);
    await usage.set(
      {
        tokens: import_firestore.FieldValue.increment(tokens),
        inputTokens: import_firestore.FieldValue.increment(used.input_tokens || 0),
        outputTokens: import_firestore.FieldValue.increment(used.output_tokens || 0),
        cacheReadTokens: import_firestore.FieldValue.increment(used.cache_read_input_tokens || 0)
      },
      { merge: true }
    );
    if (response.stop_reason === "max_tokens")
      throw new import_https.HttpsError("data-loss", "Suggestion was cut off.");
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
