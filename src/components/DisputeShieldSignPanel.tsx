import React, { useRef, useState, useEffect } from 'react';
import {
  ShieldCheck,
  PenTool,
  RotateCcw,
  Camera,
  CheckCircle2,
  Lock,
  Upload,
} from 'lucide-react';
import { DisputeShieldSignature } from '../types';
import { soundFx } from '../services/soundFx';
import paperBalesImg from '../assets/images/scrap_digital_weighing_1796301407217.jpg';
import evPickupImg from '../assets/images/scrap_collection_van_1796301409617.jpg';

interface DisputeShieldSignPanelProps {
  customerName: string;
  collectorName: string;
  totalWeightKg: number;
  scaleBatchPhotoUrl?: string;
  shieldState: DisputeShieldSignature;
  onUpdateShield: (next: DisputeShieldSignature) => void;
}

const DEFAULT_PACKED_BAG_PHOTO = evPickupImg;

export const DisputeShieldSignPanel: React.FC<DisputeShieldSignPanelProps> = ({
  customerName,
  collectorName,
  totalWeightKg,
  scaleBatchPhotoUrl,
  shieldState,
  onUpdateShield,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(Boolean(shieldState.residentSignatureDataUrl));
  const [packedPhotoUrl, setPackedPhotoUrl] = useState<string>(
    shieldState.packedBagPhotoUrl || DEFAULT_PACKED_BAG_PHOTO
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = document.documentElement.classList.contains('dark');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isDark ? '#4ADE80' : '#1B4332';
    ctx.lineWidth = 2.5;
  }, []);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (shieldState.disputeStatus === 'sealed') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const isDark = document.documentElement.classList.contains('dark');
    ctx.strokeStyle = isDark ? '#4ADE80' : '#1B4332';

    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || shieldState.disputeStatus === 'sealed') return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const handleClearCanvas = () => {
    soundFx.playClick();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
    onUpdateShield({
      ...shieldState,
      residentSignatureDataUrl: undefined,
      disputeStatus: 'pending_sign',
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPackedPhotoUrl(reader.result);
        onUpdateShield({
          ...shieldState,
          packedBagPhotoUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSealDisputeShield = () => {
    soundFx.playPayoutSuccess();
    const canvas = canvasRef.current;
    const sigUrl =
      shieldState.residentSignatureDataUrl ||
      (hasStroke && canvas ? canvas.toDataURL('image/png') : undefined);

    const hashSeed = `${customerName}-${totalWeightKg.toFixed(2)}-${Date.now().toString(16)}`;
    onUpdateShield({
      residentSignatureDataUrl: sigUrl,
      collectorSignOffName: collectorName,
      packedBagPhotoUrl: packedPhotoUrl,
      scaleSnapshotKg: Number(totalWeightKg.toFixed(2)),
      scaleSnapshotHash: `0x${hashSeed.slice(-12).toUpperCase()}`,
      signedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      moistureDeductionPct: 0,
      disputeStatus: 'sealed',
    });
  };

  const isSealed = shieldState.disputeStatus === 'sealed';

  return (
    <div className="rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8E5] dark:border-[#263630] pb-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4332] dark:text-[#40916C]">
            <ShieldCheck className="h-4 w-4" />
            <span>Dispute Shield &amp; Resident E-Signature</span>
          </div>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
            Attach packed-bag photo proof and confirm net weight with your signature.
          </p>
        </div>

        <span
          className={`text-xs font-data font-semibold ${
            isSealed
              ? 'text-[#16A34A] dark:text-[#4ADE80]'
              : 'text-[#D97706] dark:text-[#FBBF24]'
          }`}
        >
          {isSealed ? 'Sealed & Locked' : 'Awaiting Sign-Off'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Before / After Photo Pair */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3] flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
              <span>Photo Evidence Pair</span>
            </span>
            <span className="text-[11px] font-data text-[#16A34A] dark:text-[#4ADE80]">
              0.0% Moisture Cut
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] overflow-hidden">
              <img
                src={scaleBatchPhotoUrl || paperBalesImg}
                alt="Scrap bundle placed on digital weighing scale"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-20 w-full object-cover"
              />
              <div className="p-2 text-[11px] flex items-center justify-between">
                <span className="text-[#52635C] dark:text-[#94A39E] font-medium">1. On Scale</span>
                <span className="font-data text-[#1B4332] dark:text-[#40916C] font-semibold tabular-nums">
                  {totalWeightKg.toFixed(1)} kg
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] overflow-hidden">
              <img
                src={packedPhotoUrl}
                alt="Sorted scrap packed for electric collection van"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-20 w-full object-cover"
              />
              <div className="p-2 text-[11px] flex items-center justify-between">
                <span className="text-[#52635C] dark:text-[#94A39E] font-medium">2. Packed</span>
                <button
                  type="button"
                  disabled={isSealed}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[#1B4332] dark:text-[#40916C] font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  <span>Update</span>
                </button>
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </div>

        {/* Resident Signature Pad */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F3] flex items-center gap-1.5">
              <PenTool className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
              <span>Resident Signature ({customerName.split(' ')[0]})</span>
            </span>
            {!isSealed && (
              <button
                type="button"
                onClick={handleClearCanvas}
                className="text-[11px] text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="relative rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] overflow-hidden">
            {isSealed && shieldState.residentSignatureDataUrl ? (
              <img
                src={shieldState.residentSignatureDataUrl}
                alt="Resident signature"
                className="w-full h-24 object-contain p-2"
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={420}
                height={100}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="w-full h-24 touch-none cursor-crosshair block"
              />
            )}
            {!hasStroke && !isSealed && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-[#52635C] dark:text-[#94A39E]">
                Sign here to confirm {totalWeightKg.toFixed(2)} kg net weight
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E2E8E5] dark:border-[#263630]">
        {isSealed ? (
          <div className="flex items-center gap-2 text-xs text-[#16A34A] dark:text-[#4ADE80] font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Sealed ({shieldState.scaleSnapshotHash}) at {shieldState.signedAt} with {collectorName}
            </span>
          </div>
        ) : (
          <span className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Attaches verified photos and signature directly to your GST-exempt receipt.
          </span>
        )}

        {!isSealed ? (
          <button
            type="button"
            id="btn-seal-dispute-shield"
            onClick={handleSealDisputeShield}
            className="px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#143326] dark:bg-[#40916C] dark:hover:bg-[#337A5A] text-white dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{hasStroke ? 'Lock Signed Receipt' : 'Quick-Sign & Lock'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleClearCanvas}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E] text-xs font-semibold cursor-pointer shrink-0"
          >
            Re-sign
          </button>
        )}
      </div>
    </div>
  );
};
