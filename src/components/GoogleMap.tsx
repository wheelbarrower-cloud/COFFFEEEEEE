"use client";

import { useEffect, useRef } from "react";
import type { Cafe } from "@/lib/sample-data";

declare global {
  interface Window {
    __gmReady?: () => void;
    gm_authFailure?: () => void;
  }
}

export const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

let loading: Promise<void> | null = null;

function loadGoogleMaps(): Promise<void> {
  if (!GOOGLE_MAPS_KEY) return Promise.reject(new Error("Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"));
  if (typeof google !== "undefined" && google.maps) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    window.__gmReady = () => resolve();
    window.gm_authFailure = () => reject(new Error("Google Maps rejected the API key"));
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&v=weekly&loading=async&callback=__gmReady`;
    s.async = true;
    s.onerror = () => reject(new Error("Could not load Google Maps"));
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

// Map colours follow the Crema Club palette
const STYLE: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#ede1cb" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6e5646" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#f6eedf" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#f6eedf" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#d8c6a8" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ visibility: "on" }, { color: "#e2d1b3" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#d8c6a8" }] },
];

function pin(label: string, active: boolean) {
  const w = Math.max(44, 14 + label.length * 8);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="28" viewBox="0 0 ${w} 28"><rect x=".5" y=".5" width="${w - 1}" height="27" rx="13.5" fill="${
    active ? "#5a2e1a" : "#f6eedf"
  }" stroke="${active ? "#5a2e1a" : "#d8c6a8"}"/><text x="${w / 2}" y="18" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-size="13" font-weight="500" fill="${
    active ? "#f6eedf" : "#2b160d"
  }">${label}</text></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(w, 28),
    anchor: new google.maps.Point(w / 2, 14),
  };
}

type Props = {
  cafes: Cafe[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onError: () => void;
  labelFor: (c: Cafe) => string;
};

export function GoogleMap({ cafes, selectedId, onSelect, onError, labelFor }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const markers = useRef<google.maps.Marker[]>([]);
  const latest = useRef({ cafes, selectedId, onSelect, labelFor });

  useEffect(() => {
    latest.current = { cafes, selectedId, onSelect, labelFor };
  });

  // create the map once
  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(async () => {
        const { Map } = (await google.maps.importLibrary("maps")) as google.maps.MapsLibrary;
        await google.maps.importLibrary("marker");
        if (cancelled || !el.current) return;
        // a rejected key is reported after the map has loaded
        window.gm_authFailure = () => onError();
        map.current = new Map(el.current, {
          center: { lat: 50.0516, lng: 19.9449 },
          zoom: 14,
          styles: STYLE,
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: "greedy",
        });
        draw();
      })
      .catch(() => !cancelled && onError());
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const m = map.current;
    if (!m) return;
    markers.current.forEach((x) => x.setMap(null));
    const { cafes, selectedId, onSelect, labelFor } = latest.current;
    markers.current = cafes.map((c) => {
      const active = c.id === selectedId;
      const marker = new google.maps.Marker({
        map: m,
        position: c.latLng,
        icon: pin(labelFor(c), active),
        title: c.name,
        zIndex: active ? 2 : 1,
      });
      marker.addListener("click", () => onSelect(c.id));
      return marker;
    });
  }

  // redraw when the data or selection changes
  useEffect(draw, [cafes, selectedId, labelFor]);

  useEffect(() => {
    const sel = cafes.find((c) => c.id === selectedId);
    if (sel && map.current) map.current.panTo(sel.latLng);
  }, [cafes, selectedId]);

  return <div ref={el} className="absolute inset-0" role="application" aria-label="Map" />;
}
