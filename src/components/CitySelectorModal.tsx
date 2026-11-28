import React, { useState } from 'react';
import { X, MapPin, Check, Star, Navigation, Truck, TrendingUp, AlertCircle, Search } from 'lucide-react';
import { CITY_PROFILES } from '../data/mockData';

interface CitySelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCityId: string;
  defaultCityId: string;
  onSelectCity: (cityId: string) => void;
  onSetDefaultCity: (cityId: string) => void;
  onAutoDetectCity: () => void;
  isDetectingLocation?: boolean;
}

export const CitySelectorModal: React.FC<CitySelectorModalProps> = ({
  isOpen,
  onClose,
  selectedCityId,
  defaultCityId,
  onSelectCity,
  onSetDefaultCity,
  onAutoDetectCity,
  isDetectingLocation = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  if (!isOpen) return null;

  const allCities = Object.values(CITY_PROFILES);
  const filteredCities = allCities.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.state.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.popularAreas.some((a) => a.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1714]/65 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-2xl w-full shadow-2xl border border-[#E2E8E5] dark:border-[#263630] overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-5 sm:p-6 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center text-[#FBBF24]">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold">Select Service City</h3>
              <p className="text-xs text-white/75">
                Choose your city for localized live scrap rates &amp; EV doorstep pickup.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close city selector"
            className="min-h-[44px] min-w-[44px] rounded-lg text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 border-b border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714]/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52635C] dark:text-[#94A39E]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search city, state, or neighborhood..."
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-[#182420] rounded-xl border border-[#E2E8E5] dark:border-[#263630] text-xs sm:text-sm focus:outline-none focus:border-[#1B4332] dark:focus:border-[#40916C]"
            />
          </div>

          <button
            type="button"
            id="btn-auto-detect-city"
            onClick={onAutoDetectCity}
            disabled={isDetectingLocation}
            className="px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-50 text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <Navigation className={`h-4 w-4 ${isDetectingLocation ? 'animate-spin' : ''}`} />
            <span>{isDetectingLocation ? 'Detecting GPS...' : 'Auto-Detect City'}</span>
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredCities.map((city) => {
              const isSelected = city.id === selectedCityId;
              const isDefault = city.id === defaultCityId;

              return (
                <div
                  key={city.id}
                  onClick={() => onSelectCity(city.id)}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer text-left ${
                    isSelected
                      ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332] dark:border-[#40916C]'
                      : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332]/50 dark:hover:border-[#40916C]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-base">{city.name}</span>
                        <span className="text-xs text-[#52635C] dark:text-[#94A39E]">{city.state}</span>
                        {isSelected && <Check className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />}
                      </div>
                      <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] mt-1 line-clamp-1">
                        {city.popularAreas.slice(0, 3).join(', ')}
                      </p>
                    </div>

                    <button
                      type="button"
                      title={isDefault ? 'Default City' : 'Set as Default'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetDefaultCity(city.id);
                      }}
                      className={`p-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer ${
                        isDefault ? 'text-[#D97706] dark:text-[#FBBF24]' : 'text-[#52635C] dark:text-[#94A39E]'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${isDefault ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between text-[11px] font-data text-[#52635C] dark:text-[#94A39E]">
                    <span className="flex items-center gap-1">
                      <Truck className="h-3 w-3 text-[#1B4332] dark:text-[#40916C]" />
                      {city.activeCollectors} EV Pods
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                      <TrendingUp className="h-3 w-3 text-[#1B4332] dark:text-[#40916C]" />
                      Index {city.baseIndex.toFixed(2)}x
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredCities.length === 0 && (
            <div className="py-12 text-center text-[#52635C] dark:text-[#94A39E] space-y-2">
              <AlertCircle className="h-8 w-8 mx-auto opacity-50" />
              <p className="text-sm font-semibold text-[#1E293B] dark:text-[#F1F5F3]">
                No matching cities found
              </p>
              <p className="text-xs">Try Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, or Pune.</p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#E2E8E5] dark:border-[#263630] bg-[#F7FAF8] dark:bg-[#0F1714] text-xs text-[#52635C] dark:text-[#94A39E] flex items-center justify-between">
          <span>Click any city to switch live rates and EV collector fleet.</span>
          <span className="font-data">Default: {CITY_PROFILES[defaultCityId]?.name || 'Bengaluru'}</span>
        </div>
      </div>
    </div>
  );
};
