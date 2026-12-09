// Callable Function behind Hookline's AI suggestions. The browser always has
// built-in fallbacks (src/core/assist.ts), so any error here only means the
// user sees built-in suggestions instead of Claude's.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
initializeApp();
const apiKey = defineSecret("ANTHROPIC_API_KEY");
// Project standard: Claude Opus 5.5 at medium effort (docs/ai.md).
const model = defineString("ANTHROPIC_MODEL", { default: "claude-opus-5-5" });
const effort = defineString("ANTHROPIC_EFFORT", { default: "medium" });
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
};
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const efforts = ["low", "medium", "high", "xhigh", "max"] as const;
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
    if (
      !record(data) ||
      typeof data.kind !== "string" ||
      !schemas[data.kind] ||
      JSON.stringify(data.input ?? null).length > 20000
    )
      throw new HttpsError("invalid-argument", "Invalid suggestion request.");
    const kind = data.kind;
    const usage = db.doc(
      "workspaces/default/usage/" + new Date().toISOString().slice(0, 7),
    );
    const cap = Number(process.env.MONTHLY_GENERATION_LIMIT || 300);
    await db.runTransaction(async (tx) => {
      const count = Number((await tx.get(usage)).data()?.requests || 0);
      if (count >= cap)
        throw new HttpsError(
          "resource-exhausted",
          "Monthly suggestion limit reached.",
        );
      tx.set(usage, { requests: count + 1 }, { merge: true });
    });
    const client = new Anthropic({ apiKey: apiKey.value(), maxRetries: 1 });
    const level = (efforts as readonly string[]).includes(effort.value())
      ? (effort.value() as (typeof efforts)[number])
      : "medium";
    let response;
    try {
      response = await client.beta.messages.create(
        {
          model: model.value(),
          max_tokens: 8000,
          // Thinking is always on for Opus 5.5; effort sets its depth.
          output_config: {
            effort: level,
            format: { type: "json_schema", schema: schemas[kind] },
          },
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: prompt("system") + "\n\n" + prompt(kind),
          messages: [{ role: "user", content: JSON.stringify(data.input) }],
        },
        { timeout: 80000 },
      );
    } catch (error) {
      console.error("assist request failed", kind, error);
      throw new HttpsError("unavailable", "Suggestions are unavailable.");
    }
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
