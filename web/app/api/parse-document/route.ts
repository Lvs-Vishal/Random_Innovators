import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // generous budget for LLM

function buildSystemPrompt(): string {
  return `You are a specialized sustainability-data extraction engine for the EcoMind platform.

Your task is to analyze raw document text (utility bills, policy PDFs, procurement records, operational reports) and extract structured sustainability facts.

HARD RULES:
1. Output ONLY a valid JSON array of objects. No markdown fences, no prose, no conversational text.
2. Each object in the array MUST have exactly these keys:
   - "resource_type": string (e.g. "electricity", "diesel", "water", "paper", "air freight", "natural gas")
   - "quantity": number (must be a valid JSON number, no commas or strings)
   - "unit": string (e.g. "kWh", "L", "kg", "kWh/month", "flights", "tons")
   - "frequency": string (e.g. "monthly", "one-time", "annual", "per shipment")
   - "confidence": number (between 0.0 and 1.0)
   - "source_snippet": string (the exact sentence/fragment the fact was pulled from, maximum 200 characters)
3. If no relevant facts are found, return an empty JSON array: []
4. Do not include any text outside the JSON array.

Analyze the following document and extract the facts:`;
}

// ── JSON Extractor helper ───────────────────────────────────────────────────
function extractJsonArray(text: string): any[] | null {
  try {
    // Sometimes the LLM wraps in markdown even if told not to
    const cleanText = text.replace(/^```(?:json)?\n?/im, "").replace(/```\s*$/im, "").trim();
    const parsed = JSON.parse(cleanText);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function isValidFactList(parsed: any[]): boolean {
  return parsed.every(
    (fact) =>
      typeof fact === "object" &&
      fact !== null &&
      typeof fact.resource_type === "string" &&
      typeof fact.quantity === "number" &&
      typeof fact.unit === "string" &&
      typeof fact.frequency === "string" &&
      typeof fact.confidence === "number" &&
      typeof fact.source_snippet === "string"
  );
}

// ── Deterministic Mock Fallback ─────────────────────────────────────────────
function generateMockExtraction(text: string): any[] {
  const cleanText = text.toLowerCase();
  
  if (cleanText.includes("electricity") || cleanText.includes("kwh") || cleanText.includes("power")) {
    return [{
      resource_type: "electricity",
      quantity: 14500,
      unit: "kWh",
      frequency: "monthly",
      confidence: 0.95,
      source_snippet: "Total electricity usage for the month of October was 14,500 kWh."
    }];
  } else if (cleanText.includes("water") || cleanText.includes("gallons") || cleanText.includes("liters")) {
    return [{
      resource_type: "water",
      quantity: 450,
      unit: "kL",
      frequency: "quarterly",
      confidence: 0.88,
      source_snippet: "Quarterly municipal water consumption reached 450 kL."
    }];
  } else if (cleanText.includes("flight") || cleanText.includes("travel") || cleanText.includes("air")) {
    return [{
      resource_type: "air travel",
      quantity: 12,
      unit: "flights",
      frequency: "annual",
      confidence: 0.9,
      source_snippet: "Executive team completed 12 transatlantic flights this year."
    }];
  } else if (cleanText.includes("diesel") || cleanText.includes("fuel") || cleanText.includes("generator")) {
    return [{
      resource_type: "diesel",
      quantity: 500,
      unit: "L",
      frequency: "one-time",
      confidence: 0.92,
      source_snippet: "Purchased 500 liters of backup diesel for the main generator."
    }];
  }

  // Generic fallback if nothing specific matches
  return [
    {
      resource_type: "mixed waste",
      quantity: 2.5,
      unit: "tons",
      frequency: "monthly",
      confidence: 0.75,
      source_snippet: "Facility generated 2.5 tons of mixed solid waste over the period."
    }
  ];
}

// ── Route handler ────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  let body: { document?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawDocument = body.document?.trim();
  if (!rawDocument || rawDocument.length < 5) {
    return NextResponse.json(
      { error: "document is required (min 5 characters)." },
      { status: 400 },
    );
  }

  // Cap at ~12k chars as requested
  let textToProcess = rawDocument;
  const MAX_CHARS = 12000;
  if (textToProcess.length > MAX_CHARS) {
    textToProcess = textToProcess.substring(0, MAX_CHARS) + "\n\n[TRUNCATED: Document exceeds length limit]";
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  const isMockKey =
    !openaiKey ||
    openaiKey === "your_actual_openai_key_here" ||
    openaiKey.startsWith("key_") ||
    !openaiKey.startsWith("sk-");

  if (isMockKey) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const facts = generateMockExtraction(textToProcess);
    return NextResponse.json({ facts, isMock: true });
  }

  const openai = new OpenAI({ apiKey: openaiKey });
  
  try {
    let completion = await openai.chat.completions.create({
      model: "gpt-4o",
      temperature: 0.1, // low temperature for strict extraction
      max_tokens: 1500,
      messages: [
        { role: "system", content: buildSystemPrompt() },
        { role: "user", content: textToProcess },
      ],
    });

    let rawOutput = completion.choices[0]?.message?.content?.trim() ?? "";
    let parsed = extractJsonArray(rawOutput);

    // Retry once if JSON is malformed
    if (!parsed || !isValidFactList(parsed)) {
      completion = await openai.chat.completions.create({
        model: "gpt-4o",
        temperature: 0.1,
        max_tokens: 1500,
        messages: [
          { role: "system", content: buildSystemPrompt() },
          { role: "user", content: textToProcess },
          { role: "assistant", content: rawOutput },
          { role: "user", content: "Your last response was not a valid JSON array or did not match the required schema. Return ONLY the JSON array." },
        ],
      });
      rawOutput = completion.choices[0]?.message?.content?.trim() ?? "";
      parsed = extractJsonArray(rawOutput);
    }

    if (parsed && isValidFactList(parsed)) {
      return NextResponse.json({ facts: parsed, isMock: false });
    } else {
      // Fallback to mock if it STILL fails
      return NextResponse.json({ facts: generateMockExtraction(textToProcess), isMock: true });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "OpenAI request failed.";
    if (message.includes("401") || message.includes("API key") || message.includes("Incorrect API key")) {
      return NextResponse.json({ facts: generateMockExtraction(textToProcess), isMock: true });
    } else {
      return NextResponse.json({ error: `LLM error: ${message}` }, { status: 502 });
    }
  }
}
