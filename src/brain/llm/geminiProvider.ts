import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  BrainModel,
  GroundedSearchResponse,
  GroundingSource,
  LLMGenerateOptions,
  LLMProvider,
  MultimodalAttachment,
  ThinkingMode,
} from '../types.ts';

export interface GeminiProviderConfig {
  apiKey?: string;
  defaultModel?: BrainModel;
  maxRetries?: number;
}

const THINKING_MAP: Record<ThinkingMode, ThinkingLevel> = {
  fast: ThinkingLevel.LOW,
  balanced: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
  xhigh: ThinkingLevel.XHIGH,
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return msg.includes('503') || msg.includes('500') || msg.includes('unavailable') || msg.includes('econnreset');
}

function buildContents(prompt: string, attachments?: MultimodalAttachment[]) {
  if (!attachments || attachments.length === 0) {
    return prompt;
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  for (const item of attachments) {
    if (item.dataBase64 && item.mimeType) {
      parts.push({
        inlineData: {
          mimeType: item.mimeType,
          data: item.dataBase64,
        },
      });
    } else if (item.text) {
      parts.push({
        text: `[Attachment: ${item.name} (${item.mimeType})]\n${item.text}`,
      });
    }
  }

  parts.push({ text: prompt });
  return { parts };
}

/**
 * Server-side @google/genai LLM adapter for the general-purpose AI Brain Module.
 * Supports ThinkingLevel.XHIGH on gemini-4-hydrogen/neon, multimodal inline parts,
 * semantic embeddings via gemini-embedding-2, and live Google Search grounding.
 */
export class GeminiProvider implements LLMProvider {
  readonly name = 'google-genai';
  private client: GoogleGenAI | null = null;
  private readonly explicitApiKey?: string;
  private readonly defaultModel: BrainModel;
  private readonly maxRetries: number;

  constructor(config: GeminiProviderConfig = {}) {
    this.explicitApiKey = config.apiKey;
    this.defaultModel = config.defaultModel ?? 'gemini-4-hydrogen';
    this.maxRetries = config.maxRetries ?? 2;
  }

  private getClient(): GoogleGenAI {
    if (this.client) return this.client;
    const apiKey = this.explicitApiKey ?? process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'GEMINI_API_KEY is not configured. Please set it in the Settings > Secrets panel.'
      );
    }
    this.client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    return this.client;
  }

  private resolveThinkingLevel(mode: ThinkingMode | undefined, model: BrainModel): ThinkingLevel {
    const selected = THINKING_MAP[mode ?? 'xhigh'] ?? ThinkingLevel.HIGH;
    // ThinkingLevel.XHIGH is supported only on gemini-4-hydrogen and gemini-4-neon.
    if (selected === ThinkingLevel.XHIGH && model !== 'gemini-4-hydrogen' && model !== 'gemini-4-neon') {
      return ThinkingLevel.HIGH;
    }
    return selected;
  }

  private async withRetry<T>(fn: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        if (attempt < this.maxRetries && isRetryableError(err)) {
          await sleep(400 * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  }

  async generateText(prompt: string, options: LLMGenerateOptions = {}): Promise<string> {
    const model = options.model ?? this.defaultModel;
    const thinkingLevel = this.resolveThinkingLevel(options.thinkingMode, model);
    const contents = buildContents(prompt, options.attachments);

    const response = await this.withRetry(() =>
      this.getClient().models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: options.systemInstruction,
          thinkingConfig: {
            thinkingLevel,
          },
          ...(options.seed !== undefined ? { seed: options.seed } : {}),
        },
      })
    );

    const text = response.text?.trim();
    if (!text) {
      throw new Error(`Model "${model}" returned an empty response.`);
    }
    return text;
  }

  async generateJson<T extends Record<string, unknown>>(
    prompt: string,
    schema: Record<string, unknown>,
    options: LLMGenerateOptions = {}
  ): Promise<T> {
    const model = options.model ?? this.defaultModel;
    const thinkingLevel = this.resolveThinkingLevel(options.thinkingMode, model);
    const contents = buildContents(prompt, options.attachments);

    const response = await this.withRetry(() =>
      this.getClient().models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: options.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: schema,
          thinkingConfig: {
            thinkingLevel,
          },
          ...(options.seed !== undefined ? { seed: options.seed } : {}),
        },
      })
    );

    const raw = response.text?.trim();
    if (!raw) {
      throw new Error(`Model "${model}" returned an empty JSON response.`);
    }

    try {
      return JSON.parse(raw) as T;
    } catch {
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      return JSON.parse(cleaned) as T;
    }
  }

  async embed(text: string): Promise<number[] | undefined> {
    const trimmed = text.trim();
    if (!trimmed) return undefined;
    try {
      const result = await this.getClient().models.embedContent({
        model: 'gemini-embedding-2',
        contents: trimmed,
      });
      const values = result.embeddings?.[0]?.values;
      return Array.isArray(values) && values.length > 0 ? values : undefined;
    } catch {
      return undefined;
    }
  }

  async searchGround(query: string, model?: BrainModel): Promise<GroundedSearchResponse> {
    const selectedModel = model ?? this.defaultModel;
    const response = await this.withRetry(() =>
      this.getClient().models.generateContent({
        model: selectedModel,
        contents: `Research current verified facts relevant to: ${query}`,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      })
    );

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources: GroundingSource[] = [];
    for (const chunk of chunks) {
      const web = chunk?.web;
      if (web?.uri) {
        sources.push({
          title: web.title || web.uri,
          uri: web.uri,
        });
      }
    }

    return {
      summary: response.text?.trim() ?? '',
      sources,
    };
  }
}
