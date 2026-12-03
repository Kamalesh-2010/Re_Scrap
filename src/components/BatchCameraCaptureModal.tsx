import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  X,
  RefreshCw,
  Check,
  SwitchCamera,
  Upload,
  AlertCircle,
  Scale,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { ScrapItem } from '../types';
import paperBalesImg from '../assets/images/scrap_paper_bundles_1796301406963.jpg';
import smartScaleImg from '../assets/images/scrap_digital_weighing_1796301407217.jpg';
import recyclingHubImg from '../assets/images/scrap_plastic_bottles_1796301406098.jpg';
import evPickupImg from '../assets/images/scrap_collection_van_1796301409617.jpg';

interface BatchCameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  scrapItem: ScrapItem;
  weightKg: number;
  ratePerKg: number;
  subtotal: number;
  collectorName: string;
  cityName?: string;
  onConfirmBatchWithPhoto: (photoDataUrl?: string) => void;
}

export const BatchCameraCaptureModal: React.FC<BatchCameraCaptureModalProps> = ({
  isOpen,
  onClose,
  scrapItem,
  weightKg,
  ratePerKg,
  subtotal,
  collectorName,
  cityName = 'Bengaluru',
  onConfirmBatchWithPhoto,
}) => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [flashEffect, setFlashEffect] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      setStream(null);
    }
  }, [stream]);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      setIsStartingCamera(true);
      setCameraError(null);

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Camera hardware unavailable.');
        }

        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });

        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraError(
          'Camera permission was not granted. You can pick an image or use the verified sample photo below.'
        );
      } finally {
        setIsStartingCamera(false);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (isOpen && !capturedPhoto) {
      void startCamera(facingMode);
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode, capturedPhoto, startCamera, stopCamera]);

  const handleClose = () => {
    stopCamera();
    setCapturedPhoto(null);
    setCameraError(null);
    onClose();
  };

  const handleCapturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    setFlashEffect(true);
    setTimeout(() => setFlashEffect(false), 180);

    const canvas = document.createElement('canvas');
    const w = video.videoWidth;
    const h = video.videoHeight;
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);
    const bannerHeight = Math.max(70, Math.floor(h * 0.16));
    const gradient = ctx.createLinearGradient(0, h - bannerHeight, 0, h);
    gradient.addColorStop(0, 'rgba(15, 23, 20, 0)');
    gradient.addColorStop(0.35, 'rgba(15, 23, 20, 0.85)');
    gradient.addColorStop(1, 'rgba(15, 23, 20, 0.96)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, h - bannerHeight, w, bannerHeight);

    const paddingX = Math.floor(w * 0.04);
    const startY = h - bannerHeight + Math.floor(bannerHeight * 0.45);
    ctx.fillStyle = '#4ADE80';
    ctx.font = `bold ${Math.floor(bannerHeight * 0.22)}px sans-serif`;
    ctx.fillText(`ReScrap Weight Proof · ${scrapItem.name}`, paddingX, startY);

    ctx.fillStyle = '#F1F5F3';
    ctx.font = `bold ${Math.floor(bannerHeight * 0.24)}px monospace`;
    ctx.fillText(
      `WEIGHT: ${weightKg.toFixed(2)} kg | RATE: ₹${ratePerKg}/kg | PAYOUT: ₹${subtotal.toFixed(2)}`,
      paddingX,
      startY + Math.floor(bannerHeight * 0.28)
    );

    const dateStr = new Date().toLocaleString('en-IN');
    ctx.fillStyle = '#94A39E';
    ctx.font = `${Math.floor(bannerHeight * 0.17)}px sans-serif`;
    ctx.fillText(`${dateStr} · ${cityName} · ${collectorName}`, paddingX, startY + Math.floor(bannerHeight * 0.52));

    setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.88));
    stopCamera();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseSamplePhoto = () => {
    const sampleMap: Record<string, string> = {
      'paper-newspaper': paperBalesImg,
      'cardboard-carton': recyclingHubImg,
      'plastic-pet': evPickupImg,
      'metal-copper': smartScaleImg,
      'metal-iron': smartScaleImg,
    };
    setCapturedPhoto(sampleMap[scrapItem.id] || recyclingHubImg);
    stopCamera();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0F1714]/75 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      >
        {flashEffect && <div className="absolute inset-0 bg-white z-50 pointer-events-none" />}

        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Capture Batch Proof Photo</h3>
              <p className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                Attaches verified photo to your digital receipt
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close camera capture"
            className="min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-[#EEF4F0]/60 dark:bg-[#20302A]/60 border-b border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Scale className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
            <span className="font-semibold">{scrapItem.name}</span>
          </div>
          <div className="font-data flex items-center gap-2">
            <span className="font-bold text-[#16A34A] dark:text-[#4ADE80]">{weightKg.toFixed(2)} kg</span>
            <span>·</span>
            <span className="font-bold text-[#D97706] dark:text-[#FBBF24]">₹{subtotal.toFixed(2)}</span>
          </div>
        </div>

        <div className="relative flex-1 bg-[#0F1714] overflow-hidden min-h-[290px] flex items-center justify-center">
          {capturedPhoto ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center">
              <img src={capturedPhoto} alt="Captured batch" className="max-h-[340px] w-full object-contain" />
              <div className="absolute top-3 left-3 bg-[#1B4332] text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" />
                <span>Photo Captured</span>
              </div>
            </div>
          ) : (
            <div className="relative w-full h-full min-h-[300px] flex items-center justify-center">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full max-h-[340px] object-cover" />

              {cameraError && (
                <div className="absolute inset-0 bg-[#0F1714]/95 p-6 flex flex-col items-center justify-center text-center space-y-3 z-20 text-[#F1F5F3]">
                  <AlertCircle className="h-8 w-8 text-[#FBBF24]" />
                  <h4 className="text-sm font-bold">Camera Preview Unavailable</h4>
                  <p className="text-xs text-[#94A39E] max-w-sm">{cameraError}</p>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-[#182420] border border-[#263630] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#40916C]" />
                      <span>Upload Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleUseSamplePhoto}
                      className="px-3.5 py-2 rounded-xl bg-[#FBBF24] text-[#0F1714] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Use Sample Photo</span>
                    </button>
                  </div>
                </div>
              )}

              {!cameraError && (
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white cursor-pointer z-10"
                >
                  <SwitchCamera className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        <div className="p-4 sm:p-5 bg-[#F7FAF8] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630] space-y-3">
          {capturedPhoto ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setCapturedPhoto(null);
                  void startCamera(facingMode);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                id="btn-confirm-batch-photo"
                onClick={() => {
                  stopCamera();
                  onConfirmBatchWithPhoto(capturedPhoto || undefined);
                  handleClose();
                }}
                className="flex-2 py-2.5 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>Save Batch</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onConfirmBatchWithPhoto(undefined);
                    handleClose();
                  }}
                  className="py-2.5 px-4 rounded-xl text-[#52635C] dark:text-[#94A39E] text-xs font-semibold cursor-pointer"
                >
                  Skip Photo
                </button>

                <button
                  type="button"
                  id="btn-shutter-capture"
                  onClick={handleCapturePhoto}
                  disabled={isStartingCamera}
                  className="py-3 px-6 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Camera className="h-4 w-4" />
                  <span>Capture Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="py-2.5 px-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Upload</span>
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#52635C] dark:text-[#94A39E] px-1">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
                  <span>Photographic Weight Audit</span>
                </span>
                <button
                  type="button"
                  onClick={handleUseSamplePhoto}
                  className="text-[#1B4332] dark:text-[#40916C] hover:underline font-medium cursor-pointer"
                >
                  Use Sample Photo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
