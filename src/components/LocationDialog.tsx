import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Crosshair, LockKeyhole, MapPinOff, ShieldCheck, X } from 'lucide-react';
import '../styles/LocationDialog.css';

export interface MyLocation {
  latitude: number;
  longitude: number;
  /** metres */
  accuracy: number;
}
type Step = 'ask' | 'denied' | 'error' | 'insecure' | 'unsupported';

const COPY: Record<Step, { title: string; body: string }> = {
  ask: { title: 'Share your location?', body: 'We use it only to pin your position on the map. Your browser will ask for permission next — choose “Allow”.' },
  denied: { title: 'Location is blocked', body: 'Your browser is blocking location for this site. A website cannot switch this on by itself, but it only takes a few seconds:' },
  error: { title: 'Could not get your location', body: 'Your device did not return a position (weak GPS/signal or it took too long). Move to an open spot and try again.' },
  insecure: { title: 'Secure connection needed', body: 'Browsers only share location on secure (https) pages. Please open the site with https://.' },
  unsupported: { title: 'Location not supported', body: 'This browser cannot share its location.' },
};

/**
 * "Use my location" with an in-app popup:
 *  - asks first (explains why) → then triggers the browser’s own permission prompt,
 *  - when blocked, shows how to unblock and continues automatically once it is allowed,
 *  - works the same for customers and admins.
 * Usage: const { request, dialog, busy } = useMyLocation();  request((pos) => …);  render {dialog}.
 */
export function useMyLocation(onCancel?: () => void): { request: (onFound: (pos: MyLocation) => void) => void; dialog: ReactNode; busy: boolean } {
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const found = useRef<(pos: MyLocation) => void>(() => undefined);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);

  const fetchPosition = useCallback(() => {
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!live.current) return;
        setBusy(false);
        setStep(null);
        found.current({ latitude: Number(coords.latitude.toFixed(6)), longitude: Number(coords.longitude.toFixed(6)), accuracy: Math.round(coords.accuracy) });
      },
      (err) => {
        if (!live.current) return;
        setBusy(false);
        setStep(err.code === 1 ? 'denied' : 'error');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  }, []);

  const request = useCallback((onFound: (pos: MyLocation) => void) => {
    found.current = onFound;
    if (!window.isSecureContext) { setStep('insecure'); return; }
    if (!navigator.geolocation) { setStep('unsupported'); return; }
    const decide = (state: PermissionState | 'unknown') => {
      if (state === 'granted') fetchPosition();
      else if (state === 'denied') setStep('denied');
      else setStep('ask');
    };
    if (navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' }).then((p) => decide(p.state), () => decide('unknown'));
    } else decide('unknown');
  }, [fetchPosition]);

  // blocked → continue by itself as soon as the user allows it in browser settings
  useEffect(() => {
    if (step !== 'denied' || !navigator.permissions?.query) return;
    let status: PermissionStatus | undefined;
    const onChange = () => { if (status?.state === 'granted') fetchPosition(); };
    navigator.permissions.query({ name: 'geolocation' }).then((p) => { status = p; p.addEventListener('change', onChange); }, () => undefined);
    return () => status?.removeEventListener('change', onChange);
  }, [step, fetchPosition]);

  const close = useCallback(() => { setStep(null); setBusy(false); onCancel?.(); }, [onCancel]);

  useEffect(() => {
    if (!step) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [step, close]);

  const retry = () => {
    // re-check: the user may have unblocked it meanwhile
    if (navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' }).then((p) => (p.state === 'denied' ? setStep('denied') : fetchPosition()), fetchPosition);
    } else fetchPosition();
  };

  const dialog = step && createPortal(
    <div className="locdlg" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="locdlg__box" role="dialog" aria-modal="true" aria-labelledby="locdlg-title">
        <button type="button" className="locdlg__close" onClick={close} aria-label="Close"><X size={20} /></button>
        <span className={`locdlg__icon locdlg__icon--${step}`}>
          {step === 'ask' ? <Crosshair size={30} /> : step === 'denied' ? <LockKeyhole size={30} /> : <MapPinOff size={30} />}
        </span>
        <h2 id="locdlg-title">{COPY[step].title}</h2>
        <p>{COPY[step].body}</p>
        {step === 'ask' && <p className="locdlg__note"><ShieldCheck size={16} /> Your location is not stored on this device and is only used for this order/route.</p>}
        {step === 'denied' && (
          <ol className="locdlg__steps">
            <li>Tap the <strong>lock / tune icon</strong> next to the web address.</li>
            <li>Open <strong>Permissions / Site settings</strong> → <strong>Location</strong>.</li>
            <li>Choose <strong>Allow</strong>, then come back here.</li>
          </ol>
        )}
        <div className="locdlg__actions">
          {step === 'ask' && <button type="button" className="locdlg__btn locdlg__btn--primary" onClick={fetchPosition} disabled={busy}>{busy ? 'Finding you…' : 'Allow location'}</button>}
          {(step === 'denied' || step === 'error') && <button type="button" className="locdlg__btn locdlg__btn--primary" onClick={retry} disabled={busy}>{busy ? 'Finding you…' : 'Try again'}</button>}
          <button type="button" className="locdlg__btn" onClick={close}>{step === 'ask' ? 'Not now' : 'Choose another way'}</button>
        </div>
        {step === 'denied' && <p className="locdlg__note">It continues automatically once you allow it.</p>}
      </div>
    </div>,
    document.body,
  );

  return { request, dialog, busy };
}
