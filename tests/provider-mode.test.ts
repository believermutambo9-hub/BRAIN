import test from 'node:test';
import assert from 'node:assert/strict';
import { HybridLLMProvider } from '../src/brain/llm/localProvider.ts';
import { GeminiProvider } from '../src/brain/llm/geminiProvider.ts';

test('production text and structured inference fail closed without Gemini credentials', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const provider = new HybridLLMProvider({
      defaultModel: 'gemini-4-hydrogen',
      requireLiveModel: true,
    });

    await assert.rejects(
      provider.generateText('Reply with exactly READY.'),
      /requires GEMINI_API_KEY for production language inference/
    );
    await assert.rejects(
      provider.generateJson('Return an empty JSON object.', { type: 'object' }),
      /requires GEMINI_API_KEY for production structured inference/
    );
    assert.equal(provider.getLastBackendUsed(), 'genesis-local-core');
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test('non-production brain retains its deterministic local fallback', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const provider = new HybridLLMProvider({ defaultModel: 'gemini-4-hydrogen' });
    const result = await provider.generateTextWithPreferred(
      'Summarize photosynthesis in one sentence.',
      {},
      'auto'
    );
    assert.equal(result.backend, 'genesis-local-core');
    assert.ok(result.text.length > 0);
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test('production inference does not fall back after an upstream Gemini failure', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const originalText = GeminiProvider.prototype.generateText;
  const originalJson = GeminiProvider.prototype.generateJson;
  process.env.GEMINI_API_KEY = 'test-only-provider-key';
  GeminiProvider.prototype.generateText = async () => {
    throw new Error('mock Gemini upstream failure');
  };
  GeminiProvider.prototype.generateJson = async () => {
    throw new Error('mock Gemini structured failure');
  };

  try {
    const provider = new HybridLLMProvider({
      defaultModel: 'gemini-4-hydrogen',
      requireLiveModel: true,
    });
    await assert.rejects(
      provider.generateText('Say READY.'),
      /mock Gemini upstream failure/
    );
    await assert.rejects(
      provider.generateJson('Return JSON.', { type: 'object' }),
      /mock Gemini structured failure/
    );
    assert.equal(provider.getLastBackendUsed(), 'genesis-local-core');
  } finally {
    GeminiProvider.prototype.generateText = originalText;
    GeminiProvider.prototype.generateJson = originalJson;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
