export type Point = { lat: number; lng: number };
export type MapType = 'roadmap' | 'terrain' | 'satellite' | 'hybrid';
type Coordinates = { toJSON(): Point };
export type MapObject = { setMap(map: MapInstance | null): void };
type Bounds = { extend(point: Point): void };
type DrivingRoute = { path?: Coordinates[]; optimizedIntermediateWaypointIndices?: number[]; distanceMeters?: number; durationMillis?: number };
export type MapInstance = {
  getCenter(): Coordinates | undefined;
  setCenter(point: Point): void;
  setZoom(zoom: number): void;
  setMapTypeId(type: MapType): void;
  fitBounds(bounds: Bounds, padding: number): void;
  addListener(name: 'click', listener: (event: { latLng?: Coordinates }) => void): { remove(): void };
};
export type MapsSdk = {
  Map: new (element: HTMLElement, options: object) => MapInstance;
  LatLngBounds: new () => Bounds;
  Marker: new (options: object) => MapObject;
  Polyline: new (options: object) => MapObject;
  SymbolPath: { CIRCLE: number };
  importLibrary(name: 'routes'): Promise<{
    Route: { computeRoutes(request: object): Promise<{ routes: DrivingRoute[] }> };
  }>;
};
type MapsWindow = Window & { google?: { maps: MapsSdk }; ybMapsReady?: () => void };
export const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
export type MapProvider = 'google' | 'leaflet';
const flag = import.meta.env.VITE_MAP_PROVIDER?.trim().toLowerCase();
/** VITE_MAP_PROVIDER=google | leaflet. When not set: Google if a key exists, otherwise the free Leaflet map. */
export const mapProvider: MapProvider = flag === 'google' || flag === 'leaflet' ? flag : mapsApiKey ? 'google' : 'leaflet';
export const mapsEnabled = mapProvider === 'leaflet' || Boolean(mapsApiKey);

let sdkPromise: Promise<MapsSdk> | undefined;

export function loadMaps(): Promise<MapsSdk> {
  if (mapProvider === 'leaflet') {
    sdkPromise ??= import('./leafletSdk').then((m) => m.createLeafletSdk());
    return sdkPromise;
  }
  const mapsWindow = window as MapsWindow;
  if (mapsWindow.google?.maps.Map) return Promise.resolve(mapsWindow.google.maps);

  sdkPromise ??= new Promise<MapsSdk>((resolve, reject) => {
    const script = document.createElement('script');
    const finish = (maps?: MapsSdk) => {
      window.clearTimeout(timeout);
      delete mapsWindow.ybMapsReady;
      if (maps?.Map) {
        resolve(maps);
      } else {
        script.remove();
        sdkPromise = undefined;
        reject(new Error('Map could not load.'));
      }
    };
    const timeout = window.setTimeout(() => finish(), 15000);
    mapsWindow.ybMapsReady = () => finish(mapsWindow.google?.maps);
    script.onerror = () => finish();
    script.async = true;
    const params = new URLSearchParams({
      key: mapsApiKey ?? '', callback: 'ybMapsReady', loading: 'async', language: 'en', region: 'IN',
    });
    script.src = 'https://maps.googleapis.com/maps/api/js?' + params;
    document.head.append(script);
  });
  return sdkPromise;
}

