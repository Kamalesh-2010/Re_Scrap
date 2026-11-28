import React, { useState } from 'react';
import { X, Volume2, Languages, Pause } from 'lucide-react';

interface LanguageContent {
  id: string;
  label: string;
  nativeLabel: string;
  locale: string;
  greeting: string;
  explanation: string;
  items: { name: string; localName: string; avgRate: string }[];
}

const VERNACULAR_DATA: LanguageContent[] = [
  {
    id: 'en',
    label: 'English',
    nativeLabel: 'English',
    locale: 'en-IN',
    greeting: 'Welcome to ReScrap Doorstep Service',
    explanation:
      'Sell household scrap at verified daily rates. Our uniformed collector weighs everything in front of you on a digital scale and sends instant UPI cash.',
    items: [
      { name: 'Old Newspaper', localName: 'Newspaper & Books', avgRate: '₹15.5 / kg' },
      { name: 'Cardboard Boxes', localName: 'Delivery Cartons', avgRate: '₹11.5 / kg' },
      { name: 'Iron & Metal', localName: 'Steel & Utensils', avgRate: '₹31.0 / kg' },
      { name: 'Plastic Bottles', localName: 'PET & Milk Pouches', avgRate: '₹18.0 / kg' },
    ],
  },
  {
    id: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    locale: 'hi-IN',
    greeting: 'री-स्क्रैप में आपका स्वागत है',
    explanation:
      'अपने घर का कबाड़ और रद्दी सही दामों पर बेचें। हमारा प्रमाणित कर्मचारी डिजिटल कांटे के साथ आपके घर आएगा, आपके सामने वजन करेगा और तुरंत यूपीआई से पेमेंट करेगा।',
    items: [
      { name: 'Old Newspaper', localName: 'अखबार और रद्दी (Raddi)', avgRate: '₹15.5 / किलो' },
      { name: 'Cardboard Boxes', localName: 'गत्ता और कार्टन (Gatta)', avgRate: '₹11.5 / किलो' },
      { name: 'Iron & Metal', localName: 'लोहा और बर्तन (Loha)', avgRate: '₹31.0 / किलो' },
      { name: 'Plastic Bottles', localName: 'प्लास्टिक की बोतलें', avgRate: '₹18.0 / किलो' },
    ],
  },
  {
    id: 'kn',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    locale: 'kn-IN',
    greeting: 'ರೀ-ಸ್ಕ್ರ್ಯಾಪ್ ಮನೆಬಾಗಿಲ ಸೇವೆಗೆ ಸುಸ್ವಾಗತ',
    explanation:
      'ನಿಮ್ಮ ಮನೆಯ ಹಳೆಯ ಕಾಗದ ಮತ್ತು ಲೋಹದ ವಸ್ತುಗಳನ್ನು ಸರಿಯಾದ ಬೆಲೆಗೆ ಮಾರಿ. ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿ ಡಿಜಿಟಲ್ ತೂಕದ ಯಂತ್ರದೊಂದಿಗೆ ಬಂದು ತಕ್ಷಣವೇ UPI ಮೂಲಕ ಹಣ ನೀಡುತ್ತಾರೆ.',
    items: [
      { name: 'Old Newspaper', localName: 'ಹಳೆಯ ಪೇಪರ್ ಮತ್ತು ಪುಸ್ತಕಗಳು', avgRate: '₹15.5 / ಕೆಜಿ' },
      { name: 'Cardboard Boxes', localName: 'ರಟ್ಟಿನ ಪೆಟ್ಟಿಗೆಗಳು', avgRate: '₹11.5 / ಕೆಜಿ' },
      { name: 'Iron & Metal', localName: 'ಕಬ್ಬಿಣ ಮತ್ತು ಹಿತ್ತಾಳೆ', avgRate: '₹31.0 / ಕೆಜಿ' },
      { name: 'Plastic Bottles', localName: 'ಪ್ಲಾಸ್ಟಿಕ್ ಬಾಟಲಿಗಳು', avgRate: '₹18.0 / ಕೆಜಿ' },
    ],
  },
  {
    id: 'ta',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    locale: 'ta-IN',
    greeting: 'ரீ-ஸ்கிராப் வீட்டிற்கே வரும் சேவை',
    explanation:
      'பழைய பேப்பர், இரும்பு மற்றும் பிளாஸ்டிக் பொருட்களை நேரடி மார்க்கெட் விலைக்கு விற்கலாம். உடனடி UPI பணப்பரிவர்த்தனை.',
    items: [
      { name: 'Old Newspaper', localName: 'பழைய செய்திதாள்', avgRate: '₹15.5 / கிலோ' },
      { name: 'Cardboard Boxes', localName: 'அட்டைப் பெட்டிகள்', avgRate: '₹11.5 / கிலோ' },
      { name: 'Iron & Metal', localName: 'இரும்பு மற்றும் பித்தளை', avgRate: '₹31.0 / கிலோ' },
      { name: 'Plastic Bottles', localName: 'பிளாஸ்டிக் பாட்டில்கள்', avgRate: '₹18.0 / கிலோ' },
    ],
  },
  {
    id: 'mr',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    locale: 'mr-IN',
    greeting: 'री-स्क्रॅप घरोघरी सेवेमध्ये स्वागत आहे',
    explanation:
      'घरातील जुनी रद्दी, पुठ्ठे आणि भंगार योग्य भावात विका. डिजिटल काट्यावर वजन आणि तत्काळ UPI ने पैसे.',
    items: [
      { name: 'Old Newspaper', localName: 'जुनी वर्तमानपत्रे व रद्दी', avgRate: '₹15.5 / किलो' },
      { name: 'Cardboard Boxes', localName: 'पुठ्ठा व खोके', avgRate: '₹11.5 / किलो' },
      { name: 'Iron & Metal', localName: 'लोखंड व भांडी', avgRate: '₹31.0 / किलो' },
      { name: 'Plastic Bottles', localName: 'प्लास्टिक बाटल्या', avgRate: '₹18.0 / किलो' },
    ],
  },
];

