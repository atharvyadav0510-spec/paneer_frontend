/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Car, CheckCircle2, AlertTriangle, Crosshair, Footprints, IndianRupee, Maximize2, MapPin, Minimize2, Navigation, Route as RouteIcon } from 'lucide-react';
import { loadMaps, mapsEnabled, mapProvider, type MapType, type Point } from '../api/maps';
import MapTypeMenu from '../components/MapTypeMenu';
import { useMyLocation } from '../components/LocationDialog';
import { isPaid, type Order } from '../models/OrderModel';
import { formatPrice, formatWeight } from '../models/ProductModel';
import { collectStops, needsDelivery, orderPoint, type DeliveryStop } from './orderLocations';
import '../styles/DeliveryRoutes.css';

type Mode = 'DRIVE' | 'WALK' | 'LINE';
interface Seg { mode: Mode; path: Point[]; distance: number; duration: number }
interface Leg { to: number; segs: Seg[] }
interface Plan { stops: DeliveryStop[]; legs: Leg[]; origin: Point; fromMe: boolean }
export type OrderPatch = { orderStatus?: string; paymentStatus?: string };

const MAX_STOPS = 26;
/** If the road ends further than this from the pin, the last part is shown as a footpath. */
const WALK_GAP_M = 45;
const BRAND = '#d9560b';
const WALK = '#1a73e8';
const letter = (i: number) => String.fromCharCode(65 + (i % 26));

const MAP_STYLE = [
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.medical', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#f7f2e8' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#d9e8c6' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#bfe0ea' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#e8dfcf' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#fde3c2' }] },
  { featureType: 'road.local', elementType: 'labels.text.fill', stylers: [{ color: '#7b5a4c' }] },
];

