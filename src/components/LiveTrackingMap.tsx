import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useReducedMotion } from 'motion/react';
import {
  Navigation,
  Compass,
  Phone,
  MessageSquare,
  Shield,
  Zap,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  X,
  Leaf,
} from 'lucide-react';
import { CollectorProfile, Booking, CityProfile } from '../types';
import { PRIMARY_COLLECTOR } from '../data/mockData';
import { useLiteMode } from '../context/LiteModeContext';

export interface LiveTrackingMapProps {
  collector?: CollectorProfile;
  cityProfile?: CityProfile;
  collectorName?: string;
  collectorPhone?: string;
  booking?: Booking | null;
  etaMinutes?: number;
  collectorCoordinates?: { lat: number; lng: number };
  destinationCoordinates?: { lat: number; lng: number };
  onArrival?: () => void;
  onClose?: () => void;
}

const DEFAULT_ROUTE_WAYPOINTS: [number, number][] = [
  [12.9102, 77.648],
  [12.9114, 77.6465],
  [12.9125, 77.645],
  [12.9132, 77.6438],
  [12.9139, 77.6425],
  [12.9145, 77.6415],
];

export const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({
  collector,
  cityProfile,
  collectorName,
  collectorPhone,
  booking,
  etaMinutes: etaMinutesProp,
  onArrival,
  onClose,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const completedPolylineRef = useRef<L.Polyline | null>(null);

  const activeWaypoints = cityProfile?.routeWaypoints || DEFAULT_ROUTE_WAYPOINTS;

  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const [, setCurrentStep] = useState(0);
  const [isSimulating, setIsSimulating] = useState(true);
  const [etaMinutes, setEtaMinutes] = useState(
    etaMinutesProp ?? collector?.currentEtaMinutes ?? 7
  );
  const [remainingDistanceKm, setRemainingDistanceKm] = useState(1.4);
  const [hasArrived, setHasArrived] = useState(false);
  const [speedKmph, setSpeedKmph] = useState(24);
  const [whatsappToast, setWhatsappToast] = useState(false);

  const effectiveCollector = collector || cityProfile?.defaultCollector || PRIMARY_COLLECTOR;
  const effectiveName = collectorName || effectiveCollector?.name || 'Rajesh Kumar Gowda';
  const effectivePhone = collectorPhone || effectiveCollector?.phone || '+91 98452 31094';
  const effectiveVehicleModel = effectiveCollector?.vehicleModel || 'Mahindra Zor Grand EV';
  const effectiveVehiclePlate = effectiveCollector?.vehiclePlate || 'KA-01-EQ-4429';

  const destination: [number, number] = [
    booking?.destinationCoordinates?.lat || activeWaypoints[activeWaypoints.length - 1][0],
    booking?.destinationCoordinates?.lng || activeWaypoints[activeWaypoints.length - 1][1],
  ];

  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const startPos = activeWaypoints[0];
    const initialCenter: [number, number] = cityProfile?.centerCoordinates
      ? [cityProfile.centerCoordinates.lat, cityProfile.centerCoordinates.lng]
      : [startPos[0], startPos[1]];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 15,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const destIcon = L.divIcon({
      className: 'custom-dest-pin',
      html: `
        <div class="relative flex items-center justify-center">
          <div class="w-8 h-8 bg-[#1B4332] border-2 border-white rounded-full flex items-center justify-center text-white shadow-md">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          </div>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    const destMarker = L.marker(destination, { icon: destIcon })
      .addTo(map)
      .bindPopup(
        `<div class="text-xs font-sans p-1"><strong>Pickup Doorstep</strong><br/>${
          booking?.address || cityProfile?.sampleAddress || 'Pickup Address'
        }</div>`
      );
    destMarkerRef.current = destMarker;

    const fullRoute = L.polyline(activeWaypoints, {
      color: '#1B4332',
      weight: 4,
      opacity: 0.45,
      dashArray: '8, 8',
    }).addTo(map);
    routePolylineRef.current = fullRoute;

    const completed = L.polyline([startPos], {
      color: '#1B4332',
      weight: 5,
      opacity: 0.9,
    }).addTo(map);
    completedPolylineRef.current = completed;

    const vehicleIcon = L.divIcon({
      className: 'custom-vehicle-marker',
      html: `
        <div class="relative flex items-center justify-center -translate-x-1/2 -translate-y-1/2">
          <div class="relative bg-[#1B4332] border-2 border-[#F59E0B] text-white px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 shadow-lg whitespace-nowrap">
            <span>ReScrap EV</span>
          </div>
        </div>
      `,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });

    const vehicleMarker = L.marker(startPos, { icon: vehicleIcon }).addTo(map);
    vehicleMarkerRef.current = vehicleMarker;

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current) return;

    const startPos = activeWaypoints[0];
    const newDest: [number, number] = [
      booking?.destinationCoordinates?.lat || activeWaypoints[activeWaypoints.length - 1][0],
      booking?.destinationCoordinates?.lng || activeWaypoints[activeWaypoints.length - 1][1],
    ];

    setCurrentStep(0);
    setHasArrived(false);
    setIsSimulating(true);
    setEtaMinutes(effectiveCollector?.currentEtaMinutes || 7);
    setRemainingDistanceKm(1.4);

    if (vehicleMarkerRef.current) vehicleMarkerRef.current.setLatLng(startPos);
    if (destMarkerRef.current) destMarkerRef.current.setLatLng(newDest);
    if (routePolylineRef.current) routePolylineRef.current.setLatLngs(activeWaypoints);
    if (completedPolylineRef.current) completedPolylineRef.current.setLatLngs([startPos]);

    mapInstanceRef.current.setView(
      cityProfile?.centerCoordinates
        ? [cityProfile.centerCoordinates.lat, cityProfile.centerCoordinates.lng]
        : startPos,
      15,
      { animate: true }
    );
  }, [cityProfile?.id, booking?.address]);

  useEffect(() => {
    if (!isSimulating || hasArrived) return;

    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        const next = prev + 1;
        if (next >= activeWaypoints.length) {
          setHasArrived(true);
          setIsSimulating(false);
          setEtaMinutes(0);
          setRemainingDistanceKm(0);
          if (onArrival) onArrival();
          return prev;
        }

        const targetPos = activeWaypoints[next];
        if (vehicleMarkerRef.current && mapInstanceRef.current) {
          vehicleMarkerRef.current.setLatLng(targetPos);
          mapInstanceRef.current.panTo(targetPos, { animate: !staticMode, duration: staticMode ? 0 : 1 });
          const completedPoints = activeWaypoints.slice(0, next + 1);
          if (completedPolylineRef.current) {
            completedPolylineRef.current.setLatLngs(completedPoints);
          }
        }

        const remainingSteps = activeWaypoints.length - 1 - next;
        setEtaMinutes(Math.max(1, remainingSteps * 1.5));
        setRemainingDistanceKm(Number((remainingSteps * 0.35).toFixed(2)));
        setSpeedKmph(Math.floor(20 + Math.random() * 8));
        return next;
      });
    }, 3500);

    return () => clearInterval(interval);
  }, [isSimulating, hasArrived, onArrival, activeWaypoints]);

  const handleRecenter = () => {
    if (mapInstanceRef.current && vehicleMarkerRef.current) {
      mapInstanceRef.current.setView(vehicleMarkerRef.current.getLatLng(), 16, { animate: true });
    }
  };

  const handleReset = () => {
    setCurrentStep(0);
    setHasArrived(false);
    setIsSimulating(true);
    setEtaMinutes(effectiveCollector?.currentEtaMinutes || 7);
    setRemainingDistanceKm(1.4);
    const startPos = activeWaypoints[0];
    if (vehicleMarkerRef.current && mapInstanceRef.current) {
      vehicleMarkerRef.current.setLatLng(startPos);
      mapInstanceRef.current.setView(startPos, 15);
      if (completedPolylineRef.current) completedPolylineRef.current.setLatLngs([startPos]);
    }
  };

  return (
    <div className="bg-white dark:bg-[#182420] rounded-2xl border border-[#E2E8E5] dark:border-[#263630] overflow-hidden flex flex-col">
      {/* Top Status Strip */}
      <div className="p-4 sm:p-5 bg-[#1B4332] dark:bg-[#14201C] text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center text-[#FBBF24]">
            <Navigation className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/75">
              {cityProfile?.name || 'Bengaluru'} Doorstep Dispatch
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              {hasArrived
                ? 'Executive Arrived at Your Gate'
                : `Collector En Route · ~${Math.ceil(etaMinutes)} Mins Away`}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 bg-white/10 rounded-xl px-3.5 py-2 text-xs">
            <div>
              <span className="text-[11px] text-white/70 block">Distance</span>
              <span className="font-data font-bold text-white tabular-nums">
                {remainingDistanceKm.toFixed(1)} km
              </span>
            </div>
            <div className="h-6 w-px bg-white/20" />
            <div>
              <span className="text-[11px] text-white/70 block">Speed</span>
              <span className="font-data font-bold text-[#4ADE80] tabular-nums">
                {speedKmph} km/h
              </span>
            </div>
            <div className="h-6 w-px bg-white/20" />
            <div>
              <span className="text-[11px] text-white/70 block">OTP</span>
              <span className="font-data font-bold text-[#FBBF24] tracking-wider">
                {booking?.otp || '7842'}
              </span>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close live street map"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Close Map"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* EV Info Bar */}
      <div className="bg-[#EEF4F0] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8E5] dark:border-[#263630]">
        <div className="flex items-center gap-2 font-medium">
          <Zap className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
          <span>
            {effectiveVehicleModel} ({effectiveVehiclePlate})
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#16A34A] dark:text-[#4ADE80] font-medium">
          <Leaf className="h-3.5 w-3.5" />
          <span>Zero-Emission Electric Pickup Van</span>
        </div>
      </div>

      {/* 2D Street Map */}
      <div className="relative w-full h-72 sm:h-88 bg-[#EEF4F0] dark:bg-[#0F1714]">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Simulation Controls */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1 bg-white/95 dark:bg-[#182420]/95 backdrop-blur-md p-1 rounded-xl border border-[#E2E8E5] dark:border-[#263630] shadow-sm">
          <button
            type="button"
            onClick={() => setIsSimulating(!isSimulating)}
            disabled={hasArrived}
            className={`min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              isSimulating
                ? 'bg-[#FEF3C7] text-[#B45309] dark:bg-[#263630] dark:text-[#FBBF24]'
                : 'bg-[#1B4332] text-white dark:bg-[#40916C] dark:text-[#0F1714]'
            } disabled:opacity-50`}
          >
            {isSimulating ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isSimulating ? 'Pause' : 'Resume'}</span>
          </button>

          <button
            type="button"
            onClick={handleRecenter}
            className="min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#1E293B] dark:text-[#F1F5F3] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#40916C]" />
            <span>Center</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#52635C] dark:text-[#94A39E] hover:bg-[#EEF4F0] dark:hover:bg-[#20302A] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restart</span>
          </button>
        </div>

        {whatsappToast && (
          <div className="absolute top-3 right-3 z-20 bg-[#1B4332] text-white px-3.5 py-2 rounded-xl text-xs shadow-lg flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
            <span>Connecting note to {effectiveName}</span>
          </div>
        )}

        {/* Bottom Route Card */}
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md z-10 bg-white/95 dark:bg-[#182420]/95 backdrop-blur-md p-3 rounded-xl border border-[#E2E8E5] dark:border-[#263630] shadow-md flex items-center justify-between gap-3 text-xs">
          <div className="min-w-0">
            <div className="font-semibold text-[#1E293B] dark:text-[#F1F5F3] truncate">
              {effectiveVehicleModel} · {effectiveVehiclePlate}
            </div>
            <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] truncate">
              {effectiveCollector.hubLocation} → {cityProfile?.name || 'Doorstep'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={`tel:${effectivePhone}`}
              aria-label={`Call ${effectiveName}`}
              className="min-h-[44px] min-w-[44px] rounded-lg bg-[#EEF4F0] dark:bg-[#0F1714] text-[#1B4332] dark:text-[#40916C] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-center"
              title="Call Executive"
            >
              <Phone className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => {
                setWhatsappToast(true);
                setTimeout(() => setWhatsappToast(false), 3000);
              }}
              aria-label={`Message ${effectiveName}`}
              className="min-h-[44px] min-w-[44px] rounded-lg bg-[#EEF4F0] dark:bg-[#0F1714] text-[#1E293B] dark:text-[#F1F5F3] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-center cursor-pointer"
              title="Message Executive"
            >
              <MessageSquare className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Safety Footer */}
      <div className="p-3 px-5 bg-[#EEF4F0] dark:bg-[#0F1714] border-t border-[#E2E8E5] dark:border-[#263630] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635C] dark:text-[#94A39E]">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80] shrink-0" />
          <span>
            Verify uniform badge &amp; digital ID before sharing OTP{' '}
            <strong className="font-data text-[#1E293B] dark:text-[#F1F5F3]">
              {booking?.otp || '7842'}
            </strong>
            .
          </span>
        </div>
      </div>
    </div>
  );
};
