import test from 'node:test';
import assert from 'node:assert/strict';
import { getGeminiFallbackModels, isOverloadError } from '../adapters/llmAdapter.js';

test('isOverloadError recognises provider overload but not quota or missing-model errors', () => {
  assert.equal(isOverloadError({ status: 503, message: 'Service Unavailable' }), true);
  assert.equal(
    isOverloadError(new Error('[503 Service Unavailable] This model is currently experiencing high demand.')),
    true
  );
  assert.equal(isOverloadError(new Error('Error fetching from the model endpoint: This operation was aborted')), true);
  assert.equal(isOverloadError({ status: 429, message: 'RESOURCE_EXHAUSTED: quota exceeded' }), false);
  assert.equal(isOverloadError(new Error('[404 Not Found] This model is no longer available to new users.')), false);
});

test('getGeminiFallbackModels skips the overloaded model and honours the environment override', () => {
  const previous = process.env.GEMINI_FALLBACK_MODELS;
  try {
    process.env.GEMINI_FALLBACK_MODELS = 'model-a, model-b ,model-a';
    assert.deepEqual(getGeminiFallbackModels('model-b'), ['model-a']);

    process.env.GEMINI_FALLBACK_MODELS = '';
    assert.deepEqual(getGeminiFallbackModels('model-b'), []);

    delete process.env.GEMINI_FALLBACK_MODELS;
    assert.ok(getGeminiFallbackModels('gemini-3.8-flash').length > 0);
  } finally {
    if (previous === undefined) delete process.env.GEMINI_FALLBACK_MODELS;
    else process.env.GEMINI_FALLBACK_MODELS = previous;
  }
});
