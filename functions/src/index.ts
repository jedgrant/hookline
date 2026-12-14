// Callable Function behind Hookline's AI suggestions. The browser always has
// built-in fallbacks (src/core/assist.ts), so any error here only means the
// user sees built-in suggestions instead of Claude's.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
initializeApp();
const apiKey = defineSecret("ANTHROPIC_API_KEY");
// Project standard: Claude Opus 5.5 at medium effort (docs/ai.md, AGENTS.md).
// Cost safeguard: only allow-listed models run. Never Fable or newer, costlier models.
const ALLOWED_MODELS = ["claude-opus-5-5"];
const ALLOWED_EFFORTS = ["low", "medium"] as const;
const model = defineString("ANTHROPIC_MODEL", { default: "claude-opus-5-5" });
const effort = defineString("ANTHROPIC_EFFORT", { default: "medium" });
// Output ceilings per request kind (thinking counts toward these).
const MAX_TOKENS: Record<string, number> = {
  directions: 7000,
  planShots: 5000,
  askReview: 4000,
  draftScript: 4000,
  suggestHooks: 2500,
  draftCaption: 2000,
  consult: 3000,
  iterate: 7000,
};
const limits = {
  perMinute: Number(process.env.USER_REQUESTS_PER_MINUTE || 6),
  perDay: Number(process.env.USER_REQUESTS_PER_DAY || 60),
  monthlyRequests: Number(process.env.MONTHLY_GENERATION_LIMIT || 300),
  // Input + output tokens per workspace per month. Cache reads count at 10%.
  monthlyTokens: Number(process.env.MONTHLY_TOKEN_LIMIT || 2000000),
};
const prompt = (name: string) =>
  readFileSync(join(__dirname, "prompts", name + ".txt"), "utf8");
