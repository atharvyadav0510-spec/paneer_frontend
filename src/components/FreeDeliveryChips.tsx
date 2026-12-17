import { CheckCircle2, Gift, Truck } from 'lucide-react';

interface Flags {
  freeDeliveryEligible: boolean;
  freeDeliveryGiven: boolean;
  freeDelivery: boolean;
}

/** Colour-coded chips for the three free-delivery flags (values come only from the API). */
export default function FreeDeliveryChips({ eligible, given, due, compact = false }: { eligible: boolean; given: boolean; due: boolean; compact?: boolean }) {
  return (
    <ul className={`fd-chips ${compact ? 'fd-chips--compact' : ''}`} aria-label="Free delivery status">
      <li className={`fd-chip ${eligible ? 'fd-chip--eligible' : 'fd-chip--off'}`}>
        <Gift size={14} aria-hidden="true" /> {eligible ? 'Eligible' : 'Not eligible'}
      </li>
      <li className={`fd-chip ${due ? 'fd-chip--due' : 'fd-chip--off'}`}>
        <Truck size={14} aria-hidden="true" /> {due ? 'Free delivery due' : 'Delivery not due'}
      </li>
      <li className={`fd-chip ${given ? 'fd-chip--given' : 'fd-chip--off'}`}>
        <CheckCircle2 size={14} aria-hidden="true" /> {given ? 'Given' : 'Not given yet'}
      </li>
    </ul>
  );
}

export type { Flags };
