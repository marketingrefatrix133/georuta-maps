import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  ChevronLeft,
  KeyRound,
  Loader2,
  Map as MapIcon,
  PanelLeftOpen,
  Route,
  Search,
} from 'lucide-react';
import { DEFAULT_CENTER } from './constants/categories';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ExploreTab } from './components/ExploreTab';
import { MapCanvas } from './components/MapCanvas';
import { MarkerFormModal } from './components/MarkerFormModal';
import { MarkersTab } from './components/MarkersTab';
import { RoutesTab } from './components/RoutesTab';
import { calculateRoute, loadGoogleMapsApi, reverseGeocode } from './services/googleMaps';
import {
  clearSavedApiKey,
  getSavedApiKey,
  loadMarkers,
  loadRecents,
  saveApiKey,
  saveMarkers,
  saveRecents,
} from './services/storage';

const INITIAL_ROUTE_STATE = {
  origin: { label: '', address: '', lat: null, lng: null },
  destination: { label: '', address: '', lat: null, lng: null },
  waypoints: [],
  travelMode: 'DRIVING',
  optimizeWaypoints: false,
  avoidTolls: false,
  avoidHighways: false,
};

export function App() {
  const initialKeyInfo = getSavedApiKey();
  const [apiKey] = useState(initialKeyInfo.key);
  const [keySource] = useState(initialKeyInfo.source);
  const [showKeyModal, setShowKeyModal] = useState(!initialKeyInfo.key);

  const [mapsReady, setMapsReady] = useState(false);
  const [loadingMaps, setLoadingMaps] = useState(Boolean(initialKeyInfo.key));
  const [authError, setAuthError] = useState('');

  const [mapInstance, setMapInstance] = useState(null);
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);

  const [activeTab, setActiveTab] = useState('explore');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [selectedPlace, setSelectedPlace] = useState(null);
  const [selectedMarkerId, setSelectedMarkerId] = useState(null);
  const [markerModalData, setMarkerModalData] = useState(null);

  const [markers, setMarkers] = useState(() => loadMarkers());
  const [activeCategory, setActiveCategory] = useState('all');
  const [recents, setRecents] = useState(() => loadRecents());

  const [routeState, setRouteState] = useState(INITIAL_ROUTE_STATE);
  const [routeResult, setRouteResult] = useState(null);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [routeError, setRouteError] = useState('');

  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 3200);
  }, []);

  // Load Google Maps JS API when apiKey is present
  useEffect(() => {
    if (!apiKey) return;

    let cancelled = false;

    loadGoogleMapsApi(apiKey, (errMsg) => {
      if (!cancelled) {
        setAuthError(errMsg);
      }
    })
      .then(() => {
        if (!cancelled) {
          setMapsReady(true);
          setLoadingMaps(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAuthError(err.message || 'No se pudo cargar Google Maps.');
          setLoadingMaps(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  // Persist markers & recents
  useEffect(() => {
    saveMarkers(markers);
  }, [markers]);

  useEffect(() => {
    saveRecents(recents);
  }, [recents]);

  const handleSaveApiKey = (newKey) => {
    saveApiKey(newKey);
    // Clean reload ensures Google Maps SDK re-initializes cleanly with the new key
    window.location.reload();
  };

  const handleClearApiKey = () => {
    clearSavedApiKey();
    window.location.reload();
  };

  const flyToLocation = useCallback(
    (lat, lng, zoom = 15) => {
      if (!mapInstance) return;
      mapInstance.panTo({ lat, lng });
      if ((mapInstance.getZoom() || 0) < zoom) {
        mapInstance.setZoom(zoom);
      }
    },
    [mapInstance]
  );

  const handleSelectPlace = useCallback(
    (place, { flyTo = true, addToRecents = false } = {}) => {
      if (!place) return;
      setSelectedPlace(place);
      setSelectedMarkerId(place.markerId || null);
      if (flyTo) {
        flyToLocation(place.lat, place.lng, 16);
      }
      if (addToRecents) {
        setRecents((prev) => {
          const filtered = prev.filter(
            (r) => Math.abs(r.lat - place.lat) > 0.0001 || Math.abs(r.lng - place.lng) > 0.0001
          );
          return [
            { name: place.name, address: place.address, lat: place.lat, lng: place.lng },
            ...filtered,
          ].slice(0, 8);
        });
      }
    },
    [flyToLocation]
  );

  const handleMapClick = useCallback(async (lat, lng) => {
    const place = await reverseGeocode(lat, lng);
    setSelectedPlace(place);
    setSelectedMarkerId(null);
    setActiveTab('explore');
    setSidebarCollapsed(false);
  }, []);

  const handleMarkerClick = useCallback(
    (marker) => {
      setSelectedMarkerId(marker.id);
      setSelectedPlace({
        name: marker.name,
        address: marker.address,
        lat: marker.lat,
        lng: marker.lng,
        markerId: marker.id,
      });
      flyToLocation(marker.lat, marker.lng, 15);
    },
    [flyToLocation]
  );

  const handleSaveMarker = (saved) => {
    setMarkers((prev) => {
      const exists = prev.some((m) => m.id === saved.id);
      if (exists) {
        return prev.map((m) => (m.id === saved.id ? saved : m));
      }
      return [saved, ...prev];
    });
    setMarkerModalData(null);
    setSelectedMarkerId(saved.id);
    setActiveTab('markers');
    showToast(`Marcador "${saved.name}" guardado.`);
  };

  const handleDeleteMarker = (id) => {
    const target = markers.find((m) => m.id === id);
    setMarkers((prev) => prev.filter((m) => m.id !== id));
    if (selectedMarkerId === id) {
      setSelectedMarkerId(null);
      setSelectedPlace(null);
    }
    if (target) showToast(`Marcador "${target.name}" eliminado.`);
  };

  const handleImportMarkers = (imported) => {
    setMarkers((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      const fresh = imported.map((item) =>
        existingIds.has(item.id) ? { ...item, id: `${item.id}_${Math.random().toString(36).slice(2, 5)}` } : item
      );
      return [...fresh, ...prev];
    });
    showToast(`Se importaron ${imported.length} marcador(es).`);
  };

  const handleFitAllMarkers = useCallback(() => {
    if (!mapInstance || markers.length === 0) return;
    const list = activeCategory === 'all' ? markers : markers.filter((m) => m.category === activeCategory);
    if (list.length === 0) return;
    if (list.length === 1) {
      flyToLocation(list[0].lat, list[0].lng, 15);
      return;
    }
    const bounds = new window.google.maps.LatLngBounds();
    list.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
    mapInstance.fitBounds(bounds, { top: 60, right: 60, bottom: 60, left: window.innerWidth > 768 ? 430 : 40 });
  }, [mapInstance, markers, activeCategory, flyToLocation]);

  const handleLocateMe = useCallback(
    (onResolved) => {
      if (!navigator.geolocation) {
        showToast('Tu navegador no soporta geolocalización.');
        return;
      }
      showToast('Obteniendo tu ubicación actual...');
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const resolved = await reverseGeocode(lat, lng);
          const myLoc = { ...resolved, name: 'Mi ubicación actual' };
          if (typeof onResolved === 'function') {
            onResolved(myLoc);
          } else {
            handleSelectPlace(myLoc, { flyTo: true });
          }
          showToast('Ubicación detectada.');
        },
        () => {
          showToast('No se pudo obtener tu ubicación. Revisa los permisos del navegador.');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    },
    [handleSelectPlace, showToast]
  );

  const handleSetRouteEndpoint = (field, place) => {
    setRouteState((prev) => ({
      ...prev,
      [field]: {
        label: place.name || place.address,
        address: place.address,
        lat: place.lat,
        lng: place.lng,
      },
    }));
    setActiveTab('routes');
    setSidebarCollapsed(false);
    setRouteError('');
  };

  const handleCalculateRoute = async () => {
    setIsCalculatingRoute(true);
    setRouteError('');
    try {
      const result = await calculateRoute(routeState);
      setRouteResult(result);
      setSelectedRouteIndex(0);
    } catch (err) {
      setRouteResult(null);
      setRouteError(err.message);
    } finally {
      setIsCalculatingRoute(false);
    }
  };

  const handleClearRoute = () => {
    setRouteState(INITIAL_ROUTE_STATE);
    setRouteResult(null);
    setSelectedRouteIndex(0);
    setRouteError('');
  };

  const handleCopyCoords = async (lat, lng) => {
    const text = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Coordenadas copiadas al portapapeles.');
    } catch {
      showToast(text);
    }
  };

  if (!apiKey) {
    return (
      <ApiKeyModal
        currentKey=""
        keySource={null}
        onSave={handleSaveApiKey}
        onClear={handleClearApiKey}
        onClose={() => {}}
        allowDismiss={false}
        authError={authError}
      />
    );
  }

  return (
    <div className="app-shell">
      <MapCanvas
        mapsReady={mapsReady}
        markers={markers}
        activeCategory={activeCategory}
        selectedPlace={selectedPlace}
        selectedMarkerId={selectedMarkerId}
        routeResult={routeResult}
        selectedRouteIndex={selectedRouteIndex}
        onMapReady={setMapInstance}
        onMapClick={handleMapClick}
        onMarkerClick={handleMarkerClick}
        onCenterChange={setMapCenter}
        onLocateMe={() => handleLocateMe()}
        onFitAllMarkers={handleFitAllMarkers}
      />

      {loadingMaps && !mapsReady && (
        <div className="topo-backdrop" style={{ zIndex: 35 }}>
          <div className="modal-card" style={{ maxWidth: 340, alignItems: 'center', textAlign: 'center' }}>
            <Loader2 size={28} className="spin" style={{ color: 'var(--accent)' }} />
            <div>
              <h2 style={{ margin: 0, fontSize: 16 }}>Conectando con Google Maps...</h2>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Cargando mapas, Places y servicio de rutas.
              </p>
            </div>
          </div>
        </div>
      )}

      {authError && !showKeyModal && (
        <div className="auth-error-banner" role="alert">
          <AlertCircle size={20} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1, fontSize: '12.5px', lineHeight: 1.45 }}>
            <strong style={{ display: 'block', marginBottom: 3, color: '#991b1b' }}>
              Error de conexión con Google Maps
            </strong>
            <span style={{ color: 'var(--text-secondary)' }}>{authError}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowKeyModal(true)}>
            Revisar API Key
          </button>
        </div>
      )}

      {sidebarCollapsed && (
        <button
          type="button"
          className="sidebar-reopen-btn"
          onClick={() => setSidebarCollapsed(false)}
          aria-label="Abrir panel de GeoRuta"
        >
          <PanelLeftOpen size={17} style={{ color: 'var(--accent)' }} />
          <span>GeoRuta</span>
        </button>
      )}

      <aside className={`sidebar-panel ${sidebarCollapsed ? 'collapsed' : ''}`} aria-label="Panel principal">
        <button
          type="button"
          className="mobile-sheet-handle"
          onClick={() => setSidebarCollapsed((c) => !c)}
          aria-label={sidebarCollapsed ? 'Expandir panel' : 'Contraer panel'}
        >
          <span className="mobile-sheet-pill" />
        </button>

        <header className="sidebar-header">
          <div className="brand-group">
            <div className="brand-mark">
              <MapIcon size={18} />
            </div>
            <div className="brand-text">
              <h1>GeoRuta</h1>
              <span>Google Maps conectado</span>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowKeyModal(true)}
              title="Configurar API Key"
              aria-label="Configurar API Key"
            >
              <KeyRound size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSidebarCollapsed(true)}
              title="Ocultar panel"
              aria-label="Ocultar panel"
            >
              <ChevronLeft size={18} />
            </button>
          </div>
        </header>

        <nav className="nav-tabs" aria-label="Secciones">
          <button
            type="button"
            id="tab-explore"
            className={`nav-tab ${activeTab === 'explore' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('explore');
              setSidebarCollapsed(false);
            }}
          >
            <Search size={14} />
            <span>Explorar</span>
          </button>
          <button
            type="button"
            id="tab-markers"
            className={`nav-tab ${activeTab === 'markers' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('markers');
              setSidebarCollapsed(false);
            }}
          >
            <Bookmark size={14} />
            <span>Marcadores</span>
            {markers.length > 0 && <span className="tab-badge">{markers.length}</span>}
          </button>
          <button
            type="button"
            id="tab-routes"
            className={`nav-tab ${activeTab === 'routes' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('routes');
              setSidebarCollapsed(false);
            }}
          >
            <Route size={14} />
            <span>Rutas</span>
          </button>
        </nav>

        <div className="sidebar-body">
          {activeTab === 'explore' && (
            <ExploreTab
              mapInstance={mapInstance}
              mapCenter={mapCenter}
              selectedPlace={selectedPlace}
              onSelectPlace={handleSelectPlace}
              onClearSelected={() => {
                setSelectedPlace(null);
                setSelectedMarkerId(null);
              }}
              onOpenSaveMarker={(place) => setMarkerModalData(place)}
              onSetRouteOrigin={(place) => handleSetRouteEndpoint('origin', place)}
              onSetRouteDestination={(place) => handleSetRouteEndpoint('destination', place)}
              recents={recents}
              onClearRecents={() => setRecents([])}
              savedMarkers={markers}
              onCopyCoords={handleCopyCoords}
            />
          )}

          {activeTab === 'markers' && (
            <MarkersTab
              markers={markers}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              selectedMarkerId={selectedMarkerId}
              onFocusMarker={handleMarkerClick}
              onEditMarker={(m) => setMarkerModalData(m)}
              onDeleteMarker={handleDeleteMarker}
              onRouteToMarker={(m) => handleSetRouteEndpoint('destination', m)}
              onFitAllMarkers={handleFitAllMarkers}
              onImportMarkers={handleImportMarkers}
              onNotify={showToast}
            />
          )}

          {activeTab === 'routes' && (
            <RoutesTab
              mapInstance={mapInstance}
              mapCenter={mapCenter}
              savedMarkers={markers}
              routeState={routeState}
              onUpdateRouteState={setRouteState}
              onCalculateRoute={handleCalculateRoute}
              onClearRoute={handleClearRoute}
              onUseMyLocationFor={(field) =>
                handleLocateMe((loc) => handleSetRouteEndpoint(field, loc))
              }
              routeResult={routeResult}
              selectedRouteIndex={selectedRouteIndex}
              onSelectRouteIndex={setSelectedRouteIndex}
              isCalculating={isCalculatingRoute}
              routeError={routeError}
            />
          )}
        </div>
      </aside>

      {showKeyModal && (
        <ApiKeyModal
          currentKey={apiKey}
          keySource={keySource}
          onSave={handleSaveApiKey}
          onClear={handleClearApiKey}
          onClose={() => setShowKeyModal(false)}
          allowDismiss
          authError={authError}
        />
      )}

      {markerModalData && (
        <MarkerFormModal
          initialData={markerModalData}
          onSave={handleSaveMarker}
          onClose={() => setMarkerModalData(null)}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
