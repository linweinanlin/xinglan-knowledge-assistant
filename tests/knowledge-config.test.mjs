import assert from 'node:assert/strict';
import test from 'node:test';
import * as config from '../utils/knowledge-config.ts';

test('an upstream OpenAI key is never implicitly routed to DeepSeek or a custom provider',()=>{
  assert.equal(typeof config.resolveProviderCredentials,'function','credential resolver is missing');
  const original={OPENAI_API_KEY:'fake-openai-key'};
  assert.equal(config.resolveProviderCredentials(original).chatKey,undefined);
  assert.equal(config.resolveProviderCredentials({...original,LLM_BASE_URL:'https://custom.example/v1'}).chatKey,undefined);
  assert.equal(config.resolveProviderCredentials({...original,LLM_BASE_URL:'https://api.openai.com/v1'}).chatKey,'fake-openai-key');
  assert.equal(config.resolveProviderCredentials({...original,LLM_BASE_URL:'http://api.openai.com/v1'}).chatKey,undefined);
});
test('embedding OpenAI fallback is restricted to the official HTTPS host',()=>{
  const original={OPENAI_API_KEY:'fake-openai-key'};
  assert.equal(config.resolveProviderCredentials(original).embeddingKey,'fake-openai-key');
  for(const endpoint of ['https://embedding.example/v1','https://api.openai.com.evil/v1','http://api.openai.com/v1']) {
    assert.equal(config.resolveProviderCredentials({...original,EMBEDDING_BASE_URL:endpoint}).embeddingKey,undefined);
  }
  assert.equal(config.resolveProviderCredentials({...original,EMBEDDING_API_KEY:'explicit-provider-key',EMBEDDING_BASE_URL:'https://embedding.example/v1'}).embeddingKey,'explicit-provider-key');
});
