import { GoogleGenAI } from "@google/genai";
import { Subtitle, GeminiModel, TokenUsage, TranslationResult } from "../types";

/**
 * Fetches available models from Gemini API.
 */
export async function fetchModels(apiKey: string): Promise<GeminiModel[]> {
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.list();

    const models: GeminiModel[] = [];

    // The SDK's list() returns an async iterable (Pager)
    for await (const model of response) {
      models.push({
        name: model.name.replace('models/', ''),
        displayName: model.displayName || model.name,
        supportedActions: (model as any).supportedGenerationMethods || (model as any).supportedActions || [],
        inputTokenLimit: model.inputTokenLimit || 0,
        outputTokenLimit: model.outputTokenLimit || 0
      });
    }

    return models;
  } catch (error) {
    handleGeminiError(error);
  }
}

/**
 * Translates a batch of subtitles using Gemini.
 */
async function translateBatch(
  ai: GoogleGenAI,
  subtitles: Subtitle[],
  targetLang: string,
  modelName: string,
  tokenLimits?: { inputTokenLimit: number; outputTokenLimit: number; }
): Promise<{ map: Map<number, string>, usage: TokenUsage }> {

  // Construct a structured XML prompt to ensure the AI maintains ID alignment.
  const xmlContent = subtitles.map(s =>
    `<line id="${s.id}">${s.originalText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</line>`
  ).join('\n');

  const systemInstruction = `You are a professional subtitle translator. 
  Your task is to translate the text content within the <line> tags into ${targetLang}.
  
  Rules:
  1. Maintain the exact XML structure: <line id="X">Translated Text</line>.
  2. Do NOT translate the "id" attribute.
  3. Keep the translation concise to fit video subtitles (avoid lengthy explanations).
  4. Preserve any HTML-like tags inside the text (e.g., <i>, <b>) if present.
  5. Return ONLY the XML block.`;

  const prompt = `Translate these lines:\n${xmlContent}`;

  try {
    // Optional: Pre-check token limits if provided
    if (tokenLimits && tokenLimits.inputTokenLimit > 0) {
      const countResult = await ai.models.countTokens({
        model: modelName,
        contents: prompt,
      });
      const promptTokens = countResult.totalTokens;

      if (promptTokens > tokenLimits.inputTokenLimit) {
        throw new Error(`Batch too large! Request requires ${promptTokens} tokens, but model limit is ${tokenLimits.inputTokenLimit}. Please reduce Batch Size in settings.`);
      }
    }

    let response;
    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.3,
        }
      });
    } catch (e: any) {
      // Fallback for models that don't support systemInstruction (e.g. Gemma)
      const errMsg = e.message || e.toString();
      if (errMsg.includes("Developer instruction is not enabled") || errMsg.includes("system instruction")) {
        console.warn("Model doesn't support system_instruction. Falling back to prompt engineering.");
        response = await ai.models.generateContent({
          model: modelName,
          contents: `${systemInstruction}\n\n${prompt}`,
          config: {
            temperature: 0.3,
          }
        });
      } else {
        throw e;
      }
    }

    const responseText = response.text || '';

    // Extract token usage if available
    const usage: TokenUsage = {
      promptTokens: response.usageMetadata?.promptTokenCount || 0,
      responseTokens: response.usageMetadata?.candidatesTokenCount || 0,
      totalTokens: response.usageMetadata?.totalTokenCount || 0
    };

    // Parse the response XML to map IDs back to text
    const translationMap = new Map<number, string>();

    // Regex to capture id and content. 
    const regex = /<line id="(\d+)">([\s\S]*?)<\/line>/g;
    let match;

    while ((match = regex.exec(responseText)) !== null) {
      const id = parseInt(match[1], 10);
      let text = match[2].trim();

      // Decode basic entities if the model escaped them heavily
      text = text.replace(/&lt;/g, '<').replace(/&gt;/g, '>');

      translationMap.set(id, text);
    }

    return { map: translationMap, usage };

  } catch (error) {
    handleGeminiError(error);
    // Unreachable
    return { map: new Map(), usage: { promptTokens: 0, responseTokens: 0, totalTokens: 0 } };
  }
}

/**
 * Main orchestration function for translating a full list of subtitles.
 */
