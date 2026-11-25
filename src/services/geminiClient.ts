/**
 * Direct Client-Side Google Gemini REST API v1beta Client
 * Connects directly to generativelanguage.googleapis.com
 * Supports live model discovery, multi-turn chat, inline autocomplete, and resilient fallback.
 */

export interface GeminiModelInfo {
  name: string;
  id: string;
  displayName: string;
  description: string;
  inputTokenLimit: number;
  outputTokenLimit: number;
  supportedGenerationMethods: string[];
}

export interface GeminiHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

const ACTIVE_MODEL_STORAGE_KEY = 'whitespace_active_gemini_model';
const DEFAULT_WORKING_MODEL = 'gemini-3.5-flash-lite';

export const CURATED_FALLBACK_MODELS: GeminiModelInfo[] = [
  {
    name: 'models/gemini-3.5-flash-lite',
    id: 'gemini-3.5-flash-lite',
    displayName: 'Gemini 3.5 Flash Lite',
    description: 'Ultra-fast lightweight Gemini model with verified free-tier reliability and instant response.',
    inputTokenLimit: 1048576,
    outputTokenLimit: 65536,
    supportedGenerationMethods: ['generateContent', 'countTokens']
  },
  {
    name: 'models/gemini-3.5-flash',
    id: 'gemini-3.5-flash',
    displayName: 'Gemini 3.5 Flash',
    description: 'Balanced high-speed multimodal reasoning for Whitty workspace intelligence.',
    inputTokenLimit: 1048576,
    outputTokenLimit: 65536,
    supportedGenerationMethods: ['generateContent', 'countTokens']
  },
  {
    name: 'models/gemini-3.6-flash',
    id: 'gemini-3.6-flash',
    displayName: 'Gemini 3.6 Flash',
    description: 'Enhanced reasoning and code synthesis model with 1M token context.',
    inputTokenLimit: 1048576,
    outputTokenLimit: 65536,
    supportedGenerationMethods: ['generateContent', 'countTokens']
  },
  {
    name: 'models/gemini-3.8-flash',
    id: 'gemini-3.8-flash',
    displayName: 'Gemini 3.8 Flash',
    description: 'Next-generation reasoning model engineered for deep architectural synthesis.',
    inputTokenLimit: 1048576,
    outputTokenLimit: 65536,
    supportedGenerationMethods: ['generateContent', 'countTokens']
  },
  {
    name: 'models/gemini-3.1-flash-lite',
    id: 'gemini-3.1-flash-lite',
    displayName: 'Gemini 3.1 Flash Lite',
    description: 'Sub-second multimodal reasoning model.',
    inputTokenLimit: 1048576,
    outputTokenLimit: 65536,
    supportedGenerationMethods: ['generateContent', 'countTokens']
  }
];

export class GeminiClient {
  private static instance: GeminiClient;

  private constructor() {}

  public static getInstance(): GeminiClient {
    if (!GeminiClient.instance) {
      GeminiClient.instance = new GeminiClient();
    }
    return GeminiClient.instance;
  }

  public getActiveModel(): string {
    try {
      const saved = localStorage.getItem(ACTIVE_MODEL_STORAGE_KEY);
      if (saved && saved !== 'gemini-2.5-flash' && saved !== 'gemini-2.5-pro') {
        return saved;
      }
      return DEFAULT_WORKING_MODEL;
    } catch {
      return DEFAULT_WORKING_MODEL;
    }
  }

  public setActiveModel(modelId: string): void {
    try {
      localStorage.setItem(ACTIVE_MODEL_STORAGE_KEY, modelId);
    } catch {
      // ignore
    }
  }

