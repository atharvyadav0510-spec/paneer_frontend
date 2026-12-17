/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * A very small adapter that exposes the few Google-Maps-style calls this site uses on top of
 * Leaflet + OpenStreetMap, so the customer map and the admin route map work unchanged.
 * Free routing comes from the OSRM servers run by routing.openstreetmap.de.
 */
import type * as LeafletNs from 'leaflet';
import type { MapType, MapsSdk, Point } from './maps';

const CAR_URL = import.meta.env.VITE_ROUTING_CAR_URL?.trim() || 'https://routing.openstreetmap.de/routed-car/route/v1/driving';
const FOOT_URL = import.meta.env.VITE_ROUTING_FOOT_URL?.trim() || 'https://routing.openstreetmap.de/routed-foot/route/v1/driving';

const OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';
const ESRI = 'Imagery © Esri, Maxar, Earthstar Geographics';
const esri = (name: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/${name}/MapServer/tile/{z}/{y}/{x}`;

interface LayerDef { url: string; maxNativeZoom?: number; subdomains?: string; opacity?: number }
const TYPES: Record<MapType, { layers: LayerDef[]; attribution: string }> = {
  roadmap: { layers: [{ url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19 }], attribution: OSM },
  terrain: { layers: [{ url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', maxNativeZoom: 17, subdomains: 'abc' }], attribution: `${OSM} · SRTM · Style © OpenTopoMap (CC-BY-SA)` },
  satellite: { layers: [{ url: esri('World_Imagery'), maxNativeZoom: 19 }], attribution: ESRI },
  hybrid: {
    layers: [{ url: esri('World_Imagery'), maxNativeZoom: 19 }, { url: esri('Reference/World_Transportation'), maxNativeZoom: 19 }, { url: esri('Reference/World_Boundaries_and_Places'), maxNativeZoom: 19 }],
    attribution: `${ESRI} · ${OSM}`,
  },
};

const ll = (p: Point) => ({ lat: p.lat, lng: p.lng, toJSON: () => ({ lat: p.lat, lng: p.lng }) });

async function osrm(base: string, pts: Point[]) {
  const coords = pts.map((p) => `${p.lng},${p.lat}`).join(';');
  const res = await fetch(`${base}/${coords}?overview=full&geometries=geojson&steps=false`);
  if (!res.ok) throw new Error(`Routing server answered ${res.status}`);
  const json = await res.json();
  if (json.code && json.code !== 'Ok') throw new Error(json.code === 'NoRoute' ? 'ZERO_RESULTS' : `Routing: ${json.code}`);
  return json.routes?.[0] as { geometry: { coordinates: [number, number][] }; distance: number; duration: number } | undefined;
}

export async function createLeafletSdk(): Promise<MapsSdk> {
  const L: typeof LeafletNs = (await import('leaflet')).default ?? (await import('leaflet'));
  await import('../styles/leaflet.css');

  const InfoControl = L.Control.extend({
    onAdd() {
      const box = L.DomUtil.create('div', 'lf-attr') as HTMLDivElement;
      const btn = L.DomUtil.create('button', 'lf-attr__btn', box) as HTMLButtonElement;
      btn.type = 'button';
      btn.textContent = 'i';
      btn.title = 'Map credits';
      btn.setAttribute('aria-label', 'Map credits');
      const panel = L.DomUtil.create('div', 'lf-attr__panel', box) as HTMLDivElement;
      panel.hidden = true;
      btn.onclick = () => { panel.hidden = !panel.hidden; btn.setAttribute('aria-expanded', String(!panel.hidden)); };
      (this as any)._panel = panel;
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.disableScrollPropagation(box);
      return box;
    },
  });

  class GMap {
    _l: LeafletNs.Map;
    _layers: LeafletNs.TileLayer[] = [];
    _info: any;
    constructor(el: HTMLElement, o: any) {
      this._l = L.map(el, { center: [o.center.lat, o.center.lng], zoom: o.zoom ?? 13, zoomControl: o.zoomControl !== false, attributionControl: false, maxZoom: 19, zoomSnap: 0.5 });
      this._info = new (InfoControl as any)({ position: 'bottomright' });
      this._info.addTo(this._l);
      this.setMapTypeId('roadmap');
    }
    setMapTypeId(t: MapType) {
      const def = TYPES[t] ?? TYPES.roadmap;
      this._layers.forEach((x) => x.remove());
      this._layers = def.layers.map((d) => L.tileLayer(d.url, { maxNativeZoom: d.maxNativeZoom, maxZoom: 19, subdomains: d.subdomains ?? 'abc' }).addTo(this._l));
      const panel = this._info._panel as HTMLDivElement | undefined;
      if (panel) panel.innerHTML = def.attribution;
    }
    setCenter(p: Point) { this._l.setView([p.lat, p.lng], this._l.getZoom()); }
    setZoom(z: number) { this._l.setZoom(z); }
    getCenter() { const c = this._l.getCenter(); return ll({ lat: c.lat, lng: c.lng }); }
    fitBounds(b: any, pad: number) { this._l.fitBounds(b._b, { padding: [pad, pad], maxZoom: 18 }); }
    addListener(name: string, fn: (e: any) => void) {
      const h = (e: LeafletNs.LeafletMouseEvent) => fn({ latLng: ll(e.latlng) });
      this._l.on(name, h as any);
      return { remove: () => { this._l.off(name, h as any); } };
    }
  }

  class Bounds {
    _b = L.latLngBounds([]);
    extend(p: Point) { this._b.extend([p.lat, p.lng]); }
    isEmpty() { return !this._b.isValid(); }
  }

  class GMarker {
    _m: LeafletNs.Marker;
    constructor(o: any) {
      const size = (o.icon?.scale ?? 14) * 2;
      const html = `<span class="lf-pin" style="width:${size}px;height:${size}px;background:${o.icon?.fillColor ?? '#d9560b'}"></span>`;
      const icon = L.divIcon({ className: 'lf-pin-wrap', html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
      this._m = L.marker([o.position.lat, o.position.lng], { icon, title: o.title, zIndexOffset: (o.zIndex ?? 0) * 10, keyboard: true });
      this._m.once('add', () => { const s = this._m.getElement()?.querySelector('.lf-pin'); if (s) s.textContent = o.label?.text ?? ''; });
      if (o.map) this.setMap(o.map);
    }
    setMap(m: GMap | null) { if (m) this._m.addTo(m._l); else this._m.remove(); }
    addListener(name: string, fn: () => void) { this._m.on(name, fn); }
  }

  class GPolyline {
    _p: LeafletNs.Polyline;
    constructor(o: any) {
      const pts = (o.path as Point[]).map((p) => [p.lat, p.lng] as [number, number]);
      const dot = o.icons?.[0]?.icon;
      this._p = dot && dot.scale === 3.2
        ? L.polyline(pts, { color: dot.fillColor, weight: 5, opacity: 1, dashArray: '1 10', lineCap: 'round', interactive: false })
        : L.polyline(pts, { color: o.strokeColor, weight: o.strokeWeight, opacity: o.strokeOpacity ?? 1, lineJoin: 'round', lineCap: 'round', interactive: false });
      if (o.map) this.setMap(o.map);
    }
    setMap(m: GMap | null) { if (m) this._p.addTo(m._l); else this._p.remove(); }
  }

  class GInfo {
    _pop = L.popup({ maxWidth: 290, autoPanPadding: [30, 60] });
    setContent(n: Node) { this._pop.setContent(n as HTMLElement); }
    open({ map, anchor }: { map: GMap; anchor: GMarker }) { this._pop.setLatLng(anchor._m.getLatLng()).openOn(map._l); }
    close() { this._pop.close(); }
  }

  const toPath = (coords: [number, number][]) => coords.map(([lng, lat]) => ll({ lat, lng }));
  const sdk = {
    Map: GMap, Marker: GMarker, Polyline: GPolyline, InfoWindow: GInfo, LatLngBounds: Bounds,
    SymbolPath: { CIRCLE: 0, FORWARD_CLOSED_ARROW: 1 },
    event: { trigger(m: GMap, name: string) { if (name === 'resize') m._l.invalidateSize(); } },
    async importLibrary() {
      return {
        Route: {
          async computeRoutes(r: any) {
            // the free routing servers cannot re-order stops; the caller then keeps its own order
            if (r.optimizeWaypointOrder) return { routes: [{}] };
            const base = r.travelMode === 'WALKING' ? FOOT_URL : CAR_URL;
            const route = await osrm(base, [r.origin, r.destination]);
            if (!route) return { routes: [] };
            return { routes: [{ path: toPath(route.geometry.coordinates), distanceMeters: route.distance, durationMillis: route.duration * 1000 }] };
          },
        },
        DirectionsService: class { async route(): Promise<never> { throw new Error('Directions API is not used with the free map.'); } },
      };
    },
  };
  return sdk as unknown as MapsSdk;
}
