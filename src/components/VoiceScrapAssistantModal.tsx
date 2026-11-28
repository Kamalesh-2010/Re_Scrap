import React, { useState, useRef } from 'react';
import {
  X,
  Mic,
  MicOff,
  Languages,
  Sparkles,
  Volume2,
  ArrowRight,
  Send,
  CheckCircle2,
  Loader2,
  Globe,
  ShoppingCart,
} from 'lucide-react';
import { VoiceAssistantResult } from '../types';
import { soundFx } from '../services/soundFx';
import { auth } from '../lib/firebase';
import { FoldSpecTabs } from './FlagshipMotion';
import { HowToUseSteps } from './HowToUseSteps';

interface VoiceScrapAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  cityName: string;
  onApplyToBooking: (
    items: { [itemId: string]: number },
    slot?: string,
    day?: 'today' | 'tomorrow' | 'day_after'
  ) => void;
  onRequireAuth?: () => void;
}

const LANGUAGES = [
  { id: 'English', label: 'English', code: 'en-IN', sample: 'Pick up 15 kg newspapers, 6 kg cartons and 2 kg copper wire tomorrow morning' },
  { id: 'Hindi', label: 'हिंदी', code: 'hi-IN', sample: 'Kal subah 12 kilo raddi akhbar, 5 kilo gatta aur 3 kilo plastic bottles le jana hai' },
  { id: 'Kannada', label: 'ಕನ್ನಡ', code: 'kn-IN', sample: 'Naale beligge 10 kg paper raddi mattu 4 kg aluminium cans pickup maadi' },
  { id: 'Tamil', label: 'தமிழ்', code: 'ta-IN', sample: 'Naalai kaalai 14 kg news paper matrum 5 kg cardboard boxes eduthukonga' },
  { id: 'Telugu', label: 'తెలుగు', code: 'te-IN', sample: 'Repu udayam 10 kg raddi paper mariyu 3 kg iron scrap pickup cheyandi' },
];

