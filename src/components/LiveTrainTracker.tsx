import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowRight,
  Clock,
  Compass,
  Crosshair,
  Layers,
  MapPin,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Route,
  Timer,
} from 'lucide-react';
import {
  getSegmentPathPoints,
  localizeStation,
  STATION_COORDINATES,
  STATIONS,
  TRAINS,
} from '../data/railwayData';
import { Language, TrainItem } from '../types';
import { apiFetch } from '../utils/bookingUtils';

interface LiveTrainTrackerProps {
  language: Language;
  onBookTrain: (trainId: string) => void;
  onViewAllTrains: () => void;
}

const BANGLADESH_CENTER: [number, number] = [23.685, 90.3563];
const DEFAULT_OVERVIEW_ZOOM = 7;

const ESRI_STREET_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const ESRI_STREET_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, NRCAN, METI, TomTom';

const OSM_STANDARD_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_STANDARD_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const CARTO_VOYAGER_FALLBACK_URL =
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const CARTO_VOYAGER_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

const ESRI_SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_SATELLITE_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, GIS User Community';
const ESRI_BOUNDARIES_OVERLAY_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

function cleanStationLabel(name: string): string {
  return name.replace(' (Kamalapur)', '').replace(' (Joydebpur)', '').trim();
}

function stationMatchesFilter(stationName: string, filterCity: string): boolean {
  const s = stationName.toLowerCase();
  const f = filterCity.toLowerCase();
  const sClean = cleanStationLabel(stationName).toLowerCase();
  const fClean = cleanStationLabel(filterCity).toLowerCase();
  if (s === f || sClean === fClean) return true;
  if (s.includes(fClean) || f.includes(sClean)) return true;
  if (f.includes('joydebpur') && s.includes('joydebpur')) return true;
  if (f.includes('kamalapur') && (s === 'dhaka' || s.includes('kamalapur'))) return true;
  return false;
}

const INITIAL_STOP_MAP: Record<string, { segIdx: number; segFrac: number }> = {
  'sonar-bangla': { segIdx: 1, segFrac: 0.48 },
  'padma-express': { segIdx: 2, segFrac: 0.52 },
  'mohanagar-provati': { segIdx: 2, segFrac: 0.45 },
  'coxs-bazar-express': { segIdx: 3, segFrac: 0.62 },
  'suborno-express': { segIdx: 1, segFrac: 0.4 },
  'turna-nishitha': { segIdx: 3, segFrac: 0.5 },
  'parabat-express': { segIdx: 3, segFrac: 0.6 },
  'chitra-express': { segIdx: 2, segFrac: 0.65 },
  'rangpur-express': { segIdx: 4, segFrac: 0.35 },
};

const SONAR_BANGLA_KM = [0, 18, 85, 112, 134, 178, 204, 239, 346];

const STATION_META: Record<string, { bn: string; corridorTag: string; corridorTagBn: string }> = {
  Dhaka: { bn: 'ঢাকা', corridorTag: 'Kamalapur Central Hub', corridorTagBn: 'কমলাপুর কেন্দ্রীয় হাব' },
  'Dhaka Airport': { bn: 'ঢাকা বিমানবন্দর', corridorTag: 'Airport Rail Gateway', corridorTagBn: 'এয়ারপোর্ট রেল গেটওয়ে' },
  'Dhaka Cantonment': { bn: 'ঢাকা ক্যান্টনমেন্ট', corridorTag: 'Cantonment Junction', corridorTagBn: 'ক্যান্টনমেন্ট জংশন' },
  'Bhairab Bazar': { bn: 'ভৈরব বাজার', corridorTag: 'Meghna Bridge Approach', corridorTagBn: 'মেঘনা সেতু সংযোগ' },
  Brahmanbaria: { bn: 'ব্রাহ্মণবাড়িয়া', corridorTag: 'Titas River Basin', corridorTagBn: 'তিতাস নদী অববাহিকা' },
  Akhaura: { bn: 'আখাউড়া', corridorTag: 'Eastern Rail Junction', corridorTagBn: 'পূর্বাঞ্চল রেল জংশন' },
  Cumilla: { bn: 'কুমিল্লা', corridorTag: 'Lalmai Ridge Corridor', corridorTagBn: 'লালমাই পাহাড়ি করিডর' },
  Laksam: { bn: 'লাকসাম', corridorTag: 'Southern Delta Junction', corridorTagBn: 'দক্ষিণ বদ্বীপ জংশন' },
  Feni: { bn: 'ফেনী', corridorTag: 'Muhuri Plain Line', corridorTagBn: 'মুহুরী সমভূমি লাইন' },
  Chattogram: { bn: 'চট্টগ্রাম', corridorTag: 'Port City Terminus', corridorTagBn: 'বন্দর নগরী টার্মিনাস' },
  "Cox's Bazar": { bn: 'কক্সবাজার', corridorTag: 'Oyster Coastal Terminal', corridorTagBn: 'ঝিনুক উপকূলীয় টার্মিনাল' },
  Sylhet: { bn: 'সিলেট', corridorTag: 'Surma Valley Terminus', corridorTagBn: 'সুরমা উপত্যকা টার্মিনাস' },
  Sreemangal: { bn: 'শ্রীমঙ্গল', corridorTag: 'Tea Garden Valley', corridorTagBn: 'চা বাগান উপত্যকা' },
  Rajshahi: { bn: 'রাজশাহী', corridorTag: 'Silk City Terminus', corridorTagBn: 'সিল্ক সিটি টার্মিনাস' },
  Khulna: { bn: 'খুলনা', corridorTag: 'Rupsha Port Terminus', corridorTagBn: 'রূপসা বন্দর টার্মিনাস' },
  Rangpur: { bn: 'রংপুর', corridorTag: 'Teesta Basin Corridor', corridorTagBn: 'তিস্তা অববাহিকা করিডর' },
  Dinajpur: { bn: 'দিনাজপুর', corridorTag: 'Kantanagar Plains', corridorTagBn: 'কান্তনগর সমভূমি' },
  Panchagarh: { bn: 'পঞ্চগড়', corridorTag: 'Himalayan Gateway', corridorTagBn: 'হিমালয় পাদদেশ গেটওয়ে' },
  Benapole: { bn: 'বেনাপোল', corridorTag: 'Western Border Terminal', corridorTagBn: 'পশ্চিম সীমান্ত টার্মিনাল' },
  Mymensingh: { bn: 'ময়মনসিংহ', corridorTag: 'Old Brahmaputra Line', corridorTagBn: 'পুরাতন ব্রহ্মপুত্র লাইন' },
  Noakhali: { bn: 'নোয়াখালী', corridorTag: 'Lower Meghna Delta', corridorTagBn: 'নিম্ন মেঘনা বদ্বীপ' },
};

