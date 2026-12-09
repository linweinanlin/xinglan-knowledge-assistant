-- Run once in your own Supabase SQL editor. Does not alter upstream documents.
create extension if not exists vector with schema extensions;
create table if not exists public.knowledge_documents (
  id text primary key,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  embedding extensions.vector(1536) not null
);
alter table public.knowledge_documents enable row level security;
revoke all on public.knowledge_documents from anon, authenticated;
grant select, insert, update on public.knowledge_documents to service_role;

create or replace function public.match_knowledge_documents(
  query_embedding extensions.vector(1536), match_count int default 6,
  filter jsonb default '{}'::jsonb
) returns table (id text, content text, metadata jsonb, similarity float)
language sql stable security invoker set search_path = public, extensions
as $$
  select d.id, d.content, d.metadata,
    1 - (d.embedding <=> query_embedding) as similarity
  from public.knowledge_documents d
  where d.metadata @> filter
  order by d.embedding <=> query_embedding
  limit greatest(0, least(match_count, 6));
$$;
revoke all on function public.match_knowledge_documents(extensions.vector, int, jsonb) from public, anon, authenticated;
grant execute on function public.match_knowledge_documents(extensions.vector, int, jsonb) to service_role;
