type Environment = Record<string, string | undefined>;
function isOfficialOpenAI(baseURL: string): boolean {
  try {
    const url = new URL(baseURL);
    return url.protocol === "https:" && url.hostname === "api.openai.com" && !url.port && !url.username && !url.password;
  } catch { return false; }
}
/** An implicit provider-specific key must never cross a provider boundary. */
export function resolveProviderCredentials(env: Environment) {
  const chatBaseURL = env.LLM_BASE_URL || "https://api.deepseek.com";
  const embeddingBaseURL = env.EMBEDDING_BASE_URL || "https://api.openai.com/v1";
  return {
    chatBaseURL,
    chatKey: env.LLM_API_KEY || (isOfficialOpenAI(chatBaseURL) ? env.OPENAI_API_KEY : undefined),
    embeddingBaseURL,
    embeddingKey: env.EMBEDDING_API_KEY || (isOfficialOpenAI(embeddingBaseURL) ? env.OPENAI_API_KEY : undefined),
  };
}