function toBnDigits(input: string | number): string {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(input).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseHaltMinutes(halt: string): number {
  const n = parseInt(halt, 10);
  return Number.isFinite(n) && n > 0 ? n : 2;
}

function getHeaderCorridorLabel(train: TrainItem, language: Language): string {
  const to = train.to.toLowerCase();
  if (to.includes('chattogram') || to.includes('noakhali') || to.includes('chandpur')) {
    return language === 'bn' ? 'পূর্বাঞ্চলীয় করিডর' : 'Eastern Corridor';
  }
  if (to.includes("cox's")) return language === 'bn' ? 'উপকূলীয় করিডর' : 'Coastal Corridor';
  if (to.includes('sylhet') || to.includes('sreemangal')) {
    return language === 'bn' ? 'সিলেট উপত্যকা করিডর' : 'Sylhet Valley Corridor';
  }
  if (to.includes('rajshahi') || to.includes('chapainawabganj')) {
    return language === 'bn' ? 'পদ্মা ব্রড-গেজ' : 'Padma Broad-Gauge';
  }
  if (to.includes('rangpur') || to.includes('panchagarh') || to.includes('kurigram')) {
    return language === 'bn' ? 'উত্তরাঞ্চলীয় করিডর' : 'Northern Corridor';
  }
  return language === 'bn' ? 'পদ্মা রেল লিংক' : 'Padma Rail Link';
}

interface LatLngPt {
  lat: number;
  lng: number;
}

interface RouteGeometry {
  vertices: LatLngPt[];
  stopVertexIndices: number[];
  cumDist: number[];
}

function projectMercator(lat: number, lng: number) {
  const clampedLat = Math.max(-85, Math.min(85, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = (lng + 180) / 360;
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return { x, y };
}

// Smooth each station->station segment along real railway waypoints using dense Catmull-Rom subdivision
function buildCurvedRouteGeometry(train: TrainItem): RouteGeometry {
  const rawControlPoints: LatLngPt[] = [];
  const rawStopIndices: number[] = [];

  for (let i = 0; i < train.stops.length - 1; i++) {
    const segPts = getSegmentPathPoints(train.stops[i].station, train.stops[i + 1].station);
    if (i === 0) {
      rawStopIndices.push(0);
      rawControlPoints.push(segPts[0]);
    }
    for (let k = 1; k < segPts.length; k++) {
      rawControlPoints.push(segPts[k]);
    }
    rawStopIndices.push(rawControlPoints.length - 1);
  }

  if (rawControlPoints.length < 2) {
    return { vertices: rawControlPoints, stopVertexIndices: [0], cumDist: [0] };
  }

  const vertices: LatLngPt[] = [];
  const stopVertexIndices: number[] = [];
  const subSteps = 10;

  let stopPtr = 0;
  for (let i = 0; i < rawControlPoints.length - 1; i++) {
    const p0 = rawControlPoints[Math.max(0, i - 1)];
    const p1 = rawControlPoints[i];
    const p2 = rawControlPoints[i + 1];
    const p3 = rawControlPoints[Math.min(rawControlPoints.length - 1, i + 2)];

    if (stopPtr < rawStopIndices.length && rawStopIndices[stopPtr] === i) {
      stopVertexIndices.push(vertices.length);
      stopPtr++;
    }

    vertices.push(p1);
    for (let s = 1; s < subSteps; s++) {
      const t = s / subSteps;
      const t2 = t * t;
      const t3 = t2 * t;
      const lat =
        0.5 *
        (2 * p1.lat +
          (-p0.lat + p2.lat) * t +
          (2 * p0.lat - 5 * p1.lat + 4 * p2.lat - p3.lat) * t2 +
          (-p0.lat + 3 * p1.lat - 3 * p2.lat + p3.lat) * t3);
      const lng =
        0.5 *
        (2 * p1.lng +
          (-p0.lng + p2.lng) * t +
          (2 * p0.lng - 5 * p1.lng + 4 * p2.lng - p3.lng) * t2 +
          (-p0.lng + 3 * p1.lng - 3 * p2.lng + p3.lng) * t3);
      vertices.push({ lat, lng });
    }
  }

  stopVertexIndices.push(vertices.length);
  vertices.push(rawControlPoints[rawControlPoints.length - 1]);

  const cumDist: number[] = [0];
  let prevM = projectMercator(vertices[0].lat, vertices[0].lng);
  for (let i = 1; i < vertices.length; i++) {
    const m = projectMercator(vertices[i].lat, vertices[i].lng);
    cumDist.push(cumDist[i - 1] + Math.hypot(m.x - prevM.x, m.y - prevM.y));
    prevM = m;
  }

  return { vertices, stopVertexIndices, cumDist };
}

interface SampledPose {
  latLng: LatLngPt;
  bearingDeg: number;
  traveledPath: LatLngPt[];
}

function samplePoseOnRoute(
  geom: RouteGeometry,
  segStartVert: number,
  segEndVert: number,
  frac: number
): SampledPose {
  const { vertices, cumDist } = geom;
  if (vertices.length < 2) {
    const p = vertices[0] ?? { lat: 23.733, lng: 90.4258 };
    return {
      latLng: p,
      bearingDeg: 0,
      traveledPath: [p],
    };
  }

  const startDist = cumDist[Math.min(cumDist.length - 1, segStartVert)] ?? 0;
  const endDist = cumDist[Math.min(cumDist.length - 1, segEndVert)] ?? startDist;
  const targetDist = startDist + (endDist - startDist) * Math.max(0, Math.min(1, frac));

  let idx = 0;
  while (idx < cumDist.length - 2 && cumDist[idx + 1] < targetDist) {
    idx++;
  }

  const pA = vertices[idx];
  const pB = vertices[Math.min(vertices.length - 1, idx + 1)];
  const segLen = Math.max(1e-9, cumDist[idx + 1] - cumDist[idx]);
  const localFrac = Math.max(0, Math.min(1, (targetDist - cumDist[idx]) / segLen));

  const lat = pA.lat + (pB.lat - pA.lat) * localFrac;
  const lng = pA.lng + (pB.lng - pA.lng) * localFrac;

  const pBack = projectMercator(
    vertices[Math.max(0, idx - 2)].lat,
    vertices[Math.max(0, idx - 2)].lng
  );
  const pAhead = projectMercator(
    vertices[Math.min(vertices.length - 1, idx + 3)].lat,
    vertices[Math.min(vertices.length - 1, idx + 3)].lng
  );

  const dx = pAhead.x - pBack.x;
  const dy = pAhead.y - pBack.y;
  const bearingDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  const traveledPath = vertices.slice(0, idx + 1);
  traveledPath.push({ lat, lng });

  return {
    latLng: { lat, lng },
    bearingDeg,
    traveledPath,
  };
}

function buildLiveBeaconMarkup(
  scale: number,
  isHalted: boolean,
  bearingDeg = 0
): string {
  const size = Math.round(52 * scale);
  const ringColor = isHalted ? '#F59E0B' : '#C81E51';
  const puckFill = isHalted ? '#B45309' : '#062A18';

  return `
    <div class="br-beacon-root ${isHalted ? 'br-beacon-halted' : ''}" style="position:relative;width:${size}px;height:${size}px;cursor:pointer;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:4px;border-radius:9999px;border:2px solid ${ringColor};background:${
        isHalted ? 'rgba(245,158,11,0.18)' : 'rgba(200,30,81,0.16)'
      };" class="animate-rail-pulse"></span>
      <div class="br-beacon-dir" style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 3px 8px rgba(6,42,24,0.38));transform:rotate(${bearingDeg.toFixed(2)}deg);">
        <svg width="${size}" height="${size}" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible;">
          <!-- Sweeping GPS radar arc aligned dead-center on the track -->
          <g class="animate-br-radar-sweep" opacity="0.88">
            <circle cx="28" cy="28" r="21" stroke="${ringColor}" stroke-width="1.6" stroke-dasharray="10 8" stroke-linecap="round" />
          </g>

          <!-- Outer crisp white GPS halo puck -->
          <circle cx="28" cy="28" r="14.5" fill="#FFFFFF" stroke="rgba(6,42,24,0.16)" stroke-width="1" />
          <circle cx="28" cy="28" r="12" fill="${puckFill}" />

          ${
            isHalted
              ? `
            <!-- Station Hold Target Ring -->
            <circle cx="28" cy="28" r="6" fill="none" stroke="#F6D147" stroke-width="2.2" />
            <circle cx="28" cy="28" r="2.6" fill="#FFFFFF" />
          `
              : `
            <!-- High-contrast forward directional navigation dart (points strictly East at 0 deg) -->
            <path d="M21 21.5 L37.5 28 L21 34.5 L24.8 28 Z" fill="#FFFFFF" stroke="#E4C28E" stroke-width="1" stroke-linejoin="round" />
            <circle cx="35.5" cy="28" r="2" fill="#F6D147" />
          `
          }
        </svg>
      </div>
    </div>
  `;
}

function buildLiveBeaconIcon(
  scale: number,
  isHalted: boolean,
  bearingDeg = 0
): L.DivIcon {
  const size = Math.round(52 * scale);
  return L.divIcon({
    html: buildLiveBeaconMarkup(scale, isHalted, bearingDeg),
    className: 'br-live-train-icon',
    iconSize: [size, size],
    iconAnchor: [Math.round(size / 2), Math.round(size / 2)],
  });
}

interface TrackerMotionState {
  segIdx: number;
  segFrac: number;
  haltStopIdx: number | null;
  haltElapsedSec: number;
  haltTotalSec: number;
}

interface TelemetrySnapshot {
  segIdx: number;
  segFrac: number;
  haltStopIdx: number | null;
  haltElapsedSec: number;
  haltTotalSec: number;
  lat: number;
  lng: number;
  speedKmh: number;
}

function getStationKmForTrain(train: TrainItem, idx: number): number {
  const totalStops = train.stops.length;
  const stop = train.stops[idx];
  if (stop && typeof stop.kmFromOrigin === 'number') {
    return stop.kmFromOrigin;
  }
  if (train.id === 'sonar-bangla' && idx < SONAR_BANGLA_KM.length) {
    return SONAR_BANGLA_KM[idx];
  }
  return Math.round((idx / Math.max(1, totalStops - 1)) * train.distanceKm);
}

export function LiveTrainTracker({
  language,
  onBookTrain,
  onViewAllTrains,
}: LiveTrainTrackerProps) {
  const isBn = language === 'bn';
  const [trainsCatalog, setTrainsCatalog] = useState<TrainItem[]>(TRAINS);
  const [selectedCity, setSelectedCity] = useState<string>('All Routes');
  const [selectedTrainId, setSelectedTrainId] = useState<string>('sonar-bangla');
  const [inspectedStopIdx, setInspectedStopIdx] = useState<number | null>(2);
  const [mapStyle, setMapStyle] = useState<'roadmap' | 'satellite'>('roadmap');
  const [followTrain, setFollowTrain] = useState<boolean>(true);
  const [mapZoom, setMapZoom] = useState<number>(DEFAULT_OVERVIEW_ZOOM);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [showTransitStations, setShowTransitStations] = useState<boolean>(true);
  const [streetProviderIndex, setStreetProviderIndex] = useState<0 | 1 | 2>(0);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelOverlayRef = useRef<L.TileLayer | null>(null);

  const routeBedRef = useRef<L.Polyline | null>(null);
  const routeRailsRef = useRef<L.Polyline | null>(null);
  const routeSleepersRef = useRef<L.Polyline | null>(null);
  const completedLineRef = useRef<L.Polyline | null>(null);
  const networkStationLayerRef = useRef<L.LayerGroup | null>(null);
  const stationLayerRef = useRef<L.LayerGroup | null>(null);

  const wheelTrackDotRef = useRef<L.CircleMarker | null>(null);
  const trainMarkerRef = useRef<L.Marker | null>(null);
  const stationMarkersRef = useRef<L.CircleMarker[]>([]);
  const lastIconKeyRef = useRef<string>('');
  const lastPanTimeRef = useRef<number>(0);
  const userInteractingRef = useRef<boolean>(false);
  const hasInitializedRouteRef = useRef<boolean>(false);
  const tileErrorCountRef = useRef<number>(0);
  const smoothedBearingRef = useRef<number | null>(null);

  useEffect(() => {
    apiFetch<{ trains: TrainItem[]; journeyStatuses?: Record<string, string> }>('/api/meta')
      .then((res) => {
        if (res.trains?.length) {
          setTrainsCatalog(
            res.trains.map((t) => ({
              ...t,
              status: (res.journeyStatuses?.[t.id] as TrainItem['status']) || t.status || 'On Time',
            }))
          );
        }
      })
      .catch(() => {
        // Offline fallback cleanly keeps seeded TRAINS
      });
  }, []);

  const allCorridorStations = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];

    const addIfUnique = (raw: string) => {
      const cleaned = cleanStationLabel(raw);
      const key = cleaned.toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push(raw);
    };

    STATIONS.forEach(addIfUnique);
    trainsCatalog.forEach((train) => {
      addIfUnique(train.from);
      addIfUnique(train.to);
      train.stops.forEach((stop) => addIfUnique(stop.station));
    });

    return ['All Routes', ...list];
  }, [trainsCatalog]);

  const filteredTrains = useMemo(() => {
    if (selectedCity === 'All Routes') return trainsCatalog;
    return trainsCatalog.filter(
      (t) =>
        stationMatchesFilter(t.from, selectedCity) ||
        stationMatchesFilter(t.to, selectedCity) ||
        t.stops.some((s) => stationMatchesFilter(s.station, selectedCity))
    );
  }, [trainsCatalog, selectedCity]);

  const activeTrain: TrainItem = useMemo(() => {
    const found = filteredTrains.find((t) => t.id === selectedTrainId);
    return found ?? filteredTrains[0] ?? trainsCatalog[0] ?? TRAINS[0];
  }, [filteredTrains, selectedTrainId, trainsCatalog]);

  const totalStops = activeTrain.stops.length;
  const routeGeom = useMemo(() => buildCurvedRouteGeometry(activeTrain), [activeTrain]);

  const getInitialMotionForTrain = useCallback((train: TrainItem): TrackerMotionState => {
    const preset = INITIAL_STOP_MAP[train.id];
    const maxSeg = Math.max(0, train.stops.length - 2);
    return {
      segIdx: preset ? Math.min(maxSeg, preset.segIdx) : Math.min(maxSeg, 1),
      segFrac: preset ? preset.segFrac : 0.45,
      haltStopIdx: null,
      haltElapsedSec: 0,
      haltTotalSec: 0,
    };
  }, []);

  const motionRef = useRef<TrackerMotionState>(getInitialMotionForTrain(activeTrain));

  const computeSpeedKmh = useCallback((m: TrackerMotionState): number => {
    if (m.haltStopIdx !== null) return 0;
    if (m.segFrac < 0.22) {
      const accel = Math.sin((m.segFrac / 0.22) * (Math.PI / 2));
      return Math.round(14 + accel * 64);
    }
    if (m.segFrac <= 0.78) {
      const cruiseWave = Math.round(Math.sin(((m.segFrac - 0.22) / 0.56) * Math.PI) * 4);
      return 76 + cruiseWave;
    }
    const decel = (m.segFrac - 0.78) / 0.22;
    return Math.max(10, Math.round(78 * (1 - decel * 0.85)));
  }, []);

  const sampleCurrentPose = useCallback(
    (m: TrackerMotionState): SampledPose => {
      const isHalted = m.haltStopIdx !== null;
      const currentFrac = isHalted ? 1 : m.segFrac;
      const segStartIdx = Math.min(totalStops - 1, m.segIdx);
      const segEndIdx = Math.min(totalStops - 1, m.segIdx + 1);
      const segStartVert = routeGeom.stopVertexIndices[segStartIdx] ?? 0;
      const segEndVert = routeGeom.stopVertexIndices[segEndIdx] ?? routeGeom.vertices.length - 1;
      return samplePoseOnRoute(routeGeom, segStartVert, segEndVert, currentFrac);
    },
    [routeGeom, totalStops]
  );

  const [uiSnapshot, setUiSnapshot] = useState<TelemetrySnapshot>(() => {
    const initM = getInitialMotionForTrain(activeTrain);
    const pose = samplePoseOnRoute(
      routeGeom,
      routeGeom.stopVertexIndices[Math.min(totalStops - 1, initM.segIdx)] ?? 0,
      routeGeom.stopVertexIndices[Math.min(totalStops - 1, initM.segIdx + 1)] ??
        routeGeom.vertices.length - 1,
      initM.segFrac
    );
    return {
      ...initM,
      lat: pose.latLng.lat,
      lng: pose.latLng.lng,
      speedKmh: computeSpeedKmh(initM),
    };
  });

  const buildTrainPopupHtml = useCallback(
    (snap: TelemetrySnapshot) => {
      const halted = snap.haltStopIdx !== null;
      const nextIdx = halted
        ? Math.min(totalStops - 1, snap.haltStopIdx! + 1)
        : Math.min(totalStops - 1, snap.segIdx + 1);
      const nextStationRaw = activeTrain.stops[nextIdx]?.station ?? activeTrain.to;
      const cleanNext = nextStationRaw.replace(' (Kamalapur)', '').replace(' (Joydebpur)', '');
      const trainTitle = isBn ? activeTrain.nameBn : activeTrain.name;
      const nextLabel = localizeStation(cleanNext, language);

      const prevKm = getStationKmForTrain(activeTrain, Math.min(totalStops - 2, snap.segIdx));
      const nxtKm = getStationKmForTrain(activeTrain, Math.min(totalStops - 1, snap.segIdx + 1));
      const covered = halted ? getStationKmForTrain(activeTrain, snap.haltStopIdx!) : prevKm + snap.segFrac * (nxtKm - prevKm);
      const pct = Math.min(100, Math.max(0, Math.round((covered / Math.max(1, activeTrain.distanceKm)) * 100)));

      return `
        <div style="padding:11px 13px;background:#fff;color:#062A18;font-family:var(--font-sans);min-width:215px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
            <span style="font-size:12.5px;font-weight:800;color:#062A18;">${escapeHtml(trainTitle)}</span>
            <span style="font-size:11px;font-weight:700;color:#C81E51;font-variant-numeric:tabular-nums;">#${escapeHtml(activeTrain.number)}</span>
          </div>
          <div style="font-size:11px;color:#4A5D52;margin-bottom:8px;">
            ${escapeHtml(localizeStation(activeTrain.from, language))} &rarr; ${escapeHtml(localizeStation(activeTrain.to, language))}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding-top:7px;border-top:1px solid rgba(11,59,36,0.1);font-size:11px;font-variant-numeric:tabular-nums;">
            <div>
              <div style="font-size:9.5px;text-transform:uppercase;color:#6A7D72;font-weight:700;">${isBn ? 'গতি' : 'Speed'}</div>
              <div style="font-weight:800;color:#062A18;">${isBn ? `${toBnDigits(snap.speedKmh)} কি/ঘ` : `${snap.speedKmh} km/h`}</div>
            </div>
            <div>
              <div style="font-size:9.5px;text-transform:uppercase;color:#6A7D72;font-weight:700;">${isBn ? 'অগ্রগতি' : 'Progress'}</div>
              <div style="font-weight:800;color:#C81E51;">${isBn ? `${toBnDigits(pct)}%` : `${pct}%`}</div>
            </div>
          </div>
          <div style="margin-top:7px;padding-top:6px;border-top:1px solid rgba(11,59,36,0.08);font-size:11px;color:#062A18;">
            <strong>${halted ? (isBn ? 'অবস্থান:' : 'At Station:') : (isBn ? 'পরবর্তী:' : 'Approaching:')}</strong> ${escapeHtml(nextLabel)}
          </div>
        </div>
      `;
    },
    [activeTrain, isBn, language, totalStops]
  );

  // Sync Leaflet locomotive marker, rail-contact anchor, and completed red route line directly without React re-render
  const followTrainRef = useRef(followTrain);
  followTrainRef.current = followTrain;

  const pushPoseToLeaflet = useCallback(
    (pose: SampledPose, halted: boolean, allowPan: boolean) => {
      const map = leafletMapRef.current;
      if (!map) return;

      // Smooth shortest-angle circular interpolation across 360 degrees
      let visualDeg = pose.bearingDeg;
      if (smoothedBearingRef.current !== null) {
        const delta = ((pose.bearingDeg - smoothedBearingRef.current + 540) % 360) - 180;
        visualDeg = smoothedBearingRef.current + delta * 0.22;
      }
      smoothedBearingRef.current = visualDeg;

      const zoom = map.getZoom();
      const scaleTier = zoom <= 7 ? 0.78 : zoom <= 9 ? 0.9 : 1.04;
      const iconKey = `${scaleTier}:${halted ? '1' : '0'}`;
      const latLng = L.latLng(pose.latLng.lat, pose.latLng.lng);

      if (!wheelTrackDotRef.current) {
        wheelTrackDotRef.current = L.circleMarker(latLng, {
          radius: 3.5,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: '#C81E51',
          fillOpacity: 1,
          interactive: false,
        }).addTo(map);
      } else {
        wheelTrackDotRef.current.setLatLng(latLng);
      }

      if (!trainMarkerRef.current) {
        trainMarkerRef.current = L.marker(latLng, {
          icon: buildLiveBeaconIcon(scaleTier, halted, visualDeg),
          zIndexOffset: 1000,
          interactive: true,
        }).addTo(map);
        trainMarkerRef.current.bindPopup('', { offset: [0, -18], maxWidth: 260 });
        lastIconKeyRef.current = iconKey;
      } else {
        trainMarkerRef.current.setLatLng(latLng);
        if (lastIconKeyRef.current !== iconKey) {
          trainMarkerRef.current.setIcon(
            buildLiveBeaconIcon(scaleTier, halted, visualDeg)
          );
          lastIconKeyRef.current = iconKey;
        }
      }

      const markerEl = trainMarkerRef.current.getElement();
      if (markerEl) {
        const dirEl = markerEl.querySelector('.br-beacon-dir') as HTMLElement | null;
        if (dirEl) {
          dirEl.style.transform = `rotate(${visualDeg.toFixed(2)}deg)`;
        }
      }

      if (completedLineRef.current) {
        completedLineRef.current.setLatLngs(
          pose.traveledPath.map((p) => [p.lat, p.lng] as [number, number])
        );
      }

      // Smoothly pan the map in whichever direction the live beacon moves when auto-follow is active
      if (allowPan && followTrainRef.current && !userInteractingRef.current) {
        const centerPt = map.latLngToContainerPoint(map.getCenter());
        const beaconPt = map.latLngToContainerPoint(latLng);
        const pixelDist = centerPt.distanceTo(beaconPt);
        const now = performance.now();
        if (pixelDist >= 12 && now - lastPanTimeRef.current > 700) {
          lastPanTimeRef.current = now;
          map.panTo(latLng, { animate: true, duration: 0.6, easeLinearity: 0.28 });
        }
      }
    },
    []
  );

  // Always keep latest pose samplers accessible in static map event listeners
  const samplePoseRef = useRef(sampleCurrentPose);
  samplePoseRef.current = sampleCurrentPose;
  const pushPoseRef = useRef(pushPoseToLeaflet);
  pushPoseRef.current = pushPoseToLeaflet;

  // Initialize pure Leaflet map ONCE centered on Bangladesh [23.685, 90.3563], zoom 7
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || leafletMapRef.current) return;

    const map = L.map(container, {
      center: BANGLADESH_CENTER,
      zoom: DEFAULT_OVERVIEW_ZOOM,
      minZoom: 6,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: false,
    });

    map.attributionControl.setPrefix('Leaflet');

    map.on('dragstart', () => {
      userInteractingRef.current = true;
      setFollowTrain(false);
    });
    map.on('dragend', () => {
      userInteractingRef.current = false;
    });
    map.on('zoomstart', () => {
      userInteractingRef.current = true;
    });
    map.on('zoomend', () => {
      userInteractingRef.current = false;
      setMapZoom(map.getZoom());
      const m = motionRef.current;
      const pose = samplePoseRef.current(m);
      pushPoseRef.current(pose, m.haltStopIdx !== null, false);
    });

    leafletMapRef.current = map;
    networkStationLayerRef.current = L.layerGroup().addTo(map);
    stationLayerRef.current = L.layerGroup().addTo(map);
    setMapReady(true);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(container);

    const initTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 150);

    return () => {
      window.clearTimeout(initTimer);
      resizeObserver.disconnect();
      setMapReady(false);
      hasInitializedRouteRef.current = false;
      if (wheelTrackDotRef.current) {
        wheelTrackDotRef.current.remove();
        wheelTrackDotRef.current = null;
      }
      if (trainMarkerRef.current) {
        trainMarkerRef.current.remove();
        trainMarkerRef.current = null;
      }
      map.remove();
      leafletMapRef.current = null;
      tileLayerRef.current = null;
      labelOverlayRef.current = null;
      routeBedRef.current = null;
      routeRailsRef.current = null;
      routeSleepersRef.current = null;
      completedLineRef.current = null;
      networkStationLayerRef.current = null;
      stationLayerRef.current = null;
      stationMarkersRef.current = [];
    };
  }, []);

  // Free Esri World Street Map + OpenStreetMap / CartoDB auto-fallback + Esri World Imagery Satellite
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!mapReady || !map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelOverlayRef.current) {
      map.removeLayer(labelOverlayRef.current);
      labelOverlayRef.current = null;
    }

    tileErrorCountRef.current = 0;

    if (mapStyle === 'satellite') {
      tileLayerRef.current = L.tileLayer(ESRI_SATELLITE_URL, {
        maxZoom: 18,
        maxNativeZoom: 18,
        attribution: ESRI_SATELLITE_ATTRIBUTION,
        keepBuffer: 6,
        updateWhenIdle: false,
        updateWhenZooming: true,
      }).addTo(map);

      labelOverlayRef.current = L.tileLayer(ESRI_BOUNDARIES_OVERLAY_URL, {
        maxZoom: 18,
        maxNativeZoom: 18,
        opacity: 0.95,
        keepBuffer: 4,
        updateWhenIdle: false,
      }).addTo(map);
    } else {
      // Bilingual Google-Maps-like OpenStreetMap Bangladesh view first, auto-falling back cleanly to CartoDB Voyager / Esri Street
      const providers = [
        { url: OSM_STANDARD_URL, attr: OSM_STANDARD_ATTRIBUTION, subdomains: undefined },
        { url: CARTO_VOYAGER_FALLBACK_URL, attr: CARTO_VOYAGER_ATTRIBUTION, subdomains: 'abcd' },
        { url: ESRI_STREET_URL, attr: ESRI_STREET_ATTRIBUTION, subdomains: undefined },
      ];
      const activeProvider = providers[streetProviderIndex] ?? providers[0];

      const layer = L.tileLayer(activeProvider.url, {
        maxZoom: 18,
        maxNativeZoom: 18,
        attribution: activeProvider.attr,
        keepBuffer: 6,
        updateWhenIdle: false,
        updateWhenZooming: true,
        ...(activeProvider.subdomains ? { subdomains: activeProvider.subdomains } : {}),
      });

      layer.on('tileerror', () => {
        tileErrorCountRef.current += 1;
        if (tileErrorCountRef.current >= 2 && streetProviderIndex < 2) {
          setStreetProviderIndex((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : prev));
        }
      });

      tileLayerRef.current = layer.addTo(map);
    }

    map.invalidateSize({ animate: false });
  }, [mapReady, mapStyle, streetProviderIndex]);

  // Toggle active route & full-network station pins from the bottom Transit switch pill
  useEffect(() => {
    const map = leafletMapRef.current;
    const stationLayer = stationLayerRef.current;
    const networkLayer = networkStationLayerRef.current;
    if (!map || !stationLayer) return;

    if (showTransitStations) {
      if (networkLayer && !map.hasLayer(networkLayer)) networkLayer.addTo(map);
      if (!map.hasLayer(stationLayer)) stationLayer.addTo(map);
    } else {
      if (networkLayer && map.hasLayer(networkLayer)) map.removeLayer(networkLayer);
      if (map.hasLayer(stationLayer)) map.removeLayer(stationLayer);
    }
  }, [showTransitStations]);

  // Reset motion and draw exact unsimplified railway corridor (smoothFactor: 0) when switching trains
  useEffect(() => {
    const map = leafletMapRef.current;
    const stationLayer = stationLayerRef.current;
    const networkLayer = networkStationLayerRef.current;
    if (!map || !stationLayer) return;

    const initM = getInitialMotionForTrain(activeTrain);
    motionRef.current = initM;
    smoothedBearingRef.current = null;

    if (routeBedRef.current) map.removeLayer(routeBedRef.current);
    if (routeRailsRef.current) map.removeLayer(routeRailsRef.current);
    if (routeSleepersRef.current) map.removeLayer(routeSleepersRef.current);
    if (completedLineRef.current) map.removeLayer(completedLineRef.current);
    stationLayer.clearLayers();
    networkLayer?.clearLayers();
    stationMarkersRef.current = [];

    const latlngs = routeGeom.vertices.map((p) => [p.lat, p.lng] as [number, number]);

    // smoothFactor: 0 guarantees Leaflet NEVER simplifies curve geometry away from train path!
    routeBedRef.current = L.polyline(latlngs, {
      color: '#0B2418',
      weight: 9.5,
      opacity: 0.72,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0,
    }).addTo(map);

    routeRailsRef.current = L.polyline(latlngs, {
      color: '#F8FAFC',
      weight: 5.5,
      opacity: 0.96,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0,
    }).addTo(map);

    routeSleepersRef.current = L.polyline(latlngs, {
      color: '#1E293B',
      weight: 8,
      opacity: 0.78,
      dashArray: '3 7',
      lineCap: 'butt',
      smoothFactor: 0,
    }).addTo(map);

    completedLineRef.current = L.polyline([latlngs[0]], {
      color: '#C81E51',
      weight: 4.5,
      opacity: 0.98,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0,
    }).addTo(map);

    const corridorLabel = getHeaderCorridorLabel(activeTrain, language);

    activeTrain.stops.forEach((stop, idx) => {
      const vIdx = routeGeom.stopVertexIndices[idx] ?? 0;
      const pt = routeGeom.vertices[vIdx] ?? routeGeom.vertices[0];
      const cleanName = stop.station.replace(' (Kamalapur)', '').replace(' (Joydebpur)', '');
      const label = localizeStation(cleanName, language);
      const isTerminal = idx === 0 || idx === activeTrain.stops.length - 1;
      const meta = STATION_META[cleanName];
      const kmDist = getStationKmForTrain(activeTrain, idx);

      const stationDot = L.circleMarker([pt.lat, pt.lng], {
        radius: isTerminal ? 8 : 5.5,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: isTerminal ? '#C81E51' : '#062A18',
        fillOpacity: 1,
      });

      stationDot.bindTooltip(label, {
        permanent: true,
        direction: idx % 2 === 0 ? 'right' : 'left',
        offset: [idx % 2 === 0 ? 11 : -11, 0],
        className: `br-station-map-label ${
          isTerminal ? 'br-station-label-terminal' : 'br-station-label-mid'
        }`,
      });

      const stopRole =
        idx === 0
          ? isBn
            ? 'যাত্রা শুরু স্টেশন'
            : 'Origin Station'
          : idx === activeTrain.stops.length - 1
          ? isBn
            ? 'গন্তব্য টার্মিনাস'
            : 'Final Terminus'
          : isBn
          ? `স্টপেজ #${toBnDigits(idx + 1)}`
          : `Stop #${idx + 1}`;

      const popupHtml = `
        <div style="padding:11px 13px;background:#fff;color:#062A18;font-family:var(--font-sans);min-width:210px;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#C81E51;margin-bottom:3px;">
            ${escapeHtml(stopRole)} · ${escapeHtml(isBn ? meta?.corridorTagBn ?? corridorLabel : meta?.corridorTag ?? corridorLabel)}
          </div>
          <div style="font-size:14px;font-weight:800;color:#062A18;margin-bottom:6px;">
            ${escapeHtml(label)}${!isBn && meta ? ` <span style="font-weight:600;color:#4A5D52;font-size:12px;">(${escapeHtml(meta.bn)})</span>` : ''}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding-top:6px;border-top:1px solid rgba(11,59,36,0.1);font-size:11px;font-variant-numeric:tabular-nums;">
            <div>
              <span style="color:#6A7D72;display:block;font-size:9.5px;font-weight:700;">${isBn ? 'আগমন / প্রস্থান' : 'Arrival / Dep.'}</span>
              <strong style="color:#062A18;">${escapeHtml(stop.arrival)} · ${escapeHtml(stop.departure)}</strong>
            </div>
            <div>
              <span style="color:#6A7D72;display:block;font-size:9.5px;font-weight:700;">${isBn ? 'বিরতি ও দূরত্ব' : 'Halt & Distance'}</span>
              <strong style="color:#062A18;">${escapeHtml(stop.halt)} · ${isBn ? `${toBnDigits(kmDist)} কিমি` : `${kmDist} km`}</strong>
            </div>
          </div>
        </div>
      `;

      stationDot.bindPopup(popupHtml, { maxWidth: 260 });
      stationDot.on('click', () => {
        setInspectedStopIdx(idx);
      });

      stationDot.addTo(stationLayer);
      stationMarkersRef.current.push(stationDot);
    });

    // Plot all remaining stations across every Bangladesh Railway corridor so all corridors are represented on map
    if (networkLayer) {
      const activeStopKeys = new Set(
        activeTrain.stops.map((s) => cleanStationLabel(s.station).toLowerCase())
      );
      const plottedNetworkKeys = new Set<string>();

      Object.entries(STATION_COORDINATES).forEach(([rawName, coords]) => {
        const cleanName = cleanStationLabel(rawName);
        const key = cleanName.toLowerCase();
        if (activeStopKeys.has(key) || plottedNetworkKeys.has(key)) return;
        plottedNetworkKeys.add(key);

        const label = localizeStation(cleanName, language);
        const meta = STATION_META[cleanName];
        const servingTrains = trainsCatalog.filter(
          (t) =>
            stationMatchesFilter(t.from, rawName) ||
            stationMatchesFilter(t.to, rawName) ||
            t.stops.some((st) => stationMatchesFilter(st.station, rawName))
        );

        const netMarker = L.circleMarker([coords.lat, coords.lng], {
          radius: 4,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: '#0F766E',
          fillOpacity: 0.88,
        });

        netMarker.bindTooltip(label, {
          direction: 'top',
          offset: [0, -6],
          className: 'br-station-map-label br-station-label-mid',
        });

        const servingSummary =
          servingTrains.length > 0
            ? servingTrains
                .slice(0, 4)
                .map((t) => `#${t.number} ${isBn ? t.nameBn : t.name}`)
                .join(' · ')
            : isBn
            ? 'আঞ্চলিক সংযোগ স্টেশন'
            : 'Regional Corridor Station';

        netMarker.bindPopup(
          `<div style="padding:10px 12px;background:#fff;color:#062A18;font-family:var(--font-sans);min-width:195px;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#0F766E;margin-bottom:3px;">
              ${isBn ? 'বাংলাদেশ রেলওয়ে নেটওয়ার্ক স্টেশন' : 'Bangladesh Railway Corridor Station'}
            </div>
            <div style="font-size:13.5px;font-weight:800;color:#062A18;margin-bottom:5px;">
              ${escapeHtml(label)}${!isBn && meta ? ` <span style="font-weight:600;color:#4A5D52;font-size:11.5px;">(${escapeHtml(meta.bn)})</span>` : ''}
            </div>
            <div style="font-size:11px;color:#4A5D52;line-height:1.4;border-top:1px solid rgba(11,59,36,0.1);padding-top:5px;">
              <strong style="color:#062A18;">${isBn ? 'চলাচলকারী ট্রেন:' : 'Trains:'}</strong> ${escapeHtml(servingSummary)}
            </div>
          </div>`,
          { maxWidth: 250 }
        );

        netMarker.addTo(networkLayer);
      });
    }

    const pose = samplePoseOnRoute(
      routeGeom,
      routeGeom.stopVertexIndices[Math.min(totalStops - 1, initM.segIdx)] ?? 0,
      routeGeom.stopVertexIndices[Math.min(totalStops - 1, initM.segIdx + 1)] ??
        routeGeom.vertices.length - 1,
      initM.segFrac
    );
    pushPoseToLeaflet(pose, false, false);

    setUiSnapshot({
      ...initM,
      lat: pose.latLng.lat,
      lng: pose.latLng.lng,
      speedKmh: computeSpeedKmh(initM),
    });

    setInspectedStopIdx(activeTrain.id === 'sonar-bangla' ? 2 : null);

    // Keep initial overview centered on Bangladesh [23.685, 90.3563] zoom 7; on train switches smoothly pan to active beacon
    if (!hasInitializedRouteRef.current) {
      hasInitializedRouteRef.current = true;
    } else if (followTrainRef.current) {
      map.panTo([pose.latLng.lat, pose.latLng.lng], {
        animate: true,
        duration: 0.6,
      });
    }
  }, [
    activeTrain,
    computeSpeedKmh,
    getInitialMotionForTrain,
    isBn,
    language,
    pushPoseToLeaflet,
    routeGeom,
    totalStops,
    trainsCatalog,
  ]);

  // Smooth 60fps animation loop updating Leaflet primitives directly without React re-render thrashing
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiSync = 0;
    const maxSeg = Math.max(0, activeTrain.stops.length - 2);

    const tick = (now: number) => {
      const dtSec = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      let stateChangedSignificantly = false;
      const prev = motionRef.current;

      if (prev.haltStopIdx !== null) {
        const nextElapsed = prev.haltElapsedSec + dtSec;
        if (nextElapsed < prev.haltTotalSec) {
          motionRef.current = { ...prev, haltElapsedSec: nextElapsed };
        } else {
          const nextSeg = prev.haltStopIdx;
          motionRef.current =
            nextSeg > maxSeg
              ? { segIdx: 0, segFrac: 0.01, haltStopIdx: null, haltElapsedSec: 0, haltTotalSec: 0 }
              : { segIdx: nextSeg, segFrac: 0.01, haltStopIdx: null, haltElapsedSec: 0, haltTotalSec: 0 };
          stateChangedSignificantly = true;
        }
      } else {
        // Smooth realistic acceleration & braking curve near stations
        const approachFactor =
          prev.segFrac > 0.85 ? 0.62 : prev.segFrac < 0.14 ? 0.68 : 1.0;
        const nextFrac = prev.segFrac + dtSec * 0.048 * approachFactor;

        if (nextFrac < 1) {
          motionRef.current = { ...prev, segFrac: nextFrac };
        } else {
          const arrivedStopIdx = prev.segIdx + 1;
          const liveWaitSec =
            arrivedStopIdx >= activeTrain.stops.length - 1
              ? 5
              : Math.max(4, Math.min(8, parseHaltMinutes(activeTrain.stops[arrivedStopIdx].halt) * 1.4));
          motionRef.current = {
            segIdx: arrivedStopIdx >= activeTrain.stops.length - 1 ? maxSeg : prev.segIdx,
            segFrac: 1,
            haltStopIdx: arrivedStopIdx,
            haltElapsedSec: 0,
            haltTotalSec: liveWaitSec,
          };
          stateChangedSignificantly = true;
        }
      }

      const cur = motionRef.current;
      const halted = cur.haltStopIdx !== null;
      const pose = sampleCurrentPose(cur);

      pushPoseToLeaflet(pose, halted, true);

      if (stateChangedSignificantly || now - lastUiSync > 160) {
        lastUiSync = now;
        const snap: TelemetrySnapshot = {
          ...cur,
          lat: pose.latLng.lat,
          lng: pose.latLng.lng,
          speedKmh: computeSpeedKmh(cur),
        };
        setUiSnapshot(snap);

        if (trainMarkerRef.current?.getPopup()?.isOpen()) {
          trainMarkerRef.current.setPopupContent(buildTrainPopupHtml(snap));
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeTrain,
    buildTrainPopupHtml,
    computeSpeedKmh,
    pushPoseToLeaflet,
    sampleCurrentPose,
  ]);

  const isHalted = uiSnapshot.haltStopIdx !== null;
  const prevStopKm = getStationKmForTrain(activeTrain, Math.min(totalStops - 2, uiSnapshot.segIdx));
  const nextStopKm = getStationKmForTrain(activeTrain, Math.min(totalStops - 1, uiSnapshot.segIdx + 1));
  const exactCoveredKm = isHalted
    ? getStationKmForTrain(activeTrain, uiSnapshot.haltStopIdx!)
    : prevStopKm + uiSnapshot.segFrac * (nextStopKm - prevStopKm);
  const coveredKm = Math.round(exactCoveredKm);
  const remainingKm = Math.max(0, activeTrain.distanceKm - coveredKm);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((exactCoveredKm / Math.max(1, activeTrain.distanceKm)) * 100))
  );

  const currentStationIdx = isHalted ? uiSnapshot.haltStopIdx! : uiSnapshot.segIdx;
  const nextStopIdx = isHalted
    ? Math.min(totalStops - 1, uiSnapshot.haltStopIdx! + 1)
    : Math.min(totalStops - 1, uiSnapshot.segIdx + 1);

  const lastStop = activeTrain.stops[Math.min(totalStops - 1, currentStationIdx)];
  const nextStop = activeTrain.stops[nextStopIdx];
  const cleanNextName = nextStop.station.replace(' (Kamalapur)', '').replace(' (Joydebpur)', '');
  const cleanLastName = lastStop.station.replace(' (Kamalapur)', '').replace(' (Joydebpur)', '');

  const haltedStop = isHalted ? activeTrain.stops[uiSnapshot.haltStopIdx!] : null;
  const haltedCleanName = haltedStop
    ? haltedStop.station.replace(' (Kamalapur)', '').replace(' (Joydebpur)', '')
    : '';
  const haltSecDone = Math.floor(uiSnapshot.haltElapsedSec);
  const haltSecTotal = Math.ceil(uiSnapshot.haltTotalSec);
  const haltWaitClock = isBn
    ? `${toBnDigits(haltSecDone)}সে / ${toBnDigits(haltSecTotal)}সে`
    : `${haltSecDone}s / ${haltSecTotal}s`;

  const rawKmToNext = isHalted ? 0 : Math.max(0.4, nextStopKm - exactCoveredKm);
  const kmToNext =
    rawKmToNext < 10 ? Number(rawKmToNext.toFixed(1)) : Math.round(rawKmToNext);
  const etaMins = isHalted
    ? Math.max(1, Math.ceil(uiSnapshot.haltTotalSec - uiSnapshot.haltElapsedSec))
    : Math.max(1, Math.round((rawKmToNext / Math.max(46, uiSnapshot.speedKmh)) * 60));

  const detailIdx = isHalted
    ? uiSnapshot.haltStopIdx!
    : inspectedStopIdx !== null && inspectedStopIdx < totalStops
    ? inspectedStopIdx
    : nextStopIdx;
  const detailStop = activeTrain.stops[detailIdx];
  const cleanDetailName = detailStop.station
    .replace(' (Kamalapur)', '')
    .replace(' (Joydebpur)', '');
  const detailMeta = STATION_META[cleanDetailName];
  const detailKm = getStationKmForTrain(activeTrain, detailIdx);
  const corridorLabel = getHeaderCorridorLabel(activeTrain, language);

  const ringRadius = 17;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringRatio = isHalted
    ? Math.min(1, uiSnapshot.haltElapsedSec / Math.max(1, uiSnapshot.haltTotalSec))
    : Math.min(1, Math.max(0.12, 1 - etaMins / 100));
  const ringOffset = ringCircumference * (1 - ringRatio);

  const handleZoomIn = () => leafletMapRef.current?.zoomIn();
  const handleZoomOut = () => leafletMapRef.current?.zoomOut();

  const handleBangladeshOverview = () => {
    setFollowTrain(false);
    leafletMapRef.current?.setView(BANGLADESH_CENTER, DEFAULT_OVERVIEW_ZOOM, { animate: true });
  };

  const handleRecenterTrain = () => {
    const nextFollow = !followTrain;
    setFollowTrain(nextFollow);
    if (nextFollow) {
      const map = leafletMapRef.current;
      if (map) {
        map.setView([uiSnapshot.lat, uiSnapshot.lng], Math.max(10, map.getZoom()), {
          animate: true,
        });
      }
    }
  };

  const handleFitFullRoute = () => {
    if (routeGeom.vertices.length === 0) return;
    setFollowTrain(false);
    const map = leafletMapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds(
      routeGeom.vertices.map((p) => [p.lat, p.lng] as [number, number])
    );
    map.fitBounds(bounds.pad(0.14), { animate: true });
  };

  const handleSelectStationChip = (idx: number) => {
    setInspectedStopIdx(idx);
    setFollowTrain(false);
    const vIdx = routeGeom.stopVertexIndices[idx] ?? 0;
    const pt = routeGeom.vertices[vIdx];
    const map = leafletMapRef.current;
    if (pt && map) {
      map.setView([pt.lat, pt.lng], Math.max(10, map.getZoom()), { animate: true });
      stationMarkersRef.current[idx]?.openPopup();
    }
  };

  return (
    <section
      id="live-tracker"
      className="w-full overflow-x-clip py-12 sm:py-20 bg-[#F4F1E6] border-y border-[#0B3B24]/10"
    >
      <div className="w-full max-w-[1880px] mx-auto px-3.5 sm:px-6 lg:px-8">
        {/* Top Section Heading + Interactive Corridor/Train Selectors */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 sm:gap-6 mb-6 sm:mb-7 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4A5D52] mb-2">
              <Radio className="w-3.5 h-3.5 text-[#C8462E] shrink-0" />
              <span className="truncate">
                {isBn ? 'লাইভ ইন্টার‍্যাক্টিভ রেল রাডার' : 'LIVE BANGLADESH RAIL RADAR · INTERACTIVE MAP'}
              </span>
              <span className="w-8 h-[1.5px] bg-[#C8462E] shrink-0" />
            </div>
            <h2 className="font-serif text-[26px] sm:text-[42px] font-bold text-[#062A18] leading-tight">
              {isBn
                ? 'এই মুহূর্তে আপনার ট্রেন কোথায় আছে?'
                : 'Where Is Your Train Right Now?'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full xl:w-auto min-w-0">
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              aria-label="Filter trains by corridor station"
              className="w-full sm:w-auto sm:max-w-[230px] min-w-0 max-w-full truncate px-3.5 py-2.5 rounded-xl bg-white border border-[#0B3B24]/15 text-xs font-semibold text-[#062A18] focus:outline-none focus:border-[#062A18] cursor-pointer"
            >
              {allCorridorStations.map((city) => {
                const clean = cleanStationLabel(city);
                return (
                  <option key={city} value={city}>
                    {city === 'All Routes'
                      ? isBn
                        ? `সকল করিডর (${toBnDigits(trainsCatalog.length)} ট্রেন · ${toBnDigits(allCorridorStations.length - 1)} স্টেশন)`
                        : `All Corridors (${trainsCatalog.length} Trains · ${allCorridorStations.length - 1} Stations)`
                      : isBn
                      ? `ভায়া ${localizeStation(clean, language)}`
                      : `Via ${city}`}
                  </option>
                );
              })}
            </select>

            <select
              value={activeTrain.id}
              onChange={(e) => setSelectedTrainId(e.target.value)}
              aria-label="Select active train to track"
              className="w-full sm:w-auto sm:max-w-[300px] min-w-0 max-w-full px-3.5 py-2.5 rounded-xl bg-[#062A18] text-white border border-[#062A18] text-xs font-semibold focus:outline-none cursor-pointer truncate"
            >
              {filteredTrains.map((train) => (
                <option key={train.id} value={train.id}>
                  #{train.number} {isBn ? train.nameBn : train.name} (
                  {localizeStation(train.from, language)} → {localizeStation(train.to, language)})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onBookTrain(activeTrain.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C8462E] hover:bg-[#B23B25] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>{isBn ? 'আসন বুক করুন' : 'Reserve Seat'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onViewAllTrains}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/18 bg-white text-xs font-semibold text-[#062A18] hover:border-[#0B3B24] cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>{isBn ? 'সকল সময়সূচী' : 'All Schedules'}</span>
            </button>
          </div>
        </div>

        {/* LIVE LEAFLET RAIL RADAR CARD */}
        <div className="bg-white rounded-2xl border border-[#0B3B24]/12 shadow-[0_22px_58px_rgba(6,42,24,0.12)] overflow-hidden min-w-0 w-full">
          {/* 1. Deep Forest Emerald Header Bar */}
          <div className="px-4 sm:px-8 py-4.5 bg-[#0A2216] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
            <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
              <span
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-[11px] font-bold tracking-widest shrink-0 ${
                  isHalted
                    ? 'bg-[#C8462E]/25 border-[#F6D147]/45 text-[#F6D147]'
                    : 'bg-white/8 border-white/15 text-white/95'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isHalted
                      ? 'bg-[#F6D147] animate-ping'
                      : 'bg-emerald-400 animate-pulse'
                  }`}
                />
                {isHalted
                  ? isBn
                    ? 'স্টেশনে থেমে আছে'
                    : 'AT STATION'
                  : isBn
                  ? 'লাইভ'
                  : 'LIVE'}
              </span>

              <div>
                <h3 className="text-lg sm:text-[21px] font-bold leading-snug text-white">
                  {isBn ? activeTrain.nameBn : activeTrain.name}{' '}
                  <span className="text-sm font-bold text-[#E4C28E] tabular-nums ml-1.5">
                    #{activeTrain.number}
                  </span>
                </h3>
                <p className="text-xs text-white/75 mt-0.5 tabular-nums">
                  {localizeStation(activeTrain.from, language)} →{' '}
                  {localizeStation(activeTrain.to, language)} ·{' '}
                  <span className="text-white font-semibold">
                    {isBn ? `${toBnDigits(progressPct)}% সম্পন্ন` : `${progressPct}% complete`}
                  </span>{' '}
                  ·{' '}
                  <span className="text-[#E4C28E] font-medium">
                    {isBn
                      ? `${toBnDigits(coveredKm)} / ${toBnDigits(activeTrain.distanceKm)} কিমি`
                      : `${coveredKm} / ${activeTrain.distanceKm} km`}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
              <div className="sm:text-right">
                <span className="block text-sm font-bold text-white">
                  {isHalted
                    ? isBn
                      ? `বিরতি: ${localizeStation(haltedCleanName, language)} (${haltWaitClock})`
                      : `Waiting at ${haltedCleanName} · ${haltWaitClock}`
                    : isBn
                    ? `আসছে: ${localizeStation(cleanNextName, language)}`
                    : `Approaching ${cleanNextName}`}
                </span>
                <span className="block text-[11.5px] text-white/70 mt-0.5">
                  {corridorLabel}
                  {activeTrain.status && activeTrain.status !== 'On Time'
                    ? ` · ${activeTrain.status}`
                    : ''}
                </span>
              </div>

              <div
                className="relative w-11 h-11 flex items-center justify-center shrink-0"
                title={
                  isHalted
                    ? `Station wait ${haltWaitClock}`
                    : `Estimated ${etaMins} minutes to ${cleanNextName}`
                }
              >
                <svg className="w-11 h-11 -rotate-90" viewBox="0 0 42 42">
                  <circle
                    cx="21"
                    cy="21"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="2.6"
                  />
                  <circle
                    cx="21"
                    cy="21"
                    r={ringRadius}
                    fill="none"
                    stroke={isHalted ? '#F6D147' : '#E4C28E'}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="absolute text-[10.5px] font-bold text-white tabular-nums">
                  {isHalted
                    ? `${
                        isBn
                          ? toBnDigits(
                              Math.max(1, Math.ceil(uiSnapshot.haltTotalSec - uiSnapshot.haltElapsedSec))
                            )
                          : Math.max(1, Math.ceil(uiSnapshot.haltTotalSec - uiSnapshot.haltElapsedSec))
                      }s`
                    : `${isBn ? toBnDigits(etaMins) : etaMins}m`}
                </span>
              </div>
            </div>
          </div>

          {/* 2. INTERACTIVE REAL LEAFLET MAP STAGE (Bilingual Street Map & Satellite Layers) */}
          <div
            className={`relative overflow-hidden border-b border-[#0B3B24]/12 ${
              mapStyle === 'satellite' ? 'bg-[#10281D]' : 'bg-[#EDF1F4]'
            }`}
          >
            <div className="relative w-full h-[380px] sm:h-[500px] lg:h-[530px] overflow-hidden">
              <div
                ref={mapContainerRef}
                className={`w-full h-full z-0 ${mapZoom < 9 ? 'br-map-zoomed-out' : ''} ${
                  mapStyle === 'satellite' ? 'br-sat-theme' : ''
                }`}
              />

              {/* Top Non-Overlapping Map HUD: Telemetry + Quick Framing Shortcuts */}
              <div className="pointer-events-none absolute top-3 inset-x-3 z-[800] flex flex-wrap items-start justify-between gap-2">
                <div className="pointer-events-auto inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/95 backdrop-blur-sm text-[#062A18] text-[10.5px] sm:text-[11px] font-bold shadow-md border border-[#0B3B24]/15 tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-[#C81E51] animate-pulse" />
                  <span>
                    {isBn
                      ? `${toBnDigits(uiSnapshot.speedKmh)} কি/ঘ`
                      : `${uiSnapshot.speedKmh} km/h`}
                  </span>
                  <span className="hidden sm:inline text-[#0B3B24]/30">|</span>
                  <span className="hidden sm:inline">
                    {uiSnapshot.lat.toFixed(4)}°N, {uiSnapshot.lng.toFixed(4)}°E
                  </span>
                  <span className="text-[#0B3B24]/30">|</span>
                  <span>{isBn ? `জুম ${toBnDigits(mapZoom)}x` : `Zoom ${mapZoom}x`}</span>
                </div>

                <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={handleBangladeshOverview}
                    aria-label="Reset map view to Bangladesh overview"
                    title={isBn ? 'পুরো বাংলাদেশ দেখুন' : 'Center map on Bangladesh'}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/95 hover:bg-[#F4F1E6] text-[#062A18] border border-[#0B3B24]/15 shadow-md text-[10.5px] sm:text-[11px] font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isBn ? 'বাংলাদেশ' : 'Bangladesh'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFitFullRoute}
                    aria-label="Show complete railway route"
                    title={isBn ? 'সম্পূর্ণ রুট দেখুন' : 'Fit full corridor route'}
                    className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#062A18] hover:bg-[#0B3B24] text-white border border-[#062A18] shadow-md text-[10.5px] sm:text-[11px] font-bold cursor-pointer"
                  >
                    {isBn ? 'সম্পূর্ণ রুট' : 'Full Route'}
                  </button>
                </div>
              </div>

              {/* Bottom-Left Street / Satellite Layers Toggle Card */}
              <div className="absolute bottom-3 left-3 z-[800] flex items-end gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setMapStyle((prev) => (prev === 'roadmap' ? 'satellite' : 'roadmap'))
                  }
                  title={
                    mapStyle === 'roadmap'
                      ? isBn
                        ? 'স্যাটেলাইট ভিউ চালু করুন'
                        : 'Switch to Satellite Imagery'
                      : isBn
                      ? 'রাস্তার মানচিত্র চালু করুন'
                      : 'Switch to Street Map'
                  }
                  aria-label="Toggle satellite and street map layers"
                  className="group relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 border-white shadow-[0_6px_18px_rgba(0,0,0,0.32)] overflow-hidden cursor-pointer bg-[#143525] transition-transform hover:scale-105"
                >
                  <div
                    className="w-full h-full"
                    style={
                      mapStyle === 'roadmap'
                        ? {
                            background:
                              'radial-gradient(circle at 30% 35%, #376E51 0%, #1B4332 50%, #0D261B 100%)',
                          }
                        : {
                            background:
                              'linear-gradient(135deg, #F1F4F7 0%, #D9E8F6 45%, #E7F0E4 100%)',
                          }
                    }
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent py-1 px-1 flex items-center justify-center gap-1 text-[9px] sm:text-[9.5px] font-bold text-white">
                    <Layers className="w-2.5 h-2.5" />
                    <span>
                      {mapStyle === 'roadmap'
                        ? isBn
                          ? 'লেয়ার'
                          : 'Layers'
                        : isBn
                        ? 'ম্যাপ'
                        : 'Street'}
                    </span>
                  </div>
                </button>
              </div>

              {/* Bottom-Center Google-Maps Style Transit Station Info & Toggle Card */}
              <div className="pointer-events-none flex absolute bottom-3 left-1/2 -translate-x-1/2 z-[800]">
                <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-4 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-white/95 backdrop-blur-sm border border-[#0B3B24]/15 shadow-[0_6px_22px_rgba(6,42,24,0.16)]">
                  <div>
                    <p className="text-[11px] sm:text-[12px] font-bold text-[#062A18] leading-tight">
                      {isBn ? 'ট্রানজিট' : 'Transit'}
                    </p>
                    <p className="hidden sm:block text-[10.5px] text-[#4A5D52] leading-tight mt-0.5">
                      {isBn
                        ? 'তথ্যের জন্য স্টেশনে ক্লিক করুন'
                        : 'Click on stations for more information'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showTransitStations}
                    aria-label="Toggle railway station pins on map"
                    onClick={() => setShowTransitStations((v) => !v)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      showTransitStations ? 'bg-[#0F766E]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        showTransitStations ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Bottom-Right Follow Train & +/- Zoom Stack */}
              <div className="absolute bottom-8 right-3.5 z-[800] flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleRecenterTrain}
                  aria-label="Follow train on map"
                  title={
                    followTrain
                      ? isBn
                        ? 'ট্রেন অনুসরণ বন্ধ করুন'
                        : 'Stop following train'
                      : isBn
                      ? 'ট্রেন অনুসরণ করুন'
                      : 'Focus & follow train'
                  }
                  className={`w-9 h-9 rounded-lg shadow-md border flex items-center justify-center transition-colors cursor-pointer ${
                    followTrain
                      ? 'bg-[#C81E51] text-white border-[#C81E51]'
                      : 'bg-white/95 text-[#062A18] border-[#0B3B24]/15 hover:bg-[#F4F1E6]'
                  }`}
                >
                  <Crosshair className="w-4 h-4" />
                </button>

                <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-md border border-[#0B3B24]/15 overflow-hidden flex flex-col">
                  <button
                    type="button"
                    onClick={handleZoomIn}
                    aria-label="Zoom in map"
                    title={isBn ? 'জুম ইন' : 'Zoom in'}
                    className="w-9 h-9 flex items-center justify-center text-[#062A18] hover:bg-[#F4F1E6] transition-colors border-b border-[#0B3B24]/10 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomOut}
                    aria-label="Zoom out map"
                    title={isBn ? 'জুম আউট' : 'Zoom out'}
                    className="w-9 h-9 flex items-center justify-center text-[#062A18] hover:bg-[#F4F1E6] transition-colors cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Clickable Station Route Chips */}
            <div className="w-full min-w-0 max-w-full bg-white px-4 sm:px-8 py-3.5 border-t border-[#0B3B24]/10 flex items-center gap-2 overflow-x-auto">
              {activeTrain.stops.map((stop, idx) => {
                const shortName = stop.station
                  .replace(' (Kamalapur)', '')
                  .replace(' (Joydebpur)', '');
                const isHereHalted = isHalted && uiSnapshot.haltStopIdx === idx;
                const isNext = !isHalted && idx === nextStopIdx;
                const isSelected = idx === detailIdx;
                const passed = idx <= currentStationIdx;

                return (
                  <button
                    key={stop.station}
                    type="button"
                    onClick={() => handleSelectStationChip(idx)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                      isHereHalted
                        ? 'bg-[#C81E51] text-white border-[#C81E51]'
                        : isSelected
                        ? 'bg-[#062A18] text-white border-[#062A18]'
                        : isNext
                        ? 'bg-[#FEF2F2] text-[#C81E51] border-[#C81E51]/35'
                        : passed
                        ? 'bg-[#EDF5EF] text-[#062A18] border-[#0B3B24]/15'
                        : 'bg-[#FAF9F4] text-[#4A5D52] border-[#0B3B24]/12 hover:border-[#0B3B24]/40'
                    }`}
                  >
                    <span className="tabular-nums">{idx + 1}.</span>
                    <span>{localizeStation(shortName, language)}</span>
                    {stop.halt !== '—' && (
                      <span className="opacity-75 text-[10px] tabular-nums">({stop.halt})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Station Corridor & Live Wait Progress Strip */}
          <div className="px-4 sm:px-8 py-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#4A5D52] min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#081A11]">
                {localizeStation(cleanDetailName, language)}
                {!isBn && detailMeta ? ` (${detailMeta.bn})` : ''}
              </span>
              <span className="text-[#0B3B24]/25">·</span>
              <span>{isBn ? 'প্ল্যাটফর্ম ১' : 'Platform 1'}</span>
              <span className="text-[#0B3B24]/25">·</span>
              <span className="tabular-nums">
                {isBn ? `${toBnDigits(detailKm)} কিমি` : `${detailKm} km`}
              </span>
              <span className="text-[#0B3B24]/25">·</span>
              <span className={isHalted ? 'font-bold text-[#C8462E]' : ''}>
                {detailStop.halt === '—'
                  ? isBn
                    ? 'টার্মিনাস'
                    : 'Terminus'
                  : isHalted
                  ? isBn
                    ? `${detailStop.halt} নির্ধারিত বিরতি · স্টেশনে অবস্থান: ${haltWaitClock}`
                    : `${detailStop.halt} scheduled halt · Waiting ${haltWaitClock}`
                  : isBn
                  ? `${detailStop.halt} বিরতি`
                  : `${detailStop.halt} halt`}
              </span>
              <span className="text-[#0B3B24]/25">·</span>
              <span className="text-[#C8462E] font-semibold">
                {isBn
                  ? detailMeta?.corridorTagBn ?? corridorLabel
                  : detailMeta?.corridorTag ?? corridorLabel}
              </span>
            </div>
            <div className="tabular-nums text-[#6A7D72]">
              <span>
                {isBn
                  ? `${toBnDigits(coveredKm)} কিমি অতিক্রান্ত · ${toBnDigits(remainingKm)} কিমি বাকি`
                  : `${coveredKm} km covered · ${remainingKm} km remaining`}
              </span>
            </div>
          </div>

          {/* 4. Clean 4-Column Telemetry Footer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#0B3B24]/10 border-t border-[#0B3B24]/10 bg-white text-xs">
            <div className="px-6 py-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A7D72] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#C8462E]" />
                {isHalted
                  ? isBn
                    ? 'বর্তমান অবস্থান'
                    : 'CURRENTLY AT STATION'
                  : isBn
                  ? 'সর্বশেষ অতিক্রান্ত স্টেশন'
                  : 'LAST CROSSED'}
              </span>
              <p className="text-base font-bold text-[#081A11] mt-1 truncate">
                {localizeStation(cleanLastName, language)}{' '}
                <span className="text-xs font-normal text-[#6A7D72] tabular-nums ml-1">
                  {lastStop.arrival === 'Origin' ? lastStop.departure : lastStop.arrival}
                </span>
              </p>
            </div>

            <div className="px-6 py-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A7D72] flex items-center gap-1.5">
                {isHalted ? (
                  <Timer className="w-3.5 h-3.5 text-[#C8462E]" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-[#C8462E]" />
                )}
                {isHalted
                  ? isBn
                    ? 'স্টেশনে অপেক্ষার সময়'
                    : 'STATION WAIT DURATION'
                  : isBn
                  ? 'পরবর্তী স্টেশন'
                  : 'APPROACHING'}
              </span>
              {isHalted ? (
                <p className="text-base font-bold text-[#C8462E] mt-1 truncate tabular-nums">
                  {haltedStop?.halt === '—'
                    ? isBn
                      ? `টার্মিনাস · ${haltWaitClock}`
                      : `Terminus · ${haltWaitClock}`
                    : isBn
                    ? `${haltedStop?.halt} বিরতি · ${haltWaitClock}`
                    : `${haltedStop?.halt} halt · ${haltWaitClock}`}
                </p>
              ) : (
                <p className="text-base font-bold text-[#081A11] mt-1 truncate">
                  {localizeStation(cleanNextName, language)}{' '}
                  <span className="text-xs font-semibold text-[#C8462E] tabular-nums">
                    ({isBn ? `${toBnDigits(kmToNext)} কিমি` : `${kmToNext} km`} · ~
                    {isBn ? `${toBnDigits(etaMins)} মি.` : `${etaMins}m`})
                  </span>
                </p>
              )}
            </div>

            <div className="px-6 py-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A7D72] flex items-center gap-1.5">
                <Route className="w-3.5 h-3.5 text-[#C8462E]" />
                {isBn ? 'অতিক্রান্ত দূরত্ব' : 'CORRIDOR DISTANCE'}
              </span>
              <p className="text-base font-bold text-[#081A11] mt-1 truncate tabular-nums">
                {isBn
                  ? `${toBnDigits(coveredKm)} কিমি / ${toBnDigits(activeTrain.distanceKm)} কিমি`
                  : `${coveredKm} km / ${activeTrain.distanceKm} km`}
              </p>
            </div>

            <div className="px-6 py-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A7D72] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C8462E]" />
                {isBn ? 'গন্তব্যে পৌঁছানোর সময়' : 'FINAL ARRIVAL'}
              </span>
              <p className="text-base font-bold text-[#081A11] mt-1 truncate tabular-nums">
                {localizeStation(activeTrain.to, language)} · {activeTrain.arrivalTime}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
