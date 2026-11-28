import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import {
  initializeApp as initializeAdminApp,
  getApps as getAdminApps,
  getApp as getAdminApp,
} from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";

import crypto from "crypto";
import { ECONOMICS_CONFIG } from "./src/config/economicsConfig";

dotenv.config();

// Phase 2: Cache Gemini results & limit calls per user per day to control AI cost.
// NOTE: This in-memory Map resets whenever the Node server restarts; for multi-instance
// production durability, swap userDailyCallCounts to a Firestore counter (ai_usage/{uid_YYYY-MM-DD}).
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const visionAnalysisCache = new Map<string, { analysis: any; timestamp: number }>();

const envAiLimit = Number.parseInt(process.env.MAX_AI_CALLS_PER_USER_PER_DAY || "", 10);
const MAX_AI_CALLS_PER_USER_PER_DAY =
  Number.isFinite(envAiLimit) && envAiLimit > 0
    ? envAiLimit
    : ECONOMICS_CONFIG.maxAiCallsPerUserPerDay;

const userDailyCallCounts = new Map<string, { count: number; dateStr: string }>();

// Allowed high-value item catalog IDs for the dedicated "Anything else?" upsell scanner
const HIGH_VALUE_UPSELL_CATALOG_IDS = new Set([
  "metal-copper",
  "metal-brass",
  "metal-aluminum",
  "metal-iron",
  "ewaste-laptop",
  "ewaste-mobile",
  "ewaste-battery",
  "ewaste-appliances",
  "paper-books",
  "clothes-textile",
]);

function checkAndIncrementUserAiCalls(userKey: string): {
  allowed: boolean;
  currentCount: number;
  maxLimit: number;
} {
  const todayStr = new Date().toISOString().slice(0, 10);
  const record = userDailyCallCounts.get(userKey);

  if (!record || record.dateStr !== todayStr) {
    userDailyCallCounts.set(userKey, { count: 1, dateStr: todayStr });
    return { allowed: true, currentCount: 1, maxLimit: MAX_AI_CALLS_PER_USER_PER_DAY };
  }

  if (record.count >= MAX_AI_CALLS_PER_USER_PER_DAY) {
    return { allowed: false, currentCount: record.count, maxLimit: MAX_AI_CALLS_PER_USER_PER_DAY };
  }

  record.count += 1;
  return { allowed: true, currentCount: record.count, maxLimit: MAX_AI_CALLS_PER_USER_PER_DAY };
}

// Centralized Gemini model configuration (overridable via GEMINI_MODEL env var).
// Verified active model IDs per @google/genai skill: gemini-2.5-flash, gemini-4-hydrogen, gemini-3.1-flash-lite.
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const FALLBACK_GEMINI_MODEL = "gemini-4-hydrogen";
const SECONDARY_FALLBACK_GEMINI_MODEL = "gemini-3.1-flash-lite";
const GEMINI_CANDIDATE_MODELS: string[] = Array.from(
  new Set(
    [
      process.env.GEMINI_MODEL?.trim(),
      DEFAULT_GEMINI_MODEL,
      FALLBACK_GEMINI_MODEL,
      SECONDARY_FALLBACK_GEMINI_MODEL,
    ].filter((m): m is string => Boolean(m && m.length > 0))
  )
);

// Strict image data URL validation (blocks SSRF by allowing only inline JPEG/PNG/WebP under 8 MB)
const DATA_URL_IMAGE_REGEX = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/;
const MAX_IMAGE_PAYLOAD_BYTES = 8 * 1024 * 1024;

// Initialize Firebase Admin for stateless ID token verification (requires only projectId)
const firebaseConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || "";
try {
  if (fs.existsSync(firebaseConfigPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf8"));
    if (
      typeof rawCfg?.projectId === "string" &&
      rawCfg.projectId.trim() &&
      rawCfg.projectId !== "remixed-project-id"
    ) {
      firebaseProjectId = firebaseProjectId || rawCfg.projectId.trim();
    }
  }
} catch (err) {
  console.error("Failed to load firebase-applet-config.json on server:", err);
}

const adminApp = getAdminApps().length
  ? getAdminApp()
  : initializeAdminApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);
const adminAuth = getAdminAuth(adminApp);

interface AuthenticatedRequest extends express.Request {
  uid?: string;
}

let genAiClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!genAiClient) {
    genAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return genAiClient;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      error: "UNAUTHORIZED",
      message: "Please sign in to use AI features.",
    });
  }

  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    return res.status(401).json({
      success: false,
      error: "UNAUTHORIZED",
      message: "Please sign in to use AI features.",
    });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.uid = decoded.uid;
    return next();
  } catch (err) {
    console.error("Firebase ID token verification failed:", err);
    return res.status(401).json({
      success: false,
      error: "INVALID_TOKEN",
      message: "Your sign-in session expired or is invalid. Please sign in again.",
    });
  }
}

const aiKeyGenerator = (req: express.Request): string => {
  const uid = (req as AuthenticatedRequest).uid;
  if (uid) return `uid:${uid}`;
  return `ip:${ipKeyGenerator(req.ip || "0.0.0.0")}`;
};

const aiPerMinuteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: aiKeyGenerator,
  handler: (_req, res) => {
    return res.status(429).json({
      success: false,
      error: "RATE_LIMIT_MINUTE",
      message: "Too many AI requests right now. Please wait a minute before trying again.",
    });
  },
});

// Express-level daily ceiling (allows repeated cached lookups while uncached Gemini calls enforce MAX_AI_CALLS_PER_USER_PER_DAY)
const aiPerDayLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: Math.max(MAX_AI_CALLS_PER_USER_PER_DAY * 4, 48),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: aiKeyGenerator,
  handler: (_req, res) => {
    return res.status(429).json({
      success: false,
      error: "RATE_LIMIT_DAY",
      maxDailyLimit: MAX_AI_CALLS_PER_USER_PER_DAY,
      message: `Daily AI limit (${MAX_AI_CALLS_PER_USER_PER_DAY} scans/day) reached. Please try again tomorrow.`,
    });
  },
});

const aiRouteMiddlewares = [requireFirebaseAuth, aiPerMinuteLimiter, aiPerDayLimiter];