export async function translateSubtitles(
  subtitles: Subtitle[],
  targetLang: string,
  apiKey: string,
  model: string,
  batchSize: number,
  onProgress: (translatedCount: number) => void,
  tokenLimits?: { inputTokenLimit: number; outputTokenLimit: number; },
  onBatchComplete?: (updatedSubtitles: Subtitle[], currentUsage: TokenUsage) => void,
  abortSignal?: AbortSignal
): Promise<TranslationResult> {

  if (!apiKey) {
    throw new Error("API Key is missing. Please check your settings.");
  }

  const ai = new GoogleGenAI({ apiKey: apiKey });

  // Clone to avoid mutation of source until done
  const resultSubtitles = [...subtitles];
  let translatedCount = 0;

  // Track total usage
  const totalUsage: TokenUsage = {
    promptTokens: 0,
    responseTokens: 0,
    totalTokens: 0
  };

  // Process in batches
  for (let i = 0; i < subtitles.length; i += batchSize) {
    // Check if translation was aborted
    if (abortSignal?.aborted) {
      throw new Error('Translation aborted by user');
    }

    const batch = subtitles.slice(i, i + batchSize);

    // Optimization: Skip batch if already fully translated (Resume capability)
    if (batch.every(s => s.translatedText && s.translatedText.trim().length > 0)) {
      translatedCount += batch.length;
      onProgress(Math.min(translatedCount, subtitles.length));
      await new Promise(resolve => setTimeout(resolve, 10));
      continue;
    }

    // Attempt translation
    const { map: translationMap, usage: batchUsage } = await translateBatch(ai, batch, targetLang, model, tokenLimits);

    // Accumulate usage
    totalUsage.promptTokens += batchUsage.promptTokens;
    totalUsage.responseTokens += batchUsage.responseTokens;
    totalUsage.totalTokens += batchUsage.totalTokens;

    // Apply translations to the result set
    for (const sub of batch) {
      if (translationMap.has(sub.id)) {
        const index = resultSubtitles.findIndex(s => s.id === sub.id);
        if (index !== -1) {
          resultSubtitles[index].translatedText = translationMap.get(sub.id);
        }
      } else {
        // Fallback: keep original if translation failed for specific line
        const index = resultSubtitles.findIndex(s => s.id === sub.id);
        if (index !== -1) {
          resultSubtitles[index].translatedText = sub.originalText;
        }
      }
    }

    translatedCount += batch.length;
    onProgress(Math.min(translatedCount, subtitles.length));

    if (onBatchComplete) {
      // Pass a shallow copy so React can detect changes if used in state
      onBatchComplete([...resultSubtitles], totalUsage);
    }

    // Small delay to represent processing pace
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  return { subtitles: resultSubtitles, usage: totalUsage };
}

/**
 * Parses and re-throws user-friendly errors based on Gemini API status codes.
 */
function handleGeminiError(error: any): never {
  console.error("Gemini Operation Failed:", error);
  let msg = error.message || error.toString();

  // Try to parse detailed JSON error message
  try {
    const jsonMatch = msg.match(/\{.*"error":.*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.error && parsed.error.message) {
        msg = parsed.error.message;
      }
    }
  } catch (e) {
    // Ignore parsing errors, stick to original message
  }

  msg = msg.toUpperCase();

  // 400 INVALID_ARGUMENT
  if (msg.includes("400") || msg.includes("INVALID_ARGUMENT")) {
    throw new Error("Invalid Argument (400): The request is malformed. Please check your prompt or settings.");
  }

  // 400 FAILED_PRECONDITION
  if (msg.includes("FAILED_PRECONDITION") || msg.includes("BILLING")) {
    throw new Error("Region/Billing Error (400): Gemini API free tier might not be available in your country, or billing is not enabled.");
  }

  // 403 PERMISSION_DENIED
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED")) {
    throw new Error("Permission Denied (403): Invalid API Key or lack of permissions. Please check your key.");
  }

  // 404 NOT_FOUND
  if (msg.includes("404") || msg.includes("NOT_FOUND")) {
    throw new Error("Not Found (404): The selected model was not found.");
  }

  // 429 RESOURCE_EXHAUSTED
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    throw new Error("Rate Limit Exceeded (429): Too many requests. Try reducing the Batch Size in settings.");
  }

  // 500 INTERNAL
  if (msg.includes("500") || msg.includes("INTERNAL")) {
    throw new Error("Internal Server Error (500): Google's side error. Try reducing context/batch size or wait.");
  }

  // 503 UNAVAILABLE
  if (msg.includes("503") || msg.includes("UNAVAILABLE")) {
    throw new Error("Service Unavailable (503): The model is overloaded. Please try again later.");
  }

  // 504 DEADLINE_EXCEEDED
  if (msg.includes("504") || msg.includes("DEADLINE_EXCEEDED")) {
    throw new Error("Timeout (504): Processing took too long. Try reducing the Batch Size.");
  }

  // Default fallback
  throw error;
}
