import { useEffect, useRef, useState } from 'react';
import { Check, Layers, Map as MapIcon, Mountain, Satellite } from 'lucide-react';
import type { MapType } from '../api/maps';
import '../styles/MapTypeMenu.css';

const OPTIONS: { value: MapType; label: string; icon: typeof MapIcon }[] = [
  { value: 'roadmap', label: 'Street', icon: MapIcon },
  { value: 'terrain', label: 'Terrain', icon: Mountain },
  { value: 'satellite', label: 'Satellite', icon: Satellite },
  { value: 'hybrid', label: 'Hybrid', icon: Layers },
];

/** One small "layers" button; the four map views open as a compact list (like Google Maps). */
export default function MapTypeMenu({ value, onChange, disabled }: { value: MapType; onChange: (v: MapType) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open]);

  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0];
  return (
    <div className="maptype" ref={root}>
      <button type="button" className="maptype__btn" aria-haspopup="menu" aria-expanded={open} aria-label={`Map type: ${current.label}`} title="Map type" disabled={disabled} onClick={() => setOpen((v) => !v)}>
        <Layers size={20} />
      </button>
      {open && (
        <ul className="maptype__menu" role="menu" aria-label="Map type">
          {OPTIONS.map(({ value: v, label, icon: Icon }) => (
            <li key={v} role="none">
              <button type="button" role="menuitemradio" aria-checked={v === value} className={`maptype__item ${v === value ? 'is-on' : ''}`} onClick={() => { onChange(v); setOpen(false); }}>
                <Icon size={16} /> {label} {v === value && <Check size={15} className="maptype__check" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
