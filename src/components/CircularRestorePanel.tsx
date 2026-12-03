import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { ShoppingBag, CheckCircle2, Coins, PackageCheck } from 'lucide-react';
import { RedemptionOption, RestoreProduct } from '../types';
import { soundFx } from '../services/soundFx';
import { FoldSpecTabs, SpotlightSpecCard, AnimatedCounter } from './FlagshipMotion';

import paperBundlesImg from '../assets/images/scrap_paper_bundles_1796301406963.jpg';
import plasticBottlesImg from '../assets/images/scrap_plastic_bottles_1796301406098.jpg';
import metalsCopperImg from '../assets/images/scrap_metals_copper_1796301409076.jpg';

const RESTORE_PRODUCTS: RestoreProduct[] = [
  {
    id: 'rst-notebooks',
    title: 'Plantable Seed-Paper Notebooks (4-Pack)',
    subtitle: 'Handcrafted from 100% post-consumer Raddi pulp embedded with basil & marigold seeds',
    category: 'Stationery',
    pointsCost: 420,
    retailValueInr: 499,
    imageUrl: paperBundlesImg,
    recycledOrigin: 'Made from 1.8 kg recycled newspaper pulp',
    stockCount: 24,
  },
  {
    id: 'rst-solar-lamp',
    title: 'Upcycled Brushed Alloy Solar Desk Lamp',
    subtitle: 'Machined from recovered soda cans with warm 3000K high-CRI solar-rechargeable LED',
    category: 'Solar Lighting',
    pointsCost: 890,
    retailValueInr: 1299,
    imageUrl: metalsCopperImg,
    recycledOrigin: 'Made from 32 smelted aluminium cans',
    stockCount: 11,
  },
  {
    id: 'rst-pet-sleeve',
    title: 'Ocean-Weave 15" Laptop Sleeve (rPET)',
    subtitle: 'Water-resistant spun yarn woven directly from 18 shredded PET drinking bottles',
    category: 'Tech Carry',
    pointsCost: 650,
    retailValueInr: 899,
    imageUrl: plasticBottlesImg,
    recycledOrigin: 'Made from 18 PET water bottles',
    stockCount: 16,
  },
  {
    id: 'rst-zerowaste-kit',
    title: 'Zero-Waste Bamboo & Copper Flask Kit',
    subtitle: 'Purified recovered copper tumbler with organic canvas market tote and bamboo cutlery',
    category: 'Zero-Waste Home',
    pointsCost: 540,
    retailValueInr: 749,
    imageUrl: metalsCopperImg,
    recycledOrigin: 'Spun from Grade-A recovered copper wire',
    stockCount: 19,
  },
];

interface CircularRestorePanelProps {
  totalPoints: number;
  onRedeemProduct: (option: RedemptionOption) => boolean;
}

