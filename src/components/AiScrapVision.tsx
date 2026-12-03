import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Camera,
  Upload,
  Sparkles,
  Scan,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Scale,
  Layers,
  Leaf,
  Info,
  Video,
  Eye,
  EyeOff,
} from 'lucide-react';
import { SCRAP_ITEMS } from '../data/mockData';
import { soundFx } from '../services/soundFx';
import { auth } from '../lib/firebase';
import { StickyChapterNav } from '../design-system/components';
import { PageHero, StoryChapter, PageFaqAndCta } from '../design-system/PageStory';
import { MOTION_CONFIG } from '../design-system/tokens';
import { useLiteMode } from '../context/LiteModeContext';
import paperBalesImg from '../assets/images/scrap_paper_bundles_1796301406963.jpg';
import smartScaleImg from '../assets/images/scrap_metals_copper_1796301409076.jpg';
import recyclingHubImg from '../assets/images/scrap_plastic_bottles_1796301406098.jpg';
import {
  AnimatedCounter,
  SpotlightSpecCard,
  FoldSpecTabs,
  FoldCompareSlider,
} from './FlagshipMotion';

interface DetectedItem {
  id: string;
  name: string;
  category: string;
  percentage: number;
  confidence: number;
  estimatedWeightKg: number;
  ratePerKg: number;
  subtotal: number;
  boxCoords: { top: string; left: string; width: string; height: string };
  color: string;
}

interface PurityAudit {
  grade: string;
  cleanlinessNote: string;
  bonusTip: string;
}

interface SamplePreset {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  tag: string;
  primaryRatioText: string;
  items: DetectedItem[];
  overallConfidence: number;
  totalWeight: number;
  estimatedPriceMin: number;
  estimatedPriceMax: number;
  purityAudit?: PurityAudit;
  isNonScrap?: boolean;
  detectedDescription?: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  cardboard: '#1B4332',
  paper: '#40916C',
  plastic: '#2D6A4F',
  metal: '#F59E0B',
  ewaste: '#D97706',
  appliances: '#16A34A',
  glass: '#40916C',
  other: '#52635C',
};