  /**
   * Discovers available models from the linked Gemini API key.
   */
  public async listModels(apiKey: string): Promise<GeminiModelInfo[]> {
    if (!apiKey || apiKey.trim().length < 6) {
      return CURATED_FALLBACK_MODELS;
    }

    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey.trim()}`);
      if (!res.ok) {
        throw new Error(`Gemini API Error: ${res.status} ${res.statusText}`);
      }

      const data = await res.json();
      if (Array.isArray(data.models)) {
        const models: GeminiModelInfo[] = data.models
          .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
          .map((m: any) => ({
            name: m.name,
            id: m.name.replace(/^models\//, ''),
            displayName: m.displayName || m.name,
            description: m.description || 'Google Gemini Foundation Model',
            inputTokenLimit: m.inputTokenLimit || 1048576,
            outputTokenLimit: m.outputTokenLimit || 8192,
            supportedGenerationMethods: m.supportedGenerationMethods || ['generateContent']
          }));

        if (models.length > 0) return models;
      }
    } catch (err) {
      console.warn('Live Gemini model discovery failed, using curated model directory:', err);
    }

    return CURATED_FALLBACK_MODELS;
  }

  /**
   * Tests whether the provided Gemini API key can reach generativelanguage.googleapis.com.
   */
  public async verifyKey(apiKey: string): Promise<{ ok: boolean; modelUsed?: string; message: string }> {
    const cleanKey = apiKey.trim();
    if (!cleanKey || cleanKey.length < 6) {
      return { ok: false, message: 'No API key provided.' };
    }

    try {
      const reply = await this.generateContent(
        cleanKey,
        this.getActiveModel(),
        'Respond concisely with OK.',
        'Reply OK'
      );
      return {
        ok: true,
        modelUsed: this.getActiveModel(),
        message: `Verified live response: "${reply.trim().slice(0, 40)}"`
      };
    } catch (err: any) {
      return {
        ok: false,
        message: err?.message || 'Verification failed'
      };
    }
  }

  /**
   * Executes a direct generateContent REST call with multi-turn history and automatic fallback.
   */
  public async generateContent(
    apiKey: string,
    modelId: string,
    systemPrompt: string,
    userPrompt: string,
    options?: {
      history?: GeminiHistoryTurn[];
      maxOutputTokens?: number;
      temperature?: number;
    }
  ): Promise<string> {
    const cleanKey = apiKey.trim();
    const candidateModels = [
      modelId.replace(/^models\//, ''),
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.6-flash',
      'gemini-3.1-flash-lite',
      'gemini-3.8-flash',
      'gemini-flash-latest'
    ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

    let lastError: Error | null = null;

    const historyTurns = (options?.history || [])
      .filter(h => h.text && h.text.trim())
      .slice(-10)
      .map(h => ({
        role: h.role,
        parts: [{ text: h.text }]
      }));

    const contents = [
      ...historyTurns,
      {
        role: 'user' as const,
        parts: [{ text: userPrompt }]
      }
    ];

    for (const model of candidateModels) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${cleanKey}`;

        const body = {
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          contents,
          generationConfig: {
            temperature: options?.temperature ?? 0.25,
            maxOutputTokens: options?.maxOutputTokens ?? 2048
          }
        };

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });

        if (res.ok) {
          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return text;
          }
        } else {
          const errText = await res.text();
          lastError = new Error(`Gemini REST error (${res.status} on ${model}): ${errText}`);
          // Fallback to next candidate model on not found, busy, rate limit, or server error
          if (res.status === 404 || res.status === 429 || res.status === 503 || res.status === 500) {
            continue;
          }
          throw lastError;
        }
      } catch (err: any) {
        lastError = err;
      }
    }

    throw lastError || new Error('Failed to generate response across all models.');
  }

  /**
   * Fast low-token inline autocomplete for Docs editor ("guesses along with you").
   */
  public async completeInline(
    apiKey: string,
    format: string,
    title: string,
    textBeforeCursor: string,
    ragHint?: string
  ): Promise<string> {
    if (!apiKey || apiKey.trim().length < 6) return '';
    const tail = textBeforeCursor.slice(-1200);
    if (tail.trim().length < 3) return '';

    const sys = `You are a real-time inline code & text autocomplete engine inside WHITESPACE Docs.\n` +
      `File Title: ${title}.${format}\n` +
      `Format: .${format}\n` +
      (ragHint ? `Project Context:\n${ragHint.slice(0, 600)}\n` : '') +
      `Rules:\n` +
      `- Predict ONLY the immediate next continuation (1 short line or up to 25 words).\n` +
      `- Do NOT repeat text already present before the cursor.\n` +
      `- Return ONLY the raw continuation text with NO markdown fences, NO quotes, and NO explanations.`;

    try {
      const suggestion = await this.generateContent(
        apiKey,
        'gemini-3.5-flash-lite',
        sys,
        `Complete directly after:\n${tail}`,
        { maxOutputTokens: 80, temperature: 0.15 }
      );
      return suggestion.replace(/^```[\w]*\n?|```$/g, '').replace(/^\n+/, '');
    } catch {
      return '';
    }
  }

  /**
   * Heuristic token estimation (~4 characters per token).
   */
  public estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.ceil(text.length / 4);
  }
}

export const geminiClient = GeminiClient.getInstance();