export const CircularRestorePanel: React.FC<CircularRestorePanelProps> = ({
  totalPoints,
  onRedeemProduct,
}) => {
  const [selectedCat, setSelectedCat] = useState<'All' | RestoreProduct['category']>('All');
  const [claimedCodes, setClaimedCodes] = useState<Record<string, string>>({});

  const categories: { id: 'All' | RestoreProduct['category']; label: string }[] = [
    { id: 'All', label: 'All' },
    { id: 'Stationery', label: 'Stationery' },
    { id: 'Solar Lighting', label: 'Solar Lighting' },
    { id: 'Tech Carry', label: 'Tech Carry' },
    { id: 'Zero-Waste Home', label: 'Zero-Waste Home' },
  ];

  const visibleProducts =
    selectedCat === 'All'
      ? RESTORE_PRODUCTS
      : RESTORE_PRODUCTS.filter((p) => p.category === selectedCat);

  const handleOrderWithPoints = (prod: RestoreProduct) => {
    if (totalPoints < prod.pointsCost) return;
    soundFx.playHologramChime();

    const ok = onRedeemProduct({
      id: prod.id,
      title: `Re-Store: ${prod.title}`,
      costPoints: prod.pointsCost,
      description: prod.recycledOrigin,
      partner: 'ReScrap Circular Re-Store',
      iconName: 'Gift',
      actionText: 'Order with Points',
    });

    if (ok) {
      const code = `RST-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      setClaimedCodes((prev) => ({ ...prev, [prod.id]: code }));
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] dark:text-[#40916C]">
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Circular Re-Store · Upcycled Home Goods</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            Products crafted from recycled household scrap
          </h2>
          <p className="text-xs text-[#52635C] dark:text-[#94A39E]">
            Redeem Eco-Points for zero-waste items delivered free with your next pickup.
          </p>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] shrink-0">
          <Coins className="h-4 w-4 text-[#D97706] dark:text-[#FBBF24]" />
          <span className="text-xs text-[#52635C] dark:text-[#94A39E]">Available:</span>
          <span className="text-base font-bold font-data text-[#D97706] dark:text-[#FBBF24]">
            <AnimatedCounter value={totalPoints} suffix=" pts" />
          </span>
        </div>
      </div>

      <FoldSpecTabs
        layoutGroupId="restore-cat-tabs"
        value={selectedCat}
        onChange={(cat) => {
          soundFx.playClick();
          setSelectedCat(cat);
        }}
        options={categories}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {visibleProducts.map((prod) => {
          const canAfford = totalPoints >= prod.pointsCost;
          const claimedCode = claimedCodes[prod.id];

          return (
            <SpotlightSpecCard key={prod.id} className="flex flex-col justify-between">
              <div>
                <div className="relative aspect-4/3 bg-[#EEF4F0] dark:bg-[#0F1714] overflow-hidden">
                  <img
                    src={prod.imageUrl}
                    alt={`${prod.title} — ${prod.recycledOrigin}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent"
                  />
                  <span className="absolute bottom-2.5 left-3 right-3 text-[11px] font-medium text-white/95 truncate">
                    {prod.recycledOrigin}
                  </span>
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="text-[11px] font-medium text-[#1B4332] dark:text-[#40916C]">
                    {prod.category}
                  </div>
                  <h3 className="font-display font-bold text-sm text-[#1E293B] dark:text-[#F1F5F3] leading-snug">
                    {prod.title}
                  </h3>
                  <p className="text-xs text-[#52635C] dark:text-[#94A39E] line-clamp-2">
                    {prod.subtitle}
                  </p>
                  <div className="text-[11px] text-[#16A34A] dark:text-[#4ADE80] pt-1 flex items-center gap-1">
                    <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{prod.recycledOrigin}</span>
                  </div>
                </div>
              </div>

              <div className="p-4 pt-0 space-y-2.5">
                <div className="flex items-center justify-between text-xs border-t border-[#E2E8E5] dark:border-[#263630] pt-3">
                  <span className="font-data font-bold text-[#D97706] dark:text-[#FBBF24]">
                    {prod.pointsCost} pts
                  </span>
                  <span className="text-[#52635C] dark:text-[#94A39E] line-through font-data">
                    ₹{prod.retailValueInr}
                  </span>
                </div>

                {claimedCode ? (
                  <div className="py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[#16A34A] dark:text-[#4ADE80] text-xs font-data font-semibold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Claimed · {claimedCode}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handleOrderWithPoints(prod)}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                      canAfford
                        ? 'bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] cursor-pointer'
                        : 'bg-[#EEF4F0] dark:bg-[#0F1714] text-[#52635C] dark:text-[#94A39E] cursor-not-allowed'
                    }`}
                  >
                    {canAfford ? 'Redeem with Points' : `Need ${prod.pointsCost} pts`}
                  </button>
                )}
              </div>
            </SpotlightSpecCard>
          );
        })}
      </div>
    </div>
  );
};
