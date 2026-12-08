import { readFileSync } from "node:fs";
import { join } from "node:path";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
initializeApp();
const secret = defineSecret("ANTHROPIC_API_KEY");
const model = defineString("ANTHROPIC_MODEL");
const prompt = readFileSync(join(__dirname, "prompts/concepts-v1.txt"), "utf8");
const fields = ["title", "angle", "domain", "approach"] as const;
const properties: Record<string, unknown> = Object.fromEntries(
  fields.map((k) => [k, { type: "string" }]),
);
properties.hooks = {
  type: "array",
  items: { type: "string" },
  minItems: 3,
  maxItems: 3,
};
const schema = {
  type: "object",
  properties: {
    concepts: {
      type: "array",
      items: { type: "object", properties, required: [...fields, "hooks"] },
    },
  },
  required: ["concepts"],
};
interface ConceptRequest {
  count: number;
  domains: string[];
  approaches: string[];
  excluded: string[];
}
interface Concept {
  title: string;
  angle: string;
  domain: string;
  approach: string;
  hooks: string[];
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");
function requestInput(value: unknown): value is ConceptRequest {
  return (
    record(value) &&
    JSON.stringify(value).length <= 16000 &&
    typeof value.count === "number" &&
    Number.isInteger(value.count) &&
    value.count >= 1 &&
    value.count <= 8 &&
    strings(value.domains) &&
    strings(value.approaches) &&
    strings(value.excluded)
  );
}
function validConcept(value: unknown, input: ConceptRequest): value is Concept {
  if (
    !record(value) ||
    !fields.every((key) => typeof value[key] === "string" && value[key].trim())
  )
    return false;
  return (
    input.domains.includes(String(value.domain)) &&
    input.approaches.includes(String(value.approach)) &&
    !input.excluded.includes(String(value.title)) &&
    strings(value.hooks) &&
    value.hooks.length === 3 &&
    value.hooks.every((h) => h.trim())
  );
}
function conceptsFromResponse(value: unknown): unknown {
  if (!record(value) || !Array.isArray(value.content)) return undefined;
  const block: unknown = value.content.find(
    (b: unknown) =>
      record(b) && b.type === "tool_use" && b.name === "return_concepts",
  );
  return record(block) && record(block.input)
    ? block.input.concepts
    : undefined;
}
export const generateConcepts = onCall<unknown>(
  { secrets: [secret], maxInstances: 2, timeoutSeconds: 60 },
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
    const input = req.data;
    if (!requestInput(input))
      throw new HttpsError("invalid-argument", "Invalid concept request.");
    const usage = db.doc(
      "workspaces/default/usage/" + new Date().toISOString().slice(0, 7),
    );
    const cap = Number(process.env.MONTHLY_GENERATION_LIMIT || 100);
    await db.runTransaction(async (tx) => {
      const count = Number((await tx.get(usage)).data()?.requests || 0);
      if (count >= cap)
        throw new HttpsError(
          "resource-exhausted",
          "Monthly generation limit reached.",
        );
      tx.set(usage, { requests: count + 1 }, { merge: true });
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: AbortSignal.timeout(24000),
        headers: {
          "content-type": "application/json",
          "x-api-key": secret.value(),
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: model.value(),
          max_tokens: 3000,
          system: prompt,
          messages: [{ role: "user", content: JSON.stringify(input) }],
          tools: [
            {
              name: "return_concepts",
              description: "Structured concept candidates",
              input_schema: schema,
            },
          ],
          tool_choice: { type: "tool", name: "return_concepts" },
        }),
      });
      if (!response.ok)
        throw new HttpsError("unavailable", "Generation unavailable.");
      const list = conceptsFromResponse(await response.json());
      if (
        Array.isArray(list) &&
        list.length === input.count &&
        list.every((c) => validConcept(c, input)) &&
        new Set(list.map((c) => c.title)).size === list.length
      )
        return { concepts: list };
    }
    throw new HttpsError(
      "data-loss",
      "Could not validate suggestions. Try again.",
    );
  },
);
