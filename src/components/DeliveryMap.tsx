import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin } from 'lucide-react';
import { useMyLocation } from './LocationDialog';
import MapTypeMenu from './MapTypeMenu';
import type { DeliveryCoordinates } from '../models/OrderModel';
import '../styles/DeliveryMap.css';

import { loadMaps, mapsEnabled, type MapType, type MapInstance } from '../api/maps';

const defaultCenter = { lat: 17.68, lng: 74.02 };

interface Props {
  value: DeliveryCoordinates | null;
  onChange: (coordinates: DeliveryCoordinates | null) => void;
  disabled: boolean;
}

export default function DeliveryMap({ value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<MapType>('roadmap');
  const [message, setMessage] = useState('');
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const initialCenter = useRef(defaultCenter);

  useEffect(() => {
    if (!open || !mapsEnabled) return;
    let disposed = false;
    let click: ReturnType<MapInstance['addListener']> | undefined;
    loadMaps().then((maps) => {
      if (disposed || !canvas.current) return;
      const instance = new maps.Map(canvas.current, {
        center: initialCenter.current,
        zoom: initialCenter.current === defaultCenter ? 13 : 17,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: 'cooperative',
      });
      map.current = instance;
      click = instance.addListener('click', ({ latLng }) => {
        if (latLng) instance.setCenter(latLng.toJSON());
      });
      setReady(true);
    }).catch(() => {
      if (!disposed) setMessage('The map is unavailable. You can continue with your written address.');
    });
    return () => {
      disposed = true;
      click?.remove();
      map.current = null;
    };
  }, [open]);

  const { request, dialog: locationDialog, busy: locating } = useMyLocation();
  const useMyPosition = () => request(({ latitude, longitude, accuracy: acc }) => { setAccuracy(acc); setMessage(''); onChange({ latitude, longitude }); });
  const centerOnMe = () => request(({ latitude, longitude }) => {
    map.current?.setCenter({ lat: latitude, lng: longitude });
    map.current?.setZoom(18);
  });

  const close = () => {
    setOpen(false);
    setReady(false);
    setView('roadmap');
    setMessage('');
  };


  return (
    <section className="delivery-map" aria-labelledby="delivery-map-title">
      {locationDialog}
      <div className="delivery-map__heading">
        <MapPin size={20} aria-hidden="true" />
        <h3 id="delivery-map-title">Delivery pin <small>Optional</small></h3>
      </div>
      {!open && (
        <p role="status">{value ? `Delivery location saved${accuracy ? ` (accurate to about ${accuracy} m)` : ''}.` : 'Share your location to help us find your address quickly.'}</p>
      )}
      {!open && message && <p className="delivery-map__error" role="alert">{message}</p>}
      {!open && (
        <div className="delivery-map__actions">
          <button type="button" className="btn btn--primary" disabled={disabled || locating} onClick={useMyPosition}>
            <Crosshair size={18} /> {locating ? 'Finding you…' : value ? 'Update my location' : 'Use my current location'}
          </button>
          {mapsEnabled && <button type="button" className="btn btn--secondary" disabled={disabled} onClick={() => {
            initialCenter.current = value ? { lat: value.latitude, lng: value.longitude } : defaultCenter;
            setOpen(true);
          }}>{value ? 'Fine-tune on map' : 'Choose on map'}</button>}
          {value && <button type="button" className="btn btn--secondary" disabled={disabled} onClick={() => { onChange(null); setAccuracy(null); }}>Remove</button>}
        </div>
      )}
      {open && (
        <>
          {message && <p className="delivery-map__error" role="alert">{message}</p>}
          <div className="delivery-map__frame">
            <div className="delivery-map__canvas" ref={canvas} />
            {ready && <div className="delivery-map__type"><MapTypeMenu value={view} onChange={(t) => { map.current?.setMapTypeId(t); setView(t); }} disabled={disabled} /></div>}
            {ready && <MapPin className="delivery-map__pin" size={36} fill="currentColor" aria-hidden="true" />}
            {!ready && !message && <p className="delivery-map__loading" role="status">Loading map…</p>}
          </div>
          <button type="button" className="btn btn--secondary btn--sm delivery-map__me" disabled={!ready || disabled || locating} onClick={centerOnMe}>
            <Crosshair size={16} /> {locating ? 'Finding you…' : 'Go to my current location'}
          </button>
          <p>Move the map or tap a spot to position the pin, then select Confirm pin.</p>
          <div className="delivery-map__actions">
            <button type="button" className="btn btn--primary" disabled={!ready || disabled} onClick={() => {
              const point = map.current?.getCenter()?.toJSON();
              if (!point) return;
              onChange({ latitude: Number(point.lat.toFixed(6)), longitude: Number(point.lng.toFixed(6)) });
              close();
            }}>Confirm pin</button>
            <button type="button" className="btn btn--secondary" onClick={close}>Cancel</button>
          </div>
        </>
      )}
    </section>
  );
}
