import { build, transform } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
async function main() {
  for (const [name, destination] of [
    ["workspace", "workspace"],
    ["library", "library"],
    ["model", "model"],
    ["assist", "assist"],
    ["workspace-sync", "workspace-sync"],
    ["cloud", "cloud"],
    ["controller", "app"],
  ]) {
    const file = `src/core/${name}.ts`;
    const result = await transform(await readFile(file, "utf8"), {
      loader: "ts",
      target: "es2022",
      sourcefile: file,
      banner: `// Generated from ${file}. Run npm run build; do not edit.`,
    });
    await writeFile(`public/${destination}.js`, result.code);
  }
  const functionsSource = "functions/src/index.ts";
  const functionsOutput = await transform(
    await readFile(functionsSource, "utf8"),
    {
      loader: "ts",
      format: "cjs",
      target: "node22",
      sourcefile: functionsSource,
      banner:
        "// Generated from functions/src/index.ts. Run npm run build; do not edit.",
    },
  );
  await writeFile("functions/index.js", functionsOutput.code);
  await build({
    entryPoints: ["src/app.tsx"],
    bundle: true,
    minify: true,
    jsx: "automatic",
    outfile: "public/ui.js",
    logLevel: "info",
  });
}
main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
