const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const ALLOWED_VERDICTS = new Set([
  "Verified Match",
  "Needs Admin Review",
  "Likely Mismatch",
]);

/**
 * Normalize verdict string from LLM output to one of the allowed enum values.
 */
function normalizeVerdict(verdict, score) {
  if (typeof verdict === "string" && ALLOWED_VERDICTS.has(verdict.trim())) {
    return verdict.trim();
  }
  if (typeof score === "number") {
    if (score >= 75) return "Verified Match";
    if (score >= 40) return "Needs Admin Review";
    return "Likely Mismatch";
  }
  return "Needs Admin Review";
}

/** Shared fetch helper with 15-second timeout */
async function groqFetch(payload) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: DEFAULT_GROQ_MODEL, ...payload }),
    signal: controller.signal,
  });

  clearTimeout(timeout);
  return response;
}

/**
 * Generate 1-5 sharp, specific ownership-verification questions from the found item's
 * own details (name, brand, colour, identifyingDetails, description, location).
 * Questions must be directly answerable only by the true owner.
 *
 * @param {Object} foundItem  - Found item document/object
 * @returns {Promise<string[]>} Array of question strings (1-5 items)
 */
export async function generateOwnershipQuestions(foundItem) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return [];

  const summary = {
    itemName: foundItem?.itemName || "",
    category: foundItem?.category || "",
    brand: foundItem?.brand || "",
    color: foundItem?.color || "",
    foundLocation: foundItem?.foundLocation || "",
    description: foundItem?.description || "",
    identifyingDetails: foundItem?.identifyingDetails || "",
  };

  const systemPrompt = `You are a Campus Lost & Found Ownership Verifier.
Your job is to generate DIRECT, SPECIFIC ownership verification questions for a claimant to answer, based only on the found item's recorded details.

Rules:
- Generate between 1 and 5 questions (use fewer if fewer unique details exist).
- Each question must target a SPECIFIC detail mentioned in the item's description or identifyingDetails — never ask generic questions like "Is this yours?" or "Can you describe the item?".
- Questions must be phrased so only the true owner can answer correctly (e.g. ask about stickers, serial numbers, contents, engravings, damage, case colour, accessories, initials, etc.).
- Do NOT reveal the answer in the question itself.
- Do NOT number the questions.
- Respond ONLY with a valid JSON object: { "questions": ["...","...",...] }`;

  const userPrompt = `Found Item:
${JSON.stringify(summary, null, 2)}

Generate specific ownership verification questions.`;

  try {
    const response = await groqFetch({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 400,
      response_format: { type: "json_object" },
    });

    if (!response || !response.ok) return [];

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return [];

    const parsed = JSON.parse(content);
    const questions = Array.isArray(parsed.questions)
      ? parsed.questions.map(String).filter(Boolean).slice(0, 5)
      : [];

    return questions;
  } catch (err) {
    console.error("generateOwnershipQuestions error:", err);
    return [];
  }
}

/**
 * Verify a claimant's ownership based on their answers to specific ownership questions.
 *
 * @param {Object} params
 * @param {Object}   params.foundItem     - Found item document/object
 * @param {string[]} params.questions     - The questions that were asked
 * @param {string[]} params.answers       - Claimant's corresponding answers
 * @param {Object|null} [params.lostItem] - Optional linked lost item report
 */