async function generateWithFallbackModels(
  routeName: string,
  ai: GoogleGenAI,
  buildParams: (modelName: string) => Parameters<GoogleGenAI["models"]["generateContent"]>[0]
): Promise<{ text: string; modelUsed: string }> {
  let lastError: unknown = null;

  for (const modelName of GEMINI_CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent(buildParams(modelName));
      if (response && response.text) {
        console.log(`[Gemini] ${routeName} responded using model: ${modelName}`);
        return { text: response.text, modelUsed: modelName };
      }
    } catch (err) {
      console.warn(`[Gemini] ${routeName} failed on model ${modelName}:`, err);
      lastError = err;
    }
  }

  throw lastError || new Error(`No response received from candidate models for ${routeName}`);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set("trust proxy", 1);

  // Allow up to 12 MB JSON bodies to accommodate ~8 MB base64-encoded images cleanly
  app.use(express.json({ limit: "12mb" }));
  app.use(express.urlencoded({ extended: true, limit: "12mb" }));

  // Public health check (no secrets or key details exposed)
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  });

  // Public AI quota metadata so the UI always displays the live configured daily scan limit
  app.get("/api/config/ai-limits", (_req, res) => {
    res.json({
      maxAiCallsPerUserPerDay: MAX_AI_CALLS_PER_USER_PER_DAY,
      cacheTtlHours: Math.round(CACHE_TTL_MS / (60 * 60 * 1000)),
      persistenceMode: "in-memory",
    });
  });

  // Multimodal Gemini AI Scrap Vision Analysis Route
  app.post("/api/analyze-scrap", ...aiRouteMiddlewares, async (req: AuthenticatedRequest, res) => {
    try {
      const { image, cityName } = req.body || {};
      if (!image || typeof image !== "string") {
        return res.status(400).json({
          success: false,
          error: "INVALID_IMAGE",
          message: "Please provide a valid JPEG, PNG, or WebP image.",
        });
      }

      const match = image.match(DATA_URL_IMAGE_REGEX);
      if (!match) {
        return res.status(400).json({
          success: false,
          error: "UNSUPPORTED_IMAGE_FORMAT",
          message: "Only JPEG, PNG, or WebP base64 data URLs are accepted.",
        });
      }

      const mimeType = match[1];
      const base64Data = match[2].replace(/\s+/g, "");
      const decodedBytes = Buffer.byteLength(base64Data, "base64");
      if (decodedBytes <= 0 || decodedBytes > MAX_IMAGE_PAYLOAD_BYTES) {
        return res.status(413).json({
          success: false,
          error: "IMAGE_TOO_LARGE",
          message: "Image must be 8 MB or smaller. Please upload a smaller photo.",
        });
      }

      const ai = getGenAI();
      if (!ai) {
        console.error("[Gemini] /api/analyze-scrap called without GEMINI_API_KEY configured.");
        return res.status(503).json({
          success: false,
          error: "SERVICE_UNAVAILABLE",
          message: "AI vision service is temporarily unavailable.",
        });
      }

      const safeCity =
        typeof cityName === "string" && cityName.trim()
          ? cityName.trim().slice(0, 60)
          : "Bengaluru";

      // 1. Check in-memory 24-hour vision cache by hash
      const imageHash = crypto.createHash("sha256").update(base64Data).digest("hex");
      const cacheKey = `${safeCity}:${imageHash}`;

      const cached = visionAnalysisCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        console.log(`[Gemini Cache] Serving cached analysis for ${imageHash.slice(0, 10)} in ${safeCity}`);
        return res.json({
          success: true,
          cached: true,
          analysis: cached.analysis,
          modelUsed: "cache",
          maxDailyLimit: MAX_AI_CALLS_PER_USER_PER_DAY,
        });
      }

      // 2. Check per-user daily AI quota to control operational costs
      const userKey = req.uid || req.ip || "anonymous";
      const quota = checkAndIncrementUserAiCalls(userKey);
      if (!quota.allowed) {
        return res.status(429).json({
          success: false,
          error: "DAILY_AI_QUOTA_EXCEEDED",
          maxDailyLimit: quota.maxLimit,
          message: `Daily limit of ${quota.maxLimit} AI scans reached for your account. You can still select scrap items manually from the rate card.`,
        });
      }

      const promptText = `You are an expert Indian scrap recycling auditor and material classification computer vision system (like an experienced Kabadiwala / Raddi & Industrial Scrap Valuer).
Analyze this uploaded photograph carefully and truthfully:

1. Identify specifically what items, materials, or objects are present in this photo.
2. Determine if it contains recyclable household scrap (such as cardboard/boxes, newspapers/books/paper, plastic bottles/containers, scrap metals/iron/steel/aluminium/brass/copper, e-waste/old electronics/appliances, or glass bottles) or if it is completely unrelated (such as selfies, pets, landscapes, food, plates, clean furniture, room interior without scrap, etc.).
3. If it is NOT recyclable scrap:
   - Set "isScrapRecyclable": false.
   - Describe what is actually visible in the photo in "detectedDescription".
   - Set "items" to an empty array.
   - "primaryTag": "Non-Recyclable Object".
   - "totalWeightKg": 0, "estimatedPriceMin": 0, "estimatedPriceMax": 0.
   - "purityAudit": { "grade": "Not Applicable", "cleanlinessNote": "No recyclable scrap identified in this photo.", "bonusTip": "Please upload a photo of cardboard boxes, newspaper piles, plastic bottles, scrap metals, or electronics." }
4. If it DOES contain recyclable scrap:
   - Set "isScrapRecyclable": true.
   - For every distinct scrap item group detected in the photo, create an item with:
     * "id": one of closest matching ReScrap IDs ('cardboard-carton', 'paper-newspaper', 'paper-books', 'paper-magazines', 'plastic-pet', 'plastic-hard', 'metal-iron', 'metal-aluminium', 'metal-brass', 'metal-copper', 'ewaste-misc', 'ewaste-laptops', 'appliances-small', 'appliances-large', 'glass-bottles').
     * "name": specific name of the item.
     * "category": 'cardboard', 'paper', 'plastic', 'metal', 'ewaste', 'appliances', or 'glass'.
     * "percentage": share of total pile (sum to ~100).
     * "confidence": confidence between 80 and 99.
     * "estimatedWeightKg": realistic weight in kilograms based on visual volume, thickness, and density in Indian homes.
     * "suggestedRatePerKg": benchmark scrap rate in Indian Rupees for ${safeCity}. Typical rates: Cardboard ₹11-13/kg, Newspaper ₹15-17/kg, Books ₹16-18/kg, PET bottles ₹17-20/kg, Iron ₹27-30/kg, Aluminium ₹110-125/kg, Copper ₹430-480/kg, Brass ₹310-340/kg, Small Appliances ₹35-45/kg.
     * "boxCoords": approximate CSS percentage bounding box for where this item is in the photo: {"top": "...", "left": "...", "width": "...", "height": "..."}.
   - In "purityAudit", inspect the cleanliness, moisture, grease, or adhesive tape in the photo:
     * "grade": e.g. '98% Grade-A Clean', '90% Grade-B', or 'Moisture Detected'.
     * "cleanlinessNote": direct observation about cleanliness of items in the photo.
     * "bonusTip": practical tip to increase payout (e.g. 'Remove clear adhesive tape from cardboard boxes', 'Separate aluminium cans from iron cans', 'Ensure paper is stored dry').

Be strictly objective and accurate to the uploaded image.`;

      const { text, modelUsed } = await generateWithFallbackModels("/api/analyze-scrap", ai, (modelName) => ({
        model: modelName,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isScrapRecyclable: {
                type: Type.BOOLEAN,
                description: "Whether the photo contains recyclable scrap materials.",
              },
              detectedDescription: {
                type: Type.STRING,
                description: "Honest 1-2 sentence description of what is visible in the photograph.",
              },
              primaryTag: {
                type: Type.STRING,
                description: "Short tag summarizing the scrap or subject in the photo.",
              },
              primaryRatioText: {
                type: Type.STRING,
                description: "Material percentage breakdown string.",
              },
              overallConfidence: {
                type: Type.NUMBER,
                description: "Confidence percentage (e.g. 95.8).",
              },
              totalWeightKg: {
                type: Type.NUMBER,
                description: "Total estimated weight of scrap in kilograms.",
              },
              estimatedPriceMin: {
                type: Type.NUMBER,
                description: "Minimum estimated payout in INR.",
              },
              estimatedPriceMax: {
                type: Type.NUMBER,
                description: "Maximum estimated payout in INR.",
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    category: { type: Type.STRING },
                    percentage: { type: Type.NUMBER },
                    confidence: { type: Type.NUMBER },
                    estimatedWeightKg: { type: Type.NUMBER },
                    suggestedRatePerKg: { type: Type.NUMBER },
                    boxCoords: {
                      type: Type.OBJECT,
                      properties: {
                        top: { type: Type.STRING },
                        left: { type: Type.STRING },
                        width: { type: Type.STRING },
                        height: { type: Type.STRING },
                      },
                      required: ["top", "left", "width", "height"],
                    },
                  },
                  required: [
                    "id",
                    "name",
                    "category",
                    "percentage",
                    "confidence",
                    "estimatedWeightKg",
                    "suggestedRatePerKg",
                    "boxCoords",
                  ],
                },
              },
              purityAudit: {
                type: Type.OBJECT,
                properties: {
                  grade: { type: Type.STRING },
                  cleanlinessNote: { type: Type.STRING },
                  bonusTip: { type: Type.STRING },
                },
                required: ["grade", "cleanlinessNote", "bonusTip"],
              },
            },
            required: [
              "isScrapRecyclable",
              "detectedDescription",
              "primaryTag",
              "primaryRatioText",
              "overallConfidence",
              "totalWeightKg",
              "estimatedPriceMin",
              "estimatedPriceMax",
              "items",
              "purityAudit",
            ],
          },
        },
      }));

      const parsedData = JSON.parse(text);

      // Save to 24-hr cache
      visionAnalysisCache.set(cacheKey, { analysis: parsedData, timestamp: Date.now() });

      return res.json({
        success: true,
        cached: false,
        analysis: parsedData,
        modelUsed,
        maxDailyLimit: quota.maxLimit,
        remainingDailyQuota: Math.max(0, quota.maxLimit - quota.currentCount),
      });
    } catch (err) {
      console.error("[Gemini] /api/analyze-scrap error:", err);
      return res.status(500).json({
        success: false,
        error: "ANALYSIS_FAILED",
        message: "Unable to analyze the image right now. Please try again shortly.",
      });
    }
  });

  // Dedicated "Anything else?" High-Value Household Upsell Scanner Route
  // Strictly detects e-waste, metals, books, old clothes, and small appliances;
  // never fabricates or silently returns fallback items if nothing is found or AI fails.
  app.post(
    "/api/suggest-high-value-items",
    ...aiRouteMiddlewares,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { image, cityName } = req.body || {};
        if (!image || typeof image !== "string") {
          return res.status(400).json({
            success: false,
            error: "INVALID_IMAGE",
            message: "Please upload a valid JPEG, PNG, or WebP photo.",
          });
        }

        const match = image.match(DATA_URL_IMAGE_REGEX);
        if (!match) {
          return res.status(400).json({
            success: false,
            error: "UNSUPPORTED_IMAGE_FORMAT",
            message: "Only JPEG, PNG, or WebP base64 data URLs are accepted.",
          });
        }

        const mimeType = match[1];
        const base64Data = match[2].replace(/\s+/g, "");
        const decodedBytes = Buffer.byteLength(base64Data, "base64");
        if (decodedBytes <= 0 || decodedBytes > MAX_IMAGE_PAYLOAD_BYTES) {
          return res.status(413).json({
            success: false,
            error: "IMAGE_TOO_LARGE",
            message: "Photo must be 8 MB or smaller. Please upload a smaller image.",
          });
        }

        const ai = getGenAI();
        if (!ai) {
          console.error(
            "[Gemini] /api/suggest-high-value-items called without GEMINI_API_KEY configured."
          );
          return res.status(503).json({
            success: false,
            error: "SERVICE_UNAVAILABLE",
            message:
              "AI photo scanner is temporarily unavailable. No items were added — you can still pick items manually below.",
          });
        }

        const safeCity =
          typeof cityName === "string" && cityName.trim()
            ? cityName.trim().slice(0, 60)
            : "Bengaluru";

        // 1. Check 24-hour in-memory cache keyed separately for high-value upsell scans
        const imageHash = crypto.createHash("sha256").update(base64Data).digest("hex");
        const cacheKey = `upsell:${safeCity}:${imageHash}`;
        const cached = visionAnalysisCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
          console.log(
            `[Gemini Cache] Serving cached high-value upsell scan for ${imageHash.slice(0, 10)} in ${safeCity}`
          );
          return res.json({
            success: true,
            cached: true,
            ...cached.analysis,
            modelUsed: "cache",
            maxDailyLimit: MAX_AI_CALLS_PER_USER_PER_DAY,
          });
        }

        // 2. Enforce configurable per-user daily AI quota
        const userKey = req.uid || req.ip || "anonymous";
        const quota = checkAndIncrementUserAiCalls(userKey);
        if (!quota.allowed) {
          return res.status(429).json({
            success: false,
            error: "DAILY_AI_QUOTA_EXCEEDED",
            maxDailyLimit: quota.maxLimit,
            message: `Daily AI scan limit reached (${quota.maxLimit} scans/day). You can still add high-value items manually below.`,
          });
        }

        const promptText = `You are a truthful Indian household scrap auditor helping residents spot HIGHER-VALUE add-on recyclables in ${safeCity}.
Inspect this photograph carefully and look ONLY for items in these 5 high-value household categories:
1. E-waste:
   - 'ewaste-laptop' (Old laptops, desktop towers, monitors, computer CPUs)
   - 'ewaste-mobile' (Old smartphones, tablets, feature phones)
   - 'ewaste-battery' (Inverter, UPS, or vehicle lead-acid batteries)
2. Metals:
   - 'metal-copper' (Copper wire, AC copper pipes, motor windings)
   - 'metal-brass' (Brass utensils, puja lamps, brass valves/fittings)
   - 'metal-aluminum' (Aluminium vessels, cookers, beverage cans, window frames)
   - 'metal-iron' (Iron/steel rods, grills, broken racks, cast-iron pans)
3. Books:
   - 'paper-books' (Textbooks, notebooks, novels, office paper stacks)
4. Old clothes:
   - 'clothes-textile' (Stacks or bags of old cotton clothes, bedsheets, towels, curtains)
5. Small appliances:
   - 'ewaste-appliances' (Broken mixer grinders, irons, toasters, kettles, microwaves, fans, chargers/cables)

STRICT ACCURACY RULES:
- ONLY return items that are clearly visible in the photo.
- NEVER guess, invent, or default to copper or any other item if it is not actually shown.
- If the photo shows something unrelated (selfie, pet, empty room, food, scenery) OR only low-value scrap not in the 5 groups above, set "foundHighValueItems": false, "suggestions": [], and explain honestly what you saw in "summary".
- For every clearly visible matching item, use one of the exact catalog IDs listed above, estimate a realistic household weight in kg (0.5 to 50), and provide a concise 1-sentence reason.`;

        const { text, modelUsed } = await generateWithFallbackModels(
          "/api/suggest-high-value-items",
          ai,
          (modelName) => ({
            model: modelName,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: base64Data,
                  },
                },
                {
                  text: promptText,
                },
              ],
            },
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  foundHighValueItems: {
                    type: Type.BOOLEAN,
                    description:
                      "True ONLY if one or more items from the 5 high-value categories are clearly visible.",
                  },
                  summary: {
                    type: Type.STRING,
                    description:
                      "Short honest summary of what was spotted or why no high-value items were detected.",
                  },
                  suggestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        name: { type: Type.STRING },
                        categoryGroup: { type: Type.STRING },
                        estimatedWeightKg: { type: Type.NUMBER },
                        confidence: { type: Type.NUMBER },
                        reason: { type: Type.STRING },
                      },
                      required: [
                        "id",
                        "name",
                        "categoryGroup",
                        "estimatedWeightKg",
                        "confidence",
                        "reason",
                      ],
                    },
                  },
                },
                required: ["foundHighValueItems", "summary", "suggestions"],
              },
            },
          })
        );

        const parsed = JSON.parse(text) as {
          foundHighValueItems?: boolean;
          summary?: string;
          suggestions?: Array<{
            id: string;
            name: string;
            categoryGroup: string;
            estimatedWeightKg: number;
            confidence: number;
            reason: string;
          }>;
        };

        // Strictly keep only valid catalog IDs and realistic positive weights
        const validSuggestions = Array.isArray(parsed.suggestions)
          ? parsed.suggestions
              .filter(
                (s) =>
                  s &&
                  typeof s.id === "string" &&
                  HIGH_VALUE_UPSELL_CATALOG_IDS.has(s.id) &&
                  Number(s.estimatedWeightKg) > 0
              )
              .map((s) => ({
                id: s.id,
                name: String(s.name || s.id).slice(0, 120),
                categoryGroup: String(s.categoryGroup || "high-value").slice(0, 40),
                estimatedWeightKg: Number(
                  Math.min(50, Math.max(0.5, Number(s.estimatedWeightKg) || 1)).toFixed(1)
                ),
                confidence: Math.min(99, Math.max(50, Math.round(Number(s.confidence) || 85))),
                reason: String(s.reason || "").slice(0, 200),
              }))
          : [];

        const normalizedResult = {
          foundHighValueItems: Boolean(parsed.foundHighValueItems && validSuggestions.length > 0),
          summary:
            typeof parsed.summary === "string" && parsed.summary.trim()
              ? parsed.summary.trim().slice(0, 240)
              : validSuggestions.length > 0
              ? `Detected ${validSuggestions.length} high-value recyclable item(s) in your photo.`
              : "No high-value recyclables (e-waste, metals, books, old clothes, or small appliances) were clearly detected in this photo.",
          suggestions: validSuggestions,
        };

        visionAnalysisCache.set(cacheKey, { analysis: normalizedResult, timestamp: Date.now() });

        return res.json({
          success: true,
          cached: false,
          ...normalizedResult,
          modelUsed,
          maxDailyLimit: quota.maxLimit,
          remainingDailyQuota: Math.max(0, quota.maxLimit - quota.currentCount),
        });
      } catch (err) {
        console.error("[Gemini] /api/suggest-high-value-items error:", err);
        return res.status(500).json({
          success: false,
          error: "UPSELL_VISION_FAILED",
          message:
            "Could not scan your photo right now. No items were added — you can still pick items manually below.",
        });
      }
    }
  );

  // Multilingual Voice Scrap Assistant Route
  app.post("/api/voice-assistant", ...aiRouteMiddlewares, async (req: AuthenticatedRequest, res) => {
    try {
      const { transcript, language, cityName } = req.body || {};
      if (!transcript || typeof transcript !== "string" || !transcript.trim()) {
        return res.status(400).json({
          success: false,
          error: "INVALID_REQUEST",
          message: "Please provide a spoken or typed scrap pickup command.",
        });
      }

      const safeTranscript = transcript.trim().slice(0, 1500);
      const safeLanguage =
        typeof language === "string" && language.trim() ? language.trim().slice(0, 40) : "English";
      const safeCity =
        typeof cityName === "string" && cityName.trim() ? cityName.trim().slice(0, 60) : "Bengaluru";

      const validItemIds = [
        "paper-newspaper",
        "paper-books",
        "cardboard-carton",
        "plastic-pet",
        "plastic-hard",
        "metal-iron",
        "metal-aluminium",
        "metal-brass",
        "metal-copper",
        "ewaste-misc",
        "ewaste-laptops",
        "appliances-small",
        "appliances-large",
        "glass-bottles",
      ];

      const ai = getGenAI();
      if (!ai) {
        console.error("[Gemini] /api/voice-assistant called without GEMINI_API_KEY configured.");
        return res.status(503).json({
          success: false,
          error: "SERVICE_UNAVAILABLE",
          message: "Voice assistant service is temporarily unavailable.",
        });
      }

      // Check 24-hour cache first so identical voice queries avoid burning Gemini quota
      const voiceHash = crypto
        .createHash("sha256")
        .update(`${safeCity}|${safeLanguage}|${safeTranscript.toLowerCase()}`)
        .digest("hex");
      const voiceCacheKey = `voice:${voiceHash}`;
      const cachedVoice = visionAnalysisCache.get(voiceCacheKey);
      if (cachedVoice && Date.now() - cachedVoice.timestamp < CACHE_TTL_MS) {
        return res.json({
          success: true,
          cached: true,
          result: cachedVoice.analysis,
          maxDailyLimit: MAX_AI_CALLS_PER_USER_PER_DAY,
        });
      }

      const userKey = req.uid || req.ip || "anonymous";
      const quota = checkAndIncrementUserAiCalls(userKey);
      if (!quota.allowed) {
        return res.status(429).json({
          success: false,
          error: "DAILY_AI_QUOTA_EXCEEDED",
          maxDailyLimit: quota.maxLimit,
          message: `Daily limit of ${quota.maxLimit} AI requests reached for your account. Please try again tomorrow.`,
        });
      }

      const prompt = `You are ReScrap's friendly multilingual Indian doorstep recycling voice assistant for ${safeCity}.
User spoke/typed in ${safeLanguage}:
"${safeTranscript}"

Extract scrap items, weights in kg, pickup day ('today' | 'tomorrow' | 'day_after'), and preferred time slot ('08:00 AM - 10:00 AM' | '11:00 AM - 01:00 PM' | '02:00 PM - 04:00 PM' | '05:00 PM - 07:00 PM').
Map every detected itemId strictly to one of: ${validItemIds.join(", ")}.
Write a warm, clear conversational reply in the user's selected language (${safeLanguage}) summarizing items & confirming they can apply this straight to their pickup cart.`;

      const { text } = await generateWithFallbackModels("/api/voice-assistant", ai, (modelName) => ({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyText: { type: Type.STRING },
              language: { type: Type.STRING },
              preferredSlot: { type: Type.STRING },
              pickupDay: { type: Type.STRING },
              summary: { type: Type.STRING },
              detectedItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    itemName: { type: Type.STRING },
                    weightKg: { type: Type.NUMBER },
                  },
                  required: ["itemId", "itemName", "weightKg"],
                },
              },
            },
            required: [
              "replyText",
              "language",
              "preferredSlot",
              "pickupDay",
              "summary",
              "detectedItems",
            ],
          },
        },
      }));

      const parsedVoice = JSON.parse(text);
      visionAnalysisCache.set(voiceCacheKey, { analysis: parsedVoice, timestamp: Date.now() });

      return res.json({
        success: true,
        cached: false,
        result: parsedVoice,
        maxDailyLimit: quota.maxLimit,
        remainingDailyQuota: Math.max(0, quota.maxLimit - quota.currentCount),
      });
    } catch (err) {
      console.error("[Gemini] /api/voice-assistant error:", err);
      return res.status(500).json({
        success: false,
        error: "VOICE_ASSISTANT_FAILED",
        message: "Unable to process voice command right now. Please try again shortly.",
      });
    }
  });

  // E-Waste & Appliance Diagnostic Pricer Route
  app.post("/api/ewaste-diagnostic", ...aiRouteMiddlewares, async (req: AuthenticatedRequest, res) => {
    try {
      const { deviceType, brandTier, ageYears, condition, cityName } = req.body || {};
      if (!deviceType || typeof deviceType !== "string" || !deviceType.trim()) {
        return res.status(400).json({
          success: false,
          error: "INVALID_REQUEST",
          message: "Device type is required.",
        });
      }

      const safeDevice = deviceType.trim().slice(0, 120);
      const safeBrand =
        typeof brandTier === "string" && brandTier.trim()
          ? brandTier.trim().slice(0, 60)
          : "Tier-1 Global";
      const safeCondition =
        typeof condition === "string" && condition.trim()
          ? condition.trim().slice(0, 60)
          : "Non-Working / Dead Board";
      const safeCity =
        typeof cityName === "string" && cityName.trim() ? cityName.trim().slice(0, 60) : "Bengaluru";
      const safeAge =
        typeof ageYears === "number" && Number.isFinite(ageYears)
          ? Math.min(50, Math.max(0, ageYears))
          : 4;

      const ai = getGenAI();
      if (!ai) {
        console.error("[Gemini] /api/ewaste-diagnostic called without GEMINI_API_KEY configured.");
        return res.status(503).json({
          success: false,
          error: "SERVICE_UNAVAILABLE",
          message: "E-waste diagnostic service is temporarily unavailable.",
        });
      }

      const diagHash = crypto
        .createHash("sha256")
        .update(`${safeCity}|${safeDevice.toLowerCase()}|${safeBrand}|${safeAge}|${safeCondition}`)
        .digest("hex");
      const diagCacheKey = `ewaste:${diagHash}`;
      const cachedDiag = visionAnalysisCache.get(diagCacheKey);
      if (cachedDiag && Date.now() - cachedDiag.timestamp < CACHE_TTL_MS) {
        return res.json({
          success: true,
          cached: true,
          quote: cachedDiag.analysis,
          maxDailyLimit: MAX_AI_CALLS_PER_USER_PER_DAY,
        });
      }

      const userKey = req.uid || req.ip || "anonymous";
      const quota = checkAndIncrementUserAiCalls(userKey);
      if (!quota.allowed) {
        return res.status(429).json({
          success: false,
          error: "DAILY_AI_QUOTA_EXCEEDED",
          maxDailyLimit: quota.maxLimit,
          message: `Daily limit of ${quota.maxLimit} AI requests reached for your account. Please try again tomorrow.`,
        });
      }

      const prompt = `You are an authorized CPCB-compliant Indian E-Waste & Appliance Recovery Valuator in ${safeCity}.
Evaluate:
- Device: ${safeDevice}
- Brand Tier: ${safeBrand}
- Age: ${safeAge} years
- Condition: ${safeCondition}

Provide realistic Indian market values in INR:
1. "estimatedScrapValueInr": raw commodity metal/PCB dismantling payout in INR.
2. "refurbishValueInr": circular refurbish resale value if reusable (higher if working/minor fault, closer to scrap if dead).
3. "recommendedTrack": either "Circular Refurbish" or "Certified Component Recovery".
4. "wipeCertificateLevel": NIST-800-88 / DoD 5220.22-M tier string (or "Compressor & Refrigerant Eco-Recovery" for white goods).
5. "recoverableMetals": 3-4 key metals/components with exact realistic grams and INR value.
6. "auditSummary": 2 concise sentences explaining the valuation.
7. "safetyNote": 1 concise compliance/handling tip.`;

      const { text } = await generateWithFallbackModels("/api/ewaste-diagnostic", ai, (modelName) => ({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              estimatedScrapValueInr: { type: Type.NUMBER },
              refurbishValueInr: { type: Type.NUMBER },
              recommendedTrack: { type: Type.STRING },
              wipeCertificateLevel: { type: Type.STRING },
              auditSummary: { type: Type.STRING },
              safetyNote: { type: Type.STRING },
              recoverableMetals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    metal: { type: Type.STRING },
                    grams: { type: Type.NUMBER },
                    valueInr: { type: Type.NUMBER },
                  },
                  required: ["metal", "grams", "valueInr"],
                },
              },
            },
            required: [
              "estimatedScrapValueInr",
              "refurbishValueInr",
              "recommendedTrack",
              "wipeCertificateLevel",
              "auditSummary",
              "safetyNote",
              "recoverableMetals",
            ],
          },
        },
      }));

      const parsedQuote = JSON.parse(text);
      visionAnalysisCache.set(diagCacheKey, { analysis: parsedQuote, timestamp: Date.now() });

      return res.json({
        success: true,
        cached: false,
        quote: parsedQuote,
        maxDailyLimit: quota.maxLimit,
        remainingDailyQuota: Math.max(0, quota.maxLimit - quota.currentCount),
      });
    } catch (err) {
      console.error("[Gemini] /api/ewaste-diagnostic error:", err);
      return res.status(500).json({
        success: false,
        error: "DIAGNOSTIC_FAILED",
        message: "Unable to calculate e-waste valuation right now. Please try again shortly.",
      });
    }
  });

  // Vite middleware for development vs static asset serving in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
