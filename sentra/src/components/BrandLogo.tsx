type BrandLogoProps = {
  width?: number;
  height?: number;
};
export default function BrandLogo({ width = 90, height = 35 }: BrandLogoProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 140" width={width} height={height} role="img" aria-label="sentra logo">
      <defs>
        <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1D4ED8" />
          <stop offset="1" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="360" height="140" rx="16" fill="#FFFFFF" />
      <g transform="translate(20,10) scale(1.2)">
        <g stroke="url(#brand)" strokeWidth="4.5" strokeLinecap="round">
          <line x1="50" y1="50" x2="22" y2="22" />
          <line x1="50" y1="50" x2="78" y2="22" />
          <line x1="50" y1="50" x2="22" y2="78" />
          <line x1="50" y1="50" x2="78" y2="78" />
        </g>
        <g fill="url(#brand)">
          <circle cx="22" cy="22" r="8" />
          <circle cx="78" cy="22" r="8" />
          <circle cx="22" cy="78" r="8" />
          <circle cx="78" cy="78" r="8" />
        </g>
        <rect x="37" y="37" width="26" height="26" rx="8" fill="url(#brand)" />
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontFamily="'Inter','Segoe UI','Helvetica Neue',Arial,sans-serif" fontSize="20" fontWeight="700" fill="#FFFFFF">S</text>
      </g>
      <text x="160" y="84" textAnchor="start" fontFamily="'Inter','Segoe UI','Helvetica Neue',Arial,sans-serif" fontSize="52" fontWeight="600" letterSpacing="1" fill="#1D4ED8">sentra</text>
    </svg> );}
 