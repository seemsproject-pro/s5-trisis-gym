import React, { useState, useEffect, useRef } from 'react';

/**
 * 1. ScrollReveal — Kombinasi JavaScript IntersectionObserver + Animate.css Keyframes
 * Memicu animasi secara presisi saat elemen masuk ke viewport ketika layar di-scroll.
 */
function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function ScrollReveal({
  children,
  animation = 'animate__fadeInUp',
  delay = 0,
  duration = 650,
  threshold = 0.14,
  className = '',
  once = true
}) {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(() => prefersReducedMotion());

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (once) observer.unobserve(el);
        } else if (!once) {
          setIsVisible(false);
        }
      },
      { threshold, rootMargin: '0px 0px -30px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, once]);

  return (
    <div
      ref={ref}
      style={{
        animationDuration: `${duration}ms`,
        animationDelay: `${delay}ms`,
        animationFillMode: 'both'
      }}
      className={`${className} ${isVisible ? `animate__animated ${animation}` : 'opacity-0 translate-y-4'}`}
    >
      {children}
    </div>
  );
}

/**
 * 2. Tilt3DCard — Efek 3D Interaktif berbasis JavaScript Mouse-Tracking + Spotlight Glare
 * Merespons posisi kursor secara halus menggunakan requestAnimationFrame.
 */
export function Tilt3DCard({
  children,
  intensity = 8,
  scale = 1.015,
  glare = true,
  className = '',
  onClick
}) {
  const cardRef = useRef(null);
  const frameRef = useRef(null);
  const [style, setStyle] = useState({
    transform: 'perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
    transition: 'transform 400ms cubic-bezier(0.22, 1, 0.36, 1)'
  });
  const [glareStyle, setGlareStyle] = useState({ opacity: 0, x: 50, y: 50 });

  const handleMouseMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia?.('(hover: none)').matches) return;

    const rect = el.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const xPct = clientX / rect.width;
    const yPct = clientY / rect.height;

    const rotateY = (xPct - 0.5) * intensity * 2;
    const rotateX = (0.5 - yPct) * intensity * 2;

    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      setStyle({
        transform: `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(${scale}, ${scale}, ${scale})`,
        transition: 'transform 80ms linear'
      });
      if (glare) {
        setGlareStyle({
          opacity: 0.14,
          x: Math.round(xPct * 100),
          y: Math.round(yPct * 100)
        });
      }
    });
  };

  const handleMouseLeave = () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    setStyle({
      transform: 'perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
      transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)'
    });
    setGlareStyle((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={style}
      className={`relative will-change-transform ${className}`}
    >
      {glare && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 transition-opacity duration-300"
          style={{
            opacity: glareStyle.opacity,
            background: `radial-gradient(360px circle at ${glareStyle.x}% ${glareStyle.y}%, rgba(255, 255, 255, 0.22), transparent 70%)`
          }}
        />
      )}
      {children}
    </div>
  );
}

/**
 * 3. AnimatedCounter — Animasi Angka Berjalan berbasis JavaScript requestAnimationFrame
 * Menghitung angka dari 0 hingga target dengan kurva easeOutExpo saat masuk layar.
 */
export function AnimatedCounter({
  value = 0,
  duration = 1100,
  decimals = 0,
  prefix = '',
  suffix = '',
  formatLocale = false,
  className = ''
}) {
  const ref = useRef(null);
  const reducedMotion = prefersReducedMotion();
  const [displayVal, setDisplayVal] = useState(() => (reducedMotion ? Number(value) || 0 : 0));
  const [hasStarted, setHasStarted] = useState(() => reducedMotion);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHasStarted(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  useEffect(() => {
    const target = Number(value) || 0;
    if (!hasStarted || reducedMotion) return;

    let startTime = null;
    let rafId = null;

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutExpo curve
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplayVal(target * eased);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayVal(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, duration, hasStarted, reducedMotion]);

  const effectiveVal = reducedMotion ? (Number(value) || 0) : displayVal;
  const formatted = decimals > 0
    ? effectiveVal.toFixed(decimals)
    : formatLocale
    ? Math.round(effectiveVal).toLocaleString('id-ID')
    : String(Math.round(effectiveVal));

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}{formatted}{suffix}
    </span>
  );
}

