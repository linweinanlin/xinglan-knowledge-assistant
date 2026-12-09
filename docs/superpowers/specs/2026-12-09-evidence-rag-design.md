# Evidence-grounded knowledge assistant

Approved in chat on 2026-12-09. Goal: a small, honest portfolio extension of
langchain-ai/langchain-nextjs-template with conversational retrieval, verifiable
source references, a Gradio UI and reproducible interview materials.

## Approach
Keep the upstream Next.js examples as the baseline. Add a JSON knowledge API,
reuse LangChain with local persisted vectors or Supabase, and make Gradio a thin local HTTP client. The
alternative of a second Python RAG backend duplicates the retrieval pipeline;
using only the existing Next.js UI would not meet the approved Gradio requirement.

## Scope and contract
- Use fictitious product manuals, clearly identified as sample data.
- Rewrite follow-ups using recent history, retrieve, then generate structured
  claims with source IDs and verbatim evidence quotes. Verify IDs and quotes;
  allow one repair attempt, then return an explicit verification failure.
- No evidence means an explicit insufficient-evidence answer. Reference checks
  do not prove semantic entailment or guarantee factual correctness.
- Each response has a stable answer ID, its own sources and elapsed milliseconds.
- Use an isolated Supabase table and namespace; never clear upstream/user data.
- Gradio offers sample ingestion, chat, expandable sources, reset and errors.
- Credentials remain on the Node server. No GPU, fake model fallback, public
  deployment, payment, authentication system or cross-session persistence.
- INTERVIEW.md distinguishes upstream features from new work, includes a
  three-minute script, questions/answers, screenshots and measured results.
- Compare 12 fixed cases with the same corpus/model against a documented baseline;
  do not invent quality improvements when credentials are unavailable.
- Three feature commits with the exact messages in the plan.

## Dependencies
Node >=22, Python 3.11/3.12 and a chat API with JSON output. After the user
confirmed DeepSeek and no Supabase, default storage was adapted to local vectors
with CPU BGE Chinese embeddings (512 dimensions). Supabase remains optional with
a separate 1536-dimensional embedding API. Cloud chat calls incur provider usage.
Without credentials, local tests and UI configuration states remain verifiable.
