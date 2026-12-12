import { APICallError } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ask, readersFirst, restTime, type Provider } from '../src/services/llm.js';

const schema = z.object({ answer: z.string() });

const provider = (name: string, maxChars: number, reply: () => string): Provider => ({
  name,
  modelId: 'test',
  maxChars,
  maxOutputTokens: 100,
  model: new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text', text: reply() }],
      finishReason: { unified: 'stop', raw: undefined },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      },
      warnings: [],
    }),
  }),
});

const fail = (statusCode: number) => () => {
  throw new APICallError({ message: 'no', url: '', requestBodyValues: {}, statusCode, isRetryable: false });
};

describe('ask', () => {
  it('moves to the next LLM and fits the prompt to it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const limits: number[] = [];
    const usage = { calls: 0, models: [] };
    const list = [provider('limited', 900, fail(429)), provider('working', 50, () => '{"answer":"yes"}')];
    const prompt = (max: number) => {
      limits.push(max);
      return 'question';
    };
    expect(await ask(schema, prompt, usage, list)).toEqual({ answer: 'yes' });
    expect(limits).toEqual([900, 50]);
    expect(usage).toEqual({ calls: 2, models: ['working/test'] });

    // The limited one rests, so the next question goes straight to the working one.
    await ask(schema, prompt, usage, list);
    expect(usage.calls).toBe(3);
  });

  it('moves on when the answer has the wrong format', async () => {
    const usage = { calls: 0, models: [] };
    const list = [provider('broken', 10, () => '{"other":1}'), provider('good', 10, () => '{"answer":"ok"}')];
    expect(await ask(schema, () => 'q', usage, list)).toEqual({ answer: 'ok' });
  });

  it('explains when no key is set', async () => {
    await expect(ask(schema, () => 'q', { calls: 0, models: [] }, [])).rejects.toThrow('No LLM key');
  });
});

it('lets light models read first and keeps the best for decisions', () => {
  const list = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'openai/gpt-oss-20b'].map((modelId) => ({ ...provider('x', 1, () => ''), modelId }));
  expect(readersFirst(list).map((p) => p.modelId)).toEqual(['gemini-3.5-flash-lite', 'openai/gpt-oss-20b', 'gemini-4-hydrogen']);
});

it('rests a model for as long as Google says', () => {
  const responseBody = '{"error":{"details":[{"retryDelay": "75216s"}]}}';
  const error = new APICallError({ message: 'no', url: '', requestBodyValues: {}, statusCode: 429, responseBody });
  expect(restTime(error)).toBe(75_216_000);
});
