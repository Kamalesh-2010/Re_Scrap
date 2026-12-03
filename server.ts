import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, build as buildViteBundle } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import dotenv from "dotenv";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import {
  initializeApp as initializeAdminApp,
  getApps as getAdminApps,
  getApp as getAdminApp,
} from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";

import crypto from "crypto";
import zlib from "zlib";
import {
  ECONOMICS_CONFIG,
  computeSafeResidentRateFromMandi,
  computeSafeSmallPickupFee,
} from "./src/config/economicsConfig";
import { buildWindowsLauncherPeHeader } from "./src/server/windowsExeBuilder";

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
// Verified active model IDs per @google/genai skill: gemini-4-hydrogen, gemini-3.1-flash-lite.
const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
const FALLBACK_GEMINI_MODEL = "gemini-3.1-flash-lite";
const SECONDARY_FALLBACK_GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_CANDIDATE_MODELS: string[] = Array.from(
  new Set(
    [
      DEFAULT_GEMINI_MODEL,
      FALLBACK_GEMINI_MODEL,
      process.env.GEMINI_MODEL?.trim(),
      SECONDARY_FALLBACK_GEMINI_MODEL,
    ].filter((m): m is string => Boolean(m && m.length > 0))
  )
);

function getModelThinkingConfig(modelName: string): { thinkingConfig?: { thinkingLevel: ThinkingLevel } } {
  if (modelName.startsWith("gemini-4-")) {
    return { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };
  }
  return {};
}

// Canonical catalog item ID mapping aligned 1:1 with SCRAP_ITEMS in src/data/mockData.ts
const CANONICAL_SCRAP_ITEM_IDS = Object.keys(ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg);
const CANONICAL_SCRAP_ID_SET = new Set(CANONICAL_SCRAP_ITEM_IDS);

const SCRAP_ITEM_ID_ALIASES: Record<string, string> = {
  "metal-aluminium": "metal-aluminum",
  "ewaste-laptops": "ewaste-laptop",
  "ewaste-misc": "ewaste-appliances",
  "appliances-small": "ewaste-appliances",
  "appliances-large": "ewaste-appliances",
  "appliances": "ewaste-appliances",
};

function normalizeScrapItemId(rawId: unknown): string {
  const cleaned = typeof rawId === "string" ? rawId.trim().toLowerCase() : "";
  if (!cleaned) return "cardboard-carton";
  if (CANONICAL_SCRAP_ID_SET.has(cleaned)) return cleaned;
  if (cleaned in SCRAP_ITEM_ID_ALIASES) return SCRAP_ITEM_ID_ALIASES[cleaned];
  return cleaned;
}

function normalizeScrapCategory(rawCategory: unknown, itemId: string): string {
  const cleaned = typeof rawCategory === "string" ? rawCategory.trim().toLowerCase() : "";
  if (cleaned === "appliances") return "ewaste";
  if (["paper", "cardboard", "plastic", "metal", "ewaste", "glass", "all"].includes(cleaned)) {
    return cleaned;
  }
  if (itemId.startsWith("paper-")) return "paper";
  if (itemId.startsWith("cardboard-")) return "cardboard";
  if (itemId.startsWith("plastic-")) return "plastic";
  if (itemId.startsWith("metal-")) return "metal";
  if (itemId.startsWith("ewaste-")) return "ewaste";
  if (itemId.startsWith("glass-")) return "glass";
  return "all";
}

function clampVisionSuggestedRate(itemId: string, rawSuggestedRate: number, mandiRateOverride?: number): number {
  const mandiRate =
    typeof mandiRateOverride === "number" && Number.isFinite(mandiRateOverride) && mandiRateOverride > 0
      ? mandiRateOverride
      : ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[itemId];

  const numericRate = Number.isFinite(rawSuggestedRate) && rawSuggestedRate > 0 ? rawSuggestedRate : 1;
  if (typeof mandiRate !== "number" || !Number.isFinite(mandiRate) || mandiRate <= 0) {
    return Number(Math.max(1, numericRate).toFixed(1));
  }

  // Never exceed mandiRate * 0.98 * 0.98 - 2.9 - 1.5 (all values sourced from ECONOMICS_CONFIG)
  const netRealizedMandi =
    mandiRate * ECONOMICS_CONFIG.mandiRealisationFactor * (1 - ECONOMICS_CONFIG.weighingLossPct / 100);
  const variablePerKgCost =
    ECONOMICS_CONFIG.partnerRatePerKgInr + ECONOMICS_CONFIG.transportToMandiPerKgInr;
  const maxFormulaRate =
    netRealizedMandi - variablePerKgCost - ECONOMICS_CONFIG.autoProfitGuard.minProfitPerKgInr;
  const safeFlooredCap = computeSafeResidentRateFromMandi(mandiRate);
  const strictCap = Math.max(1, Math.min(maxFormulaRate, safeFlooredCap));

  return Number(Math.max(1, Math.min(numericRate, strictCap)).toFixed(1));
}

// Strict image data URL validation (blocks SSRF by allowing only inline JPEG/PNG/WebP under 8 MB)
const DATA_URL_IMAGE_REGEX = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/;
const MAX_IMAGE_PAYLOAD_BYTES = 8 * 1024 * 1024;

// Initialize Firebase Admin for stateless ID token verification (requires only projectId).
// Always prioritize firebase-applet-config.json so the expected JWT "aud" claim matches the client SDK.
const firebaseConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
let firebaseProjectId = "";
try {
  if (fs.existsSync(firebaseConfigPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf8"));
    if (
      typeof rawCfg?.projectId === "string" &&
      rawCfg.projectId.trim() &&
      rawCfg.projectId !== "remixed-project-id"
    ) {
      firebaseProjectId = rawCfg.projectId.trim();
    }
  }
} catch (err) {
  console.error("Failed to load firebase-applet-config.json on server:", err);
}
if (!firebaseProjectId && process.env.FIREBASE_PROJECT_ID?.trim()) {
  firebaseProjectId = process.env.FIREBASE_PROJECT_ID.trim();
}

const adminApp = getAdminApps().length
  ? getAdminApp()
  : initializeAdminApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);
const adminAuth = getAdminAuth(adminApp);

interface AuthenticatedRequest extends express.Request {
  uid?: string;
  userEmail?: string;
  emailVerified?: boolean;
}

const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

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
    req.userEmail = typeof decoded.email === "string" ? decoded.email.toLowerCase() : undefined;
    req.emailVerified = Boolean(decoded.email_verified);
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

