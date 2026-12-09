# Evidence-grounded RAG Implementation Plan

> **For agentic workers:** Use executing-plans to implement this plan task-by-task.

**Goal:** Deliver evidence-grounded product Q&A, Gradio and truthful interview materials.
**Architecture:** Next.js owns retrieval/generation. A pure TypeScript pipeline
accepts model/retriever dependencies; a runtime adapter connects LangChain and
Supabase. Gradio consumes bounded JSON responses without storing credentials.
**Tech Stack:** TypeScript, LangChain, Next.js, Supabase pgvector, Python, Gradio.
**Spec:** ../specs/2026-12-09-evidence-rag-design.md

## Global Constraints
No GPU, fake model fallback, public deployment, payments or user-data deletion.
Reference checks do not guarantee factual correctness. Three separate feat commits.

## Review Focus
Untrusted quotes and model output; history/source misassociation; provider failure
and missing configuration; repeated sample imports; fair baseline interpretation.

### Task 1: Evidence API
Files: utils/evidence-rag.ts, utils/knowledge-runtime.ts, app/api/knowledge/*,
data/sample-documents.json, supabase/knowledge.sql, tests/evidence-rag.test.mjs.
Interface: askKnowledge({question,history}, deps) -> {id,status,answer,claims,
sources,standaloneQuestion,elapsedMs}; source {id,documentId,title,section,text}.
- [ ] Test empty input, history rewrite, cited source/quote validation, retry cap,
  no evidence, insufficient model judgment, and upstream error propagation.
- [ ] Run tests RED, implement, run GREEN plus upstream tests/types/build.
- [ ] Add idempotent sample ingestion and configuration/status errors.
- [ ] Commit: feat: add evidence-grounded conversational rag

### Task 2: Gradio client
Files: gradio_app/client.py, gradio_app/app.py, gradio_app/requirements.txt,
gradio_app/test_client.py, scripts/start-demo.ps1, start-demo.cmd.
Consumes Task 1 JSON; keeps history and sources tied to each answer.
- [ ] Test HTTP payloads, response rendering/escaping, timeout/error handling,
  history retention/reset and sample loading RED then GREEN.
- [ ] Launch both services, inspect browser UI and record actual states.
- [ ] Commit: feat: add gradio knowledge assistant interface

### Task 3: Interview and evaluation
Files: docs/INTERVIEW.md, docs/SETUP.md, docs/VALIDATION.md,
evaluation/cases.json, scripts/evaluate.mjs, docs/screenshots/*.
- [ ] Test evaluation summaries and baseline/enhanced case transport.
- [ ] Run 12 real cases when configured; otherwise report blocked cloud checks
  separately from deterministic tests and provide a runnable evaluation command.
- [ ] Capture actual screenshots; do not label a stub as real inference.
- [ ] Verify all tests/types/lint/build and review whole branch.
- [ ] Commit: feat: add interview guide and reproducible evaluation
