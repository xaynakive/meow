// Thin line SVG icons (no emojis in the HUD).
const s = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICON = {
  sun: s('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
  sunrise: s('<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.5 6.5 12 4l2.5 2.5M4.5 12.5 6 13.5M19.5 12.5 18 13.5M6 21.5h12"/>'),
  sunset: s('<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.5 6.5 12 9l2.5-2.5M4.5 12.5 6 13.5M19.5 12.5 18 13.5M6 21.5h12"/>'),
  moon: s('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  blossom: s('<circle cx="12" cy="12" r="1.8"/><path d="M12 10.2C10 7 11 4 12 3c1 1 2 4 0 7.2zM13.7 12.6c3.4-1 6 .4 6.7 1.6-1.3.8-4.3 1.4-6.7-1.6zM12.9 14c.6 3.5-1 5.9-2.3 6.4-.5-1.4-.4-4.4 2.3-6.4zM10.5 13.2c-3 2-5.8 1.3-6.8.4 1-1.1 3.9-2.4 6.8-.4zM10.4 11c-3.4-.9-4.5-3.6-4.4-5 1.5-.1 4.3 1 4.4 5z"/>'),
  wave: s('<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 19.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><circle cx="16" cy="6.5" r="2.8"/>'),
  leaf: s('<path d="M5 19C5 10 11 5 20 4c-1 9-6 15-15 15z"/><path d="M5 19l8-8"/>'),
  snow: s('<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4.5 12 6l2.5-1.5M9.5 19.5 12 18l2.5 1.5"/>'),
  thermo: s('<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>'),
  flame: s('<path d="M12 21.5c-3.6 0-6-2.6-6-5.8 0-4 4-6 4-10 3 2 5 5 5 8 .9-.8 1.4-1.9 1.4-3 1.6 1.6 1.6 3.4 1.6 5 0 3.3-2.4 5.8-6 5.8z"/>'),
  drop: s('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
  heart: s('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'),
  laptop: s('<rect x="4.5" y="5" width="15" height="10.5" rx="1.5"/><path d="M2.5 19h19"/>'),
  gear: s('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  hand: s('<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6M14 10.5V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7-3 0-4.5-1.5-6-4l-1.6-2.8a1.4 1.4 0 0 1 2.4-1.4L8 13"/>'),
  tree: s('<path d="M12 21.5v-5M6.5 16.5h11L12 3z"/>'),
  home: s('<path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/>'),
  desk: s('<path d="M3 10h18M5 10v9M19 10v9M8 5.5h8V10H8z"/>'),
  cliff: s('<path d="M2 20h20M4 20l4-9 3 3 3-6 6 12"/><circle cx="18" cy="5.5" r="2"/>'),
  close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
};
export const TIME_ICON = { morning: ICON.sunrise, day: ICON.sun, golden: ICON.sunset, night: ICON.moon };
export const SEASON_ICON = { spring: ICON.blossom, summer: ICON.wave, autumn: ICON.leaf, winter: ICON.snow };
