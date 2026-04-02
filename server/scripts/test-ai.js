import { config } from "../lib/config.js";
import {
  generateAiText,
  generateWithGemini,
  generateWithNvidia,
  testConfiguredProviders,
} from "../lib/ai.js";

function parseArgs(argv) {
  const options = {};

  for (const arg of argv) {
    if (!arg.startsWith("--")) {
      continue;
    }

    const [key, value = "true"] = arg.slice(2).split("=");
    options[key] = value;
  }

  return options;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const prompt = args.prompt || "Responda apenas com: ok";

  if (args.provider === "auto" || !args.provider) {
    const results = await testConfiguredProviders(prompt);
    console.log(JSON.stringify({ mode: "auto", results }, null, 2));
    if (results.some((result) => !result.ok)) {
      process.exitCode = 1;
    }
    return;
  }

  if (args.provider === "gemini" && !config.geminiApiKey) {
    throw new Error("GEMINI_API_KEY nao configurada");
  }

  if (args.provider === "nvidia" && !config.nvidiaApiKey) {
    throw new Error("NVIDIA_API_KEY nao configurada");
  }

  const result =
    args.provider === "gemini"
      ? await generateWithGemini({
          prompt,
          temperature: 0,
          maxTokens: 64,
          model: config.geminiModel,
        })
      : args.provider === "nvidia"
        ? await generateWithNvidia({
            prompt,
            temperature: 0,
            maxTokens: 64,
            model: config.nvidiaModel,
          })
        : await generateAiText({
            prompt,
            temperature: 0,
            maxTokens: 64,
          });

  console.log(
    JSON.stringify(
      {
        requestedProvider: args.provider,
        actualProvider: result.provider,
        fallbackFrom: result.fallbackFrom || null,
        model: result.model,
        text: result.text,
        usage: result.usage,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
