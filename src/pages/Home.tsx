import { useEffect, useRef, useState, type ReactNode } from 'react';
import { imageUrl, imgProps } from '../api/images';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type Variants } from 'framer-motion';
import {
  ArrowRight, Check, ChefHat, ChevronDown, ClipboardCheck, Clock, Copy, Flame, Leaf, ListChecks, Mail, MapPin,
  MessageCircle, Milk, Package, Phone, Salad, Sandwich, Share2, ShieldCheck, Snowflake, Soup, Truck, Plus,
} from 'lucide-react';
import { config, hasContactInfo, onImageError, whatsappUrl } from '../api/client';
import { getProducts } from '../api/endpoints';
import BrushStroke, { InkDrops } from '../components/BrushStroke';
import { WhatsAppIcon } from '../components/WhatsAppButton';
import Button, { Loader } from '../components/Button';
import ProductCard from '../components/ProductCard';
import PaneerProcess3D from '../components/PaneerProcess3D';

import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatPrice, formatWeight, maxQuantity, type Product } from '../models/ProductModel';
import '../styles/Home.css';

/* ------------------------------------------------------------------ content
   ⚠️ Review every line before launch – keep only what is true for the business. */
const FEATURES = [
  { icon: Milk, label: 'शुद्ध दुधापासून तयार' },
  { icon: Leaf, label: 'भेसळविना' },
  { icon: ShieldCheck, label: 'उच्च गुणवत्ता' },
  { icon: Truck, label: 'ताजे आणि वेळेवर वितरण' },
];
const STEPS = [
  { icon: ListChecks, title: 'पनीर निवडा', text: 'आमचे पनीर पहा आणि हवे तितके प्रमाण निवडा.' },
  { icon: ClipboardCheck, title: 'माहिती भरा', text: 'नाव, मोबाईल नंबर आणि पत्ता द्या. लॉगिन करण्याची गरज नाही.' },
  { icon: Check, title: 'ऑर्डर निश्चित करा', text: 'ऑर्डर नोंदवली गेल्यावर तुम्हाला ऑर्डर क्रमांक मिळतो.' },
];
const QUALITY_POINTS = ['शुद्ध दुधापासून बनवलेले', 'कोणतीही भेसळ नाही', 'मऊ, ताजे आणि चविष्ट'];
const USES = [
  { icon: ChefHat, title: 'पनीर भुर्जी', text: 'नाश्त्यासाठी झटपट आणि चविष्ट पर्याय.' },
  { icon: Soup, title: 'पनीर बटर मसाला', text: 'क्रीमी ग्रेव्हीसह पोळी किंवा नानसोबत.' },
  { icon: Salad, title: 'मटर पनीर', text: 'रोजच्या जेवणासाठी घरगुती भाजी.' },
  { icon: Flame, title: 'पनीर टिक्का', text: 'मसाल्यात मुरवून तव्यावर किंवा ग्रिलवर.' },
  { icon: Sandwich, title: 'पनीर सँडविच / रोल', text: 'डब्यासाठी सोपा आणि पोटभर पर्याय.' },
  { icon: Leaf, title: 'पनीर पराठा', text: 'सारणासाठी कुस्करलेले पनीर.' },
];
const TIPS = [
  { icon: Snowflake, title: 'फ्रिजमध्ये ठेवा', text: 'पनीर थंड ठिकाणी, फ्रिजमध्ये साठवा.' },
  { icon: Package, title: 'स्वच्छ डब्यात', text: 'स्वच्छ आणि झाकण असलेल्या डब्यात ठेवा.' },
  { icon: Clock, title: 'ताजे असतानाच वापरा', text: 'शक्यतो ऑर्डर आल्यावर लवकर वापरा.' },
];
const FAQ = [
  { q: 'ऑर्डर करण्यासाठी लॉगिन किंवा नोंदणी आवश्यक आहे का?', a: 'नाही. नाव, मोबाईल नंबर आणि पत्ता देऊन तुम्ही थेट ऑर्डर करू शकता. लॉगिन ऐच्छिक आहे.' },
  { q: 'रेफरल लिंक म्हणजे काय?', a: 'कोणी शेअर केलेल्या लिंकमधून (उदा. ?ref=कोड) तुम्ही आलात, तर तो कोड तुमच्या ऑर्डरसोबत नोंदवला जातो. त्यासाठी तुम्हाला वेगळे काही करावे लागत नाही.' },
  { q: 'एका वेळी किती प्रमाण ऑर्डर करता येईल?', a: 'उपलब्ध साठ्यानुसार, एका ऑर्डरमध्ये जास्तीत जास्त २० पर्यंत.' },
  { q: 'ऑर्डर नोंदवली की काय दिसते?', a: 'ऑर्डर क्रमांक, एकूण रक्कम आणि ऑर्डरची स्थिती दिसते. सर्व्हरने ऑर्डर स्वीकारल्याची खात्री झाल्यावरच ही माहिती दाखवली जाते.' },
  { q: 'पनीर कसे साठवावे?', a: 'पनीर स्वच्छ झाकण असलेल्या डब्यात फ्रिजमध्ये ठेवा आणि शक्यतो लवकर वापरा.' },
];