const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'sample-paper-plastic',
    title: 'Delivery Boxes & PET Bottles',
    subtitle: 'E-commerce packaging cartons & drinking water bottles',
    imageUrl: recyclingHubImg,
    tag: 'Paper & Plastic',
    primaryRatioText: '80% Cardboard Cartons, 20% PET Bottles',
    overallConfidence: 94.6,
    totalWeight: 14.5,
    estimatedPriceMin: 185,
    estimatedPriceMax: 215,
    purityAudit: {
      grade: '96% Clean',
      cleanlinessNote: 'Dry and clean fiber integrity verified (Zero moisture deduction).',
      bonusTip: 'Flatten boxes to stack neatly and keep PET caps dry.',
    },
    items: [
      {
        id: 'cardboard-carton',
        name: 'Cardboard & Packaging Boxes (Gatta)',
        category: 'cardboard',
        percentage: 80,
        confidence: 96.2,
        estimatedWeightKg: 11.6,
        ratePerKg: 11.5,
        subtotal: 133.4,
        boxCoords: { top: '15%', left: '10%', width: '55%', height: '65%' },
        color: '#40916C',
      },
      {
        id: 'plastic-pet',
        name: 'PET Plastic Bottles (Mineral & Soft Drinks)',
        category: 'plastic',
        percentage: 20,
        confidence: 93.0,
        estimatedWeightKg: 2.9,
        ratePerKg: 18.0,
        subtotal: 52.2,
        boxCoords: { top: '35%', left: '68%', width: '26%', height: '48%' },
        color: '#FBBF24',
      },
    ],
  },
  {
    id: 'sample-newspaper-books',
    title: 'Newspapers & Office Notebooks',
    subtitle: 'Daily raddi newspapers, journals & old school books',
    imageUrl: paperBalesImg,
    tag: 'Pure Paper',
    primaryRatioText: '65% Daily Newspapers, 35% Notebooks',
    overallConfidence: 97.2,
    totalWeight: 22.0,
    estimatedPriceMin: 340,
    estimatedPriceMax: 375,
    purityAudit: {
      grade: '99% Clean',
      cleanlinessNote: 'Dry, neatly bundled paper with zero dampness.',
      bonusTip: 'Keep glossy magazines separate from white office sheets for best rate.',
    },
    items: [
      {
        id: 'paper-newspaper',
        name: 'Newspaper (Raddi / Akhbar)',
        category: 'paper',
        percentage: 65,
        confidence: 98.4,
        estimatedWeightKg: 14.3,
        ratePerKg: 15.5,
        subtotal: 221.65,
        boxCoords: { top: '20%', left: '15%', width: '50%', height: '60%' },
        color: '#40916C',
      },
      {
        id: 'paper-books',
        name: 'Office Paper & Notebooks',
        category: 'paper',
        percentage: 35,
        confidence: 96.0,
        estimatedWeightKg: 7.7,
        ratePerKg: 16.5,
        subtotal: 127.05,
        boxCoords: { top: '25%', left: '60%', width: '30%', height: '55%' },
        color: '#FBBF24',
      },
    ],
  },
  {
    id: 'sample-metals',
    title: 'Aluminium Cans & Household Steel',
    subtitle: 'Beverage tins, kitchen utensils & clean iron items',
    imageUrl: smartScaleImg,
    tag: 'Metals',
    primaryRatioText: '70% Aluminium Cans, 30% Iron & Steel',
    overallConfidence: 92.4,
    totalWeight: 6.8,
    estimatedPriceMin: 580,
    estimatedPriceMax: 635,
    purityAudit: {
      grade: '94% Clean',
      cleanlinessNote: 'Clean aluminium cans and unpainted steel cookware.',
      bonusTip: 'Rinse food tins dry to earn the clean metal rate.',
    },
    items: [
      {
        id: 'metal-aluminium',
        name: 'Aluminium Cans & Utensils',
        category: 'metal',
        percentage: 70,
        confidence: 94.5,
        estimatedWeightKg: 4.8,
        ratePerKg: 110.0,
        subtotal: 528.0,
        boxCoords: { top: '15%', left: '12%', width: '48%', height: '68%' },
        color: '#FBBF24',
      },
      {
        id: 'metal-iron',
        name: 'Iron & Heavy Steel',
        category: 'metal',
        percentage: 30,
        confidence: 90.3,
        estimatedWeightKg: 2.0,
        ratePerKg: 28.5,
        subtotal: 57.0,
        boxCoords: { top: '30%', left: '62%', width: '28%', height: '50%' },
        color: '#40916C',
      },
    ],
  },
];

const VISION_CHAPTERS = [
  { id: 'overview', label: 'Overview' },
  { id: 'scan-photo', label: 'Scan photo' },
  { id: 'purity-tips', label: 'Purity tips' },
  { id: 'faq', label: 'FAQ' },
];

const VISION_FAQS = [
  {
    q: 'Do I have to upload a real photo, or can I test first?',
    a: 'You can tap any of the 3 sample household bundles above to test detection right away, or upload your own photo.',
  },
  {
    q: 'Why does the AI estimate a range instead of a fixed price?',
    a: 'Weight depends on thickness and dryness. Your collector confirms the exact weight on a Bluetooth scale at your door.',
  },
  {
    q: 'Are my photos stored publicly?',
    a: 'No. Photos are only used to detect scrap items and give you a quick payout estimate.',
  },
];

interface AiScrapVisionProps {
  onBookPickupWithItems: (itemQuantities: { [itemId: string]: number }) => void;
  selectedCityName: string;
  onRequireAuth?: () => void;
}

function compressImage(file: File, maxWidth = 1200, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

function ensureImageDataUrl(src: string, maxWidth = 1200, quality = 0.85): Promise<string> {
  if (/^data:image\/(?:jpeg|png|webp);base64,/.test(src)) {
    return Promise.resolve(src);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not prepare image for analysis.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Could not load reference image.'));
    img.src = src;
  });
}

