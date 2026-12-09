import { join } from "node:path";
export const CPU_EMBEDDING_MODEL = "Xenova/bge-small-zh-v1.5";
let extractorPromise: Promise<import("@huggingface/transformers").FeatureExtractionPipeline> | undefined;

export async function embedLocally(texts: string[]): Promise<number[][]> {
  if (!texts.length || texts.some((text) => typeof text !== "string" || !text.trim())) throw new Error("Embedding text cannot be blank");
  if (!extractorPromise) {
    extractorPromise = import("@huggingface/transformers").then(async ({ pipeline, env }) => {
      env.cacheDir = join(process.cwd(), "work", "models");
      env.allowLocalModels = false;
      // Narrow the overloaded task factory to avoid an enormous generic union in TS.
      const createExtractor = pipeline as (task: "feature-extraction", model: string, options: { device: "cpu"; dtype: "q8" }) => Promise<import("@huggingface/transformers").FeatureExtractionPipeline>;
      return createExtractor("feature-extraction", CPU_EMBEDDING_MODEL, { device: "cpu", dtype: "q8" });
    });
    extractorPromise.catch(() => { extractorPromise = undefined; });
  }
  const extractor = await extractorPromise;
  const result = await extractor(texts, { pooling: "cls", normalize: true });
  return result.tolist() as number[][];
}