const str = { type: "string" };
const strs = { type: "array", items: str };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const status = { type: "string", enum: ["good", "warn", "todo"] };
const schemas: Record<string, Record<string, unknown>> = {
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
        outline: { type: "array", items: obj({ label: str, line: str }) },
      }),
    },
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
          fix: obj({ label: str, field: str, value: str }),
        },
        required: ["status", "text"],
        additionalProperties: false,
      },
    },
  }),
  suggestHooks: obj({ hooks: strs, styles: strs }),
  planShots: obj({
    shots: { type: "array", items: obj({ shot: str, direction: str, reason: str }) },
    notes: strs,
  }),
  draftScript: obj({ lines: strs, screens: strs }),
  draftCaption: obj({ caption: str, cover: str }),
  iterate: {} as Record<string, unknown>,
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
        field: str,
      }),
    },
  }),
};
// Variations of one concept use the same shape as directions.
schemas.iterate = schemas.directions;
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
export const assist = onCall<unknown>(
  { secrets: [apiKey], maxInstances: 3, timeoutSeconds: 90 },
  async (req) => {
    if (!req.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    const db = getFirestore();
    if (
      !(await db.doc("workspaces/default/members/" + req.auth.uid).get()).exists
    )
      throw new HttpsError(
        "permission-denied",
        "Workspace membership required.",
      );
    const data = req.data;
    // Connection check: confirms sign-in, membership and that a key is configured.
    // Costs nothing: no Anthropic call, no usage counted.
    if (record(data) && data.kind === "ping") {
      let keySet = false;
      try {
        keySet = !!apiKey.value();
      } catch {
        keySet = false;
      }
      if (!keySet) throw new HttpsError("failed-precondition", "The Anthropic API key isn't set on the server.");
      return { ok: true, model: ALLOWED_MODELS.includes(model.value()) ? model.value() : ALLOWED_MODELS[0] };
    }
    if (
      !record(data) ||
      typeof data.kind !== "string" ||
      !schemas[data.kind] ||
      JSON.stringify(data.input ?? null).length > 24000
    )
      throw new HttpsError("invalid-argument", "Invalid suggestion request.");
    const kind = data.kind;
    const now = new Date();
    const month = now.toISOString().slice(0, 7),
      day = now.toISOString().slice(0, 10),
      minute = now.toISOString().slice(0, 16);
    const usage = db.doc("workspaces/default/usage/" + month);
    const mine = db.doc("workspaces/default/usage/" + month + "_" + req.auth.uid);
    // Check every limit before spending anything.
    await db.runTransaction(async (tx) => {
      const [u, m] = [(await tx.get(usage)).data() || {}, (await tx.get(mine)).data() || {}];
      if (Number(u.requests || 0) >= limits.monthlyRequests)
        throw new HttpsError("resource-exhausted", "Monthly suggestion limit reached.");
      if (Number(u.tokens || 0) >= limits.monthlyTokens)
        throw new HttpsError("resource-exhausted", "Monthly token budget reached.");
      const dayCount = m.day === day ? Number(m.dayCount || 0) : 0;
      const minuteCount = m.minute === minute ? Number(m.minuteCount || 0) : 0;
      if (dayCount >= limits.perDay)
        throw new HttpsError("resource-exhausted", "Daily suggestion limit reached.");
      if (minuteCount >= limits.perMinute)
        throw new HttpsError("resource-exhausted", "Too many requests. Wait a minute.");
      tx.set(usage, { requests: Number(u.requests || 0) + 1 }, { merge: true });
      tx.set(mine, { day, dayCount: dayCount + 1, minute, minuteCount: minuteCount + 1 }, { merge: true });
    });
    const client = new Anthropic({ apiKey: apiKey.value(), maxRetries: 1 });
    const level = (ALLOWED_EFFORTS as readonly string[]).includes(effort.value())
      ? (effort.value() as (typeof ALLOWED_EFFORTS)[number])
      : "medium";
    const modelId = ALLOWED_MODELS.includes(model.value()) ? model.value() : ALLOWED_MODELS[0];
    if (modelId !== model.value())
      console.warn("ANTHROPIC_MODEL is not allow-listed; using", modelId);
    // The library rarely changes, so it goes first in its own cached block.
    const input = { ...(data.input as Record<string, unknown>) };
    const library = input.library ?? input.shots;
    delete input.library;
    if (kind === "planShots") delete input.shots;
    const content: Anthropic.Beta.BetaTextBlockParam[] = [];
    if (library)
      content.push({
        type: "text",
        text: JSON.stringify({ library }),
        cache_control: { type: "ephemeral" },
      });
    content.push({ type: "text", text: JSON.stringify(input) });
    let response;
    try {
      response = await client.beta.messages.create(
        {
          model: modelId,
          max_tokens: MAX_TOKENS[kind] || 3000,
          // Thinking is always on for Opus 5.5; effort sets its depth.
          output_config: {
            effort: level,
            format: { type: "json_schema", schema: schemas[kind] },
          },
          system: [
            { type: "text", text: prompt("system"), cache_control: { type: "ephemeral" } },
            { type: "text", text: prompt(kind) },
          ],
          messages: [{ role: "user", content }],
        },
        { timeout: 80000 },
      );
    } catch (error) {
      console.error("assist request failed", kind, error);
      // Say what went wrong in plain words. Never include the key or the request.
      const status = Number((error as { status?: number })?.status || 0);
      const text = String((error as { message?: string })?.message || "");
      if (status === 401 || status === 403)
        throw new HttpsError("failed-precondition", "The Anthropic API key was rejected. Check the ANTHROPIC_API_KEY secret.");
      if (/credit balance/i.test(text))
        throw new HttpsError("failed-precondition", "The Anthropic account is out of credit.");
      if (status === 404)
        throw new HttpsError("failed-precondition", "The Claude model isn't available to this API key.");
      if (status === 429 || status === 529)
        throw new HttpsError("unavailable", "Claude is busy right now. Try again in a minute.");
      if (/timeout|timed out/i.test(text))
        throw new HttpsError("deadline-exceeded", "Claude took too long to answer.");
      throw new HttpsError("unavailable", "Claude couldn't be reached" + (status ? " (error " + status + ")" : "") + ".");
    }
    const used = response.usage;
    const tokens =
      (used.input_tokens || 0) +
      (used.output_tokens || 0) +
      (used.cache_creation_input_tokens || 0) +
      Math.round((used.cache_read_input_tokens || 0) * 0.1);
    await usage.set(
      {
        tokens: FieldValue.increment(tokens),
        inputTokens: FieldValue.increment(used.input_tokens || 0),
        outputTokens: FieldValue.increment(used.output_tokens || 0),
        cacheReadTokens: FieldValue.increment(used.cache_read_input_tokens || 0),
      },
      { merge: true },
    );
    if (response.stop_reason === "max_tokens")
      throw new HttpsError("data-loss", "Suggestion was cut off.");
    // No server-side model fallback: a declined request falls back to the built-in
    // suggestions in the browser instead of running on another model.
    if (response.stop_reason === "refusal")
      throw new HttpsError("failed-precondition", "No suggestion for this.");
    const text = response.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("");
    try {
      const parsed: unknown = JSON.parse(text);
      if (!record(parsed)) throw Error("Not an object");
      return parsed;
    } catch {
      throw new HttpsError("data-loss", "Could not read suggestions.");
    }
  },
);
