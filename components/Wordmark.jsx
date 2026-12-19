export default function Wordmark({web=false}) {
  return (
    <span className="vl-wordmark">
      <svg className="vl-face" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3.9" strokeLinecap="round" aria-hidden="true">
        <path d="M24 2.5 C40 2.5 45.5 7 45.5 24 S40 45.5 24 45.5 2.5 41 2.5 24 8 2.5 24 2.5Z"/>
        <g><path d="M16.5 18.5v6M31.5 18.5v6"/></g>
      </svg>
      <span className="vl-wordmark-image">
        <img src="/assets/visitinglink-logo-white.png" alt="Visitinglink" />
      </span>

    </span>
  );
}
