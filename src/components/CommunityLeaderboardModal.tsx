import React from 'react';
import { X, Trophy, MapPin } from 'lucide-react';

interface SocietyRank {
  rank: number;
  name: string;
  area: string;
  totalKg: number;
  householdsCount: number;
  co2SavedTons: number;
  isUserSociety?: boolean;
}

const CITY_LEADERBOARD: { [cityId: string]: SocietyRank[] } = {
  blr: [
    { rank: 1, name: 'Prestige Lakeside Habitat', area: 'Varthur / Whitefield', totalKg: 4210, householdsCount: 380, co2SavedTons: 7.6 },
    { rank: 2, name: 'Sobha Forest View', area: 'Kanakapura Road', totalKg: 3890, householdsCount: 295, co2SavedTons: 7.1 },
    { rank: 3, name: 'Brigade Millennium', area: 'JP Nagar 7th Phase', totalKg: 3450, householdsCount: 240, co2SavedTons: 6.2 },
    { rank: 4, name: 'Green Glen Heights', area: 'Bellandur / HSR', totalKg: 2840, householdsCount: 160, co2SavedTons: 5.1, isUserSociety: true },
    { rank: 5, name: 'Purva Skywood', area: 'Sarjapur Road', totalKg: 2410, householdsCount: 180, co2SavedTons: 4.3 },
  ],
  mum: [
    { rank: 1, name: 'Hiranandani Estate', area: 'Thane West', totalKg: 5120, householdsCount: 420, co2SavedTons: 9.3 },
    { rank: 2, name: 'Lodha Park', area: 'Worli', totalKg: 4680, householdsCount: 360, co2SavedTons: 8.5 },
    { rank: 3, name: 'Rustomjee Urbania', area: 'Majiwada', totalKg: 3790, householdsCount: 280, co2SavedTons: 6.8 },
  ],
  del: [
    { rank: 1, name: 'ATS Greens Village', area: 'Noida Sector 93A', totalKg: 4890, householdsCount: 390, co2SavedTons: 8.8 },
    { rank: 2, name: 'DLF The Crest', area: 'Gurugram Phase V', totalKg: 4420, householdsCount: 310, co2SavedTons: 8.0 },
  ],
};

interface CommunityLeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCityId: string;
  selectedCityName: string;
}

export const CommunityLeaderboardModal: React.FC<CommunityLeaderboardModalProps> = ({
  isOpen,
  onClose,
  selectedCityId,
  selectedCityName,
}) => {
  if (!isOpen) return null;

  const societies = CITY_LEADERBOARD[selectedCityId] || CITY_LEADERBOARD.blr;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1714]/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#182420] text-[#1E293B] dark:text-[#F1F5F3] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E2E8E5] dark:border-[#263630] my-8"
      >
        <div className="p-6 bg-[#1B4332] dark:bg-[#0F1714] text-white border-b border-[#143326] dark:border-[#263630] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close community leaderboard modal"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FBBF24] flex items-center gap-1.5 mb-1">
            <Trophy className="h-3.5 w-3.5" />
            <span>Community Green League</span>
          </p>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Top Recycler Societies ({selectedCityName})
          </h2>
          <p className="text-xs text-white/75 mt-1">
            Apartments preventing maximum recyclable waste from entering city landfills.
          </p>
        </div>

        <div className="p-6 space-y-3">
          {societies.map((soc) => (
            <div
              key={soc.rank}
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                soc.isUserSociety
                  ? 'bg-[#EEF4F0] dark:bg-[#20302A] border-[#1B4332] dark:border-[#40916C]'
                  : 'bg-[#F7FAF8] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`h-9 w-9 rounded-xl flex items-center justify-center font-data font-bold text-sm shrink-0 ${
                    soc.rank === 1
                      ? 'bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714]'
                      : 'bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]'
                  }`}
                >
                  #{soc.rank}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold">{soc.name}</h4>
                    {soc.isUserSociety && (
                      <span className="text-[11px] font-semibold text-[#1B4332] dark:text-[#40916C]">
                        Your Society
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {soc.area} · {soc.householdsCount} homes
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-xs font-bold text-[#16A34A] dark:text-[#4ADE80] font-data block">
                  {soc.totalKg.toLocaleString()} kg
                </span>
                <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] font-data block">
                  {soc.co2SavedTons}t CO₂ saved
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 px-6 bg-[#F7FAF8] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:text-[#0F1714] font-semibold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
