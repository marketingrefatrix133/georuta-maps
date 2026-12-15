const KEYS = {
  API_KEY: 'georuta_api_key_v1',
  MARKERS: 'georuta_markers_v1',
  RECENTS: 'georuta_recents_v1',
};

export function getSavedApiKey() {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (envKey) return { key: envKey, source: 'env' };
  try {
    const localKey = (localStorage.getItem(KEYS.API_KEY) || '').trim();
    if (localKey) return { key: localKey, source: 'local' };
  } catch {
    // localStorage unavailable
  }
  return { key: '', source: null };
}

export function saveApiKey(key) {
  try {
    const cleaned = (key || '').trim();
    if (cleaned) {
      localStorage.setItem(KEYS.API_KEY, cleaned);
    } else {
      localStorage.removeItem(KEYS.API_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearSavedApiKey() {
  try {
    localStorage.removeItem(KEYS.API_KEY);
  } catch {
    // ignore
  }
}

export function loadMarkers() {
  try {
    const raw = localStorage.getItem(KEYS.MARKERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMarkers(markers) {
  try {
    localStorage.setItem(KEYS.MARKERS, JSON.stringify(markers));
  } catch {
    // ignore
  }
}

export function loadRecents() {
  try {
    const raw = localStorage.getItem(KEYS.RECENTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecents(recents) {
  try {
    localStorage.setItem(KEYS.RECENTS, JSON.stringify(recents.slice(0, 8)));
  } catch {
    // ignore
  }
}

export function exportMarkersAsJson(markers) {
  const payload = {
    app: 'GeoRuta',
    version: 1,
    exportedAt: new Date().toISOString(),
    markers,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `georuta-marcadores-${formatDateSlug()}.json`);
}

export function exportMarkersAsCsv(markers) {
  const headers = ['Nombre', 'Categoria', 'Direccion', 'Latitud', 'Longitud', 'Notas', 'Creado'];
  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = markers.map((m) =>
    [m.name, m.category, m.address, m.lat, m.lng, m.notes || '', m.createdAt || ''].map(escapeCsv).join(',')
  );
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `georuta-marcadores-${formatDateSlug()}.csv`);
}

export function parseImportedMarkers(text) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : Array.isArray(data?.markers) ? data.markers : null;
  if (!list) {
    throw new Error('El archivo no contiene una lista válida de marcadores.');
  }
  const normalized = list
    .filter((item) => item && typeof item.lat === 'number' && typeof item.lng === 'number')
    .map((item) => ({
      id: item.id || `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: String(item.name || 'Marcador importado').slice(0, 120),
      category: String(item.category || 'favorite'),
      address: String(item.address || `${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}`),
      lat: Number(item.lat),
      lng: Number(item.lng),
      notes: String(item.notes || ''),
      createdAt: item.createdAt || new Date().toISOString(),
    }));
  if (normalized.length === 0) {
    throw new Error('No se encontraron marcadores con coordenadas válidas (lat, lng).');
  }
  return normalized;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatDateSlug() {
  const now = new Date();
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
}
