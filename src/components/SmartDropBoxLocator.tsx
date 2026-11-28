import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { X, MapPin, QrCode, Clock, CheckCircle2, Box, IndianRupee } from 'lucide-react';
import { CityProfile, SmartBinKiosk } from '../types';
import { soundFx } from '../services/soundFx';
import { FoldSpecTabs } from './FlagshipMotion';
import { HowToUseSteps } from './HowToUseSteps';
import { useLiteMode } from '../context/LiteModeContext';

interface SmartDropBoxLocatorProps {
  isOpen: boolean;
  onClose: () => void;
  cityProfile: CityProfile;
}

export const SmartDropBoxLocator: React.FC<SmartDropBoxLocatorProps> = ({
  isOpen,
  onClose,
  cityProfile,
}) => {
  const { isLiteMode } = useLiteMode();
  const [modalTab, setModalTab] = useState<'use' | 'guide'>('use');
  const [allowLiteMap, setAllowLiteMap] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'paper' | 'plastic' | 'ewaste'>('all');
  const [activePassCode, setActivePassCode] = useState<string | null>(null);

  const kiosks: SmartBinKiosk[] = [
    {
      id: `bin-${cityProfile.id}-1`,
      name: `${cityProfile.popularAreas[0] || cityProfile.name} Smart Drop Hub`,
      area: cityProfile.popularAreas[0] || 'Central Zone',
      cityId: cityProfile.id,
      lat: cityProfile.centerCoordinates.lat + 0.008,
      lng: cityProfile.centerCoordinates.lng - 0.006,
      hours: 'Open 24/7 · QR + UPI Auto-Weigh',
      accepts: ['paper', 'plastic', 'ewaste', 'metal'],
      fillLevels: { paper: 42, plastic: 58, ewaste: 25 },
      instantUpiBonusPct: 8,
      status: 'operational',
    },
    {
      id: `bin-${cityProfile.id}-2`,
      name: `${cityProfile.popularAreas[1] || cityProfile.societyName} Tech Park Kiosk`,
      area: cityProfile.popularAreas[1] || 'East Sector',
      cityId: cityProfile.id,
      lat: cityProfile.centerCoordinates.lat - 0.009,
      lng: cityProfile.centerCoordinates.lng + 0.011,
      hours: '6:00 AM – 11:00 PM',
      accepts: ['plastic', 'ewaste', 'paper'],
      fillLevels: { paper: 68, plastic: 84, ewaste: 38 },
      instantUpiBonusPct: 10,
      status: 'almost_full',
    },
    {
      id: `bin-${cityProfile.id}-3`,
      name: `${cityProfile.mandiHubName} Express Drop Bay`,
      area: cityProfile.mandiHubName,
      cityId: cityProfile.id,
      lat: cityProfile.centerCoordinates.lat + 0.004,
      lng: cityProfile.centerCoordinates.lng + 0.014,
      hours: 'Open 24/7 · Heavy Drop-Box',
      accepts: ['paper', 'plastic', 'metal', 'ewaste'],
      fillLevels: { paper: 29, plastic: 33, ewaste: 18 },
      instantUpiBonusPct: 12,
      status: 'operational',
    },
  ];

  const [selectedKiosk, setSelectedKiosk] = useState<SmartBinKiosk>(kiosks[0]);

  useEffect(() => {
    setSelectedKiosk(kiosks[0]);
    setActivePassCode(null);
  }, [cityProfile.id]);

  const filteredKiosks =
    filterType === 'all' ? kiosks : kiosks.filter((k) => k.accepts.includes(filterType));

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || modalTab !== 'use' || (isLiteMode && !allowLiteMap) || !mapRef.current) return;

    if (leafletMap.current) {
      leafletMap.current.remove();
      leafletMap.current = null;
    }

    const map = L.map(mapRef.current, {
      center: [cityProfile.centerCoordinates.lat, cityProfile.centerCoordinates.lng],
      zoom: 13,
      zoomControl: true,
    });
    leafletMap.current = map;

    const isDark = document.documentElement.classList.contains('dark');
    const tileUrl = isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    filteredKiosks.forEach((kiosk) => {
      const markerHtml = `<div style="width:28px;height:28px;border-radius:9999px;background:#1B4332;border:3px solid #FBBF24;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;color:#FFFFFF;box-shadow:0 2px 8px rgba(15,23,20,0.35);">R</div>`;
      const icon = L.divIcon({
        html: markerHtml,
        className: 'custom-bin-marker',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      L.marker([kiosk.lat, kiosk.lng], { icon })
        .addTo(map)
        .on('click', () => {
          soundFx.playClick();
          setSelectedKiosk(kiosk);
        });
    });

    return () => {
      map.remove();
      leafletMap.current = null;
    };
  }, [isOpen, modalTab, cityProfile.id, filterType, isLiteMode, allowLiteMap]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="24/7 Smart Drop-Off Kiosks"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl max-w-4xl w-full p-6 space-y-5 shadow-2xl relative my-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close drop-box locator"
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-xl text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] flex items-center justify-center cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-3 pr-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5 mb-1">
                <Box className="h-3.5 w-3.5" />
                <span>24/7 Smart Drop-Off Kiosks</span>
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold">
                {cityProfile.name} Neighborhood Drop-Boxes
              </h2>
            </div>

            <FoldSpecTabs
              layoutGroupId="dropbox-modal-tabs"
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

          {modalTab === 'use' && (
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'paper', 'plastic', 'ewaste'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setFilterType(type);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                    filterType === type
                      ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                      : 'bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630]'
                  }`}
                >
                  {type === 'all' ? 'All Bins' : type === 'ewaste' ? 'E-Waste' : type}
                </button>
              ))}
            </div>
          )}
        </div>

        {modalTab === 'guide' ? (
          <HowToUseSteps
            title="How 24/7 Smart Drop-Boxes Work"
            subtitle="Drop clean bottles, gadgets, or paper anytime and get paid straight to your UPI."
            steps={[
              {
                number: '01',
                title: 'Pick a nearby bin',
                description: 'Filter by Paper, Plastic, or E-Waste and check live chute space on the map.',
                icon: MapPin,
                animationType: 'pulse-scale',
              },
              {
                number: '02',
                title: 'Generate your QR Pass',
                description: 'Tap Generate Drop-Off Pass to unlock the kiosk hatch when you arrive.',
                icon: QrCode,
                animationType: 'float',
              },
              {
                number: '03',
                title: 'Drop & earn +UPI bonus',
                description: 'Built-in sensors weigh your items automatically and add up to +12% extra.',
                icon: IndianRupee,
                animationType: 'tilt',
              },
            ]}
            onActionLabel="Start using tool"
            onAction={() => setModalTab('use')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#E2E8E5] dark:border-[#263630] h-72 sm:h-80 bg-[#F7FAF8] dark:bg-[#0F1714]">
              {isLiteMode && !allowLiteMap ? (
                <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center gap-3">
                  <MapPin className="w-7 h-7 text-[#1B4332] dark:text-[#40916C]" />
                  <p className="font-display font-bold text-base">
                    Lite mode: map tiles paused
                  </p>
                  <p className="text-xs text-[#52635C] dark:text-[#94A39E] max-w-xs">
                    Select any drop-box on the right to check chute capacity and generate your 24/7 QR Pass without loading map tiles.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAllowLiteMap(true)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] text-xs font-semibold cursor-pointer"
                  >
                    Load map tiles
                  </button>
                </div>
              ) : (
                <div ref={mapRef} className="w-full h-full" />
              )}
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {filteredKiosks.map((kiosk) => (
                  <button
                    key={kiosk.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedKiosk(kiosk);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      selectedKiosk.id === kiosk.id
                        ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332] dark:border-[#40916C]'
                        : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{kiosk.name}</span>
                      <span className="text-[11px] font-data font-bold text-[#D97706] dark:text-[#FBBF24] shrink-0">
                        +{kiosk.instantUpiBonusPct}% UPI
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#52635C] dark:text-[#94A39E] mt-1">
                      <Clock className="h-3 w-3 text-[#1B4332] dark:text-[#40916C]" />
                      <span>{kiosk.hours}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-[#1B4332] dark:text-[#40916C]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{selectedKiosk.area} Capacity</span>
                  </span>
                  <span className="text-[11px] font-data text-[#52635C] dark:text-[#94A39E]">
                    Live Bin Status
                  </span>
                </div>

                {(['paper', 'plastic', 'ewaste'] as const).map((slot) => {
                  const fill = selectedKiosk.fillLevels[slot];
                  return (
                    <div key={slot} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-data">
                        <span className="capitalize text-[#52635C] dark:text-[#94A39E]">
                          {slot} Chute
                        </span>
                        <span className={fill > 80 ? 'text-[#D97706] dark:text-[#FBBF24]' : 'text-[#16A34A] dark:text-[#4ADE80]'}>
                          {fill}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#E2E8E5] dark:bg-[#263630] overflow-hidden">
                        <div
                          className={`h-full w-full origin-left rounded-full ${
                            fill > 80
                              ? 'bg-[#D97706] dark:bg-[#FBBF24]'
                              : 'bg-[#1B4332] dark:bg-[#40916C]'
                          }`}
                          style={{ transform: `scaleX(${fill / 100})` }}
                        />
                      </div>
                    </div>
                  );
                })}

                {activePassCode ? (
                  <div className="p-3 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] border border-[#1B4332]/25 dark:border-[#40916C]/30 text-center space-y-1">
                    <div className="text-xs font-semibold text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Kiosk QR Pass Ready</span>
                    </div>
                    <div className="font-data text-base font-bold tracking-wider">{activePassCode}</div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playHologramChime();
                      setActivePassCode(
                        `DROP-${cityProfile.id.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`
                      );
                    }}
                    className="min-h-[44px] w-full py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>Generate Drop-Off Pass</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