function requireAdminUser(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  if (!req.uid || !req.userEmail || req.emailVerified !== true || !ADMIN_EMAILS.has(req.userEmail)) {
    return res.status(403).json({
      success: false,
      error: "ADMIN_REQUIRED",
      message: "Admin sign-in is required to verify and autofill live mandi rates.",
    });
  }
  return next();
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

const modelQuotaCooldownUntil = new Map<string, number>();
let searchGroundingCooldownUntil = 0;

function isQuotaExhaustedError(err: unknown): boolean {
  const anyErr = err as any;
  const code = Number(anyErr?.status || anyErr?.code || 0);
  const msg = typeof anyErr?.message === "string" ? anyErr.message : String(err || "");
  return code === 429 || /RESOURCE_EXHAUSTED|exceeded your current quota|\b429\b/i.test(msg);
}

function isModelNotFoundError(err: unknown): boolean {
  const anyErr = err as any;
  const code = Number(anyErr?.status || anyErr?.code || 0);
  const msg = typeof anyErr?.message === "string" ? anyErr.message : String(err || "");
  return (
    code === 404 ||
    /NOT_FOUND|models\/[^\s]+ is not found|model not found|\b404\b/i.test(msg)
  );
}

async function generateWithFallbackModels(
  routeName: string,
  ai: GoogleGenAI,
  buildParams: (modelName: string) => Parameters<GoogleGenAI["models"]["generateContent"]>[0]
): Promise<{ text: string; modelUsed: string }> {
  let lastError: unknown = null;
  const now = Date.now();

  for (const modelName of GEMINI_CANDIDATE_MODELS) {
    const cooldownUntil = modelQuotaCooldownUntil.get(modelName) || 0;
    if (cooldownUntil > now) {
      continue;
    }
    try {
      const response = await ai.models.generateContent(buildParams(modelName));
      if (response && response.text) {
        console.log(`[Gemini] ${routeName} responded using model: ${modelName}`);
        return { text: response.text, modelUsed: modelName };
      }
    } catch (err) {
      lastError = err;
      if (isQuotaExhaustedError(err)) {
        modelQuotaCooldownUntil.set(modelName, Date.now() + 5 * 60 * 1000);
        console.log(`[Gemini] ${routeName} quota reached on ${modelName}; trying next fallback.`);
      } else if (isModelNotFoundError(err)) {
        modelQuotaCooldownUntil.set(modelName, Date.now() + 30 * 60 * 1000);
        console.log(
          `[Gemini] ${routeName} model not found (${modelName}); cooling down for 30m and trying next fallback.`
        );
      } else {
        console.log(
          `[Gemini] ${routeName} unavailable on ${modelName}: ${
            err instanceof Error ? err.message.slice(0, 120) : "request failed"
          }`
        );
      }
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
     * "id": MUST be one of these exact ReScrap catalog IDs: ('cardboard-carton', 'cardboard-heavy', 'paper-newspaper', 'paper-books', 'paper-magazines', 'plastic-pet', 'plastic-hard', 'plastic-soft', 'metal-iron', 'metal-aluminum', 'metal-brass', 'metal-copper', 'ewaste-laptop', 'ewaste-mobile', 'ewaste-battery', 'ewaste-appliances', 'clothes-textile', 'glass-bottles'). Map any household appliance (mixers, microwaves, fans, irons, washing machines, TVs) to 'ewaste-appliances'.
     * "name": specific name of the item.
     * "category": 'cardboard', 'paper', 'plastic', 'metal', 'ewaste', 'glass', or 'all'.
     * "percentage": share of total pile (sum to ~100).
     * "confidence": confidence between 80 and 99.
     * "estimatedWeightKg": realistic weight in kilograms based on visual volume, thickness, and density in Indian homes.
     * "suggestedRatePerKg": profitable household buy rate in Indian Rupees for ${safeCity}. Never quote above these profitable buy rates: Cardboard ₹9.5/kg, Heavy Cardboard ₹10.5/kg, Newspaper ₹13.5/kg, Books ₹14.5/kg, Magazines ₹7.5/kg, PET bottles ₹17.5/kg, Hard Plastic ₹16.5/kg, Soft Plastic ₹7/kg, Iron ₹29/kg, Aluminium ₹125/kg, Copper ₹520/kg, Brass ₹360/kg, Old Laptops ₹145/kg, Old Phones ₹240/kg, Batteries ₹98/kg, Household Appliances ₹42/kg, Cotton Clothes ₹7.5/kg, Glass Bottles ₹1/kg.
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

      // Normalize item IDs to exact SCRAP_ITEMS catalog IDs & clamp suggestedRatePerKg to profitable ceiling
      if (Array.isArray(parsedData?.items)) {
        let clampedTotalPayout = 0;
        let clampedTotalWeight = 0;
        parsedData.items = parsedData.items.map((item: any) => {
          const normalizedId = normalizeScrapItemId(item?.id);
          const normalizedCategory = normalizeScrapCategory(item?.category, normalizedId);
          const liveMandiForItem =
            dailyMandiSnapshot?.mandiRatesByItemId?.[normalizedId] ??
            ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[normalizedId];
          const clampedRate = clampVisionSuggestedRate(
            normalizedId,
            Number(item?.suggestedRatePerKg),
            liveMandiForItem
          );
          const safeWeight = Number(
            Math.max(0.1, Number(item?.estimatedWeightKg) || 0).toFixed(1)
          );
          clampedTotalWeight += safeWeight;
          clampedTotalPayout += safeWeight * clampedRate;
          return {
            ...item,
            id: normalizedId,
            category: normalizedCategory,
            estimatedWeightKg: safeWeight,
            suggestedRatePerKg: clampedRate,
          };
        });

        if (parsedData.isScrapRecyclable && parsedData.items.length > 0) {
          parsedData.totalWeightKg = Number(clampedTotalWeight.toFixed(1));
          const computedMin = Math.max(1, Math.floor(clampedTotalPayout * 0.92));
          const computedMax = Math.max(computedMin, Math.ceil(clampedTotalPayout));
          parsedData.estimatedPriceMin = Math.min(
            Number(parsedData.estimatedPriceMin) || computedMin,
            computedMin
          );
          parsedData.estimatedPriceMax = Math.min(
            Number(parsedData.estimatedPriceMax) || computedMax,
            computedMax
          );
          if (parsedData.estimatedPriceMin > parsedData.estimatedPriceMax) {
            parsedData.estimatedPriceMin = Math.floor(parsedData.estimatedPriceMax * 0.92);
          }
        }
      }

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

      const validItemIds = CANONICAL_SCRAP_ITEM_IDS;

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
      if (Array.isArray(parsedVoice?.detectedItems)) {
        parsedVoice.detectedItems = parsedVoice.detectedItems.map((it: any) => ({
          ...it,
          itemId: normalizeScrapItemId(it?.itemId),
        }));
      }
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

  // Admin Daily Mandi Rate Verification & Autofill (Gemini Live Search + Deterministic Economics Audit)
  const CITY_MANDI_MULTIPLIERS: Record<string, number> = {
    bengaluru: 1.0,
    bangalore: 1.0,
    mumbai: 1.05,
    "delhi ncr": 1.02,
    delhi: 1.02,
    hyderabad: 0.98,
    chennai: 0.99,
    pune: 1.01,
    kolkata: 0.97,
    ahmedabad: 0.99,
  };

  function runDeterministicMandiAudit(params: {
    city: string;
    effectiveDate: string;
    items: Array<{
      itemId: string;
      name: string;
      category: string;
      householdRatePerKg: number;
      manualMandiRatePerKg: number;
    }>;
    mandiRealisationFactor: number;
    weighingLossPct: number;
    transportToMandiPerKgInr: number;
    partnerRatePerKgInr: number;
  }) {
    const cityMultiplier =
      CITY_MANDI_MULTIPLIERS[params.city.trim().toLowerCase()] ?? 1.0;
    const variablePerKgCost = params.partnerRatePerKgInr + params.transportToMandiPerKgInr;
    let thinCount = 0;

    const auditedItems = params.items.map((inputItem) => {
      const baseBenchmark =
        ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[inputItem.itemId] ??
        inputItem.manualMandiRatePerKg;
      const suggestedMandi = Number(
        Math.max(1, Math.round(baseBenchmark * cityMultiplier * 2) / 2).toFixed(1)
      );
      const lowBand = Math.max(1, Math.floor(suggestedMandi * 0.95));
      const highBand = Math.max(lowBand + 1, Math.ceil(suggestedMandi * 1.05));

      const safeHousehold = computeSafeResidentRateFromMandi(suggestedMandi, {
        mandiRealisationFactor: params.mandiRealisationFactor,
        weighingLossPct: params.weighingLossPct,
        partnerRatePerKgInr: params.partnerRatePerKgInr,
        transportToMandiPerKgInr: params.transportToMandiPerKgInr,
      });

      const realizedNet = Number(
        (
          suggestedMandi *
          params.mandiRealisationFactor *
          (1 - params.weighingLossPct / 100)
        ).toFixed(2)
      );
      const safeNetSpread = Number((realizedNet - safeHousehold - variablePerKgCost).toFixed(2));
      const currentNetSpread = Number(
        (realizedNet - inputItem.householdRatePerKg - variablePerKgCost).toFixed(2)
      );

      let status: "verified" | "too_high" | "too_low" | "thin_margin" = "verified";
      if (
        inputItem.householdRatePerKg > safeHousehold ||
        currentNetSpread < ECONOMICS_CONFIG.autoProfitGuard.minProfitPerKgInr
      ) {
        status = "thin_margin";
        thinCount += 1;
      } else if (inputItem.manualMandiRatePerKg > suggestedMandi * 1.12) {
        status = "too_high";
      } else if (inputItem.manualMandiRatePerKg < suggestedMandi * 0.88) {
        status = "too_low";
      }

      const marginNote =
        status === "thin_margin"
          ? `Realized net ₹${realizedNet}/kg leaves ₹${currentNetSpread.toFixed(1)}/kg after variable costs; tighten buy rate to ₹${safeHousehold}/kg for +₹${safeNetSpread.toFixed(1)}/kg profit.`
          : `City benchmark ₹${suggestedMandi}/kg nets ₹${realizedNet}/kg realized (+₹${Math.max(currentNetSpread, safeNetSpread).toFixed(1)}/kg after ₹${variablePerKgCost.toFixed(1)}/kg partner & transport).`;

      return {
        itemId: inputItem.itemId,
        suggestedMandiRatePerKg: suggestedMandi,
        suggestedHouseholdRatePerKg: safeHousehold,
        status,
        marketRangeText: `₹${lowBand}–₹${highBand}/kg`,
        marginNote,
      };
    });

    const overallSummary = `Audited ${auditedItems.length} ${params.city} scrap categories for ${params.effectiveDate} at ${Math.round(
      params.mandiRealisationFactor * 100
    )}% mandi realisation and ${params.weighingLossPct}% weighing loss. ${
      thinCount > 0
        ? `${thinCount} category(s) had thin margins and were tightened to safe profitable buy ceilings.`
        : "All categories maintain healthy positive net spreads per kg."
    }`;

    return { overallSummary, items: auditedItems };
  }

  app.post(
    "/api/admin/verify-mandi-rates",
    requireFirebaseAuth,
    requireAdminUser,
    aiPerMinuteLimiter,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { cityName, effectiveDate, items, economicsParams } = req.body || {};
        const safeCity =
          typeof cityName === "string" && cityName.trim()
            ? cityName.trim().slice(0, 80)
            : "Bengaluru";
        const safeDate =
          typeof effectiveDate === "string" && effectiveDate.trim()
            ? effectiveDate.trim().slice(0, 32)
            : new Date().toISOString().slice(0, 10);

        if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
          return res.status(400).json({
            success: false,
            error: "INVALID_ITEMS",
            message: "Please provide between 1 and 20 scrap items to verify.",
          });
        }

        const sanitizedItems = items.map((it: any) => ({
          itemId: normalizeScrapItemId(it?.itemId),
          name: String(it?.name || it?.itemId || "").trim().slice(0, 120),
          category: String(it?.category || "all").trim().slice(0, 32),
          householdRatePerKg: Math.max(0.5, Math.min(10000, Number(it?.householdRatePerKg) || 15)),
          manualMandiRatePerKg: Math.max(
            0.5,
            Math.min(10000, Number(it?.manualMandiRatePerKg) || 20)
          ),
        }));

        const mandiRealisationFactor = Math.max(
          0.5,
          Math.min(1.0, Number(economicsParams?.mandiRealisationFactor) || ECONOMICS_CONFIG.mandiRealisationFactor)
        );
        const weighingLossPct = Math.max(
          0,
          Math.min(20, Number(economicsParams?.weighingLossPct) || ECONOMICS_CONFIG.weighingLossPct)
        );
        const transportToMandiPerKgInr = Math.max(
          0,
          Math.min(20, Number(economicsParams?.transportToMandiPerKgInr) || ECONOMICS_CONFIG.transportToMandiPerKgInr)
        );
        const partnerRatePerKgInr = Math.max(
          0,
          Math.min(50, Number(economicsParams?.partnerRatePerKgInr) || ECONOMICS_CONFIG.partnerRatePerKgInr)
        );
        const logisticsPerStopInr = Math.max(
          0,
          Math.min(500, Number(economicsParams?.logisticsPerStopInr) || 11)
        );
        const hostingAndAiCostPerBookingInr = Math.max(
          0,
          Math.min(100, Number(economicsParams?.hostingAndAiCostPerBookingInr) || ECONOMICS_CONFIG.hostingAndAiCostPerBookingInr)
        );

        const ai = getGenAI();
        if (!ai) {
          const audit = runDeterministicMandiAudit({
            city: safeCity,
            effectiveDate: safeDate,
            items: sanitizedItems,
            mandiRealisationFactor,
            weighingLossPct,
            transportToMandiPerKgInr,
            partnerRatePerKgInr,
          });
          return res.json({
            success: true,
            verificationMode: "economics_audit",
            geminiAvailable: false,
            geminiNotice:
              "GEMINI_API_KEY is not configured in Settings > Secrets, so rates were verified and autofilled using ReScrap's unit-economics & city mandi benchmark engine. Add GEMINI_API_KEY in Settings > Secrets to enable live Google Search market quotes.",
            city: safeCity,
            effectiveDate: safeDate,
            modelUsed: "economics-benchmark-engine",
            checkedAt: new Date().toISOString(),
            overallSummary: audit.overallSummary,
            items: audit.items,
            sources: [],
          });
        }

        const prompt = `You are a scrap commodity market analyst & unit-economics auditor for an Indian doorstep scrap collection startup operating in ${safeCity}, India (date: ${safeDate}).

Use Google Search to check current Indian wholesale scrap mandi prices (INR per kg) in ${safeCity} / India today for each item below (raddi/newspaper, old books/white paper, cardboard/gatta, PET bottles, aluminium scrap, iron/MS scrap, copper wire scrap, brass/pital scrap, old laptop/PCB e-waste, small broken appliances scrap).

Then compare the current market wholesale mandi rate against the admin's entered manual mandi rate and household buy rate using our real unit-economics formula:
- Realized wholesale rate per kg = wholesaleMandiRate * ${mandiRealisationFactor} * (1 - ${weighingLossPct}/100)
- Variable per-kg cost = ${transportToMandiPerKgInr} (mandi transport) + ${partnerRatePerKgInr} (partner pay above floor)
- Fixed per-stop cost = ₹${logisticsPerStopInr} (EV route logistics) + ₹${hostingAndAiCostPerBookingInr} (hosting/AI) + ₹${ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr} partner floor.

Items currently entered by Admin:
${JSON.stringify(sanitizedItems, null, 2)}

Return ONLY valid raw JSON (no markdown fences, no commentary outside JSON) with this exact structure:
{
  "overallSummary": "2-3 concise sentences summarizing today's scrap mandi rate alignment in ${safeCity} and which categories have healthy vs negative/thin unit margins.",
  "items": [
    {
      "itemId": "exact itemId from input",
      "suggestedMandiRatePerKg": 21.5,
      "suggestedHouseholdRatePerKg": 14.5,
      "status": "verified" | "too_high" | "too_low" | "thin_margin",
      "marketRangeText": "₹20–₹23/kg",
      "marginNote": "Concise 1-sentence note verifying market rate & net spread per kg after realisation and partner cost."
    }
  ]
}

Rules:
- Keep every input itemId in the returned "items" array in the exact same order.
- "suggestedMandiRatePerKg" must be the realistic current wholesale scrap mandi price in INR/kg for ${safeCity}/India.
- "suggestedHouseholdRatePerKg" must be a realistic resident buy price in INR/kg that keeps ReScrap's realized spread healthy (always strictly below suggestedMandiRatePerKg * ${mandiRealisationFactor} * (1 - ${weighingLossPct}/100)).
- Set status to:
  - "thin_margin" if the current household rate leaves realized net spread negative or below ₹2/kg after mandi transport
  - "too_high" if the admin's manualMandiRatePerKg is noticeably above current wholesale market range
  - "too_low" if the admin's manualMandiRatePerKg is noticeably below current wholesale market range
  - "verified" if manualMandiRatePerKg matches current wholesale range and margin is viable.`;

        const searchModels = Array.from(
          new Set(
            [
              "gemini-4-hydrogen",
              "gemini-3.1-flash-lite",
              process.env.GEMINI_MODEL?.trim(),
              "gemini-2.5-flash",
            ].filter((m): m is string => Boolean(m && m.length > 0))
          )
        );

        const verifyResponseSchema = {
          type: Type.OBJECT,
          properties: {
            overallSummary: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemId: { type: Type.STRING },
                  suggestedMandiRatePerKg: { type: Type.NUMBER },
                  suggestedHouseholdRatePerKg: { type: Type.NUMBER },
                  status: { type: Type.STRING },
                  marketRangeText: { type: Type.STRING },
                  marginNote: { type: Type.STRING },
                },
                required: [
                  "itemId",
                  "suggestedMandiRatePerKg",
                  "suggestedHouseholdRatePerKg",
                  "status",
                  "marketRangeText",
                  "marginNote",
                ],
              },
            },
          },
          required: ["overallSummary", "items"],
        };

        const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
          Promise.race([
            promise,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
            ),
          ]);

        const verifyCacheHash = crypto
          .createHash("sha256")
          .update(
            JSON.stringify({
              safeCity,
              safeDate,
              mandiRealisationFactor,
              weighingLossPct,
              items: sanitizedItems,
            })
          )
          .digest("hex");
        const verifyCacheKey = `verify-mandi:${verifyCacheHash}`;
        const cachedVerify = visionAnalysisCache.get(verifyCacheKey);
        if (cachedVerify && Date.now() - cachedVerify.timestamp < 15 * 60 * 1000) {
          return res.json(cachedVerify.analysis);
        }

        let rawText = "";
        let modelUsed = "";
        let groundingSources: { title: string; uri: string }[] = [];
        let lastError: unknown = null;
        let hitQuotaLimit = false;

        // Pass 1: Try Google Search grounding once (skip if in 10-min quota cooldown, and stop immediately on 429)
        if (Date.now() >= searchGroundingCooldownUntil) {
          const primarySearchModel = searchModels.find(
            (m) => (modelQuotaCooldownUntil.get(m) || 0) <= Date.now()
          );
          if (primarySearchModel) {
            try {
              const response = await withTimeout(
                ai.models.generateContent({
                  model: primarySearchModel,
                  contents: prompt,
                  config: {
                    ...getModelThinkingConfig(primarySearchModel),
                    tools: [{ googleSearch: {} }],
                  },
                }),
                18000,
                `verify-mandi-search:${primarySearchModel}`
              );
              if (response && response.text) {
                rawText = response.text;
                modelUsed = primarySearchModel;

                const chunks =
                  response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
                const seenUris = new Set<string>();
                groundingSources = [];
                for (const chunk of chunks) {
                  const uri = chunk?.web?.uri;
                  const title = chunk?.web?.title;
                  if (
                    typeof uri === "string" &&
                    /^https?:\/\//i.test(uri) &&
                    !seenUris.has(uri)
                  ) {
                    seenUris.add(uri);
                    groundingSources.push({
                      title:
                        typeof title === "string" && title.trim()
                          ? title.trim().slice(0, 120)
                          : uri.slice(0, 120),
                      uri: uri.slice(0, 400),
                    });
                    if (groundingSources.length >= 10) break;
                  }
                }
              }
            } catch (err) {
              lastError = err;
              if (isQuotaExhaustedError(err)) {
                hitQuotaLimit = true;
                searchGroundingCooldownUntil = Date.now() + 10 * 60 * 1000;
                modelQuotaCooldownUntil.set(primarySearchModel, Date.now() + 5 * 60 * 1000);
                console.log(
                  `[Gemini] /api/admin/verify-mandi-rates search quota reached on ${primarySearchModel}; cooling down search grounding for 10m.`
                );
              } else {
                console.log(
                  `[Gemini] /api/admin/verify-mandi-rates search skipped on ${primarySearchModel}: ${
                    err instanceof Error ? err.message.slice(0, 120) : "unavailable"
                  }`
                );
              }
            }
          }
        }

        // Resilient JSON extractor (handles markdown fences, citation markers like [1], and trailing commas)
        let parsed: any = null;
        const tryExtractJson = (text: string): any | null => {
          const trimmed = text.trim();
          const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
          const jsonCandidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
          const firstBrace = jsonCandidate.indexOf("{");
          const lastBrace = jsonCandidate.lastIndexOf("}");
          if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
            return null;
          }
          const slice = jsonCandidate.slice(firstBrace, lastBrace + 1);
          try {
            return JSON.parse(slice);
          } catch {
            try {
              const cleaned = slice
                .replace(/,\s*([}\]])/g, "$1")
                .replace(/:\s*(\d+(?:\.\d+)?)\s*\[\d+(?:,\s*\d+)*\]/g, ": $1");
              return JSON.parse(cleaned);
            } catch {
              return null;
            }
          }
        };

        if (rawText) {
          parsed = tryExtractJson(rawText);
        }

        // Pass 2: Structured JSON generation without Google Search tool (uses remaining non-cooled-down models)
        if (!parsed) {
          const structuredPrompt = rawText
            ? `Convert the following ${safeCity} scrap mandi verification notes into strict JSON matching the required schema, keeping every input itemId in order.\n\nInput items:\n${JSON.stringify(sanitizedItems, null, 2)}\n\nSearch notes:\n${rawText.slice(0, 4000)}`
            : `You are a scrap commodity market analyst & unit-economics auditor for an Indian doorstep scrap startup in ${safeCity}, India (${safeDate}).
Audit the admin's manual wholesale mandi rates and household buy rates using:
- Realized wholesale rate = wholesaleMandiRate * ${mandiRealisationFactor} * (1 - ${weighingLossPct}/100)
- Variable per-kg cost = ₹${transportToMandiPerKgInr} (mandi transport) + ₹${partnerRatePerKgInr} (partner pay)
- Fixed per-stop cost = ₹${logisticsPerStopInr} (EV route logistics) + ₹${hostingAndAiCostPerBookingInr} (hosting/AI) + ₹${ECONOMICS_CONFIG.partnerMinGuaranteePerStopInr} partner floor.

Items to verify (keep exact itemIds in order):
${JSON.stringify(sanitizedItems, null, 2)}

Provide realistic current ${safeCity}/India wholesale mandi rates (suggestedMandiRatePerKg), safe household buy rates (suggestedHouseholdRatePerKg), marketRangeText, status ('verified' | 'too_high' | 'too_low' | 'thin_margin'), concise marginNote, and overallSummary.`;

          try {
            const fallbackRes = await generateWithFallbackModels(
              "/api/admin/verify-mandi-rates-json-fallback",
              ai,
              (modelName) => ({
                model: modelName,
                contents: structuredPrompt,
                config: {
                  ...getModelThinkingConfig(modelName),
                  responseMimeType: "application/json",
                  responseSchema: verifyResponseSchema,
                },
              })
            );
            modelUsed = modelUsed ? `${modelUsed} + ${fallbackRes.modelUsed}` : fallbackRes.modelUsed;
            parsed = tryExtractJson(fallbackRes.text);
          } catch (fallbackErr) {
            lastError = fallbackErr;
            if (isQuotaExhaustedError(fallbackErr)) {
              hitQuotaLimit = true;
            }
          }
        }

        // Pass 3: If Gemini quota is exhausted or unreachable, transparently fall back to deterministic economics audit
        if (!parsed) {
          const audit = runDeterministicMandiAudit({
            city: safeCity,
            effectiveDate: safeDate,
            items: sanitizedItems,
            mandiRealisationFactor,
            weighingLossPct,
            transportToMandiPerKgInr,
            partnerRatePerKgInr,
          });
          const geminiNotice = hitQuotaLimit || isQuotaExhaustedError(lastError)
            ? "Gemini API quota limit reached (429). Rates were audited and autofilled using ReScrap's unit-economics & city mandi benchmark engine. Upgrade or attach a billing-enabled API key in Settings > Secrets for higher Gemini quota."
            : "Live Gemini verification is temporarily unavailable. Rates were audited and autofilled using ReScrap's unit-economics & city mandi benchmark engine.";

          const auditPayload = {
            success: true,
            verificationMode: "economics_audit",
            geminiAvailable: false,
            geminiNotice,
            city: safeCity,
            effectiveDate: safeDate,
            modelUsed: "economics-benchmark-engine",
            checkedAt: new Date().toISOString(),
            overallSummary: audit.overallSummary,
            items: audit.items,
            sources: groundingSources,
          };
          return res.json(auditPayload);
        }

        const returnedItems = Array.isArray(parsed?.items) ? parsed.items : [];
        const byId = new Map<string, any>();
        for (const r of returnedItems) {
          if (r && typeof r.itemId === "string") {
            byId.set(normalizeScrapItemId(r.itemId), r);
            byId.set(r.itemId.trim(), r);
          }
        }

        const verifiedItems = sanitizedItems.map((inputItem) => {
          const match = byId.get(inputItem.itemId);
          const benchmark = ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[inputItem.itemId];
          let suggestedMandi =
            match && Number.isFinite(Number(match.suggestedMandiRatePerKg)) && Number(match.suggestedMandiRatePerKg) > 0
              ? Number(Math.min(10000, Math.max(1, Number(match.suggestedMandiRatePerKg))).toFixed(1))
              : inputItem.manualMandiRatePerKg;
          // Clamp within ±25% of benchmark when known so hallucinations cannot corrupt rates
          if (typeof benchmark === "number" && benchmark > 0) {
            suggestedMandi = Number(
              Math.min(benchmark * 1.25, Math.max(benchmark * 0.75, suggestedMandi)).toFixed(1)
            );
          }

          const safeHouseholdCeiling = computeSafeResidentRateFromMandi(suggestedMandi, {
            mandiRealisationFactor,
            weighingLossPct,
            partnerRatePerKgInr,
            transportToMandiPerKgInr,
          });
          const aiSuggestedHousehold =
            match && Number.isFinite(Number(match.suggestedHouseholdRatePerKg)) && Number(match.suggestedHouseholdRatePerKg) > 0
              ? Number(match.suggestedHouseholdRatePerKg)
              : safeHouseholdCeiling;
          const suggestedHousehold = Number(
            Math.max(1, Math.min(safeHouseholdCeiling, aiSuggestedHousehold)).toFixed(1)
          );

          const validStatuses = new Set(["verified", "too_high", "too_low", "thin_margin"]);
          const status =
            match && typeof match.status === "string" && validStatuses.has(match.status)
              ? match.status
              : inputItem.householdRatePerKg > safeHouseholdCeiling
              ? "thin_margin"
              : "verified";

          return {
            itemId: inputItem.itemId,
            suggestedMandiRatePerKg: suggestedMandi,
            suggestedHouseholdRatePerKg: suggestedHousehold,
            status,
            marketRangeText:
              match && typeof match.marketRangeText === "string"
                ? match.marketRangeText.trim().slice(0, 64)
                : "",
            marginNote:
              match && typeof match.marginNote === "string"
                ? match.marginNote.trim().slice(0, 220)
                : "Checked against current Indian wholesale scrap benchmarks.",
          };
        });

        const overallSummary =
          typeof parsed?.overallSummary === "string" && parsed.overallSummary.trim()
            ? parsed.overallSummary.trim().slice(0, 750)
            : `Verified ${verifiedItems.length} scrap categories against current ${safeCity} wholesale mandi rates.`;

        const livePayload = {
          success: true,
          verificationMode: "gemini_live",
          geminiAvailable: true,
          city: safeCity,
          effectiveDate: safeDate,
          modelUsed,
          checkedAt: new Date().toISOString(),
          overallSummary,
          items: verifiedItems,
          sources: groundingSources,
        };
        visionAnalysisCache.set(verifyCacheKey, { analysis: livePayload, timestamp: Date.now() });
        return res.json(livePayload);
      } catch (err: any) {
        console.error("[Gemini] /api/admin/verify-mandi-rates error:", err);
        const errMsg = typeof err?.message === "string" ? err.message : "";
        return res.status(500).json({
          success: false,
          error: "MANDI_VERIFY_FAILED",
          message: errMsg
            ? `Verification failed: ${errMsg.slice(0, 180)}`
            : "Unable to verify mandi rates right now. You can still enter and save today's manual rates.",
        });
      }
    }
  );

  // ── Backend Daily Mandi Autofill & Min-Profit Engine ────────────────────────
  interface DailyMandiRow {
    itemId: string;
    todayMandiRate: number;
    autoResidentRate: number;
    guaranteedNetSpreadPerKg: number;
  }

  interface DailyMandiSnapshot {
    lastUpdatedIso: string;
    city: string;
    autoProfitEnabled: boolean;
    minProfitPerKgInr: number;
    minProfitPerPickupInr: number;
    mandiRatesByItemId: Record<string, number>;
    autoResidentRatesByItemId: Record<string, number>;
    recommendedSmallPickupFeeInr: number;
    rows: DailyMandiRow[];
    source: "gemini" | "benchmark_fallback" | "manual_override";
  }

  const DAILY_MANDI_CACHE_DIR = path.join(process.cwd(), ".cache");
  const DAILY_MANDI_CACHE_FILE = path.join(DAILY_MANDI_CACHE_DIR, "daily-mandi-rates.json");
  const ALL_MANDI_ITEM_IDS = Object.keys(ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg);

  function getIstDateInfo(now: Date = new Date()): { dateStr: string; hourIst: number } {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffsetMs);
    return {
      dateStr: istDate.toISOString().slice(0, 10),
      hourIst: istDate.getUTCHours(),
    };
  }

  function buildSnapshotFromMandiRates(params: {
    city: string;
    autoProfitEnabled: boolean;
    minProfitPerKgInr: number;
    minProfitPerPickupInr: number;
    mandiRatesByItemId: Record<string, number>;
    source: DailyMandiSnapshot["source"];
  }): DailyMandiSnapshot {
    const autoResidentRatesByItemId: Record<string, number> = {};
    const rows: DailyMandiRow[] = [];
    const variablePerKgCost =
      ECONOMICS_CONFIG.partnerRatePerKgInr + ECONOMICS_CONFIG.transportToMandiPerKgInr;

    for (const itemId of ALL_MANDI_ITEM_IDS) {
      const benchmark = ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[itemId];
      const rawMandi = params.mandiRatesByItemId[itemId];
      const todayMandiRate =
        typeof rawMandi === "number" && Number.isFinite(rawMandi) && rawMandi > 0
          ? Number(rawMandi.toFixed(2))
          : benchmark;

      const autoResidentRate = computeSafeResidentRateFromMandi(todayMandiRate, {
        minProfitPerKgInr: params.minProfitPerKgInr,
      });

      const netRealizedMandi =
        todayMandiRate *
        ECONOMICS_CONFIG.mandiRealisationFactor *
        (1 - ECONOMICS_CONFIG.weighingLossPct / 100);
      const guaranteedNetSpreadPerKg = Number(
        (netRealizedMandi - autoResidentRate - variablePerKgCost).toFixed(2)
      );

      autoResidentRatesByItemId[itemId] = autoResidentRate;
      rows.push({
        itemId,
        todayMandiRate,
        autoResidentRate,
        guaranteedNetSpreadPerKg,
      });
    }

    const recommendedSmallPickupFeeInr = computeSafeSmallPickupFee(
      ECONOMICS_CONFIG.defaultStopsPerRoute,
      params.minProfitPerPickupInr
    );

    return {
      lastUpdatedIso: new Date().toISOString(),
      city: params.city,
      autoProfitEnabled: params.autoProfitEnabled,
      minProfitPerKgInr: params.minProfitPerKgInr,
      minProfitPerPickupInr: params.minProfitPerPickupInr,
      mandiRatesByItemId: Object.fromEntries(rows.map((r) => [r.itemId, r.todayMandiRate])),
      autoResidentRatesByItemId,
      recommendedSmallPickupFeeInr,
      rows,
      source: params.source,
    };
  }

  function loadDailyMandiCacheFromDisk(): DailyMandiSnapshot | null {
    try {
      if (fs.existsSync(DAILY_MANDI_CACHE_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DAILY_MANDI_CACHE_FILE, "utf8"));
        if (
          raw &&
          typeof raw.lastUpdatedIso === "string" &&
          raw.mandiRatesByItemId &&
          raw.autoResidentRatesByItemId &&
          Array.isArray(raw.rows) &&
          raw.rows.length > 0
        ) {
          return raw as DailyMandiSnapshot;
        }
      }
    } catch (err) {
      console.warn("[DailyMandi] Could not load JSON cache, starting fresh:", err);
    }
    return null;
  }

  function persistDailyMandiCacheToDisk(snapshot: DailyMandiSnapshot): void {
    try {
      fs.mkdirSync(DAILY_MANDI_CACHE_DIR, { recursive: true });
      fs.writeFileSync(DAILY_MANDI_CACHE_FILE, JSON.stringify(snapshot, null, 2), "utf8");
    } catch (err) {
      console.warn("[DailyMandi] Disk cache write skipped (in-memory active):", err);
    }
  }

  let dailyMandiSnapshot: DailyMandiSnapshot =
    loadDailyMandiCacheFromDisk() ||
    buildSnapshotFromMandiRates({
      city: "Bengaluru",
      autoProfitEnabled: ECONOMICS_CONFIG.autoProfitGuard.enabled,
      minProfitPerKgInr: ECONOMICS_CONFIG.autoProfitGuard.minProfitPerKgInr,
      minProfitPerPickupInr: ECONOMICS_CONFIG.autoProfitGuard.minProfitPerPickupInr,
      mandiRatesByItemId: { ...ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg },
      source: "benchmark_fallback",
    });

  let dailyAutofillInFlight: Promise<DailyMandiSnapshot> | null = null;

  async function runDailyMandiAutofill(options?: {
    city?: string;
    autoProfitEnabled?: boolean;
    minProfitPerKgInr?: number;
    minProfitPerPickupInr?: number;
    mandiOverrides?: Record<string, number>;
  }): Promise<DailyMandiSnapshot> {
    if (dailyAutofillInFlight) {
      return dailyAutofillInFlight;
    }

    dailyAutofillInFlight = (async () => {
      const safeCity =
        typeof options?.city === "string" && options.city.trim()
          ? options.city.trim().slice(0, 80)
          : dailyMandiSnapshot.city || "Bengaluru";
      const safeAutoProfitEnabled =
        typeof options?.autoProfitEnabled === "boolean"
          ? options.autoProfitEnabled
          : dailyMandiSnapshot.autoProfitEnabled;
      const safeMinProfitPerKg =
        typeof options?.minProfitPerKgInr === "number" &&
        Number.isFinite(options.minProfitPerKgInr)
          ? Math.max(0.5, Math.min(50, Number(options.minProfitPerKgInr.toFixed(2))))
          : dailyMandiSnapshot.minProfitPerKgInr;
      const safeMinProfitPerPickup =
        typeof options?.minProfitPerPickupInr === "number" &&
        Number.isFinite(options.minProfitPerPickupInr)
          ? Math.max(0, Math.min(200, Math.round(options.minProfitPerPickupInr)))
          : dailyMandiSnapshot.minProfitPerPickupInr;

      const resolvedMandiRates: Record<string, number> = {
        ...ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg,
      };
      let source: DailyMandiSnapshot["source"] = "benchmark_fallback";

      const ai = getGenAI();
      if (ai) {
        try {
          const todayIst = getIstDateInfo().dateStr;
          const benchmarkList = ALL_MANDI_ITEM_IDS.map((itemId) => ({
            itemId,
            benchmarkMandiRateInrPerKg: ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[itemId],
          }));

          const prompt = `You are an Indian wholesale scrap commodity pricing analyst in ${safeCity}, India (${todayIst}).
Estimate today's realistic wholesale mandi sell rate (INR per kg) for each of these 18 scrap item IDs based on current Indian scrap market conditions:
${JSON.stringify(benchmarkList, null, 2)}

Return ONLY valid JSON with this exact schema:
{
  "rates": [
    { "itemId": "paper-newspaper", "mandiRatePerKg": 19.5 }
  ]
}
Include every single itemId in the input list with realistic INR/kg wholesale mandi rates.`;

          const { text } = await generateWithFallbackModels(
            "/api/admin/autofill-daily-mandi",
            ai,
            (modelName) => ({
              model: modelName,
              contents: prompt,
              config: {
                ...getModelThinkingConfig(modelName),
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    rates: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          itemId: { type: Type.STRING },
                          mandiRatePerKg: { type: Type.NUMBER },
                        },
                        required: ["itemId", "mandiRatePerKg"],
                      },
                    },
                  },
                  required: ["rates"],
                },
              },
            })
          );

          const parsed = JSON.parse(text);
          const aiRates = Array.isArray(parsed?.rates) ? parsed.rates : [];
          let appliedCount = 0;

          for (const entry of aiRates) {
            const itemId = typeof entry?.itemId === "string" ? entry.itemId : "";
            const benchmark = ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg[itemId];
            const rawVal = Number(entry?.mandiRatePerKg);
            if (typeof benchmark === "number" && Number.isFinite(rawVal) && rawVal > 0) {
              // Sanity guardrail: clamp AI-returned rate strictly within ±25% of benchmark
              const clamped = Math.min(benchmark * 1.25, Math.max(benchmark * 0.75, rawVal));
              resolvedMandiRates[itemId] = Number(clamped.toFixed(1));
              appliedCount += 1;
            }
          }

          if (appliedCount > 0) {
            source = "gemini";
          }
        } catch (err) {
          console.warn("[DailyMandi] Gemini autofill failed, using benchmark fallback:", err);
        }
      }

      // Apply any explicit admin mandi overrides safely (clamped to sane positive bounds)
      if (options?.mandiOverrides && typeof options.mandiOverrides === "object") {
        let hasOverride = false;
        for (const [itemId, val] of Object.entries(options.mandiOverrides)) {
          if (itemId in ECONOMICS_CONFIG.benchmarkWholesaleRatesPerKg) {
            const num = Number(val);
            if (Number.isFinite(num) && num >= 1 && num <= 10000) {
              resolvedMandiRates[itemId] = Number(num.toFixed(2));
              hasOverride = true;
            }
          }
        }
        if (hasOverride) {
          source = "manual_override";
        }
      }

      const nextSnapshot = buildSnapshotFromMandiRates({
        city: safeCity,
        autoProfitEnabled: safeAutoProfitEnabled,
        minProfitPerKgInr: safeMinProfitPerKg,
        minProfitPerPickupInr: safeMinProfitPerPickup,
        mandiRatesByItemId: resolvedMandiRates,
        source,
      });

      dailyMandiSnapshot = nextSnapshot;
      persistDailyMandiCacheToDisk(nextSnapshot);
      return nextSnapshot;
    })();

    try {
      return await dailyAutofillInFlight;
    } finally {
      dailyAutofillInFlight = null;
    }
  }

  // Admin-protected endpoint: sync today's mandi prices & lock minimum per-kg / per-pickup profit
  app.post(
    "/api/admin/autofill-daily-mandi",
    requireFirebaseAuth,
    requireAdminUser,
    aiPerMinuteLimiter,
    async (req: AuthenticatedRequest, res) => {
      try {
        const {
          city,
          autoProfitEnabled,
          minProfitPerKgInr,
          minProfitPerPickupInr,
          mandiOverrides,
        } = req.body || {};

        const snapshot = await runDailyMandiAutofill({
          city: typeof city === "string" ? city : undefined,
          autoProfitEnabled:
            typeof autoProfitEnabled === "boolean" ? autoProfitEnabled : undefined,
          minProfitPerKgInr:
            minProfitPerKgInr !== undefined ? Number(minProfitPerKgInr) : undefined,
          minProfitPerPickupInr:
            minProfitPerPickupInr !== undefined ? Number(minProfitPerPickupInr) : undefined,
          mandiOverrides:
            mandiOverrides && typeof mandiOverrides === "object" ? mandiOverrides : undefined,
        });

        return res.json({
          success: true,
          ...snapshot,
        });
      } catch (err) {
        console.error("[DailyMandi] /api/admin/autofill-daily-mandi error:", err);
        return res.status(500).json({
          success: false,
          error: "DAILY_MANDI_SYNC_FAILED",
          message: "Could not sync daily mandi prices right now. Please try again shortly.",
        });
      }
    }
  );

  // Public read endpoint: returns latest auto-filled daily mandi & safe resident buy rates
  app.get("/api/rates/daily-live", async (_req, res) => {
    try {
      const ageMs = Date.now() - new Date(dailyMandiSnapshot.lastUpdatedIso).getTime();
      const isStale = !Number.isFinite(ageMs) || ageMs > 24 * 60 * 60 * 1000;
      if (isStale && dailyMandiSnapshot.autoProfitEnabled) {
        // Trigger background refresh without blocking resident page load if slow, or await cleanly
        void runDailyMandiAutofill().catch((err) =>
          console.warn("[DailyMandi] Background stale refresh notice:", err)
        );
      }
      return res.json({
        success: true,
        ...dailyMandiSnapshot,
      });
    } catch (err) {
      console.error("[DailyMandi] /api/rates/daily-live error:", err);
      return res.status(500).json({
        success: false,
        error: "DAILY_RATES_READ_FAILED",
        message: "Unable to load daily live rates right now.",
      });
    }
  });

  // Hourly lightweight scheduler: auto-refresh daily mandi rates once per calendar day after 7:00 AM IST
  const ONE_HOUR_MS = 60 * 60 * 1000;
  setInterval(() => {
    if (!ECONOMICS_CONFIG.autoProfitGuard.enabled || !dailyMandiSnapshot.autoProfitEnabled) {
      return;
    }
    const nowIst = getIstDateInfo(new Date());
    const lastUpdatedIst = getIstDateInfo(new Date(dailyMandiSnapshot.lastUpdatedIso));
    const alreadySyncedToday = lastUpdatedIst.dateStr === nowIst.dateStr && dailyMandiSnapshot.source === "gemini";

    if (
      !alreadySyncedToday &&
      nowIst.hourIst >= ECONOMICS_CONFIG.autoProfitGuard.dailyRefreshHourIst
    ) {
      console.log(
        `[DailyMandi] Triggering scheduled ${nowIst.dateStr} IST auto-refresh for ${dailyMandiSnapshot.city}`
      );
      void runDailyMandiAutofill().catch((err) =>
        console.warn("[DailyMandi] Scheduled refresh failed:", err)
      );
    }
  }, ONE_HOUR_MS);

  const SHARED_LIVE_APP_URL =
    process.env.APP_URL?.replace("https://ais-dev-", "https://ais-pre-") ||
    "https://ais-pre-gcds2txery5amc4hqct66c-1019601548328.asia-east1.run.app";

  function resolveSafeLiveUrl(req: express.Request): string {
    const requested = typeof req.query.liveUrl === "string" ? req.query.liveUrl.trim() : "";
    if (requested) {
      try {
        const normalized = /^https?:\/\//i.test(requested) ? requested : `https://${requested}`;
        const parsed = new URL(normalized);
        if (
          parsed.protocol === "https:" ||
          (parsed.protocol === "http:" &&
            (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"))
        ) {
          return parsed.origin;
        }
      } catch {
        // fall through to host-based resolution
      }
    }

    const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "");
    if (rawHost.includes("ais-dev-")) {
      return `https://${rawHost.replace("ais-dev-", "ais-pre-")}`;
    }
    if (rawHost.includes(".run.app")) {
      return `https://${rawHost}`;
    }
    return SHARED_LIVE_APP_URL;
  }

  function crc32Buffer(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      crc ^= buf[i];
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function buildZipArchive(
    entries: Array<{ name: string; content: string | Buffer }>,
    baseOffset = 0
  ): Buffer {
    const localParts: Buffer[] = [];
    const centralParts: Buffer[] = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBuf = Buffer.from(entry.name, "utf8");
      const rawBuf = Buffer.isBuffer(entry.content)
        ? entry.content
        : Buffer.from(entry.content, "utf8");
      const compressedBuf = zlib.deflateRawSync(rawBuf);
      const crc = crc32Buffer(rawBuf);

      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
      localHeader.writeUInt16LE(20, 4); // version needed
      localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
      localHeader.writeUInt16LE(8, 8); // deflate compression
      localHeader.writeUInt16LE(0, 10);
      localHeader.writeUInt16LE(0, 12);
      localHeader.writeUInt32LE(crc, 14);
      localHeader.writeUInt32LE(compressedBuf.length, 18);
      localHeader.writeUInt32LE(rawBuf.length, 22);
      localHeader.writeUInt16LE(nameBuf.length, 26);
      localHeader.writeUInt16LE(0, 28);

      localParts.push(localHeader, nameBuf, compressedBuf);

      const centralHeader = Buffer.alloc(46);
      centralHeader.writeUInt32LE(0x02014b50, 0); // central dir signature
      centralHeader.writeUInt16LE(20, 4);
      centralHeader.writeUInt16LE(20, 6);
      centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
      centralHeader.writeUInt16LE(8, 10); // deflate compression
      centralHeader.writeUInt16LE(0, 12);
      centralHeader.writeUInt16LE(0, 14);
      centralHeader.writeUInt32LE(crc, 16);
      centralHeader.writeUInt32LE(compressedBuf.length, 20);
      centralHeader.writeUInt32LE(rawBuf.length, 24);
      centralHeader.writeUInt16LE(nameBuf.length, 28);
      centralHeader.writeUInt16LE(0, 30);
      centralHeader.writeUInt16LE(0, 32);
      centralHeader.writeUInt16LE(0, 34);
      centralHeader.writeUInt16LE(0, 36);
      if (entry.name.endsWith(".command") || entry.name.endsWith(".sh")) {
        centralHeader.writeUInt8(3, 5); // Unix OS creator
        centralHeader.writeUInt32LE((0o100755 << 16) >>> 0, 38);
      } else {
        centralHeader.writeUInt32LE(0, 38);
      }
      centralHeader.writeUInt32LE((baseOffset + offset) >>> 0, 42);

      centralParts.push(centralHeader, nameBuf);
      offset += localHeader.length + nameBuf.length + compressedBuf.length;
    }

    const centralDirBuf = Buffer.concat(centralParts);
    const endRecord = Buffer.alloc(22);
    endRecord.writeUInt32LE(0x06054b50, 0);
    endRecord.writeUInt16LE(0, 4);
    endRecord.writeUInt16LE(0, 6);
    endRecord.writeUInt16LE(entries.length, 8);
    endRecord.writeUInt16LE(entries.length, 10);
    endRecord.writeUInt32LE(centralDirBuf.length, 12);
    endRecord.writeUInt32LE((baseOffset + offset) >>> 0, 16);
    endRecord.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, centralDirBuf, endRecord]);
  }

  function isAiStudioHostedUrl(url: string): boolean {
    return /ais-(dev|pre)-/i.test(url) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
  }

  function getLatestSourceMtimeMs(pathsToCheck: string[]): number {
    let latest = 0;
    const walk = (targetPath: string) => {
      if (!fs.existsSync(targetPath)) return;
      const stat = fs.statSync(targetPath);
      if (stat.isFile()) {
        if (stat.mtimeMs > latest) latest = stat.mtimeMs;
        return;
      }
      if (stat.isDirectory()) {
        for (const d of fs.readdirSync(targetPath, { withFileTypes: true })) {
          if (d.name === "node_modules" || d.name === "dist" || d.name === "dev-dist" || d.name === ".git") {
            continue;
          }
          walk(path.join(targetPath, d.name));
        }
      }
    };
    for (const p of pathsToCheck) {
      walk(p);
    }
    return latest;
  }

  let pendingStandaloneBuild: Promise<boolean> | null = null;
  async function ensureStandaloneDistBuilt(): Promise<boolean> {
    const rootDir = process.cwd();
    const distIndex = path.join(rootDir, "dist", "index.html");
    const isProduction = process.env.NODE_ENV === "production";

    if (fs.existsSync(distIndex)) {
      if (isProduction) {
        return true;
      }
      try {
        const distMtimeMs = fs.statSync(distIndex).mtimeMs;
        const latestSourceMtimeMs = getLatestSourceMtimeMs([
          path.join(rootDir, "src"),
          path.join(rootDir, "public"),
          path.join(rootDir, "index.html"),
          path.join(rootDir, "vite.config.ts"),
        ]);
        if (latestSourceMtimeMs <= distMtimeMs) {
          return true;
        }
      } catch {
        return true;
      }
    }

    if (!pendingStandaloneBuild) {
      pendingStandaloneBuild = (async () => {
        try {
          console.log("[StandaloneBundle] Rebuilding dist bundle so downloadable apps match latest updates...");
          await buildViteBundle({ logLevel: "warn", clearScreen: false });
          return fs.existsSync(distIndex);
        } catch (err) {
          console.error("[StandaloneBundle] Failed to build dist bundle:", err);
          return fs.existsSync(distIndex);
        } finally {
          pendingStandaloneBuild = null;
        }
      })();
    }
    return await pendingStandaloneBuild;
  }

  function collectDistEntries(zipPrefix: string): Array<{ name: string; content: Buffer }> {
    const distDir = path.join(process.cwd(), "dist");
    if (!fs.existsSync(path.join(distDir, "index.html"))) {
      return [];
    }

    const entries: Array<{ name: string; content: Buffer }> = [];
    const walk = (currentDir: string, relBase: string) => {
      const dirents = fs.readdirSync(currentDir, { withFileTypes: true });
      for (const d of dirents) {
        const relPosix = relBase ? `${relBase}/${d.name}` : d.name;
        if (
          d.name === "server.cjs" ||
          d.name === "server.cjs.map" ||
          d.name.endsWith(".map") ||
          relPosix === "assets/aistudio" ||
          relPosix.startsWith("assets/aistudio/")
        ) {
          continue;
        }
        const fullPath = path.join(currentDir, d.name);
        if (d.isDirectory()) {
          walk(fullPath, relPosix);
        } else if (d.isFile()) {
          entries.push({
            name: `${zipPrefix}/${relPosix}`,
            content: fs.readFileSync(fullPath),
          });
        }
      }
    };

    walk(distDir, "");
    return entries;
  }

  function buildStandaloneNodeServer(): string {
    return [
      'import http from "node:http";',
      'import fs from "node:fs";',
      'import path from "node:path";',
      'import zlib from "node:zlib";',
      '',
      'const appDir = path.resolve(process.argv[2] || path.join(process.cwd(), "app"));',
      'const portFile = process.argv[3];',
      'const workDir = path.resolve(process.argv[4] || path.dirname(appDir));',
      'const exePath = process.argv[5] ? path.resolve(process.argv[5]) : path.join(workDir, "ReScrap.exe");',
      'const indexFile = path.join(appDir, "index.html");',
      'if (!fs.existsSync(indexFile)) process.exit(1);',
      'const appDirLower = (appDir.endsWith(path.sep) ? appDir : appDir + path.sep).toLowerCase();',
      '',
      'const mimeMap = {',
      '  ".html": "text/html; charset=utf-8",',
      '  ".js": "application/javascript; charset=utf-8",',
      '  ".mjs": "application/javascript; charset=utf-8",',
      '  ".css": "text/css; charset=utf-8",',
      '  ".json": "application/json; charset=utf-8",',
      '  ".webmanifest": "application/manifest+json; charset=utf-8",',
      '  ".svg": "image/svg+xml",',
      '  ".png": "image/png",',
      '  ".jpg": "image/jpeg",',
      '  ".jpeg": "image/jpeg",',
      '  ".webp": "image/webp",',
      '  ".ico": "image/x-icon",',
      '  ".woff": "font/woff",',
      '  ".woff2": "font/woff2",',
      '  ".txt": "text/plain; charset=utf-8",',
      '};',
      '',
      'function crc32(buf) {',
      '  let crc = 0xffffffff;',
      '  for (let i = 0; i < buf.length; i++) {',
      '    crc ^= buf[i];',
      '    for (let b = 0; b < 8; b++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);',
      '  }',
      '  return (crc ^ 0xffffffff) >>> 0;',
      '}',
      '',
      'function buildZip(entries) {',
      '  const localParts = [];',
      '  const centralParts = [];',
      '  let offset = 0;',
      '  for (const entry of entries) {',
      '    const nameBuf = Buffer.from(entry.name, "utf8");',
      '    const rawBuf = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content, "utf8");',
      '    const compBuf = zlib.deflateRawSync(rawBuf);',
      '    const crc = crc32(rawBuf);',
      '    const lh = Buffer.alloc(30);',
      '    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);',
      '    lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(compBuf.length, 18);',
      '    lh.writeUInt32LE(rawBuf.length, 22); lh.writeUInt16LE(nameBuf.length, 26);',
      '    localParts.push(lh, nameBuf, compBuf);',
      '    const ch = Buffer.alloc(46);',
      '    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6);',
      '    ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16);',
      '    ch.writeUInt32LE(compBuf.length, 20); ch.writeUInt32LE(rawBuf.length, 24); ch.writeUInt16LE(nameBuf.length, 28);',
      '    if (entry.name.endsWith(".command") || entry.name.endsWith(".sh")) {',
      '      ch.writeUInt8(3, 5); ch.writeUInt32LE((0o100755 << 16) >>> 0, 38);',
      '    }',
      '    ch.writeUInt32LE(offset >>> 0, 42);',
      '    centralParts.push(ch, nameBuf);',
      '    offset += lh.length + nameBuf.length + compBuf.length;',
      '  }',
      '  const cd = Buffer.concat(centralParts);',
      '  const eocd = Buffer.alloc(22);',
      '  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8);',
      '  eocd.writeUInt16LE(entries.length, 10); eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(offset >>> 0, 16);',
      '  return Buffer.concat([...localParts, cd, eocd]);',
      '}',
      '',
      'function collectDir(dir, prefix) {',
      '  const out = [];',
      '  if (!fs.existsSync(dir)) return out;',
      '  const walk = (cur, rel) => {',
      '    for (const d of fs.readdirSync(cur, { withFileTypes: true })) {',
      '      const rp = rel ? `${rel}/${d.name}` : d.name;',
      '      const fp = path.join(cur, d.name);',
      '      if (d.isDirectory()) walk(fp, rp);',
      '      else if (d.isFile()) out.push({ name: prefix ? `${prefix}/${rp}` : rp, content: fs.readFileSync(fp) });',
      '    }',
      '  };',
      '  walk(dir, "");',
      '  return out;',
      '}',
      '',
      'const handleRequest = (req, res) => {',
      '  const parsed = new URL(req.url || "/", "http://localhost");',
      '  const urlPath = decodeURIComponent(parsed.pathname);',
      '  if (urlPath === "/api/health") {',
      '    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });',
      '    res.end(JSON.stringify({ status: "ok", app: "rescrap-standalone", appDir }));',
      '    return;',
      '  }',
      '  if (urlPath === "/api/config/ai-limits") {',
      '    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });',
      '    res.end(JSON.stringify({ maxAiCallsPerUserPerDay: 8, cacheTtlHours: 24, persistenceMode: "standalone" }));',
      '    return;',
      '  }',
      '  if (urlPath === "/api/download/app-bundle") {',
      '    const target = (parsed.searchParams.get("target") || "pc").toLowerCase();',
      '    if (target === "exe") {',
      '      const candidateExe = fs.existsSync(exePath) ? exePath : path.join(workDir, "ReScrap.exe");',
      '      if (fs.existsSync(candidateExe)) {',
      '        const exeBuf = fs.readFileSync(candidateExe);',
      '        res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Disposition": \'attachment; filename="ReScrap.exe"\', "Content-Length": String(exeBuf.length), "Cache-Control": "no-store" });',
      '        res.end(exeBuf);',
      '        return;',
      '      }',
      '    }',
      '    if (target === "android") {',
      '      const capCfg = JSON.stringify({ appId: "com.rescrap.app", appName: "ReScrap", webDir: "www", android: { allowMixedContent: false } }, null, 2);',
      '      const pkgJson = JSON.stringify({ name: "rescrap-android-app", version: "1.0.0", private: true, scripts: { "sync:android": "npx cap sync android", "open:android": "npx cap open android" }, dependencies: { "@capacitor/android": "^7.0.0", "@capacitor/cli": "^7.0.0", "@capacitor/core": "^7.0.0" } }, null, 2);',
      '      const guide = "ReScrap Android APK Project\\r\\n1. npm install\\r\\n2. npx cap add android\\r\\n3. npx cap sync android\\r\\n4. npx cap open android\\r\\n";',
      '      const zipBuf = buildZip([{ name: "capacitor.config.json", content: capCfg }, { name: "package.json", content: pkgJson }, { name: "BUILD-APK-STEPS.txt", content: guide }, ...collectDir(appDir, "www")]);',
      '      res.writeHead(200, { "Content-Type": "application/zip", "Content-Disposition": \'attachment; filename="ReScrap-Android-APK-Project.zip"\', "Content-Length": String(zipBuf.length), "Cache-Control": "no-store" });',
      '      res.end(zipBuf);',
      '      return;',
      '    }',
      '    const entries = [...collectDir(appDir, "app"), ...collectDir(path.join(workDir, "runtime"), "runtime")];',
      '    const candidateExe = fs.existsSync(exePath) ? exePath : path.join(workDir, "ReScrap.exe");',
      '    if (fs.existsSync(candidateExe)) entries.unshift({ name: "ReScrap.exe", content: fs.readFileSync(candidateExe) });',
      '    for (const extra of ["Open ReScrap (Mac).command", "Read Me First.txt"]) {',
      '      const fp = path.join(workDir, extra);',
      '      if (fs.existsSync(fp)) entries.push({ name: extra, content: fs.readFileSync(fp) });',
      '    }',
      '    const zipBuf = buildZip(entries);',
      '    res.writeHead(200, { "Content-Type": "application/zip", "Content-Disposition": \'attachment; filename="ReScrap-App.zip"\', "Content-Length": String(zipBuf.length), "Cache-Control": "no-store" });',
      '    res.end(zipBuf);',
      '    return;',
      '  }',
      '  if (urlPath.startsWith("/api/")) {',
      '    res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });',
      '    res.end(JSON.stringify({ success: false, error: "CLOUD_DEPLOY_NEEDED", message: "AI vision & voice tools require a deployed Cloud Run link. Rates, bookings, downloads, and account sign-in work locally." }));',
      '    return;',
      '  }',
      '  const rel = urlPath.replace(/^\\/+/, "");',
      '  let candidate = rel ? path.resolve(appDir, rel) : indexFile;',
      '  if (!candidate.toLowerCase().startsWith(appDirLower) && candidate.toLowerCase() !== indexFile.toLowerCase()) candidate = indexFile;',
      '  if (!fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {',
      '    if (candidate.toLowerCase() !== indexFile.toLowerCase() && path.extname(candidate)) {',
      '      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });',
      '      res.end("Not Found");',
      '      return;',
      '    }',
      '    candidate = indexFile;',
      '  }',
      '  const ext = path.extname(candidate).toLowerCase();',
      '  res.writeHead(200, { "Content-Type": mimeMap[ext] || "application/octet-stream", "Cache-Control": "no-cache" });',
      '  if (req.method === "HEAD") { res.end(); return; }',
      '  fs.createReadStream(candidate).pipe(res);',
      '};',
      '',
      'const tryListen = (port) => new Promise((resolve) => {',
      '  const s4 = http.createServer(handleRequest);',
      '  s4.once("error", () => resolve(false));',
      '  s4.listen(port, "127.0.0.1", () => {',
      '    const s6 = http.createServer(handleRequest);',
      '    s6.on("error", () => {});',
      '    try { s6.listen(port, "::1"); } catch {}',
      '    if (portFile) fs.writeFileSync(portFile, `http://localhost:${port}`, "ascii");',
      '    console.log(`ReScrap standalone server running at http://localhost:${port}`);',
      '    resolve(true);',
      '  });',
      '});',
      '',
      '(async () => {',
      '  for (let p = 4173; p <= 4250; p++) {',
      '    if (await tryListen(p)) return;',
      '  }',
      '  process.exit(1);',
      '})();',
    ].join("\n");
  }

  function buildStandalonePowerShellServer(): string {
    return [
      "param(",
      "  [Parameter(Mandatory=$true)][string]$AppDir,",
      "  [Parameter(Mandatory=$true)][string]$PortFile,",
      "  [string]$WorkDir = '',",
      "  [string]$ExePath = '',",
      "  [int]$StartPort = 4173",
      ")",
      "$ErrorActionPreference = 'Continue'",
      "try {",
      "  Add-Type -AssemblyName System.IO.Compression",
      "  Add-Type -AssemblyName System.IO.Compression.FileSystem",
      "} catch {}",
      "$rootFull = [System.IO.Path]::GetFullPath($AppDir)",
      "if (-not $rootFull.EndsWith([System.IO.Path]::DirectorySeparatorChar)) {",
      "  $rootFull = $rootFull + [System.IO.Path]::DirectorySeparatorChar",
      "}",
      "if ([string]::IsNullOrWhiteSpace($WorkDir)) { $WorkDir = Split-Path -Parent ($rootFull.TrimEnd([System.IO.Path]::DirectorySeparatorChar)) }",
      "$indexFile = Join-Path $rootFull 'index.html'",
      "if (-not (Test-Path $indexFile -PathType Leaf)) {",
      "  exit 1",
      "}",
      "",
      "$v4 = $null",
      "$v6 = $null",
      "$boundPort = $StartPort",
      "for ($p = $StartPort; $p -le ($StartPort + 70); $p++) {",
      "  try {",
      "    $tryV4 = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)",
      "    $tryV4.Start()",
      "    $v4 = $tryV4",
      "    $boundPort = $p",
      "    try {",
      "      $tryV6 = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::IPv6Loopback, $p)",
      "      $tryV6.Start()",
      "      $v6 = $tryV6",
      "    } catch {",
      "      $v6 = $null",
      "    }",
      "    break",
      "  } catch {",
      "    $v4 = $null",
      "  }",
      "}",
      "",
      "if ($null -eq $v4) { exit 1 }",
      "",
      "[System.IO.File]::WriteAllText($PortFile, \"http://localhost:$boundPort\", [System.Text.Encoding]::ASCII)",
      "",
      "$mimeMap = @{",
      "  '.html' = 'text/html; charset=utf-8'",
      "  '.js'   = 'application/javascript; charset=utf-8'",
      "  '.mjs'  = 'application/javascript; charset=utf-8'",
      "  '.css'  = 'text/css; charset=utf-8'",
      "  '.json' = 'application/json; charset=utf-8'",
      "  '.webmanifest' = 'application/manifest+json; charset=utf-8'",
      "  '.svg'  = 'image/svg+xml'",
      "  '.png'  = 'image/png'",
      "  '.jpg'  = 'image/jpeg'",
      "  '.jpeg' = 'image/jpeg'",
      "  '.webp' = 'image/webp'",
      "  '.ico'  = 'image/x-icon'",
      "  '.woff' = 'font/woff'",
      "  '.woff2' = 'font/woff2'",
      "  '.txt'  = 'text/plain; charset=utf-8'",
      "}",
      "",
      "function Send-HttpBytes($stream, [string]$statusLine, [string]$contentType, [byte[]]$bodyBytes, [bool]$headOnly, [string]$extraHeaders = '') {",
      "  $headers = \"HTTP/1.1 $statusLine`r`nContent-Type: $contentType`r`nContent-Length: $($bodyBytes.Length)`r`nCache-Control: no-cache`r`n$extraHeaders`Connection: close`r`n`r`n\"",
      "  $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)",
      "  $stream.Write($hdrBytes, 0, $hdrBytes.Length)",
      "  if (-not $headOnly -and $bodyBytes.Length -gt 0) {",
      "    $stream.Write($bodyBytes, 0, $bodyBytes.Length)",
      "  }",
      "  $stream.Flush()",
      "}",
      "",
      "function Add-ZipFileEntry($zipArchive, [string]$entryName, [byte[]]$bytes) {",
      "  $entry = $zipArchive.CreateEntry($entryName, [System.IO.Compression.CompressionLevel]::Fastest)",
      "  $es = $entry.Open()",
      "  try { $es.Write($bytes, 0, $bytes.Length) } finally { $es.Dispose() }",
      "}",
      "",
      "function Add-ZipDirectory($zipArchive, [string]$sourceDir, [string]$prefix) {",
      "  if (-not (Test-Path $sourceDir -PathType Container)) { return }",
      "  $srcFull = [System.IO.Path]::GetFullPath($sourceDir).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar",
      "  Get-ChildItem -LiteralPath $sourceDir -Recurse -File | ForEach-Object {",
      "    $rel = $_.FullName.Substring($srcFull.Length).Replace('\\', '/')",
      "    $name = if ([string]::IsNullOrEmpty($prefix)) { $rel } else { \"$prefix/$rel\" }",
      "    Add-ZipFileEntry $zipArchive $name ([System.IO.File]::ReadAllBytes($_.FullName))",
      "  }",
      "}",
      "",
      "function Build-LocalBundleZip([string]$target) {",
      "  $ms = New-Object System.IO.MemoryStream",
      "  $zip = New-Object System.IO.Compression.ZipArchive($ms, [System.IO.Compression.ZipArchiveMode]::Create, $true)",
      "  try {",
      "    if ($target -eq 'android') {",
      "      $cap = '{\"appId\":\"com.rescrap.app\",\"appName\":\"ReScrap\",\"webDir\":\"www\",\"android\":{\"allowMixedContent\":false}}'",
      "      $pkg = '{\"name\":\"rescrap-android-app\",\"version\":\"1.0.0\",\"private\":true,\"scripts\":{\"sync:android\":\"npx cap sync android\",\"open:android\":\"npx cap open android\"},\"dependencies\":{\"@capacitor/android\":\"^7.0.0\",\"@capacitor/cli\":\"^7.0.0\",\"@capacitor/core\":\"^7.0.0\"}}'",
      "      $guide = \"ReScrap Android APK Project`r`n1. npm install`r`n2. npx cap add android`r`n3. npx cap sync android`r`n4. npx cap open android`r`n\"",
      "      Add-ZipFileEntry $zip 'capacitor.config.json' ([System.Text.Encoding]::UTF8.GetBytes($cap))",
      "      Add-ZipFileEntry $zip 'package.json' ([System.Text.Encoding]::UTF8.GetBytes($pkg))",
      "      Add-ZipFileEntry $zip 'BUILD-APK-STEPS.txt' ([System.Text.Encoding]::UTF8.GetBytes($guide))",
      "      Add-ZipDirectory $zip $rootFull 'www'",
      "    } else {",
      "      $candExe = if (-not [string]::IsNullOrWhiteSpace($ExePath) -and (Test-Path $ExePath -PathType Leaf)) { $ExePath } else { Join-Path $WorkDir 'ReScrap.exe' }",
      "      if (Test-Path $candExe -PathType Leaf) { Add-ZipFileEntry $zip 'ReScrap.exe' ([System.IO.File]::ReadAllBytes($candExe)) }",
      "      foreach ($extra in @('Open ReScrap (Mac).command', 'Read Me First.txt')) {",
      "        $ep = Join-Path $WorkDir $extra",
      "        if (Test-Path $ep -PathType Leaf) { Add-ZipFileEntry $zip $extra ([System.IO.File]::ReadAllBytes($ep)) }",
      "      }",
      "      Add-ZipDirectory $zip $rootFull 'app'",
      "      Add-ZipDirectory $zip (Join-Path $WorkDir 'runtime') 'runtime'",
      "    }",
      "  } finally {",
      "    $zip.Dispose()",
      "  }",
      "  $out = $ms.ToArray()",
      "  $ms.Dispose()",
      "  return $out",
      "}",
      "",
      "function Handle-Client($client) {",
      "  try {",
      "    $client.ReceiveTimeout = 1500",
      "    $client.SendTimeout = 15000",
      "    $stream = $client.GetStream()",
      "    $waitCount = 0",
      "    while (-not $stream.DataAvailable -and $waitCount -lt 35) {",
      "      Start-Sleep -Milliseconds 10",
      "      $waitCount++",
      "    }",
      "    if (-not $stream.DataAvailable) { return }",
      "    $buf = New-Object byte[] 16384",
      "    $bytesRead = $stream.Read($buf, 0, $buf.Length)",
      "    if ($bytesRead -le 0) { return }",
      "    $rawReq = [System.Text.Encoding]::ASCII.GetString($buf, 0, $bytesRead)",
      "    $reqLine = ($rawReq -split \"`r?`n\")[0]",
      "    if ([string]::IsNullOrWhiteSpace($reqLine)) { return }",
      "    $parts = $reqLine.Split(' ')",
      "    $method = if ($parts.Length -ge 1) { $parts[0].ToUpperInvariant() } else { 'GET' }",
      "    $headOnly = ($method -eq 'HEAD')",
      "    $rawTarget = if ($parts.Length -ge 2) { $parts[1] } else { '/' }",
      "    $qSplit = $rawTarget.Split('?')",
      "    $cleanTarget = $qSplit[0].Split('#')[0]",
      "    $queryStr = if ($qSplit.Length -ge 2) { $qSplit[1].Split('#')[0] } else { '' }",
      "    $urlPath = [System.Uri]::UnescapeDataString($cleanTarget)",
      "",
      "    if ($urlPath -eq '/api/health') {",
      "      $json = [System.Text.Encoding]::UTF8.GetBytes('{\"status\":\"ok\",\"app\":\"rescrap-standalone\"}')",
      "      Send-HttpBytes $stream '200 OK' 'application/json; charset=utf-8' $json $headOnly",
      "      return",
      "    }",
      "    if ($urlPath -eq '/api/config/ai-limits') {",
      "      $json = [System.Text.Encoding]::UTF8.GetBytes('{\"maxAiCallsPerUserPerDay\":8,\"cacheTtlHours\":24,\"persistenceMode\":\"standalone\"}')",
      "      Send-HttpBytes $stream '200 OK' 'application/json; charset=utf-8' $json $headOnly",
      "      return",
      "    }",
      "    if ($urlPath -eq '/api/download/app-bundle') {",
      "      $dlTarget = 'pc'",
      "      foreach ($kv in ($queryStr -split '&')) {",
      "        if ($kv -like 'target=*') { $dlTarget = [System.Uri]::UnescapeDataString($kv.Substring(7)).ToLowerInvariant() }",
      "      }",
      "      if ($dlTarget -eq 'exe') {",
      "        $candExe = if (-not [string]::IsNullOrWhiteSpace($ExePath) -and (Test-Path $ExePath -PathType Leaf)) { $ExePath } else { Join-Path $WorkDir 'ReScrap.exe' }",
      "        if (Test-Path $candExe -PathType Leaf) {",
      "          $exeBytes = [System.IO.File]::ReadAllBytes($candExe)",
      "          Send-HttpBytes $stream '200 OK' 'application/octet-stream' $exeBytes $headOnly \"Content-Disposition: attachment; filename=`\"ReScrap.exe`\"`r`n\"",
      "          return",
      "        }",
      "      }",
      "      $zipBytes = Build-LocalBundleZip $dlTarget",
      "      $fname = if ($dlTarget -eq 'android') { 'ReScrap-Android-APK-Project.zip' } else { 'ReScrap-App.zip' }",
      "      Send-HttpBytes $stream '200 OK' 'application/zip' $zipBytes $headOnly \"Content-Disposition: attachment; filename=`\"$fname`\"`r`n\"",
      "      return",
      "    }",
      "    if ($urlPath.StartsWith('/api/')) {",
      "      $json = [System.Text.Encoding]::UTF8.GetBytes('{\"success\":false,\"error\":\"CLOUD_DEPLOY_NEEDED\",\"message\":\"AI vision & voice tools require a deployed Cloud Run link. Rates, bookings, downloads, and account sign-in work locally.\"}')",
      "      Send-HttpBytes $stream '503 Service Unavailable' 'application/json; charset=utf-8' $json $headOnly",
      "      return",
      "    }",
      "",
      "    $rel = $urlPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)",
      "    if ([string]::IsNullOrWhiteSpace($rel) -or $rel -eq 'index.html') {",
      "      $candidate = $indexFile",
      "    } else {",
      "      $candidate = [System.IO.Path]::GetFullPath((Join-Path $rootFull $rel))",
      "      if (-not $candidate.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {",
      "        $candidate = $indexFile",
      "      }",
      "      if (-not (Test-Path $candidate -PathType Leaf)) {",
      "        $extCheck = [System.IO.Path]::GetExtension($candidate)",
      "        if (-not [string]::IsNullOrWhiteSpace($extCheck)) {",
      "          $notFound = [System.Text.Encoding]::UTF8.GetBytes('Not Found')",
      "          Send-HttpBytes $stream '404 Not Found' 'text/plain; charset=utf-8' $notFound $headOnly",
      "          return",
      "        }",
      "        $candidate = $indexFile",
      "      }",
      "    }",
      "",
      "    $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()",
      "    $ctype = if ($mimeMap.ContainsKey($ext)) { $mimeMap[$ext] } else { 'application/octet-stream' }",
      "    $bytes = [System.IO.File]::ReadAllBytes($candidate)",
      "    Send-HttpBytes $stream '200 OK' $ctype $bytes $headOnly",
      "  } catch {",
      "  } finally {",
      "    try { $client.Close() } catch {}",
      "  }",
      "}",
      "",
      "try {",
      "  while ($true) {",
      "    $didWork = $false",
      "    try {",
      "      if ($v4.Pending()) {",
      "        $c4 = $v4.AcceptTcpClient()",
      "        Handle-Client $c4",
      "        $didWork = $true",
      "      }",
      "    } catch {}",
      "    try {",
      "      if ($null -ne $v6 -and $v6.Pending()) {",
      "        $c6 = $v6.AcceptTcpClient()",
      "        Handle-Client $c6",
      "        $didWork = $true",
      "      }",
      "    } catch {}",
      "    if (-not $didWork) {",
      "      Start-Sleep -Milliseconds 10",
      "    }",
      "  }",
      "} finally {",
      "  try { $v4.Stop() } catch {}",
      "  if ($null -ne $v6) { try { $v6.Stop() } catch {} }",
      "}",
    ].join("\r\n");
  }

  function buildExeBootstrapPowerShell(): string {
    return [
      "$ErrorActionPreference = 'Stop'",
      "try {",
      "  Add-Type -AssemblyName System.IO.Compression",
      "  Add-Type -AssemblyName System.IO.Compression.FileSystem",
      "  $exe = $env:RESCRAP_EXE_PATH",
      "  if ([string]::IsNullOrWhiteSpace($exe) -or -not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Launcher path not found.' }",
      "  $dir = Split-Path -Parent $exe",
      "  $workDir = $dir",
      "  if (-not (Test-Path -LiteralPath (Join-Path $dir 'runtime\\launch-app.ps1') -PathType Leaf)) {",
      "    $fi = Get-Item -LiteralPath $exe",
      "    $ver = \"$($fi.Length)_$($fi.LastWriteTimeUtc.Ticks)\"",
      "    $workDir = Join-Path $env:LOCALAPPDATA \"ReScrap\\app_$ver\"",
      "    if (-not (Test-Path -LiteralPath (Join-Path $workDir 'runtime\\launch-app.ps1') -PathType Leaf)) {",
      "      New-Item -ItemType Directory -Path $workDir -Force | Out-Null",
      "      $workPrefix = [System.IO.Path]::GetFullPath($workDir).TrimEnd('\\') + '\\'",
      "      $fs = [System.IO.File]::OpenRead($exe)",
      "      try {",
      "        $zip = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Read)",
      "        try {",
      "          foreach ($entry in $zip.Entries) {",
      "            $rel = $entry.FullName.Replace('/', '\\').TrimStart('\\')",
      "            if ([string]::IsNullOrWhiteSpace($rel)) { continue }",
      "            $dest = [System.IO.Path]::GetFullPath((Join-Path $workDir $rel))",
      "            if (-not $dest.StartsWith($workPrefix, [System.StringComparison]::OrdinalIgnoreCase)) { continue }",
      "            if ([string]::IsNullOrEmpty($entry.Name)) {",
      "              New-Item -ItemType Directory -Path $dest -Force | Out-Null",
      "            } else {",
      "              $parent = Split-Path -Parent $dest",
      "              if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }",
      "              [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $dest, $true)",
      "            }",
      "          }",
      "        } finally { $zip.Dispose() }",
      "      } finally { $fs.Dispose() }",
      "    }",
      "  }",
      "  $launcher = Join-Path $workDir 'runtime\\launch-app.ps1'",
      "  & $launcher -WorkDir $workDir -ExePath $exe",
      "} catch {",
      "  try {",
      "    $ws = New-Object -ComObject WScript.Shell",
      "    $ws.Popup(\"ReScrap could not start:`r`n$($_.Exception.Message)\", 0, 'ReScrap', 16) | Out-Null",
      "  } catch {}",
      "}",
    ].join("\n");
  }

  function buildStandaloneLaunchPs1(cloudUrl?: string): string {
    const openBrowserBlock = [
      "function Open-ReScrapWindow([string]$url) {",
      "  $browsers = @(",
      "    (Join-Path $env:ProgramFiles 'Google\\Chrome\\Application\\chrome.exe'),",
      "    (Join-Path $env:LocalAppData 'Google\\Chrome\\Application\\chrome.exe'),",
      "    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\\Edge\\Application\\msedge.exe'),",
      "    (Join-Path $env:ProgramFiles 'Microsoft\\Edge\\Application\\msedge.exe')",
      "  )",
      "  foreach ($b in $browsers) {",
      "    if (-not [string]::IsNullOrWhiteSpace($b) -and (Test-Path -LiteralPath $b -PathType Leaf)) {",
      "      Start-Process -FilePath $b -ArgumentList @(\"--app=$url\", '--window-size=1280,860')",
      "      return",
      "    }",
      "  }",
      "  Start-Process $url",
      "}",
    ];

    if (cloudUrl) {
      const escapedUrl = cloudUrl.replace(/'/g, "''");
      return [
        "param(",
        "  [string]$WorkDir = '',",
        "  [string]$ExePath = ''",
        ")",
        ...openBrowserBlock,
        `Open-ReScrapWindow '${escapedUrl}'`,
      ].join("\r\n");
    }

    return [
      "param(",
      "  [Parameter(Mandatory=$true)][string]$WorkDir,",
      "  [string]$ExePath = ''",
      ")",
      "$ErrorActionPreference = 'Continue'",
      ...openBrowserBlock,
      "$appDir = Join-Path $WorkDir 'app'",
      "$runtimeDir = Join-Path $WorkDir 'runtime'",
      "if (-not (Test-Path -LiteralPath (Join-Path $appDir 'index.html') -PathType Leaf)) {",
      "  $ws = New-Object -ComObject WScript.Shell",
      "  $ws.Popup('ReScrap app files are missing. Please re-download ReScrap.exe from Get App.', 0, 'ReScrap', 16) | Out-Null",
      "  exit 1",
      "}",
      "Get-ChildItem -LiteralPath $WorkDir -Recurse -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue",
      "Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessId -ne $PID -and ($_.CommandLine -like '*local-server.mjs*' -or $_.CommandLine -like '*server.ps1*') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }",
      "$urlFile = Join-Path $env:TEMP 'rescrap_local_url.txt'",
      "if (Test-Path -LiteralPath $urlFile) { Remove-Item -LiteralPath $urlFile -Force -ErrorAction SilentlyContinue }",
      "",
      "$nodeCmd = Get-Command node -ErrorAction SilentlyContinue",
      "$nodeSrv = Join-Path $runtimeDir 'local-server.mjs'",
      "$psSrv = Join-Path $runtimeDir 'server.ps1'",
      "if ($null -ne $nodeCmd -and (Test-Path -LiteralPath $nodeSrv -PathType Leaf)) {",
      "  $nodeArgs = \"`\"$nodeSrv`\" `\"$appDir`\" `\"$urlFile`\" `\"$WorkDir`\" `\"$ExePath`\"\"",
      "  Start-Process -FilePath $nodeCmd.Source -ArgumentList $nodeArgs -WindowStyle Hidden",
      "} else {",
      "  $psArgs = \"-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `\"$psSrv`\" -AppDir `\"$appDir`\" -PortFile `\"$urlFile`\" -WorkDir `\"$WorkDir`\" -ExePath `\"$ExePath`\"\"",
      "  Start-Process -FilePath 'powershell.exe' -ArgumentList $psArgs -WindowStyle Hidden",
      "}",
      "",
      "$verifiedUrl = ''",
      "$wc = New-Object System.Net.WebClient",
      "$wc.Proxy = $null",
      "$wc.Encoding = [System.Text.Encoding]::UTF8",
      "for ($i = 0; $i -lt 45; $i++) {",
      "  if (Test-Path -LiteralPath $urlFile -PathType Leaf) {",
      "    $u = (Get-Content -LiteralPath $urlFile -Raw -ErrorAction SilentlyContinue).Trim()",
      "    if (-not [string]::IsNullOrWhiteSpace($u)) {",
      "      foreach ($cand in @($u, ($u -replace '://localhost:', '://127.0.0.1:'))) {",
      "        try {",
      "          $h = $wc.DownloadString($cand + '/api/health')",
      "          $html = $wc.DownloadString($cand + '/')",
      "          if ($h -like '*rescrap-standalone*' -and $html -like '*ReScrap*') {",
      "            $verifiedUrl = $cand",
      "            break",
      "          }",
      "        } catch {}",
      "      }",
      "      if (-not [string]::IsNullOrWhiteSpace($verifiedUrl)) { break }",
      "    }",
      "  }",
      "  Start-Sleep -Milliseconds 250",
      "}",
      "",
      "if ([string]::IsNullOrWhiteSpace($verifiedUrl)) {",
      "  $ws = New-Object -ComObject WScript.Shell",
      "  $ws.Popup('Could not start the ReScrap local app server. Please try running ReScrap.exe again.', 0, 'ReScrap', 16) | Out-Null",
      "  exit 1",
      "}",
      "Open-ReScrapWindow $verifiedUrl",
    ].join("\r\n");
  }

  function buildStandaloneMacCommand(): string {
    return [
      "#!/bin/bash",
      'cd "$(dirname "$0")"',
      'WORK_DIR="$(pwd)"',
      'APP_DIR="$WORK_DIR/app"',
      'PORT_FILE="/tmp/rescrap_local_url.txt"',
      'rm -f "$PORT_FILE"',
      'python3 - "$APP_DIR" "$PORT_FILE" "$WORK_DIR" << \'PYEOF\' >/dev/null 2>&1 &',
      "import http.server, io, json, os, socket, socketserver, sys, threading, urllib.parse, zipfile",
      "app_dir = os.path.abspath(sys.argv[1])",
      "port_file = sys.argv[2]",
      "work_dir = os.path.abspath(sys.argv[3])",
      "def add_dir(zf, src, prefix):",
      "    if not os.path.isdir(src): return",
      "    for root, _, files in os.walk(src):",
      "        for f in files:",
      "            fp = os.path.join(root, f)",
      "            rel = os.path.relpath(fp, src).replace(os.sep, '/')",
      "            zf.write(fp, f'{prefix}/{rel}' if prefix else rel)",
      "class Handler(http.server.SimpleHTTPRequestHandler):",
      "    def __init__(self, *args, **kwargs):",
      "        super().__init__(*args, directory=app_dir, **kwargs)",
      "    def log_message(self, format, *args):",
      "        pass",
      "    def send_bytes(self, code, ctype, data, extra=None):",
      "        self.send_response(code)",
      "        self.send_header('Content-Type', ctype)",
      "        self.send_header('Content-Length', str(len(data)))",
      "        self.send_header('Cache-Control', 'no-store')",
      "        if extra:",
      "            for k, v in extra.items(): self.send_header(k, v)",
      "        self.end_headers()",
      "        self.wfile.write(data)",
      "    def do_GET(self):",
      "        parsed = urllib.parse.urlparse(self.path)",
      "        path = parsed.path",
      "        if path == '/api/health':",
      "            return self.send_bytes(200, 'application/json', b'{\"status\":\"ok\",\"app\":\"rescrap-standalone\"}')",
      "        if path == '/api/config/ai-limits':",
      "            return self.send_bytes(200, 'application/json', b'{\"maxAiCallsPerUserPerDay\":8,\"cacheTtlHours\":24,\"persistenceMode\":\"standalone\"}')",
      "        if path == '/api/download/app-bundle':",
      "            qs = urllib.parse.parse_qs(parsed.query)",
      "            target = (qs.get('target', ['pc'])[0]).lower()",
      "            exe_path = os.path.join(work_dir, 'ReScrap.exe')",
      "            if target == 'exe' and os.path.isfile(exe_path):",
      "                return self.send_bytes(200, 'application/octet-stream', open(exe_path, 'rb').read(), {'Content-Disposition': 'attachment; filename=\"ReScrap.exe\"'})",
      "            buf = io.BytesIO()",
      "            with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:",
      "                if target == 'android':",
      "                    zf.writestr('capacitor.config.json', json.dumps({'appId':'com.rescrap.app','appName':'ReScrap','webDir':'www','android':{'allowMixedContent':False}}, indent=2))",
      "                    zf.writestr('package.json', json.dumps({'name':'rescrap-android-app','version':'1.0.0','private':True,'dependencies':{'@capacitor/android':'^7.0.0','@capacitor/cli':'^7.0.0','@capacitor/core':'^7.0.0'}}, indent=2))",
      "                    zf.writestr('BUILD-APK-STEPS.txt', '1. npm install\\n2. npx cap add android\\n3. npx cap sync android\\n4. npx cap open android\\n')",
      "                    add_dir(zf, app_dir, 'www')",
      "                    fname = 'ReScrap-Android-APK-Project.zip'",
      "                else:",
      "                    for extra in ('ReScrap.exe', 'Open ReScrap (Mac).command', 'Read Me First.txt'):",
      "                        ep = os.path.join(work_dir, extra)",
      "                        if os.path.isfile(ep): zf.write(ep, extra)",
      "                    add_dir(zf, app_dir, 'app')",
      "                    add_dir(zf, os.path.join(work_dir, 'runtime'), 'runtime')",
      "                    fname = 'ReScrap-App.zip'",
      "            return self.send_bytes(200, 'application/zip', buf.getvalue(), {'Content-Disposition': f'attachment; filename=\"{fname}\"'})",
      "        rel = path.lstrip('/')",
      "        candidate = os.path.join(app_dir, rel)",
      "        if rel and not os.path.isfile(candidate) and '.' not in os.path.basename(rel):",
      "            self.path = '/index.html'",
      "        return super().do_GET()",
      "class ThreadingServer4(socketserver.ThreadingMixIn, http.server.HTTPServer):",
      "    allow_reuse_address = True",
      "    daemon_threads = True",
      "class ThreadingServer6(ThreadingServer4):",
      "    address_family = socket.AF_INET6",
      "for port in range(4173, 4250):",
      "    try:",
      "        httpd4 = ThreadingServer4(('127.0.0.1', port), Handler)",
      "        try:",
      "            httpd6 = ThreadingServer6(('::1', port), Handler)",
      "            threading.Thread(target=httpd6.serve_forever, daemon=True).start()",
      "        except OSError:",
      "            pass",
      "        with open(port_file, 'w') as f:",
      "            f.write(f'http://localhost:{port}')",
      "        httpd4.serve_forever()",
      "        break",
      "    except OSError:",
      "        continue",
      "PYEOF",
      "for i in $(seq 1 25); do",
      '  [ -s "$PORT_FILE" ] && break',
      "  sleep 0.2",
      "done",
      'APP_URL=$(cat "$PORT_FILE" 2>/dev/null || echo "http://localhost:4173")',
      'if [ -d "/Applications/Google Chrome.app" ]; then',
      '  /Applications/Google\\ Chrome.app/Contents/MacOS/Google\\ Chrome --app="$APP_URL" --window-size=1280,860 >/dev/null 2>&1 &',
      'elif [ -d "/Applications/Microsoft Edge.app" ]; then',
      '  /Applications/Microsoft\\ Edge.app/Contents/MacOS/Microsoft\\ Edge --app="$APP_URL" --window-size=1280,860 >/dev/null 2>&1 &',
      "else",
      '  open "$APP_URL"',
      "fi",
    ].join("\n");
  }

  function buildSelfContainedWindowsExe(
    distEntries: Array<{ name: string; content: Buffer }>,
    cloudUrl?: string
  ): Buffer {
    const peHeader = buildWindowsLauncherPeHeader(buildExeBootstrapPowerShell());
    const readmeText = cloudUrl
      ? [
          "ReScrap Desktop App (Cloud Sync Edition)",
          "========================================",
          `Connected to: ${cloudUrl}`,
        ].join("\r\n")
      : [
          "ReScrap Desktop App (Standalone Edition)",
          "========================================",
          "",
          "Double-click ReScrap.exe to open the standalone ReScrap desktop app.",
          "Signed out by default, with full in-app downloads included.",
        ].join("\r\n");

    const payloadEntries: Array<{ name: string; content: string | Buffer }> = cloudUrl
      ? [
          { name: "runtime/launch-app.ps1", content: buildStandaloneLaunchPs1(cloudUrl) },
          { name: "Read Me First.txt", content: readmeText },
        ]
      : [
          { name: "runtime/launch-app.ps1", content: buildStandaloneLaunchPs1() },
          { name: "runtime/local-server.mjs", content: buildStandaloneNodeServer() },
          { name: "runtime/server.ps1", content: buildStandalonePowerShellServer() },
          { name: "Open ReScrap (Mac).command", content: buildStandaloneMacCommand() },
          { name: "Read Me First.txt", content: readmeText },
          ...distEntries,
        ];

    const payloadZip = buildZipArchive(payloadEntries, peHeader.length);
    return Buffer.concat([peHeader, payloadZip]);
  }

  function buildWindowsBat(resolvedLiveUrl: string): string {
    return [
      "@echo off",
      "title ReScrap Desktop App",
      `set "APP_URL=${resolvedLiveUrl}"`,
      'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
      '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --window-size=1280,860',
      "  exit /b 0",
      ")",
      'if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (',
      '  start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --window-size=1280,860',
      "  exit /b 0",
      ")",
      'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
      '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --window-size=1280,860',
      "  exit /b 0",
      ")",
      'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (',
      '  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --window-size=1280,860',
      "  exit /b 0",
      ")",
      'start "" "%APP_URL%"',
    ].join("\r\n");
  }

  function buildMacCommand(resolvedLiveUrl: string): string {
    return [
      "#!/bin/bash",
      `APP_URL="${resolvedLiveUrl}"`,
      'if [ -d "/Applications/Google Chrome.app" ]; then',
      '  /Applications/Google\\ Chrome.app/Contents/MacOS/Google\\ Chrome --app="$APP_URL" --window-size=1280,860 >/dev/null 2>&1 &',
      'elif [ -d "/Applications/Microsoft Edge.app" ]; then',
      '  /Applications/Microsoft\\ Edge.app/Contents/MacOS/Microsoft\\ Edge --app="$APP_URL" --window-size=1280,860 >/dev/null 2>&1 &',
      "else",
      '  open "$APP_URL"',
      "fi",
    ].join("\n");
  }

  function buildUniversalHtmlLauncher(resolvedLiveUrl: string): string {
    const safeEscapedUrl = JSON.stringify(resolvedLiveUrl);
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ReScrap — Live App Launcher</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0F1714; color: #F1F5F3; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 20px; box-sizing: border-box; }
    .card { max-width: 440px; width: 100%; background: #182420; border: 1px solid #263630; border-radius: 22px; padding: 28px; text-align: center; box-shadow: 0 24px 48px rgba(0,0,0,0.45); }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 999px; background: #1B4332; color: #4ADE80; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 14px; }
    h1 { margin: 0 0 8px; font-size: 22px; }
    p { margin: 0 0 20px; font-size: 13px; color: #94A39E; line-height: 1.55; }
    a.btn { display: block; padding: 13px 18px; border-radius: 12px; background: #F59E0B; color: #111827; font-weight: 700; font-size: 14px; text-decoration: none; margin-bottom: 12px; }
    .note { font-size: 11px; color: #94A39E; background: #0F1714; border: 1px solid #263630; border-radius: 12px; padding: 12px; text-align: left; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Live Sync Connected</div>
    <h1>ReScrap App</h1>
    <p>Opening live ReScrap application. Every code or rate update made in AI Studio appears automatically.</p>
    <a class="btn" id="openBtn" href="#">Open ReScrap Now</a>
    <div class="note">
      <strong>Tip (PC &amp; Android):</strong> Once opened in Chrome or Edge, tap the <strong>Install App</strong> button (or browser menu &rarr; Install App / Add to Home Screen) to pin a standalone app icon with no browser bar.
    </div>
  </div>
  <script>
    var url = ${safeEscapedUrl};
    document.getElementById("openBtn").href = url;
    setTimeout(function () { window.location.replace(url); }, 600);
  </script>
</body>
</html>`;
  }

  // Primary browser-safe download route (.exe, .zip & .html)
  app.get("/api/download/app-bundle", async (req, res) => {
    const target = String(req.query.target || "pc").toLowerCase();
    const resolvedLiveUrl = resolveSafeLiveUrl(req);
    const hasPublicDeployedUrl = !isAiStudioHostedUrl(resolvedLiveUrl);

    if (!hasPublicDeployedUrl && (target === "pc" || target === "exe" || target === "android")) {
      await ensureStandaloneDistBuilt();
    }

    const distEntries =
      target === "pc" || target === "exe"
        ? collectDistEntries("app")
        : target === "android"
        ? collectDistEntries("www")
        : [];

    if (target === "exe") {
      const exeBuf =
        !hasPublicDeployedUrl && distEntries.length > 0
          ? buildSelfContainedWindowsExe(distEntries)
          : buildSelfContainedWindowsExe([], resolvedLiveUrl);
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("Content-Disposition", 'attachment; filename="ReScrap.exe"');
      res.setHeader("Cache-Control", "no-store");
      return res.send(exeBuf);
    }

    if (target === "launcher") {
      const html = buildUniversalHtmlLauncher(resolvedLiveUrl);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ReScrap-App-Launcher.html"');
      res.setHeader("Cache-Control", "no-store");
      return res.send(html);
    }

    if (target === "android") {
      const useStandaloneWww = !hasPublicDeployedUrl && distEntries.length > 0;
      const capacitorConfig = JSON.stringify(
        useStandaloneWww
          ? {
              appId: "com.rescrap.app",
              appName: "ReScrap",
              webDir: "www",
              android: {
                allowMixedContent: false,
              },
            }
          : {
              appId: "com.rescrap.app",
              appName: "ReScrap",
              webDir: "www",
              server: {
                url: resolvedLiveUrl,
                cleartext: false,
              },
              android: {
                allowMixedContent: false,
              },
            },
        null,
        2
      );

      const androidPkg = JSON.stringify(
        {
          name: "rescrap-android-app",
          version: "1.0.0",
          private: true,
          description: "ReScrap Android APK project",
          scripts: {
            "sync:android": "npx cap sync android",
            "open:android": "npx cap open android",
          },
          dependencies: {
            "@capacitor/android": "^7.0.0",
            "@capacitor/cli": "^7.0.0",
            "@capacitor/core": "^7.0.0",
          },
        },
        null,
        2
      );

      const androidGuide = [
        "ReScrap Android App Setup",
        "=========================",
        "",
        useStandaloneWww
          ? "Bundled offline-ready web assets inside www/ (works right out of the box without any 'App not found' screen)."
          : `Live Server URL: ${resolvedLiveUrl}`,
        "",
        "HOW TO BUILD AN APK FILE:",
        "1. Extract this ZIP into a folder on your PC (with Node.js and Android Studio installed).",
        "2. Run in terminal:",
        "     npm install",
        "     npx cap add android",
        "     npx cap sync android",
        "     npx cap open android",
        "3. In Android Studio: Build -> Build Bundle(s) / APK(s) -> Build APK(s).",
      ].join("\r\n");

      const androidZipEntries: Array<{ name: string; content: string | Buffer }> = [
        { name: "capacitor.config.json", content: capacitorConfig },
        { name: "package.json", content: androidPkg },
        { name: "BUILD-APK-STEPS.txt", content: androidGuide },
        ...(useStandaloneWww
          ? distEntries
          : [{ name: "www/index.html", content: buildUniversalHtmlLauncher(resolvedLiveUrl) }]),
      ];

      const zipBuf = buildZipArchive(androidZipEntries);

      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="ReScrap-Android-APK-Project.zip"');
      res.setHeader("Cache-Control", "no-store");
      return res.send(zipBuf);
    }

    if (!hasPublicDeployedUrl && distEntries.length > 0) {
      const pcStandaloneReadme = [
        "ReScrap Desktop App (Standalone Edition)",
        "========================================",
        "",
        "WINDOWS:",
        '1. Double-click "ReScrap.exe" (you can also move ReScrap.exe to your Desktop!).',
        "2. ReScrap opens right away in its own desktop window — signed out by default,",
        "   with in-app Get App downloads included.",
        "",
        "MAC:",
        "1. Unzip this folder.",
        '2. Double-click "Open ReScrap (Mac).command".',
        "",
        "WANT CLOUD AUTO-UPDATES FROM ANYWHERE?",
        "Click Deploy in Google AI Studio, paste your public .run.app link in Get App,",
        "and re-download to connect the desktop app to your cloud server.",
      ].join("\r\n");

      const exeBuf = buildSelfContainedWindowsExe(distEntries);
      const zipBuf = buildZipArchive([
        { name: "ReScrap.exe", content: exeBuf },
        { name: "Open ReScrap (Mac).command", content: buildStandaloneMacCommand() },
        { name: "Read Me First.txt", content: pcStandaloneReadme },
        { name: "runtime/launch-app.ps1", content: buildStandaloneLaunchPs1() },
        { name: "runtime/local-server.mjs", content: buildStandaloneNodeServer() },
        { name: "runtime/server.ps1", content: buildStandalonePowerShellServer() },
        ...distEntries,
      ]);

      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="ReScrap-App.zip"');
      res.setHeader("Cache-Control", "no-store");
      return res.send(zipBuf);
    }

    const pcReadme = [
      "ReScrap App - Quick Start",
      "=========================",
      "",
      "WINDOWS:",
      '1. Double-click "ReScrap.exe".',
      "",
      "MAC:",
      '1. Double-click "Open ReScrap (Mac).command".',
      "",
      "EVERY UPDATE STAYS IN SYNC:",
      `Connected to: ${resolvedLiveUrl}`,
      "Whenever you open the app, it automatically loads the latest version.",
    ].join("\r\n");

    const cloudExeBuf = buildSelfContainedWindowsExe([], resolvedLiveUrl);
    const zipBuf = buildZipArchive([
      { name: "ReScrap.exe", content: cloudExeBuf },
      { name: "Open ReScrap (Mac).command", content: buildMacCommand(resolvedLiveUrl) },
      { name: "Open ReScrap (Browser).html", content: buildUniversalHtmlLauncher(resolvedLiveUrl) },
      { name: "Read Me First.txt", content: pcReadme },
    ]);

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="ReScrap-App.zip"');
    res.setHeader("Cache-Control", "no-store");
    return res.send(zipBuf);
  });

  // Legacy endpoint preserved for backward compatibility
  app.get("/api/download/desktop-app", (req, res) => {
    const platform = String(req.query.platform || "windows").toLowerCase();
    const resolvedLiveUrl = resolveSafeLiveUrl(req);

    if (platform === "windows-cmd") {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ReScrap-Desktop-App.bat"');
      return res.send(buildWindowsBat(resolvedLiveUrl));
    }
    if (platform === "mac") {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="ReScrap-Desktop-App.command"');
      return res.send(buildMacCommand(resolvedLiveUrl));
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="ReScrap-App-Launcher.html"');
    return res.send(buildUniversalHtmlLauncher(resolvedLiveUrl));
  });

  // Vite middleware for development vs static asset serving in production
  if (process.env.NODE_ENV !== "production") {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = "true";
    }
    if (process.env.DISABLE_HMR === "true") {
      app.get("/@vite/client", (_req, res) => {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.send(`import "/@vite/env";
const sheetsMap = new Map();
if (typeof document !== "undefined") {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
const cspNonce =
  typeof document !== "undefined"
    ? document.querySelector("meta[property=csp-nonce]")?.nonce
    : undefined;
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) {
      style.setAttribute("nonce", cspNonce);
    }
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => {
        lastInsertedStyle = undefined;
      }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") {
    return url;
  }
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
const BaseHTMLElement = globalThis.HTMLElement || class {};
export class ErrorOverlay extends BaseHTMLElement {}
`);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const baseName = path.basename(filePath);
          if (
            baseName === "index.html" ||
            baseName === "sw.js" ||
            baseName === "registerSW.js" ||
            baseName === "manifest.webmanifest"
          ) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    if (process.env.NODE_ENV !== "production") {
      setTimeout(() => {
        void ensureStandaloneDistBuilt();
      }, 1500);
    }
  });
}

startServer();