const metersBetween = (a: Point, b: Point): number => {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
const fmtTime = (ms: number) => {
  const min = Math.max(1, Math.ceil(ms / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
};

/** "500g" × 3 → "1.5 kg" (null when the weight text is not a plain number + unit) */
const totalWeight = (weight: string | undefined, qty: number): string | null => {
  const m = (weight ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*(kg|g|gm|gms)$/i);
  if (!m) return null;
  const grams = Number(m[1]) * (m[2].toLowerCase() === 'kg' ? 1000 : 1) * qty;
  return grams >= 1000 ? `${+(grams / 1000).toFixed(2)} kg` : `${Math.round(grams)} g`;
};
const orderLine = (o: Order) => {
  const name = o.productName ?? `Product #${o.productId}`;
  const w = o.productWeight ? formatWeight(o.productWeight) : '';
  const tot = totalWeight(o.productWeight, o.quantity);
  return { name, text: `${w ? `${w} × ` : ''}${o.quantity}${tot ? ` = ${tot}` : ''}` };
};

/* ------------------------------------------------------------ routing */
interface Ctx { routes: boolean; directions: boolean; errors: string[] }
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const NO_ROUTE = /ZERO_RESULTS|NOT_FOUND|no route/i;
const toPoint = (p: any): Point => (typeof p.toJSON === 'function' ? p.toJSON() : { lat: p.lat(), lng: p.lng() });

/** One A→B route. Tries the Routes API first, then the classic Directions API; null when no route exists. */
async function computeSeg(lib: any, ctx: Ctx, a: Point, b: Point, travelMode: 'DRIVING' | 'WALKING'): Promise<Seg | null> {
  const mode: Mode = travelMode === 'DRIVING' ? 'DRIVE' : 'WALK';
  if (ctx.routes) {
    try {
      const { routes } = await lib.Route.computeRoutes({ origin: a, destination: b, travelMode, fields: ['path', 'distanceMeters', 'durationMillis'] });
      const r = routes?.[0];
      if (r?.path?.length) return { mode, path: r.path.map(toPoint), distance: r.distanceMeters ?? 0, duration: r.durationMillis ?? 0 };
      return null;
    } catch (e) {
      if (!NO_ROUTE.test(errText(e))) { ctx.routes = false; ctx.errors.push(`Routes API: ${errText(e)}`); }
      else return null;
    }
  }
  if (ctx.directions) {
    try {
      const res = await new lib.DirectionsService().route({ origin: a, destination: b, travelMode });
      const r = res.routes?.[0];
      if (!r) return null;
      const path: Point[] = r.legs.flatMap((l: any) => l.steps.flatMap((s: any) => (s.path ?? []).map(toPoint)));
      return {
        mode, path: path.length ? path : (r.overview_path ?? []).map(toPoint),
        distance: r.legs.reduce((n: number, l: any) => n + (l.distance?.value ?? 0), 0),
        duration: r.legs.reduce((n: number, l: any) => n + (l.duration?.value ?? 0) * 1000, 0),
      };
    } catch (e) {
      const t = errText(e);
      if (NO_ROUTE.test(t)) return null;
      ctx.directions = false;
      ctx.errors.push(`Directions API: ${t}`);
    }
  }
  return null;
}

async function walkSeg(lib: any, ctx: Ctx, a: Point, b: Point): Promise<Seg> {
  const w = await computeSeg(lib, ctx, a, b, 'WALKING');
  if (w) return w;
  const d = metersBetween(a, b);
  return { mode: 'LINE', path: [a, b], distance: d, duration: (d / 1.2) * 1000 };
}

/** Road route from a to b; where the road stops short of a pin, a footpath piece is added. */
async function buildLeg(lib: any, ctx: Ctx, a: Point, b: Point): Promise<Seg[]> {
  const drive = await computeSeg(lib, ctx, a, b, 'DRIVING');
  if (!drive) return [await walkSeg(lib, ctx, a, b)];
  const segs: Seg[] = [drive];
  const first = drive.path[0];
  const last = drive.path[drive.path.length - 1];
  if (metersBetween(a, first) > WALK_GAP_M) segs.unshift(await walkSeg(lib, ctx, a, first));
  if (metersBetween(b, last) > WALK_GAP_M) segs.push(await walkSeg(lib, ctx, last, b));
  return segs;
}

/** Best visiting order (Routes API, then Directions API); null keeps the nearest-first order. */
async function optimiseOrder(lib: any, ctx: Ctx, origin: Point, visit: DeliveryStop[]): Promise<DeliveryStop[] | null> {
  const last = visit[visit.length - 1];
  const mids = visit.slice(0, -1);
  if (ctx.routes) {
    try {
      const res = await lib.Route.computeRoutes({
        origin, destination: last.point, intermediates: mids.map((s) => ({ location: s.point })),
        travelMode: 'DRIVING', optimizeWaypointOrder: true, fields: ['optimizedIntermediateWaypointIndices'],
      });
      const idx: number[] | undefined = res.routes?.[0]?.optimizedIntermediateWaypointIndices;
      if (idx?.length === mids.length) return [...idx.map((i) => mids[i]), last];
      return null;
    } catch (e) { ctx.routes = false; ctx.errors.push(`Routes API: ${errText(e)}`); }
  }
  if (ctx.directions) {
    try {
      const res = await new lib.DirectionsService().route({
        origin, destination: last.point, waypoints: mids.map((s) => ({ location: s.point, stopover: true })),
        optimizeWaypoints: true, travelMode: 'DRIVING',
      });
      const order: number[] | undefined = res.routes?.[0]?.waypoint_order;
      if (order?.length === mids.length) return [...order.map((i) => mids[i]), last];
    } catch (e) { ctx.directions = false; ctx.errors.push(`Directions API: ${errText(e)}`); }
  }
  return null;
}

const gmapsUrl = (stops: DeliveryStop[], origin?: Point) => {
  const pts = stops.map((s) => `${s.point.lat},${s.point.lng}`);
  const p = new URLSearchParams({ api: '1', destination: pts[pts.length - 1], travelmode: 'driving' });
  if (origin) p.set('origin', `${origin.lat},${origin.lng}`);
  const wps = pts.slice(0, -1).slice(0, 9);
  if (wps.length) p.set('waypoints', wps.join('|'));
  return `https://www.google.com/maps/dir/?${p}`;
};
const stopUrl = (s: DeliveryStop, walking: boolean) =>
  `https://www.google.com/maps/dir/?api=1&destination=${s.point.lat},${s.point.lng}&travelmode=${walking ? 'walking' : 'driving'}`;

/* ------------------------------------------------------- small order actions */
function OrderActions({ order, onUpdate }: { order: Order; onUpdate: (o: Order, patch: OrderPatch) => Promise<boolean> }) {
  const [busy, setBusy] = useState<'d' | 'p' | null>(null);
  const run = async (kind: 'd' | 'p') => {
    setBusy(kind);
    await onUpdate(order, kind === 'd' ? { orderStatus: 'Delivered' } : { paymentStatus: 'Paid' });
    setBusy(null);
  };
  return (
    <span className="rt-actions">
      {needsDelivery(order) && (
        <button type="button" className="rt-icon rt-icon--deliver" title="Mark as delivered" aria-label={`Mark order ${order.id} as delivered`} disabled={busy !== null} onClick={() => void run('d')}>
          <CheckCircle2 size={16} />
        </button>
      )}
      {isPaid(order)
        ? <span className="rt-paid" title="Paid"><IndianRupee size={13} /> Paid</span>
        : (
          <button type="button" className="rt-icon rt-icon--paid" title="Mark as paid" aria-label={`Mark order ${order.id} as paid`} disabled={busy !== null} onClick={() => void run('p')}>
            <IndianRupee size={16} />
          </button>
        )}
    </span>
  );
}

/* --------------------------------------------------------------- preview */
function RoutePreview({ stops: initialStops, onUpdate, expanded, setExpanded }: {
  stops: DeliveryStop[]; onUpdate: (o: Order, patch: OrderPatch) => Promise<boolean>; expanded: boolean; setExpanded: (v: boolean) => void;
}) {
  const [sdk, setSdk] = useState<any>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [me, setMe] = useState<Point | null>(null);
  const [useMe, setUseMe] = useState(false);
  const [mapType, setMapType] = useState<MapType>('roadmap');
  const canvas = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const info = useRef<any>(null);
  const markerRefs = useRef<any[]>([]);
  const run = useRef(0);
  const fit = useRef<() => void>(() => undefined);
  const stopsRef = useRef(initialStops);
  stopsRef.current = initialStops;
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  const stopsKey = initialStops.map((s) => `${s.point.lat},${s.point.lng}:${s.orders.map((o) => o.id).join('.')}`).join('|');

  // latest order data for each stop (the plan keeps the stop positions, not stale orders)
  const fresh = useMemo(() => {
    const byId = new Map(initialStops.flatMap((s) => s.orders).map((o) => [o.id, o]));
    return (st: DeliveryStop): DeliveryStop => ({ ...st, orders: st.orders.map((o) => byId.get(o.id) ?? o) });
  }, [initialStops]);
  const freshRef = useRef(fresh);
  freshRef.current = fresh;

  // map instance
  useEffect(() => {
    let disposed = false;
    if (!mapsEnabled) return;
    loadMaps().then((g: any) => {
      if (disposed || !canvas.current) return;
      mapRef.current = new g.Map(canvas.current, {
        center: stopsRef.current[0].point, zoom: 14, zoomControl: true, fullscreenControl: false, streetViewControl: false,
        mapTypeControl: false, gestureHandling: 'greedy', clickableIcons: false, styles: MAP_STYLE,
      });
      info.current = new g.InfoWindow({ maxWidth: 290 });
      setSdk(g);
    }).catch(() => !disposed && setMessage('The map could not load. You can still open each stop in Google Maps.'));
    return () => { disposed = true; };
  }, []);

  useEffect(() => { mapRef.current?.setMapTypeId(mapType); }, [mapType, sdk]);

  // maximise / minimise: let Google re-measure the container, then fit the route again
  useEffect(() => {
    if (!sdk || !mapRef.current) return;
    const t = setTimeout(() => { sdk.event.trigger(mapRef.current, 'resize'); fit.current(); }, 80);
    return () => clearTimeout(t);
  }, [expanded, sdk]);
  useEffect(() => {
    if (!expanded) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpanded(false); };
    document.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [expanded, setExpanded]);

  // road routes between all stops
  const calculate = useCallback(async () => {
    if (!sdk) return;
    const id = ++run.current;
    const stops = stopsRef.current;
    setBusy(true);
    setMessage('');
    const ctx: Ctx = { routes: true, directions: true, errors: [] };
    try {
      const lib = await sdk.importLibrary('routes');
      const fromMe = useMe && !!me;
      const origin = fromMe ? me! : stops[0].point;
      let visit = fromMe ? stops : stops.slice(1);
      if (visit.length > 2) visit = (await optimiseOrder(lib, ctx, origin, visit)) ?? visit;
      const points = [origin, ...visit.map((s) => s.point)];
      const segLists = await Promise.all(visit.map((_, i) => buildLeg(lib, ctx, points[i], points[i + 1])));
      if (id !== run.current) return;
      const ordered = fromMe ? visit : [stops[0], ...visit];
      setPlan({ stops: ordered, legs: visit.map((_, i) => ({ to: (fromMe ? 0 : 1) + i, segs: segLists[i] })), origin, fromMe });
      const guessed = segLists.some((l) => l.some((s) => s.mode === 'LINE'));
      if (guessed || ctx.errors.length) {
        setMessage(ctx.errors.length && mapProvider === 'leaflet'
          ? `Road routes could not be loaded from the free routing server, so dotted lines are shown. Check the internet connection and try again. Details: ${ctx.errors[0]}`
          : ctx.errors.length
          ? `Road routes could not be loaded, so straight dotted lines are shown. In Google Cloud enable “Routes API” (or “Directions API”) for this key and allow this website under the key’s referrer restrictions. Details: ${ctx.errors[0]}`
          : 'No road/footpath route was found for some stops – they are joined with dotted straight lines.');
      }
    } catch (e) {
      if (id === run.current) setMessage(`Route could not be calculated: ${errText(e)}`);
    } finally {
      if (id === run.current) setBusy(false);
    }
  }, [sdk, useMe, me]);

  // recalculate when the set of stops changes (not when only payment changes)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void calculate(); }, [calculate, stopsKey]);

  const openStop = useCallback((i: number) => {
    const m = markerRefs.current[i];
    const map = mapRef.current;
    const st = plan?.stops[i];
    if (!m || !map || !st || !info.current) return;
    const box = document.createElement('div');
    box.className = 'route-info';
    const head = document.createElement('strong');
    head.textContent = `Stop ${letter(i + (plan?.fromMe ? 1 : 0))}`;
    box.append(head);
    freshRef.current(st).orders.forEach((o) => {
      const l = orderLine(o);
      const wrap = document.createElement('div');
      wrap.className = 'route-info__order';
      const t = document.createElement('div');
      t.className = 'route-info__title';
      t.textContent = `#${o.id} · ${o.customerName}`;
      const prod = document.createElement('div');
      prod.className = 'route-info__prod';
      prod.textContent = `${l.name} · ${l.text}`;
      const amt = document.createElement('div');
      amt.className = 'route-info__sub';
      amt.textContent = `${formatPrice(o.totalAmount)} · ${o.mobile}`;
      const addr = document.createElement('div');
      addr.className = 'route-info__sub';
      addr.textContent = o.address;
      const row = document.createElement('div');
      row.className = 'route-info__row';
      const mk = (cls: string, label: string, svg: string, patch: OrderPatch) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `rt-icon ${cls}`;
        b.title = label;
        b.setAttribute('aria-label', label);
        b.innerHTML = svg;
        b.onclick = async () => {
          b.disabled = true;
          const ok = await onUpdateRef.current(o, patch);
          if (ok) { b.classList.add('is-done'); b.title = `${label} ✓`; } else b.disabled = false;
        };
        return b;
      };
      if (needsDelivery(o)) row.append(mk('rt-icon--deliver', 'Mark as delivered', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>', { orderStatus: 'Delivered' }));
      if (!isPaid(o)) row.append(mk('rt-icon--paid', 'Mark as paid', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/></svg>', { paymentStatus: 'Paid' }));
      else { const p = document.createElement('span'); p.className = 'rt-paid'; p.textContent = '₹ Paid'; row.append(p); }
      wrap.append(t, prod, amt, addr, row);
      box.append(wrap);
    });
    info.current.setContent(box);
    info.current.open({ map, anchor: m });
  }, [plan]);

  // draw
  useEffect(() => {
    const map = mapRef.current;
    if (!sdk || !map) return;
    const shapes: any[] = [];
    const bounds = new sdk.LatLngBounds();
    const stops = plan?.stops ?? initialStops;
    const offset = plan?.fromMe ? 1 : 0;

    plan?.legs.forEach((leg) => leg.segs.forEach((s) => {
      s.path.forEach((p) => bounds.extend(p));
      const walking = s.mode !== 'DRIVE';
      shapes.push(new sdk.Polyline({ map, path: s.path, strokeColor: '#fff', strokeOpacity: 1, strokeWeight: walking ? 8 : 10, zIndex: 1, clickable: false }));
      if (!walking) {
        shapes.push(new sdk.Polyline({
          map, path: s.path, strokeColor: BRAND, strokeOpacity: 0.95, strokeWeight: 6, zIndex: 2, clickable: false,
          icons: [{ icon: { path: sdk.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2.4, strokeColor: '#fff', fillColor: '#fff', fillOpacity: 1, strokeWeight: 1 }, offset: '40px', repeat: '90px' }],
        }));
      } else {
        shapes.push(new sdk.Polyline({
          map, path: s.path, strokeOpacity: 0, zIndex: 2, clickable: false,
          icons: [{ icon: { path: sdk.SymbolPath.CIRCLE, scale: 3.2, fillColor: s.mode === 'LINE' ? '#7b5a4c' : WALK, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 1.2 }, offset: '0', repeat: '11px' }],
        }));
      }
    }));

    const sym = (fill: string) => ({ path: sdk.SymbolPath.CIRCLE, scale: 14, fillColor: fill, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 });
    const markers: any[] = [];
    if (plan?.fromMe) {
      bounds.extend(plan.origin);
      markers.push(new sdk.Marker({ map, position: plan.origin, title: 'Your location (A)', zIndex: 5, label: { text: 'A', color: '#fff', fontWeight: '700', fontSize: '13px' }, icon: sym(WALK) }));
    }
    const stopMarkers: any[] = [];
    stops.forEach((st, i) => {
      bounds.extend(st.point);
      const m = new sdk.Marker({
        map, position: st.point, zIndex: 10 + i, icon: sym(BRAND),
        label: { text: letter(i + offset), color: '#fff', fontWeight: '700', fontSize: '13px' },
        title: `Stop ${letter(i + offset)}: ${st.orders.map((o) => '#' + o.id).join(', ')}`,
      });
      m.addListener('click', () => openStop(i));
      markers.push(m);
      stopMarkers.push(m);
    });
    markerRefs.current = stopMarkers;
    fit.current = () => {
      if (bounds.isEmpty()) return;
      if (stops.length === 1 && !plan?.legs.length) { map.setCenter(stops[0].point); map.setZoom(16); } else map.fitBounds(bounds, 64);
    };
    fit.current();
    return () => { shapes.forEach((s) => s.setMap(null)); markers.forEach((m) => m.setMap(null)); info.current?.close(); };
  }, [sdk, plan, initialStops, openStop]);

  const locationHook = useMyLocation();
  const { request: requestLocation, dialog: locationDialog, busy: locating } = locationHook;
  const locate = () => {
    if (useMe) { setUseMe(false); return; }
    requestLocation((pos) => { setMe({ lat: pos.latitude, lng: pos.longitude }); setUseMe(true); });
  };

  const totals = useMemo(() => {
    const t = { driveD: 0, driveT: 0, walkD: 0, walkT: 0 };
    plan?.legs.forEach((l) => l.segs.forEach((s) => {
      if (s.mode === 'DRIVE') { t.driveD += s.distance; t.driveT += s.duration; } else { t.walkD += s.distance; t.walkT += s.duration; }
    }));
    return t;
  }, [plan]);
  const stops = plan?.stops ?? initialStops;
  const offset = plan?.fromMe ? 1 : 0;
  const legTo = (i: number) => plan?.legs.find((l) => l.to === i);

  return (
    <div className={`route-preview ${expanded ? 'is-expanded' : ''}`}>
      <div className="route-board__tools">
        <div>
          <strong>{busy ? 'Finding the best road route…' : plan ? 'Road route' : 'Delivery stops'}</strong>
          <p>{plan && !busy
            ? [totals.driveD > 0 && `${fmtDist(totals.driveD)} · ${fmtTime(totals.driveT)} by road`, totals.walkD > 0 && `${fmtDist(totals.walkD)} · ${fmtTime(totals.walkT)} on foot`].filter(Boolean).join('  +  ') || 'Single stop'
            : 'Routes follow real roads; places a vehicle cannot reach are shown as a footpath.'}</p>
        </div>
        <div className="route-board__buttons">
          <button type="button" className={`adm-btn adm-btn--ghost ${useMe ? 'is-on' : ''}`} aria-pressed={useMe} disabled={locating} onClick={locate}>
            <Crosshair size={16} /> {locating ? 'Finding you…' : useMe ? 'Starting from you' : 'Start from my location'}
          </button>
          {stops.length > 0 && <a className="adm-btn adm-btn--deliver" href={gmapsUrl(stops, plan?.fromMe ? plan.origin : undefined)} target="_blank" rel="noreferrer"><Navigation size={16} /> Open in Google Maps</a>}
        </div>
      </div>
      {locationDialog}
      <div className="route-legend" aria-hidden="true">
        <span><i className="route-legend__road" /> Road</span>
        <span><i className="route-legend__walk" /> Footpath (walk)</span>
      </div>
      {!mapsEnabled && <p className="route-board__note">Map preview requires a Google Maps key or VITE_MAP_PROVIDER=leaflet.</p>}
      <div className="route-board__body">
        {mapsEnabled && (
          <div className="route-board__mapwrap">
            <div className="route-board__map" ref={canvas} aria-label="Delivery route map" />
            {busy && <span className="route-board__busy" role="status">Calculating route…</span>}
            {message && showNote && <p className="route-board__popnote" role="status">{message}</p>}
            <div className="route-board__maptools">
              {message && (
                <button type="button" className="maptype__btn route-board__warnbtn" onClick={() => setShowNote((v) => !v)} aria-expanded={showNote} aria-label="Route information" title="Route information">
                  <AlertTriangle size={19} />
                </button>
              )}
              <MapTypeMenu value={mapType} onChange={setMapType} />
              <button type="button" className="maptype__btn" onClick={() => setExpanded(!expanded)} aria-pressed={expanded} aria-label={expanded ? 'Minimise map' : 'Maximise map'} title={expanded ? 'Minimise map' : 'Maximise map'}>
                {expanded ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
              </button>
            </div>
          </div>
        )}
        <ol className="route-board__stops" aria-label="Delivery stop sequence">
          {stops.map((st0, i) => {
            const st = fresh(st0);
            const leg = legTo(i);
            const walkOnly = leg?.segs.some((s) => s.mode !== 'DRIVE');
            return (
              <li key={st.orders[0].id}>
                <button type="button" className="route-board__number" onClick={() => openStop(i)} aria-label={`Show stop ${letter(i + offset)} on the map`} title="Show on map">{letter(i + offset)}</button>
                <div>
                  {leg && (
                    <div className="route-leg">
                      {leg.segs.map((s, k) => (
                        <span key={k} className={`route-leg__chip route-leg__chip--${s.mode === 'DRIVE' ? 'drive' : 'walk'}`}>
                          {s.mode === 'DRIVE' ? <Car size={13} /> : <Footprints size={13} />}
                          {s.mode === 'DRIVE' ? 'Drive' : s.mode === 'LINE' ? 'Walk (approx.)' : 'Walk'} {fmtDist(s.distance)} · {fmtTime(s.duration)}
                        </span>
                      ))}
                    </div>
                  )}
                  {st.orders.map((order) => {
                    const l = orderLine(order);
                    return (
                      <div className="route-board__stop" key={order.id}>
                        <div className="route-board__stop-head">
                          <strong>#{order.id} · {order.customerName}</strong>
                          <OrderActions order={order} onUpdate={onUpdate} />
                        </div>
                        <span className="route-board__prod">{l.name} · {l.text} · {formatPrice(order.totalAmount)}</span>
                        <small>{order.address}</small>
                      </div>
                    );
                  })}
                  <a className="route-board__link" href={stopUrl(st, Boolean(walkOnly))} target="_blank" rel="noreferrer"><MapPin size={13} /> {walkOnly ? 'Walking directions' : 'Directions'}</a>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export default function DeliveryRoutes({ orders, onShowUnpinned, onUpdate }: {
  orders: Order[]; onShowUnpinned?: () => void; onUpdate: (o: Order, patch: OrderPatch) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { stops, unmapped, pinned } = useMemo(() => {
    const pending = orders.filter(needsDelivery).sort((a, b) => a.id - b.id);
    const unmapped = pending.filter((order) => !orderPoint(order)).length;
    return { stops: collectStops(pending).slice(0, MAX_STOPS), unmapped, pinned: pending.length - unmapped };
  }, [orders]);

  return (
    <section className="adm-card route-board" aria-labelledby="route-board-title">
      <header className="route-board__header">
        <span className="route-board__icon"><RouteIcon size={24} aria-hidden="true" /></span>
        <div>
          <h2 id="route-board-title">Delivery route</h2>
          <p>{stops.length} stops · {pinned} orders with pins · {unmapped > 0 && onShowUnpinned
            ? <button type="button" className="route-board__unpinned" onClick={onShowUnpinned}>{unmapped} without pins – show them</button>
            : `${unmapped} without pins`}</p>
        </div>
        {stops.length > 0 && <button className="adm-btn adm-btn--deliver" type="button" aria-expanded={open} onClick={() => { setOpen(!open); setExpanded(false); }}>
          <MapPin size={16} /> {open ? 'Hide route' : 'View delivery map'}
        </button>}
      </header>
      {stops.length === 0 && <p className="route-board__note">No pending deliveries with a map pin. Use the address links in the orders list.</p>}
      {open && stops.length > 0 && <RoutePreview stops={stops} onUpdate={onUpdate} expanded={expanded} setExpanded={setExpanded} />}
    </section>
  );
}
