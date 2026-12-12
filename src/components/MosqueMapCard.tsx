import { useEffect, useRef, useState } from "react";
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  Car,
  Clock,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
} from "lucide-react";
import { AiraLocation, NamazSchedule, NearbyMosque } from "../types";

interface MosqueMapCardProps {
  location?: AiraLocation | null;
  namazSchedule?: NamazSchedule | null;
  mosques?: NearbyMosque[];
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

function decodeEncodedPolyline(encoded: string): Array<{ lat: number; lng: number }> {
  const path: Array<{ lat: number; lng: number }> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    path.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return path;
}

function RoutePolylineOverlay({ encodedPolyline }: { encodedPolyline?: string }) {
  const map = useMap();
  const polylineRef = useRef<any | null>(null);

  useEffect(() => {
    const w = window as unknown as { google?: any };
    if (!map || !encodedPolyline || !w.google || !w.google.maps) {
      return;
    }

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    const decodedPath = decodeEncodedPolyline(encodedPolyline);
    if (decodedPath.length > 0) {
      const poly = new w.google.maps.Polyline({
        path: decodedPath,
        geodesic: true,
        strokeColor: "#FF1744",
        strokeOpacity: 0.9,
        strokeWeight: 4,
      });
      poly.setMap(map);
      polylineRef.current = poly;

      const bounds = new w.google.maps.LatLngBounds();
      for (const pt of decodedPath) bounds.extend(pt);
      map.fitBounds(bounds, 40);
    }

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, encodedPolyline]);

  return null;
}

function MosqueMarkerWithWindow({
  mosque,
  isSelected,
  onSelect,
}: {
  mosque: NearbyMosque;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: mosque.lat, lng: mosque.lng }}
        title={mosque.name}
        onClick={onSelect}
      >
        <Pin
          background={isSelected ? "#FF1744" : "#E11D48"}
          borderColor="#881337"
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={220} onCloseClick={onSelect}>
          <div className="p-0.5 text-slate-900">
            <p className="text-xs font-bold">{mosque.name}</p>
            {mosque.distanceText && (
              <p className="mt-0.5 text-[11px] text-slate-600">
                {mosque.distanceText}
                {mosque.walkDurationText ? ` · Walk ${mosque.walkDurationText}` : ""}
              </p>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function MosqueMapCard({
  location,
  namazSchedule,
  mosques = [],
}: MosqueMapCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    mosques[0]?.id || null
  );

  const activeMosque =
    mosques.find((m) => m.id === selectedId) || mosques[0] || null;

  const mapCenter = location
    ? { lat: location.latitude, lng: location.longitude }
    : activeMosque
    ? { lat: activeMosque.lat, lng: activeMosque.lng }
    : null;

  const hasWalkData = mosques.some((m) => Boolean(m.walkDurationText));

  if (!namazSchedule && mosques.length === 0) return null;

  return (
    <div className="space-y-3 rounded-xl border border-rose-200/80 bg-white/95 p-3.5 text-xs shadow-xs dark:border-rose-950/60 dark:bg-[#10131C]">
      {namazSchedule && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-display font-semibold text-slate-900 dark:text-white">
              <Clock className="h-3.5 w-3.5 text-[#FF1744]" />
              <span>
                Namaz Timings · Next: {namazSchedule.nextPrayer.urduName} (
                {namazSchedule.nextPrayer.time12})
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {namazSchedule.hijriDate || namazSchedule.dateReadable}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {namazSchedule.prayers.map((slot) => {
              const isNext = slot.name === namazSchedule.nextPrayer.name;
              return (
                <div
                  key={slot.name}
                  className={`rounded-lg border px-2 py-1.5 text-center ${
                    isNext
                      ? "border-[#FF1744] bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                      : "border-slate-200 bg-slate-50/70 text-slate-700 dark:border-slate-800 dark:bg-[#141824] dark:text-slate-300"
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide">
                    {slot.urduName}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] font-semibold tabular-nums">
                    {slot.time12.replace(/\s(AM|PM)/, "")}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mosques.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-display font-semibold text-slate-900 dark:text-white">
              <MapPin className="h-3.5 w-3.5 text-[#FF1744]" />
              <span>Nearest Masjids &amp; Safar</span>
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              Google Maps Places &amp; Routes
            </span>
          </div>

          {MAPS_API_KEY && mapCenter && (
            <div className="h-52 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <APIProvider apiKey={MAPS_API_KEY} language="en">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={mapCenter}
                  defaultZoom={15}
                  gestureHandling="greedy"
                  disableDefaultUI
                  style={{ width: "100%", height: "100%" }}
                >
                  {location && (
                    <AdvancedMarker
                      position={{
                        lat: location.latitude,
                        lng: location.longitude,
                      }}
                      title="Your Live Location"
                    >
                      <div className="h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow-md" />
                    </AdvancedMarker>
                  )}

                  {mosques.map((mosque) => (
                    <MosqueMarkerWithWindow
                      key={mosque.id}
                      mosque={mosque}
                      isSelected={activeMosque?.id === mosque.id}
                      onSelect={() => setSelectedId(mosque.id)}
                    />
                  ))}

                  <RoutePolylineOverlay
                    encodedPolyline={
                      activeMosque?.walkPolyline || activeMosque?.drivePolyline
                    }
                  />
                </GoogleMap>
              </APIProvider>
            </div>
          )}

          <div className="space-y-2">
            {mosques.map((mosque) => {
              const isSelected = activeMosque?.id === mosque.id;
              return (
                <div
                  key={mosque.id}
                  onClick={() => setSelectedId(mosque.id)}
                  className={`cursor-pointer rounded-xl border p-2.5 transition-colors ${
                    isSelected
                      ? "border-[#FF1744]/80 bg-rose-50/50 dark:bg-rose-950/25"
                      : "border-slate-200 bg-slate-50/60 hover:border-rose-300 dark:border-slate-800 dark:bg-[#141824]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">
                        {mosque.name}
                      </div>
                      {mosque.address && (
                        <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {mosque.address}
                        </div>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                        {mosque.distanceText && (
                          <span className="inline-flex items-center gap-1 text-[#FF1744]">
                            <Navigation className="h-3 w-3" />
                            <span>{mosque.distanceText}</span>
                          </span>
                        )}
                        {mosque.walkDurationText && (
                          <span className="inline-flex items-center gap-1">
                            <Footprints className="h-3 w-3 text-emerald-500" />
                            <span>Paidal {mosque.walkDurationText}</span>
                          </span>
                        )}
                        {mosque.driveDurationText && (
                          <span className="inline-flex items-center gap-1">
                            <Car className="h-3 w-3 text-sky-500" />
                            <span>Drive {mosque.driveDurationText}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {mosque.directionsUri && (
                      <a
                        href={mosque.directionsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FF1744] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-600"
                      >
                        <span>Directions</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {hasWalkData && (
            <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
              Note: Walking routes are in beta and might sometimes lack clear
              sidewalks or pedestrian paths.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
