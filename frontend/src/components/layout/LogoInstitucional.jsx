import { useState } from 'react';

const FUENTES_LOGO = ['/images/logo-fich.png', '/images/logo-fich.jpg'];

export default function LogoInstitucional({ className = 'h-12 w-12', imageClassName = '' }) {
  const [indiceFuente, setIndiceFuente] = useState(0);

  if (indiceFuente >= FUENTES_LOGO.length) {
    return (
      <svg
        viewBox="0 0 48 48"
        role="img"
        aria-label="Emblema institucional FICH UAGRM"
        className={`${className} shrink-0`}
        fill="none"
      >
        <path d="M24 3 42 10v12c0 11-7.5 18.5-18 23C13.5 40.5 6 33 6 22V10L24 3Z" fill="white" />
        <path d="M24 7 38 12v10c0 8.5-5.5 15-14 19-8.5-4-14-10.5-14-19V12l14-5Z" fill="#1e3a8a" />
        <path d="M15 17h18M15 22h18M15 27h18" stroke="white" strokeWidth="2" strokeLinecap="round" />
        <path d="M18 14v16M24 14v16M30 14v16" stroke="#fbbf24" strokeWidth="1.5" />
        <circle cx="24" cy="35" r="2" fill="white" />
      </svg>
    );
  }

  return (
    <img
      src={FUENTES_LOGO[indiceFuente]}
      alt="Escudo oficial FICH UAGRM"
      onError={() => setIndiceFuente((actual) => actual + 1)}
      className={`${className} shrink-0 object-contain ${imageClassName}`}
    />
  );
}