export async function verifyAnswersWithAI({ foundItem, questions, answers, lostItem = null }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return {
      score: null, verdict: null,
      matchingPoints: [], conflictingPoints: [],
      reasoning: "AI verification skipped: GROQ_API_KEY not configured.",
    };
  }

  const foundSummary = {
    itemName: foundItem?.itemName || "",
    category: foundItem?.category || "",
    brand: foundItem?.brand || "",
    color: foundItem?.color || "",
    foundDate: foundItem?.foundDate || "",
    foundLocation: foundItem?.foundLocation || "",
    description: foundItem?.description || "",
    identifyingDetails: foundItem?.identifyingDetails || "None provided",
  };

  const qaBlock = questions
    .map((q, i) => `Q${i + 1}: ${q}\nA${i + 1}: ${answers[i] || "(no answer)"}`)
    .join("\n\n");

  const lostBlock = lostItem
    ? `\nLINKED LOST REPORT:\n${JSON.stringify({
        itemName: lostItem.itemName,
        brand: lostItem.brand,
        color: lostItem.color,
        location: lostItem.location || lostItem.lostLocation,
        description: lostItem.description,
        identifyingDetails: lostItem.identifyingDetails,
      }, null, 2)}`
    : "";

  const systemPrompt = `You are a Campus Lost & Found Ownership Verifier.
You are given the FOUND ITEM details and a set of specific ownership verification Q&A pairs.
Evaluate how well the claimant's answers match the found item's actual details.

Scoring Rubric:
- 75-100 ("Verified Match"): Answers correctly identify unique details (stickers, contents, serials, markings, accessories, damage).
- 40-74 ("Needs Admin Review"): Answers partially match or lack detail on unique identifiers.
- 0-39 ("Likely Mismatch"): Answers contradict the found item's known details.

Respond ONLY with valid JSON:
{
  "score": <0-100 integer>,
  "verdict": "<Verified Match | Needs Admin Review | Likely Mismatch>",
  "matchingPoints": ["..."],
  "conflictingPoints": ["..."],
  "reasoning": "<2-3 sentences for the campus admin>"
}`;

  const userPrompt = `FOUND ITEM:
${JSON.stringify(foundSummary, null, 2)}
${lostBlock}

OWNERSHIP Q&A:
${qaBlock}

Evaluate and return the JSON verification result.`;

  try {
    const response = await groqFetch({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.2,
      max_tokens: 600,
      response_format: { type: "json_object" },
    });

    if (!response || !response.ok) {
      const errText = response ? await response.text().catch(() => "") : "";
      console.error("Groq verifyAnswers error:", response?.status, errText);
      return {
        score: null, verdict: null,
        matchingPoints: [], conflictingPoints: [],
        reasoning: `AI verification unavailable (Groq HTTP ${response?.status}).`,
        error: errText,
      };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return { score: null, verdict: null, matchingPoints: [], conflictingPoints: [], reasoning: "Empty AI response." };

    const parsed = JSON.parse(content);
    const rawScore = Number(parsed.score);
    const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 50;

    return {
      score,
      verdict: normalizeVerdict(parsed.verdict, score),
      matchingPoints: Array.isArray(parsed.matchingPoints) ? parsed.matchingPoints.map(String).slice(0, 6) : [],
      conflictingPoints: Array.isArray(parsed.conflictingPoints) ? parsed.conflictingPoints.map(String).slice(0, 6) : [],
      reasoning: typeof parsed.reasoning === "string" && parsed.reasoning.trim() ? parsed.reasoning.trim() : "AI verification completed.",
    };
  } catch (err) {
    console.error("verifyAnswersWithAI error:", err);
    return {
      score: null, verdict: null,
      matchingPoints: [], conflictingPoints: [],
      reasoning: "AI verification could not be completed.",
      error: err.message,
    };
  }
}

/**
 * Verify a claimant's ownership claim against a found item using Groq AI.
 *
 * @param {Object} params
 * @param {Object} params.foundItem - Found item document/object
 * @param {string} [params.claimDescription] - Claimant's message/description
 * @param {string} [params.proofDetails] - Claimant's specific proof/identifying details
 * @param {Object|null} [params.lostItem] - Optional linked lost item report
 * @returns {Promise<{
 *   score: number|null,
 *   verdict: string|null,
 *   matchingPoints: string[],
 *   conflictingPoints: string[],
 *   reasoning: string,
 *   error?: string
 * }>}
 */
