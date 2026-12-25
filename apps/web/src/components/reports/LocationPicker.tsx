import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertCircle, Crosshair, MapPin } from 'lucide-react';
import { Button, Input } from '@/components/common';

export interface LocationPickerProps {
  locationText: string;
  latitude: number | undefined;
  longitude: number | undefined;
  locationTextError?: string;
  coordinatesError?: string;
  onLocationTextChange: (value: string) => void;
  onCoordinatesChange: (lat: number, lng: number) => void;
  disabled?: boolean;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946]; // Neutral default view (Bengaluru)

function createPinIcon() {
  return L.divIcon({
    className: 'civicsignal-map-pin',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:#15803d;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export function LocationPicker({
  locationText,
  latitude,
  longitude,
  locationTextError,
  coordinatesError,
  onLocationTextChange,
  onCoordinatesChange,
  disabled = false,
}: LocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onCoordsRef = useRef(onCoordinatesChange);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    onCoordsRef.current = onCoordinatesChange;
  }, [onCoordinatesChange]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude !== undefined && longitude !== undefined
        ? [latitude, longitude]
        : DEFAULT_CENTER;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      const nextLat = Number(event.latlng.lat.toFixed(6));
      const nextLng = Number(event.latlng.lng.toFixed(6));
      onCoordsRef.current(nextLat, nextLng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep pin marker synced with selected coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || latitude === undefined || longitude === undefined) return;
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) return;

    if (!markerRef.current) {
      markerRef.current = L.marker([latitude, longitude], {
        icon: createPinIcon(),
      }).addTo(map);
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
    }
    map.setView([latitude, longitude], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [latitude, longitude]);

  const handleCaptureGps = () => {
    if (disabled) return;
    setGpsError(null);

    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser. Please pick on the map or enter coordinates manually.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        onCoordinatesChange(nextLat, nextLng);
        setGpsLoading(false);
      },
      () => {
        setGpsError(
          'Location permission was denied or unavailable. Click the map or enter coordinates manually.',
        );
        setGpsLoading(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const handleManualCoord = (type: 'lat' | 'lng', raw: string) => {
    const parsed = Number(raw);
    if (!raw.trim() || Number.isNaN(parsed)) return;
    if (type === 'lat') {
      onCoordinatesChange(parsed, longitude ?? DEFAULT_CENTER[1]);
    } else {
      onCoordinatesChange(latitude ?? DEFAULT_CENTER[0], parsed);
    }
  };

  return (
    <div className="space-y-4">
      <Input
        label="Address, locality, or nearby landmark"
        placeholder="e.g., Near North Park entrance, Ward 4"
        helperText="Prefer approximate/area-level details rather than your private home address."
        required
        disabled={disabled}
        value={locationText}
        error={locationTextError}
        onChange={(event) => onLocationTextChange(event.target.value)}
      />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-ink-primary">
            Pin approximate issue location on map <span className="text-red-700">*</span>
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={gpsLoading}
            disabled={disabled || gpsLoading}
            leftIcon={<Crosshair className="h-3.5 w-3.5" />}
            onClick={handleCaptureGps}
          >
            Use GPS location
          </Button>
        </div>

        <div
          ref={mapContainerRef}
          className="h-64 w-full overflow-hidden rounded-2xl border border-border-strong bg-slate-100 sm:h-72"
          aria-label="Interactive map to select issue location"
        />

        <p className="flex items-center gap-1.5 text-xs text-ink-muted">
          <MapPin className="h-3.5 w-3.5 text-civic-700" aria-hidden="true" />
          Click anywhere on the map to place the pin, or enter coordinates below if tiles
          are unavailable offline.
        </p>
      </div>

      {gpsError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{gpsError}</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Latitude"
          type="number"
          step="any"
          placeholder="e.g., 12.9716"
          required
          disabled={disabled}
          value={latitude !== undefined && !Number.isNaN(latitude) ? String(latitude) : ''}
          onChange={(event) => handleManualCoord('lat', event.target.value)}
        />
        <Input
          label="Longitude"
          type="number"
          step="any"
          placeholder="e.g., 77.5946"
          required
          disabled={disabled}
          value={longitude !== undefined && !Number.isNaN(longitude) ? String(longitude) : ''}
          onChange={(event) => handleManualCoord('lng', event.target.value)}
        />
      </div>

      {coordinatesError && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {coordinatesError}
        </p>
      )}
    </div>
  );
}
