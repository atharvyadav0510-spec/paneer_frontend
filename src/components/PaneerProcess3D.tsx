import { motion, useReducedMotion } from 'framer-motion';
import { useState } from 'react';
import { Check, Droplets, PackageCheck, Sparkles } from 'lucide-react';
import '../styles/PaneerProcess3D.css';

const stages = [
  { title: 'ताजे दूध', detail: 'शुद्ध दूध स्वच्छ भांड्यात घेतले जाते.', icon: Droplets, label: '01' },
  { title: 'दूध गरम करणे', detail: 'दूध योग्य तापमानापर्यंत गरम केले जाते.', icon: Sparkles, label: '02' },
  { title: 'पनीर तयार करणे', detail: 'दूध फाटल्यानंतर पनीरचा भाग वेगळा केला जातो.', icon: Check, label: '03' },
  { title: 'पॅकिंग', detail: 'तयार पनीर स्वच्छ पॅकमध्ये भरले जाते.', icon: PackageCheck, label: '04' },
];

export default function PaneerProcess3D() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const CurrentIcon = stages[active].icon;

  return (
    <section className="paneer3d section" id="process" aria-labelledby="paneer3d-title">
      <div className="container paneer3d__layout">
        <div className="paneer3d__copy">
          <span className="eyebrow">दुधापासून तुमच्या घरापर्यंत</span>
          <h2 className="section__title" id="paneer3d-title">पनीर तयार होण्याचा प्रवास</h2>
          <p className="paneer3d__intro">ताज्या दुधापासून पॅकिंगपर्यंतची प्रक्रिया टप्प्याटप्प्याने पाहा.</p>
          <div className="paneer3d__steps" role="tablist" aria-label="पनीर तयार करण्याचे टप्पे">
            {stages.map((stage, index) => {
              const Icon = stage.icon;
              return (
                <button
                  className={`paneer3d__step ${active === index ? 'is-active' : ''}`}
                  key={stage.label}
                  type="button"
                  role="tab"
                  aria-selected={active === index}
                  onClick={() => setActive(index)}
                >
                  <span className="paneer3d__step-number">{stage.label}</span>
                  <span className="paneer3d__step-icon"><Icon size={19} /></span>
                  <span className="paneer3d__step-text"><strong>{stage.title}</strong><small>{stage.detail}</small></span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`paneer3d__visual paneer3d__visual--stage-${active + 1}`} aria-live="polite">
          <div className="paneer3d__glow" />
          <div className="paneer3d__orbit paneer3d__orbit--one" />
          <div className="paneer3d__orbit paneer3d__orbit--two" />
          <motion.div className="paneer3d__scene" animate={reduce ? undefined : { rotateY: [0, 4, 0, -4, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}>
            <div className="paneer3d__milk-can"><div className="paneer3d__can-lid" /><div className="paneer3d__can-body"><span>FRESH MILK</span></div></div>
            <div className="paneer3d__bowl"><div className="paneer3d__curd"><i /><i /><i /><i /><i /></div></div>
            <div className="paneer3d__cloth"><div className="paneer3d__curd-block"><i /><i /><i /></div></div>
            <motion.div className="paneer3d__pack" animate={reduce ? undefined : { y: [0, -9, 0], rotateZ: [-2, 2, -2] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
              <div className="paneer3d__pack-seal" />
              <span className="paneer3d__brand">यादव बंधू</span>
              <strong>FRESH<br />PANEER</strong>
              <div className="paneer3d__pack-cubes"><i /><i /><i /></div>
              <small>घरगुती • ताजे • स्वादिष्ट</small>
            </motion.div>
            <div className="paneer3d__cube paneer3d__cube--a" />
            <div className="paneer3d__cube paneer3d__cube--b" />
            <div className="paneer3d__cube paneer3d__cube--c" />
          </motion.div>
          <div className="paneer3d__caption"><span className="paneer3d__caption-icon"><CurrentIcon size={18} /></span><div><small>सध्याचा टप्पा</small><strong>{stages[active].title}</strong></div><span className="paneer3d__caption-count">{stages[active].label} / 04</span></div>
        </div>
      </div>
    </section>
  );
}
