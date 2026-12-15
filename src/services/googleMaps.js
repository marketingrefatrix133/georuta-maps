let loadPromise = null;
let loadedKey = null;

/**
 * Dynamically loads the Google Maps JavaScript API once per page lifecycle.
 */
export function loadGoogleMapsApi(apiKey, onAuthError) {
  if (!apiKey) {
    return Promise.reject(new Error('No se proporcionó una API Key de Google Maps.'));
  }

  window.gm_authFailure = () => {
    if (typeof onAuthError === 'function') {
      onAuthError(
        'Google Maps rechazó la API Key. Verifica que la clave sea correcta, tenga facturación activa y que la API "Maps JavaScript API" esté habilitada sin restricciones que bloqueen este dominio.'
      );
    }
  };

  if (window.google?.maps && loadedKey === apiKey) {
    return Promise.resolve(window.google.maps);
  }

  if (loadPromise && loadedKey === apiKey) {
    return loadPromise;
  }

  loadedKey = apiKey;

  loadPromise = new Promise((resolve, reject) => {
    const callbackName = '__geoRutaInitGoogleMaps';
    window[callbackName] = () => {
      delete window[callbackName];
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        reject(new Error('Google Maps se cargó pero no se inicializó correctamente.'));
      }
    };

    const existing = document.getElementById('google-maps-js-sdk');
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.id = 'google-maps-js-sdk';
    const params = new URLSearchParams({
      key: apiKey,
      libraries: 'places,geometry',
      language: 'es',
      v: 'weekly',
      loading: 'async',
      callback: callbackName,
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      loadPromise = null;
      reject(
        new Error(
          'No se pudo descargar el SDK de Google Maps. Revisa tu conexión a internet o posibles bloqueadores de contenido.'
        )
      );
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}

/**
 * Autocomplete places using Places API (New), falling back to Legacy Places API and Geocoder.
 */
export async function searchPlacePredictions(query, mapCenter) {
  const trimmed = (query || '').trim();
  if (!trimmed || !window.google?.maps) return [];

  // 1. Try Places API (New) AutocompleteSuggestion
  try {
    if (window.google.maps.places?.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
      const request = { input: trimmed, language: 'es' };
      if (mapCenter) {
        request.locationBias = {
          center: { lat: mapCenter.lat, lng: mapCenter.lng },
          radius: 50000,
        };
      }
      const { suggestions } =
        await window.google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
      if (Array.isArray(suggestions) && suggestions.length > 0) {
        return suggestions
          .filter((s) => s.placePrediction)
          .map((s) => ({
            id: s.placePrediction.placeId,
            mainText: s.placePrediction.mainText?.text || s.placePrediction.text?.text || '',
            secondaryText: s.placePrediction.secondaryText?.text || '',
            fullText: s.placePrediction.text?.text || '',
            source: 'places-new',
            rawPrediction: s.placePrediction,
          }));
      }
    }
  } catch {
    // Fallback to legacy Places API
  }

  // 2. Try Legacy AutocompleteService
  try {
    if (window.google.maps.places?.AutocompleteService) {
      const service = new window.google.maps.places.AutocompleteService();
      const predictions = await new Promise((resolve) => {
        const req = { input: trimmed };
        if (mapCenter) {
          req.locationBias = new window.google.maps.Circle({
            center: mapCenter,
            radius: 50000,
          });
        }
        service.getPlacePredictions(req, (results, status) => {
          if (status === window.google.maps.places.PlacesServiceStatus.OK && results) {
            resolve(results);
          } else {
            resolve([]);
          }
        });
      });

      if (predictions.length > 0) {
        return predictions.map((p) => ({
          id: p.place_id,
          mainText: p.structured_formatting?.main_text || p.description,
          secondaryText: p.structured_formatting?.secondary_text || '',
          fullText: p.description,
          source: 'places-legacy',
        }));
      }
    }
  } catch {
    // Fallback to Geocoder
  }

  // 3. Fallback to Geocoder (works even if Places API is not enabled)
  try {
    const geocoder = new window.google.maps.Geocoder();
    const res = await geocoder.geocode({ address: trimmed });
    if (res?.results?.length) {
      return res.results.slice(0, 5).map((r) => ({
        id: r.place_id,
        mainText: r.address_components?.[0]?.long_name || r.formatted_address,
        secondaryText: r.formatted_address,
        fullText: r.formatted_address,
        source: 'geocoder',
        lat: r.geometry.location.lat(),
        lng: r.geometry.location.lng(),
      }));
    }
  } catch {
    // No results
  }

  return [];
}

/**
 * Resolves full details for an autocomplete suggestion.
 */
export async function resolvePlacePrediction(prediction, mapInstance) {
  if (!prediction || !window.google?.maps) return null;

  if (prediction.source === 'geocoder' && typeof prediction.lat === 'number') {
    return {
      placeId: prediction.id,
      name: prediction.mainText,
      address: prediction.fullText,
      lat: prediction.lat,
      lng: prediction.lng,
    };
  }

  // Try Places API (New)
  if (prediction.source === 'places-new' && prediction.rawPrediction?.toPlace) {
    try {
      const place = prediction.rawPrediction.toPlace();
      await place.fetchFields({
        fields: [
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'nationalPhoneNumber',
          'websiteURI',
          'googleMapsURI',
        ],
      });
      if (place.location) {
        return {
          placeId: prediction.id,
          name: place.displayName || prediction.mainText,
          address: place.formattedAddress || prediction.fullText,
          lat: place.location.lat(),
          lng: place.location.lng(),
          rating: place.rating || null,
          userRatingsTotal: place.userRatingCount || null,
          phone: place.nationalPhoneNumber || null,
          website: place.websiteURI || null,
          googleMapsUrl: place.googleMapsURI || null,
        };
      }
    } catch {
      // Fallback below
    }
  }

  // Try Legacy PlacesService
  if (window.google.maps.places?.PlacesService && mapInstance) {
    try {
      const service = new window.google.maps.places.PlacesService(mapInstance);
      const detail = await new Promise((resolve) => {
        service.getDetails(
          {
            placeId: prediction.id,
            fields: [
              'name',
              'formatted_address',
              'geometry',
              'rating',
              'user_ratings_total',
              'formatted_phone_number',
              'website',
              'url',
            ],
          },
          (place, status) => {
            if (status === window.google.maps.places.PlacesServiceStatus.OK && place?.geometry?.location) {
              resolve({
                placeId: prediction.id,
                name: place.name || prediction.mainText,
                address: place.formatted_address || prediction.fullText,
                lat: place.geometry.location.lat(),
                lng: place.geometry.location.lng(),
                rating: place.rating || null,
                userRatingsTotal: place.user_ratings_total || null,
                phone: place.formatted_phone_number || null,
                website: place.website || null,
                googleMapsUrl: place.url || null,
              });
            } else {
              resolve(null);
            }
          }
        );
      });
      if (detail) return detail;
    } catch {
      // Fallback to Geocoder
    }
  }

  // Fallback to Geocoder by placeId or address
  return forwardGeocode(prediction.fullText || prediction.mainText, prediction.id);
}

export async function forwardGeocode(address, placeId) {
  if (!window.google?.maps) return null;
  const geocoder = new window.google.maps.Geocoder();
  const req = placeId ? { placeId } : { address };
  try {
    const res = await geocoder.geocode(req);
    const first = res?.results?.[0];
    if (!first?.geometry?.location) return null;
    return {
      placeId: first.place_id,
      name: first.address_components?.[0]?.long_name || address || 'Ubicación',
      address: first.formatted_address,
      lat: first.geometry.location.lat(),
      lng: first.geometry.location.lng(),
    };
  } catch {
    return null;
  }
}

export async function reverseGeocode(lat, lng) {
  const fallback = {
    placeId: null,
    name: 'Punto seleccionado',
    address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
    lat,
    lng,
  };
  if (!window.google?.maps) return fallback;

  try {
    const geocoder = new window.google.maps.Geocoder();
    const res = await geocoder.geocode({ location: { lat, lng } });
    const first = res?.results?.[0];
    if (!first) return fallback;
    const shortTitle =
      first.address_components?.find((c) => c.types.includes('point_of_interest') || c.types.includes('route'))
        ?.long_name ||
      first.address_components?.[0]?.long_name ||
      'Punto seleccionado';
    return {
      placeId: first.place_id,
      name: shortTitle,
      address: first.formatted_address,
      lat,
      lng,
    };
  } catch {
    return fallback;
  }
}

export async function calculateRoute({
  origin,
  destination,
  waypoints = [],
  travelMode = 'DRIVING',
  optimizeWaypoints = false,
  avoidTolls = false,
  avoidHighways = false,
}) {
  if (!window.google?.maps) {
    throw new Error('Google Maps no está inicializado.');
  }

  const service = new window.google.maps.DirectionsService();
  const formatPoint = (pt) => {
    if (typeof pt.lat === 'number' && typeof pt.lng === 'number') {
      return { lat: pt.lat, lng: pt.lng };
    }
    return pt.address || pt.label || '';
  };

  const formattedWaypoints = waypoints
    .filter((w) => w && (w.address || w.label || typeof w.lat === 'number'))
    .map((w) => ({
      location: formatPoint(w),
      stopover: true,
    }));

  const request = {
    origin: formatPoint(origin),
    destination: formatPoint(destination),
    travelMode: window.google.maps.TravelMode[travelMode] || window.google.maps.TravelMode.DRIVING,
    provideRouteAlternatives: formattedWaypoints.length === 0,
    unitSystem: window.google.maps.UnitSystem.METRIC,
  };

  if (formattedWaypoints.length > 0 && travelMode !== 'TRANSIT') {
    request.waypoints = formattedWaypoints;
    request.optimizeWaypoints = optimizeWaypoints && formattedWaypoints.length >= 2;
  }

  if (travelMode === 'DRIVING') {
    request.avoidTolls = avoidTolls;
    request.avoidHighways = avoidHighways;
  }

  try {
    const result = await service.route(request);
    return result;
  } catch (err) {
    const code = err?.code || err?.message || '';
    if (String(code).includes('ZERO_RESULTS')) {
      throw new Error('No se encontró una ruta disponible entre esos puntos con el modo de transporte elegido.');
    }
    if (String(code).includes('NOT_FOUND')) {
      throw new Error('No se pudo localizar el origen, destino o alguna de las paradas. Intenta elegir una sugerencia.');
    }
    if (String(code).includes('REQUEST_DENIED')) {
      throw new Error(
        'Acceso denegado a Directions API. Habilita "Directions API" en Google Cloud Console para tu API Key.'
      );
    }
    if (String(code).includes('OVER_QUERY_LIMIT')) {
      throw new Error('Se excedió el límite de consultas de tu API Key de Google Maps.');
    }
    throw new Error('No se pudo calcular la ruta. Verifica las direcciones e intenta nuevamente.');
  }
}

export function computeHaversineMeters(p1, p2) {
  if (!p1 || !p2 || typeof p1.lat !== 'number' || typeof p2.lat !== 'number') return null;

  if (window.google?.maps?.geometry?.spherical?.computeDistanceBetween) {
    return window.google.maps.geometry.spherical.computeDistanceBetween(
      new window.google.maps.LatLng(p1.lat, p1.lng),
      new window.google.maps.LatLng(p2.lat, p2.lng)
    );
  }

  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(p2.lat - p1.lat);
  const dLng = toRad(p2.lng - p1.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(p1.lat)) * Math.cos(toRad(p2.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(meters) {
  if (typeof meters !== 'number' || Number.isNaN(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${km >= 100 ? Math.round(km) : km.toFixed(1)} km`;
}

export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || Number.isNaN(seconds)) return '—';
  const totalMin = Math.round(seconds / 60);
  if (totalMin < 60) return `${Math.max(1, totalMin)} min`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hrs} h ${mins} min` : `${hrs} h`;
}

export function createMarkerPinIcon(color = '#0F766E', isSelected = false) {
  const scale = isSelected ? 1.22 : 1;
  const width = Math.round(34 * scale);
  const height = Math.round(44 * scale);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 34 44">
      <defs>
        <filter id="s" x="-20%" y="-10%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.28"/>
        </filter>
      </defs>
      <path filter="url(#s)" d="M17 2C9.268 2 3 8.268 3 16c0 9.8 11.75 21.8 13.15 23.2a1.2 1.2 0 0 0 1.7 0C19.25 37.8 31 25.8 31 16 31 8.268 24.732 2 17 2z" fill="${color}" stroke="#FFFFFF" stroke-width="2.2"/>
      <circle cx="17" cy="15.5" r="5.2" fill="#FFFFFF"/>
    </svg>
  `.trim();

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new window.google.maps.Size(width, height),
    anchor: new window.google.maps.Point(width / 2, height - 2),
  };
}

export function buildExternalGoogleMapsUrl({ origin, destination, waypoints = [], travelMode = 'DRIVING' }) {
  const modeMap = {
    DRIVING: 'driving',
    WALKING: 'walking',
    BICYCLING: 'bicycling',
    TRANSIT: 'transit',
  };
  const params = new URLSearchParams({ api: '1' });
  const fmt = (p) =>
    typeof p?.lat === 'number' && typeof p?.lng === 'number'
      ? `${p.lat},${p.lng}`
      : p?.address || p?.label || '';

  if (origin) params.set('origin', fmt(origin));
  if (destination) params.set('destination', fmt(destination));
  const stops = waypoints.map(fmt).filter(Boolean);
  if (stops.length > 0) params.set('waypoints', stops.join('|'));
  params.set('travelmode', modeMap[travelMode] || 'driving');

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildExternalPlaceUrl(place) {
  if (place?.googleMapsUrl) return place.googleMapsUrl;
  if (typeof place?.lat === 'number' && typeof place?.lng === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place?.address || place?.name || '')}`;
}

/**
 * Strips HTML tags from Google Directions step instructions cleanly.
 */
export function stripHtml(html) {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.textContent || div.innerText || '').replace(/\s+/g, ' ').trim();
}