interface VernacularGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  cityName?: string;
}

export const VernacularGuideModal: React.FC<VernacularGuideModalProps> = ({
  isOpen,
  onClose,
  cityName = 'Bengaluru',
}) => {
  const [selectedLang, setSelectedLang] = useState<LanguageContent>(VERNACULAR_DATA[0]);
  const [isSpeaking, setIsSpeaking] = useState(false);

  if (!isOpen) return null;

  const handleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      setIsSpeaking(false);
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const textToRead = `${selectedLang.greeting}. ${selectedLang.explanation}`;
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = selectedLang.locale;
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleSelectLanguage = (lang: LanguageContent) => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    setSelectedLang(lang);
  };

  const closeModal = () => {
    if (isSpeaking) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={closeModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="p-6 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] relative">
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close regional guide modal"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24] flex items-center gap-1.5 mb-1">
            <Languages className="h-3.5 w-3.5" />
            <span>Regional Voice Guide · {cityName}</span>
          </p>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Household Rate &amp; Pickup Guide
          </h2>
          <p className="text-xs text-white/75 mt-1">
            Listen to pickup instructions and local scrap names in your preferred language.
          </p>

          <div className="flex flex-wrap gap-1.5 mt-4">
            {VERNACULAR_DATA.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => handleSelectLanguage(lang)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  selectedLang.id === lang.id
                    ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714]'
                    : 'bg-[#143326] dark:bg-[#182420] text-white/80 hover:text-white'
                }`}
              >
                {lang.nativeLabel} ({lang.label})
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-4 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold">{selectedLang.greeting}</h3>
              <p className="text-xs text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                {selectedLang.explanation}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSpeak}
              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                isSpeaking
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
              }`}
              title={isSpeaking ? 'Stop readout' : 'Listen aloud'}
            >
              {isSpeaking ? <Pause className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#52635C] dark:text-[#94A39E] mb-2">
              Common Scrap Rates ({selectedLang.nativeLabel})
            </h4>
            <div className="grid grid-cols-2 gap-2.5">
              {selectedLang.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-0.5"
                >
                  <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                    {item.name}
                  </span>
                  <span className="text-xs font-semibold block">{item.localName}</span>
                  <span className="text-xs font-bold text-[#D97706] dark:text-[#FBBF24] font-data block">
                    {item.avgRate}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="w-full py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
