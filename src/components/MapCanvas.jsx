import { useEffect, useRef, useState } from 'react';
import { Car, Crosshair, Layers, Maximize2, Minus, Plus } from 'lucide-react';
import { DEFAULT_CENTER, DEFAULT_ZOOM, getCategoryById, MAP_TYPES } from '../constants/categories';
import { createMarkerPinIcon } from '../services/googleMaps';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function MapCanvas({
  mapsReady,
  markers,
  activeCategory,
  selectedPlace,
  selectedMarkerId,
  routeResult,
  selectedRouteIndex,
  onMapReady,
  onMapClick,
  onMarkerClick,
  onCenterChange,
  onLocateMe,
  onFitAllMarkers,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerInstancesRef = useRef(new Map());
  const tempPinRef = useRef(null);
  const infoWindowRef = useRef(null);
  const directionsRendererRef = useRef(null);
  const trafficLayerRef = useRef(null);

  const [mapType, setMapType] = useState('roadmap');
  const [showTypeMenu, setShowTypeMenu] = useState(false);
  const [showTraffic, setShowTraffic] = useState(false);

  const onMapClickRef = useRef(onMapClick);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onCenterChangeRef = useRef(onCenterChange);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
    onMarkerClickRef.current = onMarkerClick;
    onCenterChangeRef.current = onCenterChange;
  }, [onMapClick, onMarkerClick, onCenterChange]);

  // Initialize Google Map once SDK is ready
  useEffect(() => {
    if (!mapsReady || !containerRef.current || mapRef.current) return;

    const map = new window.google.maps.Map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      mapTypeId: 'roadmap',
      disableDefaultUI: true,
      gestureHandling: 'greedy',
      clickableIcons: true,
    });

    mapRef.current = map;
    infoWindowRef.current = new window.google.maps.InfoWindow({ maxWidth: 270 });
    trafficLayerRef.current = new window.google.maps.TrafficLayer();
    directionsRendererRef.current = new window.google.maps.DirectionsRenderer({
      suppressMarkers: false,
      polylineOptions: {
        strokeColor: '#1D4ED8',
        strokeOpacity: 0.88,
        strokeWeight: 5,
      },
    });

    const clickListener = map.addListener('click', (event) => {
      if (!event.latLng) return;
      if (event.placeId) {
        event.stop();
      }
      onMapClickRef.current?.(event.latLng.lat(), event.latLng.lng());
    });

    const idleListener = map.addListener('idle', () => {
      const c = map.getCenter();
      if (c) {
        onCenterChangeRef.current?.({ lat: c.lat(), lng: c.lng() });
      }
    });

    const markerMap = markerInstancesRef.current;

    onMapReady?.(map);

    return () => {
      window.google.maps.event.removeListener(clickListener);
      window.google.maps.event.removeListener(idleListener);
      markerMap.forEach((m) => m.setMap(null));
      markerMap.clear();
      if (tempPinRef.current) tempPinRef.current.setMap(null);
      if (directionsRendererRef.current) directionsRendererRef.current.setMap(null);
      if (trafficLayerRef.current) trafficLayerRef.current.setMap(null);
      mapRef.current = null;
    };
  }, [mapsReady, onMapReady]);

  // Sync map type
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  // Sync traffic layer
  useEffect(() => {
    if (trafficLayerRef.current && mapRef.current) {
      trafficLayerRef.current.setMap(showTraffic ? mapRef.current : null);
    }
  }, [showTraffic]);

  // Sync saved markers on the map
  useEffect(() => {
    if (!mapsReady || !mapRef.current) return;

    const visibleMarkers =
      activeCategory === 'all' ? markers : markers.filter((m) => m.category === activeCategory);
    const visibleIds = new Set(visibleMarkers.map((m) => m.id));

    // Remove stale markers
    markerInstancesRef.current.forEach((gmMarker, id) => {
      if (!visibleIds.has(id)) {
        gmMarker.setMap(null);
        markerInstancesRef.current.delete(id);
      }
    });

    // Add or update visible markers
    visibleMarkers.forEach((item) => {
      const cat = getCategoryById(item.category);
      const isSelected = selectedMarkerId === item.id;
      const icon = createMarkerPinIcon(cat.color, isSelected);
      const existing = markerInstancesRef.current.get(item.id);

      if (existing) {
        existing.setPosition({ lat: item.lat, lng: item.lng });
        existing.setTitle(item.name);
        existing.setIcon(icon);
        existing.setZIndex(isSelected ? 100 : 10);
      } else {
        const gmMarker = new window.google.maps.Marker({
          position: { lat: item.lat, lng: item.lng },
          map: mapRef.current,
          title: item.name,
          icon,
          zIndex: isSelected ? 100 : 10,
        });

        gmMarker.addListener('click', () => {
          onMarkerClickRef.current?.(item);
        });

        markerInstancesRef.current.set(item.id, gmMarker);
      }
    });
  }, [mapsReady, markers, activeCategory, selectedMarkerId]);

  // Open InfoWindow when a saved marker is selected
  useEffect(() => {
    if (!mapsReady || !mapRef.current || !infoWindowRef.current) return;

    if (!selectedMarkerId) {
      infoWindowRef.current.close();
      return;
    }

    const markerData = markers.find((m) => m.id === selectedMarkerId);
    const gmMarker = markerInstancesRef.current.get(selectedMarkerId);
    if (!markerData || !gmMarker) {
      infoWindowRef.current.close();
      return;
    }

    const cat = getCategoryById(markerData.category);
    const html = `
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; padding: 2px 2px 4px; color: #0f172a;">
        <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${escapeHtml(cat.color)};"></span>
          <span style="font-size:11px;font-weight:700;color:${escapeHtml(cat.color)};text-transform:uppercase;letter-spacing:0.04em;">${escapeHtml(cat.label)}</span>
        </div>
        <div style="font-size:14px;font-weight:700;margin-bottom:3px;">${escapeHtml(markerData.name)}</div>
        <div style="font-size:12px;color:#475569;line-height:1.4;">${escapeHtml(markerData.address)}</div>
        ${
          markerData.notes
            ? `<div style="margin-top:6px;padding:6px 8px;background:#f8fafc;border-radius:6px;font-size:11.5px;color:#334155;">${escapeHtml(markerData.notes)}</div>`
            : ''
        }
      </div>
    `;
    infoWindowRef.current.setContent(html);
    infoWindowRef.current.open({ anchor: gmMarker, map: mapRef.current });
  }, [mapsReady, selectedMarkerId, markers]);

  // Temporary selection pin for searched/clicked place (when not a saved marker)
  useEffect(() => {
    if (!mapsReady || !mapRef.current) return;

    if (!selectedPlace || selectedMarkerId) {
      if (tempPinRef.current) {
        tempPinRef.current.setMap(null);
        tempPinRef.current = null;
      }
      return;
    }

    const pos = { lat: selectedPlace.lat, lng: selectedPlace.lng };
    if (!tempPinRef.current) {
      tempPinRef.current = new window.google.maps.Marker({
        position: pos,
        map: mapRef.current,
        title: selectedPlace.name,
        icon: createMarkerPinIcon('#0F766E', true),
        zIndex: 120,
      });
    } else {
      tempPinRef.current.setPosition(pos);
      tempPinRef.current.setTitle(selectedPlace.name);
      tempPinRef.current.setMap(mapRef.current);
    }
  }, [mapsReady, selectedPlace, selectedMarkerId]);

  // Sync DirectionsRenderer
  useEffect(() => {
    if (!mapsReady || !mapRef.current || !directionsRendererRef.current) return;

    if (routeResult && routeResult.routes?.length > 0) {
      directionsRendererRef.current.setMap(mapRef.current);
      directionsRendererRef.current.setDirections(routeResult);
      directionsRendererRef.current.setRouteIndex(selectedRouteIndex || 0);
    } else {
      directionsRendererRef.current.setMap(null);
    }
  }, [mapsReady, routeResult, selectedRouteIndex]);

  const handleZoom = (delta) => {
    if (!mapRef.current) return;
    mapRef.current.setZoom((mapRef.current.getZoom() || DEFAULT_ZOOM) + delta);
  };

  return (
    <div className="map-stage">
      <div ref={containerRef} className="map-container" id="google-map-canvas" />

      {mapsReady && (
        <>
          <div className="map-controls-top-right">
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className={`map-pill-btn ${showTypeMenu ? 'active' : ''}`}
                onClick={() => setShowTypeMenu((s) => !s)}
                title="Cambiar estilo del mapa"
              >
                <Layers size={16} />
                <span>{MAP_TYPES.find((t) => t.id === mapType)?.label}</span>
              </button>
              {showTypeMenu && (
                <div className="map-type-popover">
                  {MAP_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`map-type-option ${mapType === t.id ? 'active' : ''}`}
                      onClick={() => {
                        setMapType(t.id);
                        setShowTypeMenu(false);
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className={`map-pill-btn ${showTraffic ? 'active' : ''}`}
              onClick={() => setShowTraffic((s) => !s)}
              title="Mostrar u ocultar tráfico en vivo"
            >
              <Car size={16} />
              <span>Tráfico</span>
            </button>
          </div>

          <div className="map-controls-bottom-right">
            <button
              type="button"
              className="map-fab standalone"
              onClick={onLocateMe}
              title="Ir a mi ubicación actual"
              aria-label="Ir a mi ubicación actual"
            >
              <Crosshair size={18} />
            </button>

            {markers.length > 0 && (
              <button
                type="button"
                className="map-fab standalone"
                onClick={onFitAllMarkers}
                title="Encuadrar todos los marcadores"
                aria-label="Encuadrar todos los marcadores"
              >
                <Maximize2 size={17} />
              </button>
            )}

            <div className="map-fab-group">
              <button type="button" className="map-fab" onClick={() => handleZoom(1)} title="Acercar" aria-label="Acercar">
                <Plus size={18} />
              </button>
              <button type="button" className="map-fab" onClick={() => handleZoom(-1)} title="Alejar" aria-label="Alejar">
                <Minus size={18} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
