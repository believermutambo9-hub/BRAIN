import test from 'node:test';
import assert from 'node:assert/strict';
import { HybridLLMProvider } from '../src/brain/llm/localProvider.ts';

test('production language inference fails closed without Gemini credentials', async () => {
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

test('non-production brain retains its configured local fallback mode', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const provider = new HybridLLMProvider({ defaultModel: 'gemini-4-hydrogen' });
    const result = await provider.generateTextWithPreferred(
      'Summarize the word photosynthesis in one sentence.',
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