export async function verifyClaimWithAI({
  foundItem,
  claimDescription = "",
  proofDetails = "",
  lostItem = null,
}) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return {
      score: null,
      verdict: null,
      matchingPoints: [],
      conflictingPoints: [],
      reasoning: "AI verification skipped: GROQ_API_KEY is not configured.",
    };
  }

  const foundSummary = {
    itemName: foundItem?.itemName || "",
    category: foundItem?.category || "",
    brand: foundItem?.brand || "Not specified",
    color: foundItem?.color || "Not specified",
    foundDate: foundItem?.foundDate || "Not specified",
    foundLocation: foundItem?.foundLocation || "Not specified",
    description: foundItem?.description || "",
    identifyingDetails: foundItem?.identifyingDetails || "None provided",
  };

  const lostSummary = lostItem
    ? {
        itemName: lostItem.itemName || "",
        category: lostItem.category || "",
        brand: lostItem.brand || "Not specified",
        color: lostItem.color || "Not specified",
        lostDate: lostItem.lostDate || "Not specified",
        lostLocation: lostItem.lostLocation || "Not specified",
        description: lostItem.description || "",
        identifyingDetails: lostItem.identifyingDetails || "None provided",
      }
    : null;

  const systemPrompt = `You are an impartial Campus Lost & Found Ownership Verification AI.
Your job is to compare a Found Item's recorded details against a Claimant's submitted description and proof of ownership, and determine how likely the claimant is the true owner.

Scoring Rubric:
- 75 to 100 ("Verified Match"): Strong alignment on unique identifying details (serial numbers, stickers, scratches, contents, lockscreen, engravings), brand/model/color, and plausible campus location/date.
- 40 to 74 ("Needs Admin Review"): Plausible match on general attributes (category, color, item type) or partial details, but lacks unique proof or has minor ambiguities/gaps.
- 0 to 39 ("Likely Mismatch"): Clear contradictions (different brand, color, model, incompatible locations/dates, or contradicting identifying features) or completely generic/empty proof.

Respond ONLY with a valid JSON object matching this exact schema:
{
  "score": <integer from 0 to 100>,
  "verdict": "<Verified Match | Needs Admin Review | Likely Mismatch>",
  "matchingPoints": ["<concise bullet of matching evidence>", ...],
  "conflictingPoints": ["<concise bullet of conflicting or missing evidence>", ...],
  "reasoning": "<2-3 sentence objective explanation for the campus admin>"
}`;

  const userPrompt = `FOUND ITEM DETAILS:
${JSON.stringify(foundSummary, null, 2)}

CLAIMANT'S SUBMISSION:
- Claim Message / Description: ${claimDescription || "None provided"}
- Proof / Identifying Details Provided: ${proofDetails || "None provided"}
${lostSummary ? `\nLINKED LOST ITEM REPORT BY CLAIMANT:\n${JSON.stringify(lostSummary, null, 2)}` : ""}

Evaluate the ownership claim and return the JSON verification result.`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: DEFAULT_GROQ_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.2,
        max_tokens: 600,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("Groq API error:", response.status, errText);
      return {
        score: null,
        verdict: null,
        matchingPoints: [],
        conflictingPoints: [],
        reasoning: `AI verification unavailable (Groq HTTP ${response.status}).`,
        error: errText,
      };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      return {
        score: null,
        verdict: null,
        matchingPoints: [],
        conflictingPoints: [],
        reasoning: "AI verification returned an empty response.",
      };
    }

    const parsed = JSON.parse(content);
    const rawScore = Number(parsed.score);
    const score = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : 50;

    return {
      score,
      verdict: normalizeVerdict(parsed.verdict, score),
      matchingPoints: Array.isArray(parsed.matchingPoints)
        ? parsed.matchingPoints.map(String).slice(0, 6)
        : [],
      conflictingPoints: Array.isArray(parsed.conflictingPoints)
        ? parsed.conflictingPoints.map(String).slice(0, 6)
        : [],
      reasoning:
        typeof parsed.reasoning === "string" && parsed.reasoning.trim()
          ? parsed.reasoning.trim()
          : "AI verification completed.",
    };
  } catch (err) {
    console.error("Groq AI verification failed:", err);
    return {
      score: null,
      verdict: null,
      matchingPoints: [],
      conflictingPoints: [],
      reasoning: "AI verification could not be completed at this time.",
      error: err.message,
    };
  }
}
