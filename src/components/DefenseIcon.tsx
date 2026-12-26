import type { DefenseSystemId } from '../game/types';

interface DefenseIconProps {
  type: DefenseSystemId;
  color?: string;
  className?: string;
}

export function DefenseIcon({ type, color = '#e2e8f0', className = 'w-6 h-6' }: DefenseIconProps) {
  if (type === 'vigil_radar') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M4 18h16v2H4z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <rect x="10.5" y="12" width="3" height="6" fill="#64748b" />
        <path d="M5 10.5l11-4 2 4.5-11 4z" fill={color} stroke="#0f172a" strokeWidth="1.2" />
        <path d="M16 5a5 5 0 0 1 4 4" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M16 2.5a7.5 7.5 0 0 1 6.5 6.5" stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      </svg>
    );
  }
  if (type === 'phalanx_ciws') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M5 18h14v2H5z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <path d="M9 12a3 3 0 0 1 6 0v6H9z" fill={color} stroke="#0f172a" strokeWidth="1.2" />
        <rect x="13" y="11" width="7" height="2" rx="0.5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
        <rect x="13" y="13.5" width="7" height="1.6" rx="0.5" fill="#94a3b8" stroke="#0f172a" strokeWidth="0.8" />
        <rect x="8.5" y="5.5" width="7" height="6" rx="3" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.1" />
      </svg>
    );
  }
  if (type === 'talon_sam') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M4 18h16v2H4z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <path d="M6 12l9-6 2.5 3.8-9 6z" fill="#4f6b56" stroke="#0f172a" strokeWidth="1.1" />
        <path d="M8 15l9-6 1.5 2.4-9 6z" fill={color} stroke="#0f172a" strokeWidth="1.1" />
        <rect x="9" y="14" width="6" height="4" fill="#475569" stroke="#0f172a" strokeWidth="1" />
      </svg>
    );
  }
  if (type === 'iron_mortar') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M4 18h16v2H4z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <circle cx="10" cy="14" r="4" fill="#5b634e" stroke="#0f172a" strokeWidth="1.1" />
        <path d="M10 12l9-5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M12 15l8-4.5" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="20" cy="5.5" r="2" fill={color} opacity="0.8" />
      </svg>
    );
  }
  if (type === 'tempest_hpm') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M5 18h14v2H5z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <rect x="9" y="12" width="6" height="6" fill="#475569" stroke="#0f172a" strokeWidth="1" />
        <polygon points="12,4 18,7 18,12 12,15 6,12 6,7" fill={color} opacity="0.28" stroke={color} strokeWidth="1.5" />
        <circle cx="12" cy="9.5" r="2.2" fill={color} />
      </svg>
    );
  }
  if (type === 'sentinel_pac') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M3 18h18v2H3z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <path d="M5 13.5L17.5 4l2.2 3-12.5 9.5z" fill="#8f8363" stroke="#0f172a" strokeWidth="1.2" />
        <path d="M17.5 4l2.2 3-1.6 1.2-2.2-3z" fill={color} />
        <path d="M7.5 16L19 7.2l1.2 1.6-11.5 8.8z" fill="#6b634b" stroke="#0f172a" strokeWidth="1" />
        <rect x="5" y="15" width="4" height="3" fill="#475569" />
      </svg>
    );
  }
  if (type === 'storm_mlrs') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M3 18h18v2H3z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <path d="M5 15L14 5l5 4-9 10z" fill="#63675c" stroke="#0f172a" strokeWidth="1.2" />
        <circle cx="14" cy="8.5" r="1.4" fill={color} />
        <circle cx="16.5" cy="10.6" r="1.4" fill={color} />
        <circle cx="11.5" cy="11" r="1.4" fill={color} />
        <circle cx="14" cy="13.2" r="1.4" fill={color} />
      </svg>
    );
  }
  if (type === 'aegis_rail') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M3 18h18v2H3z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <rect x="5" y="13" width="8" height="5" fill="#475569" stroke="#0f172a" strokeWidth="1" />
        <path d="M9 12L21 5" stroke="#cbd5e1" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M9 12L21 5" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="14" cy="9" r="1.4" fill={color} />
      </svg>
    );
  }
  if (type === 'hyperion_thaad') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M3 18h18v2H3z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
        <rect x="5" y="14" width="14" height="4" fill="#475569" stroke="#0f172a" strokeWidth="1" />
        <path d="M7 14l4.5-10 2.5 1-4.5 9z" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.1" />
        <path d="M11 14l4.5-10 2.5 1-4.5 9z" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.1" />
        <path d="M11.5 4l2.5 1-.7 1.7-2.5-1z" fill={color} />
        <path d="M15.5 4l2.5 1-.7 1.7-2.5-1z" fill={color} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M4 18h16v2H4z" fill="#334155" stroke="#0f172a" strokeWidth="1" />
      <rect x="6" y="12" width="12" height="6" rx="1" fill="#64748b" stroke="#0f172a" strokeWidth="1.1" />
      <circle cx="12" cy="10" r="4" fill="#475569" stroke="#0f172a" strokeWidth="1.1" />
      <circle cx="12" cy="10" r="2" fill={color} />
      <path d="M15.5 8.5L22 5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
