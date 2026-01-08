// OTT Platform configuration
export const OTT_PLATFORMS = {
  netflix: {
    name: 'Netflix',
    color: '#E50914',
    logo: '/platforms/netflix.svg',
  },
  prime_video: {
    name: 'Prime Video',
    color: '#00A8E1',
    logo: '/platforms/prime.svg',
  },
  disney_plus: {
    name: 'Disney+',
    color: '#113CCF',
    logo: '/platforms/disney.svg',
  },
  hotstar: {
    name: 'Disney+ Hotstar',
    color: '#090986',
    logo: '/platforms/hotstar.svg',
  },
  sonyliv: {
    name: 'SonyLIV',
    color: '#0056D2',
    logo: '/platforms/sonyliv.svg',
  },
  zee5: {
    name: 'ZEE5',
    color: '#FF00DB',
    logo: '/platforms/zee5.svg',
  },
  mx_player: {
    name: 'MX Player',
    color: '#29F2A6',
    logo: '/platforms/mxplayer.svg',
  },
  jiocinema: {
    name: 'JioCinema',
    color: '#00A8E1',
    logo: '/platforms/jiocinema.svg',
  },
  aha_video: {
    name: 'aha',
    color: '#FF6B00',
    logo: '/platforms/aha.svg',
  },
  manorama_max: {
    name: 'ManoramaMAX',
    color: '#FF5722',
    logo: '/platforms/manorama.svg',
  },
  sun_nxt: {
    name: 'Sun NXT',
    color: '#FFD700',
    logo: '/platforms/sunnxt.svg',
  },
  voot: {
    name: 'Voot',
    color: '#5A189A',
    logo: '/platforms/voot.svg',
  },
  eros_now: {
    name: 'Eros Now',
    color: '#D4AF37',
    logo: '/platforms/eros.svg',
  },
} as const;

export type OttPlatformKey = keyof typeof OTT_PLATFORMS;

// Language codes
export const LANGUAGES = {
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  en: 'English',
  pa: 'Punjabi',
  mr: 'Marathi',
  gu: 'Gujarati',
  bn: 'Bengali',
} as const;

export type LanguageCode = keyof typeof LANGUAGES;

// Content types
export const CONTENT_TYPES = {
  movie: 'Movie',
  tv_show: 'TV Show',
  documentary: 'Documentary',
} as const;

export type ContentType = keyof typeof CONTENT_TYPES;

// TMDB image base URL
export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export const IMAGE_SIZES = {
  poster: 'w342',
  backdrop: 'w780',
  profile: 'w185',
  still: 'w300',
} as const;
