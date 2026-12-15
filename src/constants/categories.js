export const MARKER_CATEGORIES = [
  { id: 'favorite', label: 'Favorito', color: '#E11D48', bg: '#FFF1F2', border: '#FECDD3' },
  { id: 'work', label: 'Trabajo', color: '#0F52BA', bg: '#EFF6FF', border: '#BFDBFE' },
  { id: 'home', label: 'Casa', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' },
  { id: 'client', label: 'Cliente', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
  { id: 'food', label: 'Restaurante', color: '#EA580C', bg: '#FFF7ED', border: '#FED7AA' },
  { id: 'poi', label: 'Interés', color: '#0D9488', bg: '#F0FDFA', border: '#99F6E4' },
];

export const TRAVEL_MODES = [
  { id: 'DRIVING', label: 'Auto' },
  { id: 'WALKING', label: 'A pie' },
  { id: 'BICYCLING', label: 'Bici' },
  { id: 'TRANSIT', label: 'Transporte' },
];

export const MAP_TYPES = [
  { id: 'roadmap', label: 'Estándar' },
  { id: 'satellite', label: 'Satélite' },
  { id: 'hybrid', label: 'Híbrido' },
  { id: 'terrain', label: 'Relieve' },
];

export const DEFAULT_CENTER = { lat: 19.432608, lng: -99.133209 }; // CDMX por defecto
export const DEFAULT_ZOOM = 13;

export function getCategoryById(id) {
  return MARKER_CATEGORIES.find((cat) => cat.id === id) || MARKER_CATEGORIES[0];
}