/* --------------------------------------------------------------- animation */
const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } } };
const rise: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } },
};
const inView = { initial: 'hidden', whileInView: 'show', viewport: { once: true, margin: '-70px' } } as const;

/** Fades/slides in when entering and fades out gently when leaving. Only opacity + transform (cheap on phones). */
function ScrollSection({ id, className = '', children }: { id?: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const opacity = useTransform(scrollYProgress, [0, 0.12, 0.88, 1], [0, 1, 1, 0.2]);
  const y = useTransform(scrollYProgress, [0, 0.14, 0.86, 1], [32, 0, 0, -20]);
  return (
    <motion.section id={id} ref={ref} className={`section ${className}`} style={reduce ? undefined : { opacity, y }}>
      {children}
    </motion.section>
  );
}

function SectionHead({ eyebrow, title, light = false }: { eyebrow: string; title: ReactNode; light?: boolean }) {
  return (
    <motion.header className="section__head" variants={stagger} {...inView}>
      <motion.span variants={rise} className={`eyebrow ${light ? 'eyebrow--light' : ''}`}>{eyebrow}</motion.span>
      <motion.h2 variants={rise} className={`section__title ${light ? 'section__title--light' : ''}`}>{title}</motion.h2>
      <BrushStroke variant="underline" tone={light ? 'cream' : 'saffron'} />
    </motion.header>
  );
}

export default function Home() {
  const [product, setProduct] = useState<Product | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [showBar, setShowBar] = useState(false);
  const [copied, setCopied] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { buyNow } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { hash } = useLocation();

  const load = () => {
    setStatus('loading');
    getProducts()
      .then((list) => {
        setProduct(list[0] ?? null);
        setStatus('ready');
      })
      .catch((e: Error) => {
        setError(e.message);
        setStatus('error');
      });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);

  // hero parallax + fade-out while scrolling away
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const sceneY = useTransform(scrollYProgress, [0, 1], ['0%', '9%']);
  const textOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -36]);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (y) => setShowBar(y > 560));

  const soldOut = product ? maxQuantity(product) === 0 : false;

  const orderNow = () => {
    if (product && !soldOut) {
      buyNow(product, 1);
      navigate('/checkout');
    } else {
      document.getElementById('product')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // deep links (/#story) once async content has rendered
  useEffect(() => {
    if (status !== 'loading' && hash) {
      const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150);
      return () => clearTimeout(t);
    }
  }, [status, hash]);

  const copyLink = async () => {
    if (!user?.referralLink) return;
    try {
      await navigator.clipboard.writeText(user.referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('ही लिंक कॉपी करा:', user.referralLink);
    }
  };

  const { phone, whatsapp, email, address } = config.contact;

  return (
    <div className="home">
      {/* ================================================================ HERO */}
      <section className="hero" ref={heroRef} aria-labelledby="hero-title" style={{ ['--hero-bg' as string]: `url(${imageUrl('hero/banner-bg')})` }}>
        <div className="hero__bg" aria-hidden="true" />
        <BrushStroke variant="arc" className="hero__arc" immediate delay={0.2} duration={1.5} opacity={0.85} />

        <div className="container hero__inner">
          <motion.div className="hero__text" variants={stagger} initial="hidden" animate="show" style={reduce ? undefined : { opacity: textOpacity, y: textY }}>
            <motion.span variants={rise} className="hero__badge"><Leaf size={16} /> शुद्ध • नैसर्गिक • न मिसळलेले</motion.span>
            <motion.h1 variants={rise} id="hero-title" className="hero__title">
              <span className="hero__line">शुद्ध आणि ताजे घरगुती</span>
              <span className="hero__accent-wrap">
                <span className="hero__accent">पनीर</span>
                <BrushStroke variant="swoosh" className="hero__swoosh" immediate delay={0.9} duration={1.2} />
                <InkDrops className="hero__drops" />
              </span>
            </motion.h1>
            <motion.p variants={rise} className="hero__lead">
              घरगुती शुद्ध दुधापासून, कोणत्याही भेसळीविना तयार केलेले ताजे पनीर. लॉगिन न करता थेट ऑर्डर करा.
            </motion.p>
            <motion.div variants={rise} className="hero__ctas">
              <Button size="lg" to="/#product">आता पनीर ऑर्डर करा <ArrowRight size={20} /></Button>
              <Button size="lg" variant="secondary" to="/#story">आमच्याबद्दल जाणून घ्या</Button>
            </motion.div>
          </motion.div>

          <motion.div className="hero__scene" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}>
            <motion.img className="hero__scene-img" {...imgProps('hero/farm-scene')} alt="सकाळच्या उन्हात कुरणात चरणाऱ्या गायी" fetchPriority="high" style={reduce ? undefined : { y: sceneY }} />
          </motion.div>
        </div>

        <a className="hero__scroll" href="#features" aria-label="खाली स्क्रोल करा"><ChevronDown size={20} /></a>
      </section>

      {/* ============================================================ FEATURES */}
      <section id="features" className="features">
        <motion.ul className="container features__list" variants={stagger} {...inView}>
          {FEATURES.map(({ icon: Icon, label }) => (
            <motion.li key={label} variants={rise} className="features__item"><Icon size={34} strokeWidth={1.5} /><span>{label}</span></motion.li>
          ))}
        </motion.ul>
      </section>

      {/* ====================================================== PANEER PROCESS */}
      <PaneerProcess3D />

      {/* ============================================================ PRODUCT */}
      <ScrollSection id="product" className="product">
        <div className="container">
          <SectionHead eyebrow="आमचे पनीर" title="ताजे पनीर, थेट तुमच्यापर्यंत" />
          {status === 'loading' && <Loader label="उत्पादन लोड होत आहे…" />}
          {status === 'error' && (
            <div className="notice">
              <p>{error || 'उत्पादन लोड करता आले नाही.'}</p>
              <Button variant="secondary" onClick={load}>पुन्हा प्रयत्न करा</Button>
            </div>
          )}
          {status === 'ready' && !product && <div className="notice"><p>सध्या कोणतेही उत्पादन उपलब्ध नाही.</p></div>}
          {product && (
            <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
              <ProductCard product={product} />
            </motion.div>
          )}
        </div>
      </ScrollSection>

      {/* ================================================================ HOW */}
      <ScrollSection id="how" className="how">
        <div className="container">
          <SectionHead eyebrow="सोपी पद्धत" title="ऑर्डर कशी करायची?" />
          <motion.ol className="how__steps" variants={stagger} {...inView}>
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <motion.li key={title} variants={rise} className="how__step">
                <span className="how__num">{i + 1}</span>
                <span className="how__icon"><Icon size={26} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </motion.li>
            ))}
          </motion.ol>
          <div className="how__cta"><Button size="lg" onClick={orderNow}>आता पनीर ऑर्डर करा <ArrowRight size={20} /></Button></div>
        </div>
      </ScrollSection>

      {/* ============================================================ QUALITY */}
      <ScrollSection id="quality" className="quality">
        <div className="container quality__grid">
          <motion.div className="quality__media" initial={{ opacity: 0, scale: 0.94 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
            <img {...imgProps('products/paneer-bowl')} alt="लाकडी वाटीतील पनीरचे तुकडे" loading="lazy" decoding="async" onError={onImageError} />
          </motion.div>
          <div>
            <SectionHead eyebrow="गुणवत्ता" title={<>आमचे पनीर<br />का खास आहे?</>} />
            <motion.ul className="quality__list" variants={stagger} {...inView}>
              {QUALITY_POINTS.map((p) => (
                <motion.li key={p} variants={rise}><span className="quality__check"><Check size={16} strokeWidth={3} /></span>{p}</motion.li>
              ))}
            </motion.ul>
          </div>
        </div>
      </ScrollSection>

      {/* =============================================================== USES */}
      <ScrollSection id="uses" className="uses">
        <div className="container">
          <SectionHead eyebrow="स्वयंपाकघरात" title="पनीरचे आवडते उपयोग" />
          <motion.ul className="uses__grid" variants={stagger} {...inView}>
            {USES.map(({ icon: Icon, title, text }) => (
              <motion.li key={title} variants={rise} className="uses__card">
                <span className="uses__icon"><Icon size={24} /></span>
                <div><h3>{title}</h3><p>{text}</p></div>
              </motion.li>
            ))}
          </motion.ul>

          <motion.div className="tips" variants={stagger} {...inView}>
            <motion.h3 variants={rise} className="tips__title">साठवणुकीच्या सोप्या टिप्स</motion.h3>
            <ul>
              {TIPS.map(({ icon: Icon, title, text }) => (
                <motion.li key={title} variants={rise}><Icon size={22} /><div><strong>{title}</strong><span>{text}</span></div></motion.li>
              ))}
            </ul>
          </motion.div>
        </div>
      </ScrollSection>

      {/* =============================================================== STORY */}
      <ScrollSection id="story" className="story">
        <BrushStroke variant="wave" tone="saffron" className="story__wave" opacity={0.55} />
        <div className="container story__grid">
          <motion.div className="story__inner" variants={stagger} {...inView}>
            <motion.span variants={rise} className="eyebrow eyebrow--light">आमची कथा</motion.span>
            <motion.h2 variants={rise} className="section__title section__title--light">यादव बंधु — एक नवी सुरुवात</motion.h2>
            {/* <motion.p variants={rise} className="story__text">
              यादव बंधु हा पनीर तयार करणारा आणि विकणारा एक नवीन व्यवसाय आहे. आम्ही सध्या एकच उत्पादन देतो — शुद्ध पनीर — आणि ते ताजे, साधे आणि विश्वासार्ह पद्धतीने तुमच्यापर्यंत पोहोचवण्यावर आमचे लक्ष आहे.
            </motion.p> */}
            <motion.p variants={rise} className="story__text">
              यादव बंधू पनीर येथे आम्ही ताज्या व शुद्ध दुधापासून घरगुती पद्धतीने स्वच्छ, ताजे आणि चविष्ट पनीर तयार करतो. आपल्या कुटुंबाच्या आरोग्यासाठी भेसळमुक्त पनीरची निवड करा.
            </motion.p>
            <motion.div variants={rise}><Button variant="light" size="lg" to="/#product">पनीर पहा <ArrowRight size={20} /></Button></motion.div>
          </motion.div>
          <motion.div className="story__media" initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
            <img {...imgProps('banners/cows')} alt="कुरणात चरणाऱ्या गायी" loading="lazy" decoding="async" />
          </motion.div>
        </div>
      </ScrollSection>

      {/* ============================================================ REFERRAL */}
      <ScrollSection id="referral" className="referral">
        <motion.div className="container referral__card" variants={stagger} {...inView}>
          <motion.div variants={rise} className="referral__icon"><Share2 size={28} /></motion.div>
          <div className="referral__body">
            <motion.h2 variants={rise} className="referral__title">तुमची रेफरल लिंक शेअर करा</motion.h2>
            {user?.referralLink ? (
              <>
                <motion.p variants={rise}>ही लिंक तुमच्या ओळखीच्या लोकांना पाठवा. त्यांच्या ऑर्डरसोबत तुमचा रेफरल कोड (<strong>{user.referralCode}</strong>) नोंदवला जाईल.</motion.p>
                <motion.div variants={rise} className="referral__link">
                  <input readOnly value={user.referralLink} aria-label="तुमची रेफरल लिंक" onFocus={(e) => e.currentTarget.select()} />
                  <Button size="sm" variant="secondary" onClick={copyLink}>{copied ? <><Check size={16} /> कॉपी झाली</> : <><Copy size={16} /> कॉपी करा</>}</Button>
                </motion.div>
                <motion.div variants={rise}>
                  <a className="btn btn--primary btn--sm" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`यादव बंधु – शुद्ध पनीर ऑर्डर करा: ${user.referralLink}`)}`}>
                    <MessageCircle size={18} /> व्हॉट्सअ‍ॅपवर शेअर करा
                  </a>
                </motion.div>
              </>
            ) : user ? (
              <motion.p variants={rise}>तुमची रेफरल लिंक लोड होत आहे… काही क्षणांनी पृष्ठ पुन्हा उघडा.</motion.p>
            ) : (
              <>
                <motion.p variants={rise}>लॉगिन करा आणि तुमची स्वतःची रेफरल लिंक मिळवा. ती शेअर करा — त्या लिंकवरून आलेल्या ऑर्डरसोबत तुमचा कोड नोंदवला जाईल.</motion.p>
                <motion.div variants={rise}><Button to="/login" size="sm">लॉगिन करा</Button></motion.div>
              </>
            )}
          </div>
        </motion.div>
      </ScrollSection>

      {/* ================================================================= FAQ */}
      <ScrollSection id="faq" className="faq">
        <div className="container faq__inner">
          <SectionHead eyebrow="प्रश्न व उत्तरे" title="तुमचे प्रश्न" />
          <motion.div className="faq__list" variants={stagger} {...inView}>
            {FAQ.map((f) => (
              <motion.details key={f.q} variants={rise} className="faq__item">
                <summary><span>{f.q}</span><Plus size={20} aria-hidden="true" /></summary>
                <p>{f.a}</p>
              </motion.details>
            ))}
          </motion.div>
        </div>
      </ScrollSection>

      {/* ============================================================== ORDER */}
      <ScrollSection id="order" className="order">
        <motion.div className="container order__card" variants={stagger} {...inView}>
          <BrushStroke variant="arc" tone="cream" className="order__arc" opacity={0.35} />
          <div className="order__text">
            <motion.h2 variants={rise} className="order__title">आजच ताजे पनीर मागवा</motion.h2>
            <motion.p variants={rise}>लॉगिन करण्याची गरज नाही. नाव, मोबाईल नंबर आणि पत्ता द्या — ऑर्डर तयार.</motion.p>
            <motion.div variants={rise}>
              <Button variant="light" size="lg" onClick={orderNow}>आता पनीर ऑर्डर करा <ArrowRight size={20} /></Button>
            </motion.div>
          </div>
          <motion.img variants={rise} className="order__img" {...imgProps('banners/dairy-basket')} alt="टोपलीतील पनीर आणि दुग्धजन्य पदार्थ" loading="lazy" decoding="async" />
        </motion.div>
      </ScrollSection>

      {/* ============================================================ CONTACT */}
      <ScrollSection id="contact" className="contact">
        <div className="container">
          <SectionHead eyebrow="संपर्क" title="आमच्याशी बोला" />
          {hasContactInfo ? (
            <ul className="contact__list">
              {phone && <li><a href={`tel:${phone}`}><Phone size={22} /><span><small>फोन</small>{phone}</span></a></li>}
              {whatsapp && <li><a className="contact__wa" href={whatsappUrl() ?? '#'} target="_blank" rel="noreferrer"><WhatsAppIcon size={26} /><span><small>व्हॉट्सअ‍ॅपवर पनीर ऑर्डर करा</small>{whatsapp}</span></a></li>}
              {email && <li><a href={`mailto:${email}`}><Mail size={22} /><span><small>ईमेल</small>{email}</span></a></li>}
              {address && <li><div><MapPin size={22} /><span><small>पत्ता</small>{address}</span></div></li>}
            </ul>
          ) : (
            <p className="contact__empty">संपर्क माहिती लवकरच उपलब्ध होईल. तोपर्यंत तुम्ही वरून थेट ऑर्डर करू शकता. <Link to="/#product">पनीर पहा</Link></p>
          )}
        </div>
      </ScrollSection>

      {/* ----------------------------------------------- sticky mobile order bar */}
      <div className={`stickybar ${showBar ? 'is-visible' : ''}`} aria-hidden={!showBar}>
        <div className="stickybar__price">
          {product ? (<><strong>{formatPrice(product.price)}</strong><span>/ {formatWeight(product.weight, 'mr')}</span></>) : <span>शुद्ध पनीर</span>}
        </div>
        <Button onClick={orderNow} tabIndex={showBar ? 0 : -1} disabled={soldOut}>ऑर्डर करा <ArrowRight size={18} /></Button>
      </div>
    </div>
  );
}