export const AiScrapVision: React.FC<AiScrapVisionProps> = ({
  onBookPickupWithItems,
  selectedCityName,
  onRequireAuth,
}) => {
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const [currentImage, setCurrentImage] = useState<string>(SAMPLE_PRESETS[0].imageUrl);
  const [selectedPreset, setSelectedPreset] = useState<SamplePreset>(SAMPLE_PRESETS[0]);
  const [isCustomUpload, setIsCustomUpload] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [visionMode, setVisionMode] = useState<'scanner' | 'camera'>('scanner');

  const videoRef = useRef<HTMLVideoElement>(null);
  const arStreamRef = useRef<MediaStream | null>(null);
  const [arCameraActive, setArCameraActive] = useState<boolean>(false);
  const [arCameraError, setArCameraError] = useState<string | null>(null);

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<number>(100);
  const [scanStepIndex, setScanStepIndex] = useState<number>(3);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    if (arStreamRef.current) {
      arStreamRef.current.getTracks().forEach((t) => t.stop());
      arStreamRef.current = null;
    }
    setArCameraActive(false);
  };

  const startCamera = async () => {
    setArCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setArCameraError('Live webcam not available here; you can still upload a photo directly.');
      setArCameraActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      arStreamRef.current = stream;
      setArCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setArCameraError('Camera permission declined; showing sample preview instead.');
      setArCameraActive(false);
    }
  };

  useEffect(() => {
    if (visionMode === 'camera') {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [visionMode]);

  const handleCaptureFrame = async () => {
    soundFx.playClick();
    let frameDataUrl = currentImage;
    if (arCameraActive && videoRef.current && videoRef.current.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        frameDataUrl = canvas.toDataURL('image/jpeg', 0.85);
      }
    }
    setCurrentImage(frameDataUrl);
    setIsCustomUpload(true);
    setVisionMode('scanner');
    await analyzeWithGemini(frameDataUrl);
  };

  const scanSteps = [
    'Identifying household materials in photo...',
    'Detecting recyclable categories & contours...',
    'Estimating clean dry weight & sorting purity...',
    `Applying live ${selectedCityName} doorstep rates...`,
  ];

  const startScanSequence = () => {
    setIsScanning(true);
    setScanProgress(0);
    setScanStepIndex(0);
    setShowBoundingBoxes(false);
    setAnalysisError(null);

    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      setScanProgress(progress);
      if (progress === 30) setScanStepIndex(1);
      if (progress === 60) setScanStepIndex(2);
      if (progress === 90) setScanStepIndex(3);

      if (progress >= 100) {
        clearInterval(interval);
        setIsScanning(false);
        setShowBoundingBoxes(true);
      }
    }, 65);
  };

  const analyzeWithGemini = async (imageSource: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      setAnalysisError('Please sign in to analyze scrap photos with AI.');
      onRequireAuth?.();
      return;
    }

    setIsScanning(true);
    setShowBoundingBoxes(false);
    setAnalysisError(null);
    setScanProgress(15);
    setScanStepIndex(0);

    let p = 15;
    const progressTimer = setInterval(() => {
      p = Math.min(p + 8, 92);
      setScanProgress(p);
      if (p > 25 && p <= 50) setScanStepIndex(1);
      else if (p > 50 && p <= 75) setScanStepIndex(2);
      else if (p > 75) setScanStepIndex(3);
    }, 180);

    try {
      const [idToken, dataUrl] = await Promise.all([
        fbUser.getIdToken(),
        ensureImageDataUrl(imageSource),
      ]);

      const response = await fetch('/api/analyze-scrap', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ image: dataUrl, cityName: selectedCityName }),
      });

      clearInterval(progressTimer);
      setScanProgress(100);

      const contentType = response.headers.get('content-type') || '';
      if (response.status === 401) {
        onRequireAuth?.();
        throw new Error('Please sign in again to analyze photos.');
      }
      if (!response.ok) {
        let errMsg =
          response.status === 429
            ? 'Too many AI requests right now. Please wait a minute and try again.'
            : `Analysis failed (${response.status})`;
        if (contentType.includes('application/json')) {
          const errData = await response.json().catch(() => ({}));
          errMsg = errData.message || errMsg;
        }
        throw new Error(errMsg);
      }

      if (!contentType.includes('application/json')) {
        throw new Error('Server is restarting. Please try again in a moment.');
      }

      const json = await response.json();
      if (!json.success || !json.analysis) {
        throw new Error(json.message || 'Vision model did not return results');
      }

      const res = json.analysis;

      if (!res.isScrapRecyclable || !res.items || res.items.length === 0) {
        setSelectedPreset({
          id: 'user-' + Date.now(),
          title: 'Non-Recyclable Subject',
          subtitle: 'Photo checked',
          imageUrl: dataUrl,
          tag: res.primaryTag || 'Non-Scrap',
          primaryRatioText: res.primaryRatioText || '0% Recyclable Scrap',
          overallConfidence: res.overallConfidence || 90.0,
          totalWeight: 0,
          estimatedPriceMin: 0,
          estimatedPriceMax: 0,
          items: [],
          isNonScrap: true,
          detectedDescription:
            res.detectedDescription || 'No recyclable household scrap detected in this photo.',
          purityAudit: res.purityAudit,
        });
        setIsScanning(false);
        setShowBoundingBoxes(false);
        return;
      }

      const mappedItems: DetectedItem[] = res.items.map((it: any, idx: number) => {
        const matched = SCRAP_ITEMS.find((s) => s.id === it.id);
        const rate = matched ? matched.ratePerKg : it.suggestedRatePerKg || 15;
        const weight = Math.max(0.1, Math.round((it.estimatedWeightKg || 1) * 10) / 10);
        const subtotal = Math.round(weight * rate * 10) / 10;
        const color = CATEGORY_COLORS[it.category] || CATEGORY_COLORS.cardboard;

        return {
          id: it.id || `item-${idx}`,
          name: it.name || (matched ? matched.name : 'Recyclable Material'),
          category: it.category || 'other',
          percentage: it.percentage || Math.round(100 / res.items.length),
          confidence: it.confidence || 95.0,
          estimatedWeightKg: weight,
          ratePerKg: rate,
          subtotal,
          boxCoords: it.boxCoords || { top: '20%', left: '20%', width: '50%', height: '50%' },
          color,
        };
      });

      const totalWeight =
        Math.round(mappedItems.reduce((sum, item) => sum + item.estimatedWeightKg, 0) * 10) / 10;
      const calculatedTotalPayout = mappedItems.reduce((sum, it) => sum + it.subtotal, 0);

      setSelectedPreset({
        id: 'user-' + Date.now(),
        title: res.primaryTag || 'Scrap Photo Analysis',
        subtitle: 'Checked with AI Vision',
        imageUrl: dataUrl,
        tag: res.primaryTag || 'Detected Scrap',
        primaryRatioText:
          res.primaryRatioText ||
          mappedItems.map((m) => `${m.percentage}% ${m.name.split(' ')[0]}`).join(', '),
        overallConfidence: res.overallConfidence || 95.0,
        totalWeight,
        estimatedPriceMin: res.estimatedPriceMin || Math.round(calculatedTotalPayout * 0.9),
        estimatedPriceMax: res.estimatedPriceMax || Math.round(calculatedTotalPayout * 1.1),
        items: mappedItems,
        isNonScrap: false,
        detectedDescription: res.detectedDescription,
        purityAudit: res.purityAudit,
      });
      setIsScanning(false);
      setShowBoundingBoxes(true);
    } catch (err: any) {
      clearInterval(progressTimer);
      setAnalysisError(err.message || 'Could not analyze photo right now.');
      setIsScanning(false);
    }
  };

  const handleSelectPreset = (preset: SamplePreset) => {
    soundFx.playClick();
    setIsCustomUpload(false);
    setAnalysisError(null);
    setSelectedPreset(preset);
    setCurrentImage(preset.imageUrl);
    startScanSequence();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await compressImage(file);
      setCurrentImage(compressedDataUrl);
      setIsCustomUpload(true);
      await analyzeWithGemini(compressedDataUrl);
    } catch {
      setAnalysisError('Could not read image. Please try another photo.');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleProceedToBooking = () => {
    const itemMap: { [itemId: string]: number } = {};
    selectedPreset.items.forEach((it) => {
      itemMap[it.id] = it.estimatedWeightKg;
    });
    onBookPickupWithItems(itemMap);
  };

  const calculatedTotalPayout = selectedPreset.items.reduce((sum, it) => sum + it.subtotal, 0);

  return (
    <div className="max-w-6xl mx-auto pt-4 pb-24 lg:pb-16 space-y-12">

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleFileUpload}
        accept="image/*"
        capture="environment"
        className="hidden"
      />

      {/* (a) Hero */}
      <PageHero
        id="overview"
        eyebrow={`Instant Photo Estimator · ${selectedCityName}`}
        title="Snap your scrap to estimate cash value"
        supportText="Upload or take a photo of paper, plastic, metal, or cartons to get a fast weight & payout estimate."
        stat={{
          label: 'Estimated Lot Value',
          value: Math.round(calculatedTotalPayout),
          prefix: '₹',
          note: `~${selectedPreset.totalWeight.toFixed(1)} kg detected · ${selectedPreset.overallConfidence}% match`,
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              id="btn-upload-photo"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3] text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Upload className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
              <span>Upload Photo</span>
            </button>

            <button
              type="button"
              id="btn-camera-snap"
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] text-[#111827] dark:text-[#0F1714] text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              <span>Snap Scrap Photo</span>
            </button>
          </div>
        }
      />

      {/* (b) Sticky Chapter Nav */}
      <StickyChapterNav chapters={VISION_CHAPTERS} ariaLabel="AI Scrap Scanner sections" />

      {/* Chapter 1: Scan Photo */}
      <section id="scan-photo" className="scroll-mt-32 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <FoldSpecTabs
            layoutGroupId="vision-mode-tabs"
            value={visionMode}
            onChange={(m) => {
              soundFx.playClick();
              setVisionMode(m);
            }}
            options={[
              { id: 'scanner', label: 'Photo Estimator' },
              { id: 'camera', label: 'Live Camera Frame' },
            ]}
          />

          <span className="text-xs text-[#52635C] dark:text-[#94A39E] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
            <span>Calibrated to {selectedCityName} doorstep rates</span>
          </span>
        </div>

        <AnimatePresence mode="wait">
          {visionMode === 'camera' ? (
            <motion.div
              key="camera-mode"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
                    {arCameraActive ? 'Camera Ready' : 'Preview Mode'}
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    Point camera at household scrap lot
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] text-[#111827] dark:text-[#0F1714] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scan className="h-4 w-4" />
                    <span>Capture &amp; Estimate Value</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisionMode('scanner')}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] text-xs font-semibold cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              </div>

              {arCameraError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#FEF3C7] dark:bg-[#263630] text-[#B45309] dark:text-[#FBBF24] text-xs">
                  {arCameraError}
                </div>
              )}

              <div className="relative aspect-16/9 max-h-[420px] w-full rounded-xl overflow-hidden bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                {arCameraActive ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={currentImage}
                    alt="Scrap camera preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-90"
                  />
                )}
                <div className="absolute top-4 left-4 w-7 h-7 border-t-2 border-l-2 border-[#1B4332] dark:border-[#40916C] pointer-events-none" />
                <div className="absolute top-4 right-4 w-7 h-7 border-t-2 border-r-2 border-[#1B4332] dark:border-[#40916C] pointer-events-none" />
                <div className="absolute bottom-4 left-4 w-7 h-7 border-b-2 border-l-2 border-[#1B4332] dark:border-[#40916C] pointer-events-none" />
                <div className="absolute bottom-4 right-4 w-7 h-7 border-b-2 border-r-2 border-[#1B4332] dark:border-[#40916C] pointer-events-none" />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="scanner-mode"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-8"
            >
              {/* Sample Presets */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3] flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#1B4332] dark:text-[#40916C]" />
                    <span>Try Sample Household Bundles</span>
                  </h2>
                  <span className="text-xs text-[#52635C] dark:text-[#94A39E]">1-Click Demo</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {SAMPLE_PRESETS.map((preset) => {
                    const isSelected = selectedPreset.id === preset.id && !isCustomUpload;
                    return (
                      <SpotlightSpecCard
                        key={preset.id}
                        onClick={() => handleSelectPreset(preset)}
                        className={`p-4 flex items-center gap-3.5 text-left ${
                          isSelected ? 'ring-2 ring-[#1B4332] dark:ring-[#40916C]' : ''
                        }`}
                      >
                        <img
                          src={preset.imageUrl}
                          alt={preset.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 rounded-xl object-cover border border-[#E2E8E5] dark:border-[#263630] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#1E293B] dark:text-[#F1F5F3] truncate">
                            {preset.title}
                          </div>
                          <div className="text-xs text-[#1B4332] dark:text-[#40916C] font-medium truncate mt-0.5">
                            {preset.tag} · ~{preset.totalWeight} kg
                          </div>
                          <div className="text-xs font-data font-bold text-[#D97706] dark:text-[#FBBF24] mt-0.5">
                            ₹{preset.estimatedPriceMin} – ₹{preset.estimatedPriceMax}
                          </div>
                        </div>
                      </SpotlightSpecCard>
                    );
                  })}
                </div>
              </div>

              {/* Main 12-Col Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left 7 Cols: Viewfinder + Sweep + Staggered Boxes */}
                <div className="lg:col-span-7">
                  <div className="bg-white dark:bg-[#182420] rounded-2xl p-4 sm:p-5 border border-[#E2E8E5] dark:border-[#263630] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8E5] dark:border-[#263630]">
                      <span className="text-xs font-semibold text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5" />
                        {isScanning ? 'Analyzing Scrap Photo...' : 'Detection Ready'}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowBoundingBoxes(!showBoundingBoxes)}
                          className="min-h-[44px] px-3 py-1 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] text-xs font-medium text-[#1E293B] dark:text-[#F1F5F3] flex items-center gap-1.5 cursor-pointer"
                        >
                          {showBoundingBoxes ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                          <span>{showBoundingBoxes ? 'Hide Labels' : 'Show Labels'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => analyzeWithGemini(currentImage)}
                          disabled={isScanning}
                          className="min-h-[44px] px-3.5 py-1 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3 w-3 ${isScanning ? 'animate-spin' : ''}`} />
                          <span>{isScanning ? 'Scanning...' : 'Re-Estimate'}</span>
                        </button>
                      </div>
                    </div>

                    {analysisError && (
                      <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#263630] text-[#DC2626] dark:text-[#F87171] text-xs flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          {analysisError}
                        </span>
                        <button
                          type="button"
                          onClick={() => analyzeWithGemini(currentImage)}
                          className="font-semibold underline cursor-pointer shrink-0"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    <div className="relative aspect-4/3 sm:aspect-16/10 rounded-xl overflow-hidden bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                      <img
                        src={currentImage}
                        alt="Household scrap photo"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />

                      {/* Animated Scanning Sweep Line (transform-only) */}
                      {isScanning && !staticMode && (
                        <motion.div
                          aria-hidden="true"
                          initial={{ y: '-10%' }}
                          animate={{ y: '420%' }}
                          transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }}
                          className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-transparent via-[#4ADE80]/45 to-transparent border-b-2 border-[#4ADE80] pointer-events-none z-10"
                        />
                      )}

                      {/* Staggered Bounding Boxes */}
                      {showBoundingBoxes && !isScanning && !selectedPreset.isNonScrap && (
                        <>
                          {selectedPreset.items.map((item, idx) => (
                            <motion.div
                              key={item.id + idx}
                              initial={staticMode ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                              animate={staticMode ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                              transition={{
                                duration: 0.3,
                                delay: staticMode ? 0 : idx * 0.16,
                                ease: MOTION_CONFIG.ease,
                              }}
                              className="absolute border-2 rounded-xl pointer-events-none"
                              style={{
                                top: item.boxCoords.top,
                                left: item.boxCoords.left,
                                width: item.boxCoords.width,
                                height: item.boxCoords.height,
                                borderColor: item.color,
                              }}
                            >
                              <div
                                className="absolute -top-6 left-0 px-2 py-0.5 rounded text-[11px] font-data font-bold text-[#111827] whitespace-nowrap shadow-xs"
                                style={{ backgroundColor: item.color }}
                              >
                                {item.percentage}% {item.name.split(' ')[0]} · ~{item.estimatedWeightKg} kg
                              </div>
                            </motion.div>
                          ))}
                        </>
                      )}

                      {/* Scanning Overlay */}
                      {isScanning && (
                        <div className="absolute inset-0 bg-[#0F1714]/65 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-20">
                          <div className="w-full max-w-xs space-y-3 text-white">
                            <div className="flex justify-between text-xs font-data font-semibold">
                              <span>Analyzing photo</span>
                              <span>{scanProgress}%</span>
                            </div>
                            <div className="h-2 w-full bg-white/20 rounded-full overflow-hidden">
                              <motion.div
                                initial={false}
                                animate={{ scaleX: scanProgress / 100 }}
                                className="h-full w-full origin-left bg-[#40916C]"
                              />
                            </div>
                            <p className="text-xs text-white/80">{scanSteps[scanStepIndex]}</p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#52635C] dark:text-[#94A39E]">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />
                        Match Confidence:{' '}
                        <strong className="font-data text-[#1E293B] dark:text-[#F1F5F3]">
                          {selectedPreset.overallConfidence}%
                        </strong>
                      </span>
                      <span>Zero deduction doorstep guarantee</span>
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Cash Estimate & Itemized Valuation */}
                <div className="lg:col-span-5">
                  <div className="bg-white dark:bg-[#182420] rounded-2xl p-6 border border-[#E2E8E5] dark:border-[#263630] space-y-6">
                    {selectedPreset.isNonScrap ? (
                      <div className="space-y-4">
                        <div className="p-4 rounded-xl bg-[#FEF3C7] dark:bg-[#263630] text-[#B45309] dark:text-[#FBBF24] space-y-1.5">
                          <div className="flex items-center gap-2 font-semibold text-sm">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>No Recyclable Scrap Detected</span>
                          </div>
                          <p className="text-xs leading-relaxed">
                            {selectedPreset.detectedDescription}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[44px] w-full py-3 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] text-[#111827] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Upload className="h-4 w-4" />
                          <span>Upload Another Photo</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2 pb-4 border-b border-[#E2E8E5] dark:border-[#263630]">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#40916C]">
                              Estimated Breakdown
                            </span>
                            <span className="font-data text-[#52635C] dark:text-[#94A39E]">
                              {selectedPreset.items.length} categories
                            </span>
                          </div>
                          <h2 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                            {selectedPreset.primaryRatioText}
                          </h2>
                          {selectedPreset.detectedDescription && (
                            <p className="text-xs text-[#52635C] dark:text-[#94A39E] bg-[#EEF4F0] dark:bg-[#0F1714] p-3 rounded-xl">
                              {selectedPreset.detectedDescription}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]">
                            <div className="flex items-center gap-1.5 text-[#52635C] dark:text-[#94A39E] text-xs font-medium mb-1">
                              <Scale className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
                              <span>Est. Weight</span>
                            </div>
                            <div className="font-data text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                              ~<AnimatedCounter value={selectedPreset.totalWeight} decimals={1} />{' '}
                              <span className="text-sm font-normal">kg</span>
                            </div>
                          </div>

                          <div className="p-4 rounded-xl bg-[#1B4332] dark:bg-[#14201C] text-white">
                            <div className="text-xs text-white/75 font-medium mb-1">
                              Est. Cash Payout
                            </div>
                            <div className="font-data text-2xl font-bold text-[#FBBF24]">
                              <AnimatedCounter value={Math.round(calculatedTotalPayout)} prefix="₹" />
                            </div>
                            <span className="text-[11px] text-white/70 font-data block mt-0.5">
                              ₹{selectedPreset.estimatedPriceMin} – ₹{selectedPreset.estimatedPriceMax}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-[#52635C] dark:text-[#94A39E] uppercase tracking-wider block">
                            Itemized Rates ({selectedCityName})
                          </span>
                          <div className="divide-y divide-[#E2E8E5] dark:divide-[#263630]">
                            {selectedPreset.items.map((it) => (
                              <div
                                key={it.id}
                                className="py-2.5 flex items-center justify-between text-xs"
                              >
                                <div className="min-w-0 pr-2">
                                  <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3] block truncate">
                                    {it.name}
                                  </span>
                                  <span className="text-[#52635C] dark:text-[#94A39E] font-data">
                                    {it.estimatedWeightKg} kg × ₹{it.ratePerKg.toFixed(1)}/kg
                                  </span>
                                </div>
                                <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24] text-sm shrink-0">
                                  ₹{it.subtotal.toFixed(0)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {selectedPreset.purityAudit && (
                          <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-2 text-xs">
                            <div className="flex items-center justify-between font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                              <span>Condition &amp; Sorting Note</span>
                              <span className="text-[#16A34A] dark:text-[#4ADE80]">
                                {selectedPreset.purityAudit.grade}
                              </span>
                            </div>
                            <p className="text-[#52635C] dark:text-[#94A39E] flex items-start gap-1.5">
                              <Info className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C] shrink-0 mt-0.5" />
                              <span>{selectedPreset.purityAudit.bonusTip}</span>
                            </p>
                          </div>
                        )}

                        <div className="flex items-center gap-2.5 text-xs text-[#16A34A] dark:text-[#4ADE80] font-medium">
                          <Leaf className="h-4 w-4 shrink-0" />
                          <span>
                            Saves ~{(selectedPreset.totalWeight * 1.35).toFixed(1)} kg CO₂ &amp;{' '}
                            {(selectedPreset.totalWeight * 22).toFixed(0)} L water
                          </span>
                        </div>

                        <button
                          type="button"
                          id="btn-book-with-detected-scrap"
                          onClick={handleProceedToBooking}
                          className="min-h-[44px] w-full py-3.5 px-6 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] text-[#111827] dark:text-[#0F1714] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <span>Book Pickup With Detected Scrap</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Chapter 2: Purity Tips + FoldCompareSlider */}
      <StoryChapter
        id="purity-tips"
        label="Purity Tips"
        title="Dry, sorted bundles earn up to 12% more"
        copy="Slide below to compare mixed household scrap against clean sorted piles before you snap a photo."
      >
        <div className="space-y-6">
          <FoldCompareSlider
            leftLabel="Mixed & Unsorted Lot"
            leftTitle="Standard rate with moisture checks"
            leftPoints={[
              'Wet cardboard or food residue lowers paper value',
              'Plastic bottles mixed with loose metal tins',
              'Harder to estimate weight in a single photo',
            ]}
            rightLabel="Clean & Dry Sorted (+12%)"
            rightTitle="Full mill-grade payout on every kilogram"
            rightPoints={[
              'Keep Paper Dry — tie stacks separately',
              'Rinse PET Bottles — drain & cap tightly',
              'Separate Metals — group cans, iron & copper',
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                title: 'Keep Paper Dry',
                copy: 'Store newspapers and boxes off wet kitchen floors to earn full clean-fiber rates.',
              },
              {
                title: 'Rinse PET Bottles',
                copy: 'Empty water or soda bottles weigh cleanly and avoid plastic contamination cuts.',
              },
              {
                title: 'Separate Metals',
                copy: 'Keep copper wires and aluminium cans in their own bag for instant high-metal sorting.',
              },
            ].map((tip) => (
              <div
                key={tip.title}
                className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-5 space-y-1.5"
              >
                <h3 className="font-display font-bold text-base text-[#1E293B] dark:text-[#F1F5F3]">
                  {tip.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                  {tip.copy}
                </p>
              </div>
            ))}
          </div>
        </div>
      </StoryChapter>

      {/* (d) FAQ + CTA */}
      <PageFaqAndCta
        faqId="faq"
        faqs={VISION_FAQS}
        cta={{
          kicker: 'Ready in seconds',
          title: 'Turn this photo estimate into a free pickup',
          copy: 'Lock your detected scrap weights directly into your doorstep booking form.',
          buttonLabel: 'Book Pickup With Detected Scrap',
          onAction: handleProceedToBooking,
        }}
      />
    </div>
  );
};