export const VoiceScrapAssistantModal: React.FC<VoiceScrapAssistantModalProps> = ({
  isOpen,
  onClose,
  cityName,
  onApplyToBooking,
  onRequireAuth,
}) => {
  const [modalTab, setModalTab] = useState<'use' | 'guide'>('use');
  const [selectedLang, setSelectedLang] = useState(LANGUAGES[0]);
  const [transcript, setTranscript] = useState(LANGUAGES[0].sample);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<VoiceAssistantResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  if (!isOpen) return null;

  const startVoiceCapture = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Live microphone speech recognition is unavailable in this browser. Type or tap a sample phrase.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = selectedLang.code;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setIsListening(true);
      setErrorMsg(null);
      soundFx.playClick();

      rec.onresult = (event: any) => {
        const text = Array.from(event.results)
          .map((r: any) => r[0].transcript)
          .join(' ');
        setTranscript(text);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const stopVoiceCapture = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  };

  const speakResponse = (text: string, langCode: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode;
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  };

  const fallbackLocalParse = (text: string): VoiceAssistantResult => {
    const lower = text.toLowerCase();
    const detectedItems: { itemId: string; itemName: string; weightKg: number }[] = [];
    const numMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo)/g);
    const defaultNum = numMatch && numMatch[0] ? parseFloat(numMatch[0]) : 10;

    if (lower.includes('paper') || lower.includes('raddi') || lower.includes('akhbar')) {
      detectedItems.push({ itemId: 'paper-newspaper', itemName: 'Newspaper (Raddi)', weightKg: defaultNum || 12 });
    }
    if (lower.includes('cardboard') || lower.includes('box') || lower.includes('gatta')) {
      detectedItems.push({ itemId: 'cardboard-carton', itemName: 'Cardboard (Gatta)', weightKg: 6 });
    }
    if (lower.includes('copper') || lower.includes('taamba')) {
      detectedItems.push({ itemId: 'metal-copper', itemName: 'Copper Wire (Taamba)', weightKg: 2 });
    }
    if (lower.includes('plastic') || lower.includes('pet') || lower.includes('bottle')) {
      detectedItems.push({ itemId: 'plastic-pet', itemName: 'PET Bottles', weightKg: 3 });
    }
    if (lower.includes('alum') || lower.includes('can')) {
      detectedItems.push({ itemId: 'metal-aluminium', itemName: 'Aluminium Cans', weightKg: 4 });
    }
    if (lower.includes('iron') || lower.includes('steel')) {
      detectedItems.push({ itemId: 'metal-iron', itemName: 'Iron & Heavy Steel', weightKg: 5 });
    }
    if (detectedItems.length === 0) {
      detectedItems.push({ itemId: 'paper-newspaper', itemName: 'Newspaper (Raddi)', weightKg: 10 });
    }

    const pickupDay: 'today' | 'tomorrow' | 'day_after' =
      lower.includes('tomorrow') || lower.includes('kal') || lower.includes('naale') || lower.includes('naalai') || lower.includes('repu')
        ? 'tomorrow'
        : 'today';

    const preferredSlot =
      lower.includes('morning') || lower.includes('subah') || lower.includes('beligge') || lower.includes('kaalai') || lower.includes('udayam')
        ? '08:00 AM - 10:00 AM'
        : '11:00 AM - 01:00 PM';

    return {
      replyText: `Scheduled ${detectedItems.map((i) => `${i.weightKg} kg ${i.itemName}`).join(', ')} for ${pickupDay} (${preferredSlot}) in ${cityName}.`,
      language: selectedLang.label,
      detectedItems,
      preferredSlot,
      pickupDay,
      summary: `${detectedItems.length} item lots parsed for ${cityName}`,
    };
  };

  const handleAnalyzeCommand = async () => {
    if (!transcript.trim()) return;
    const fbUser = auth.currentUser;
    if (!fbUser) {
      setErrorMsg('Please sign in to use the AI voice assistant.');
      onRequireAuth?.();
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    soundFx.playClick();

    try {
      const idToken = await fbUser.getIdToken();
      const res = await fetch('/api/voice-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          transcript,
          language: selectedLang.id,
          cityName,
        }),
      });

      if (res.status === 401) {
        setErrorMsg('Your session expired. Please sign in again.');
        onRequireAuth?.();
        return;
      }

      if (res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.message || 'Too many AI requests right now. Please wait a minute and try again.');
        return;
      }

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.result) {
          setResult(json.result);
          speakResponse(json.result.replyText, selectedLang.code);
          soundFx.playHologramChime();
          return;
        }
      }
      throw new Error('Fallback to local parser');
    } catch {
      const parsed = fallbackLocalParse(transcript);
      setResult(parsed);
      speakResponse(parsed.replyText, selectedLang.code);
      soundFx.playHologramChime();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApply = () => {
    if (!result) return;
    const map: { [id: string]: number } = {};
    result.detectedItems.forEach((it) => {
      map[it.itemId] = it.weightKg;
    });
    soundFx.playClick();
    onApplyToBooking(map, result.preferredSlot, result.pickupDay);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl max-w-2xl w-full p-6 sm:p-7 space-y-5 shadow-2xl relative my-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close voice assistant modal"
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-lg text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-3 pr-8">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5">
              <Languages className="h-3.5 w-3.5" />
              <span>Multilingual Voice Helper</span>
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              Speak to Book in Your Language ({cityName})
            </h2>
            <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
              Speak or type in English, Hindi, Kannada, Tamil, or Telugu to fill your pickup cart automatically.
            </p>
          </div>

          <FoldSpecTabs
            layoutGroupId="voice-modal-tabs"
            value={modalTab}
            onChange={(val) => {
              soundFx.playClick();
              setModalTab(val);
            }}
            options={[
              { id: 'use', label: 'Use Tool' },
              { id: 'guide', label: 'How to use' },
            ]}
          />
        </div>

        {modalTab === 'guide' ? (
          <HowToUseSteps
            title="How Voice Booking Works"
            subtitle="Speak naturally in your preferred language to build your pickup list in seconds."
            steps={[
              {
                number: '01',
                title: 'Pick your language',
                description: 'Choose English, Hindi, Kannada, Tamil, or Telugu at the top.',
                icon: Globe,
                animationType: 'pulse-scale',
              },
              {
                number: '02',
                title: 'Speak or type weights',
                description: 'Say what you have at home, such as 12 kg newspapers and 5 kg cartons.',
                icon: Mic,
                animationType: 'float',
              },
              {
                number: '03',
                title: 'Apply straight to booking',
                description: 'Review detected items and slot, then tap Apply to Cart to fill your form.',
                icon: ShoppingCart,
                animationType: 'tilt',
              },
            ]}
            onActionLabel="Start using tool"
            onAction={() => setModalTab('use')}
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setSelectedLang(lang);
                    setTranscript(lang.sample);
                    setResult(null);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    selectedLang.id === lang.id
                      ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                      : 'bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-data font-semibold text-[#1B4332] dark:text-[#40916C]">
                  {isListening ? 'LISTENING...' : `INPUT (${selectedLang.id.toUpperCase()})`}
                </span>
                <button
                  type="button"
                  onClick={isListening ? stopVoiceCapture : startVoiceCapture}
                  className={`min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    isListening
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C]'
                  }`}
                >
                  {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span>{isListening ? 'Stop Mic' : 'Speak Now'}</span>
                </button>
              </div>

              <textarea
                rows={3}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Say e.g. Pick up 15kg newspaper and 5kg cardboard tomorrow morning..."
                className="w-full rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-3 text-sm focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
              />

              {errorMsg && <p className="text-xs text-[#D97706] dark:text-[#FBBF24]">{errorMsg}</p>}

              <button
                type="button"
                onClick={handleAnalyzeCommand}
                disabled={isProcessing || !transcript.trim()}
                className="min-h-[44px] w-full py-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-50 text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Parsing Scrap Items...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Parse Voice Command</span>
                  </>
                )}
              </button>
            </div>

            {result && (
              <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] border border-[#1B4332]/25 dark:border-[#40916C]/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#1B4332] dark:text-[#40916C] text-xs font-semibold">
                    <Sparkles className="h-4 w-4" />
                    <span>Assistant Summary ({result.language})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakResponse(result.replyText, selectedLang.code)}
                    className="min-h-[44px] flex items-center gap-1 px-3 py-1 rounded-xl bg-white dark:bg-[#182420] text-xs font-medium cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Replay</span>
                  </button>
                </div>

                <p className="text-sm leading-relaxed bg-white dark:bg-[#182420] p-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630]">
                  {result.replyText}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {result.detectedItems.map((item) => (
                    <div
                      key={item.itemId}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] text-xs"
                    >
                      <span className="font-medium truncate">{item.itemName}</span>
                      <span className="font-data font-bold text-[#16A34A] dark:text-[#4ADE80] shrink-0">
                        {item.weightKg} kg
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-1 gap-3">
                  <span className="text-xs font-data text-[#52635C] dark:text-[#94A39E] flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                    {result.pickupDay.toUpperCase()} · {result.preferredSlot}
                  </span>

                  <button
                    type="button"
                    onClick={handleApply}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Apply to Cart</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
