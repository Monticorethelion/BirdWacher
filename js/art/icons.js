// Shared hand-drawn icons (inline SVG strings). Owned by the foundation.
const S = (body, vb = '0 0 32 32') => `<svg viewBox="${vb}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICONS = {
  porch: S('<path d="M4 15 16 5l12 10"/><path d="M7 14v12h18V14"/><path d="M13 26v-7h6v7"/><path d="M3 26h26"/>'),
  shop: S('<path d="M6 12h20l-2 14H8z"/><path d="M11 12c0-4 2-6 5-6s5 2 5 6"/><path d="M12 18h8"/>'),
  studio: S('<rect x="4" y="10" width="17" height="13" rx="2"/><path d="m21 15 7-4v11l-7-4"/><circle cx="12.500" cy="16.500" r="3"/>'),
  journal: S('<path d="M7 5h16a2 2 0 0 1 2 2v20H9a2 2 0 0 1-2-2z"/><path d="M7 9H4M7 15H4M7 21H4"/><path d="M13 12c3-2 6-1 7 2-2 3-5 3-7 1z"/>'),
  travel: S('<path d="M5 12h22v15H5z"/><path d="M12 12V7h8v5"/><path d="M5 18h22"/><path d="M11 12v15M21 12v15"/>'),
  coin: `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="#e0a526" stroke="#8a5a12" stroke-width="2"/><circle cx="16" cy="16" r="8" fill="none" stroke="#fbe29a" stroke-width="1.6" stroke-dasharray="2 2.500"/><path d="M12 18c3 2 6 1 8-3-3-1-6 0-8 3z" fill="#fbe29a" stroke="#8a5a12" stroke-width="1.200"/></svg>`,
  trinket: `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="#5f9ea0" stroke="#2f5d5f" stroke-width="2"/><circle cx="16" cy="16" r="8.500" fill="none" stroke="#bfe3e0" stroke-width="1.500"/><circle cx="12.500" cy="12.500" r="1.800" fill="#2f5d5f"/><circle cx="19.500" cy="12.500" r="1.800" fill="#2f5d5f"/><circle cx="12.500" cy="19.500" r="1.800" fill="#2f5d5f"/><circle cx="19.500" cy="19.500" r="1.800" fill="#2f5d5f"/></svg>`,
  feather: `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M26 4C14 5 7 12 7 22l-3 6 5-3c10 0 17-8 17-21z" fill="#f2c14e" stroke="#8a5a12" stroke-width="2" stroke-linejoin="round"/><path d="M8 24C13 17 18 12 24 7M12 19l-1-5M16 15l-1-5M13 19l6 1M17 15l5 1" fill="none" stroke="#8a5a12" stroke-width="1.300" stroke-linecap="round"/></svg>`,
  camera: S('<path d="M4 11h5l2-3h10l2 3h5v15H4z"/><circle cx="16" cy="18" r="5"/>'),
  eye: S('<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16z"/><circle cx="16" cy="16" r="3.500"/>'),
  eyeOff: S('<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16z"/><path d="M5 27 27 5"/>'),
  lock: S('<rect x="7" y="14" width="18" height="13" rx="2"/><path d="M11 14v-4a5 5 0 0 1 10 0v4"/>'),
  star: `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m16 3 4 9 9 1-7 6 2 10-8-5-8 5 2-10-7-6 9-1z" fill="#f2c14e" stroke="#8a5a12" stroke-width="2" stroke-linejoin="round"/></svg>`,
  close: S('<path d="M8 8l16 16M24 8 8 24"/>'),
};
