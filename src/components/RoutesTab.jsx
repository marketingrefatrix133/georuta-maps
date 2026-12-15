import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Footprints,
  Loader2,
  Plus,
  Route,
  RotateCcw,
  TrainFront,
  X,
} from 'lucide-react';
import { TRAVEL_MODES } from '../constants/categories';
import {
  buildExternalGoogleMapsUrl,
  computeHaversineMeters,
  formatDistance,
  formatDuration,
  stripHtml,
} from '../services/googleMaps';
import { PlaceSearchInput } from './PlaceSearchInput';

const MODE_ICONS = {
  DRIVING: Car,
  WALKING: Footprints,
  BICYCLING: Bike,
  TRANSIT: TrainFront,
};

export function RoutesTab({
  mapInstance,
  mapCenter,
  savedMarkers,
  routeState,
  onUpdateRouteState,
  onCalculateRoute,
  onClearRoute,
  onUseMyLocationFor,
  routeResult,
  selectedRouteIndex,
  onSelectRouteIndex,
  isCalculating,
  routeError,
}) {
  const [showSteps, setShowSteps] = useState(false);

  const { origin, destination, waypoints, travelMode, optimizeWaypoints, avoidTolls, avoidHighways } = routeState;

  const handleSwap = () => {
    onUpdateRouteState({
      ...routeState,
      origin: destination,
      destination: origin,
    });
  };

  const handleAddWaypoint = () => {
    if (waypoints.length >= 6) return;
    onUpdateRouteState({
      ...routeState,
      waypoints: [...waypoints, { id: `wp_${Date.now()}`, label: '', address: '', lat: null, lng: null }],
    });
  };

  const handleUpdateWaypoint = (idx, patch) => {
    const next = waypoints.map((wp, i) => (i === idx ? { ...wp, ...patch } : wp));
    onUpdateRouteState({ ...routeState, waypoints: next });
  };

  const handleRemoveWaypoint = (idx) => {
    onUpdateRouteState({
      ...routeState,
      waypoints: waypoints.filter((_, i) => i !== idx),
    });
  };

  const activeRoute = routeResult?.routes?.[selectedRouteIndex] || null;

  let totalMeters = 0;
  let totalSeconds = 0;
  const allSteps = [];

  if (activeRoute) {
    activeRoute.legs.forEach((leg, legIdx) => {
      totalMeters += leg.distance?.value || 0;
      totalSeconds += leg.duration?.value || 0;
      if (activeRoute.legs.length > 1) {
        allSteps.push({
          isLegHeader: true,
          text: `Tramo ${legIdx + 1}: ${leg.start_address.split(',')[0]} → ${leg.end_address.split(',')[0]}`,
          distance: leg.distance?.text || '',
        });
      }
      leg.steps.forEach((step) => {
        allSteps.push({
          isLegHeader: false,
          text: stripHtml(step.instructions),
          distance: step.distance?.text || '',
          duration: step.duration?.text || '',
        });
      });
    });
  }

  const straightMeters =
    typeof origin?.lat === 'number' && typeof destination?.lat === 'number'
      ? computeHaversineMeters(origin, destination)
      : null;

  const canCalculate = Boolean((origin?.label || origin?.address) && (destination?.label || destination?.address));

  return (
    <>
      <div className="travel-modes" role="radiogroup" aria-label="Modo de transporte">
        {TRAVEL_MODES.map((mode) => {
          const Icon = MODE_ICONS[mode.id] || Car;
          const active = travelMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              className={`travel-mode-btn ${active ? 'active' : ''}`}
              onClick={() => onUpdateRouteState({ ...routeState, travelMode: mode.id })}
            >
              <Icon size={17} />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      <div className="route-stops-stack">
        <div className="route-stop-row">
          <span className="stop-indicator origin" title="Origen">
            A
          </span>
          <PlaceSearchInput
            id="route-origin-input"
            compact
            leadingIcon={false}
            value={origin?.label || ''}
            onChange={(val) =>
              onUpdateRouteState({
                ...routeState,
                origin: { label: val, address: val, lat: null, lng: null },
              })
            }
            onSelectPlace={(place) =>
              onUpdateRouteState({
                ...routeState,
                origin: place
                  ? { label: place.name, address: place.address, lat: place.lat, lng: place.lng }
                  : { label: '', address: '', lat: null, lng: null },
              })
            }
            placeholder="Punto de origen..."
            mapInstance={mapInstance}
            mapCenter={mapCenter}
            savedMarkers={savedMarkers}
            showSavedQuickPick
            showMyLocationOption
            onUseMyLocation={() => onUseMyLocationFor('origin')}
          />
        </div>

        {waypoints.map((wp, idx) => (
          <div key={wp.id} className="route-stop-row">
            <span className="stop-indicator waypoint" title={`Parada ${idx + 1}`}>
              {idx + 1}
            </span>
            <PlaceSearchInput
              id={`route-waypoint-${idx}`}
              compact
              leadingIcon={false}
              value={wp.label || ''}
              onChange={(val) => handleUpdateWaypoint(idx, { label: val, address: val, lat: null, lng: null })}
              onSelectPlace={(place) =>
                handleUpdateWaypoint(
                  idx,
                  place
                    ? { label: place.name, address: place.address, lat: place.lat, lng: place.lng }
                    : { label: '', address: '', lat: null, lng: null }
                )
              }
              placeholder={`Parada intermedia ${idx + 1}...`}
              mapInstance={mapInstance}
              mapCenter={mapCenter}
              savedMarkers={savedMarkers}
              showSavedQuickPick
            />
            <button
              type="button"
              className="icon-btn danger"
              onClick={() => handleRemoveWaypoint(idx)}
              aria-label="Eliminar parada"
              style={{ width: 30, height: 30 }}
            >
              <X size={15} />
            </button>
          </div>
        ))}

        <div className="route-stop-row">
          <span className="stop-indicator destination" title="Destino">
            B
          </span>
          <PlaceSearchInput
            id="route-destination-input"
            compact
            leadingIcon={false}
            value={destination?.label || ''}
            onChange={(val) =>
              onUpdateRouteState({
                ...routeState,
                destination: { label: val, address: val, lat: null, lng: null },
              })
            }
            onSelectPlace={(place) =>
              onUpdateRouteState({
                ...routeState,
                destination: place
                  ? { label: place.name, address: place.address, lat: place.lat, lng: place.lng }
                  : { label: '', address: '', lat: null, lng: null },
              })
            }
            placeholder="Punto de destino..."
            mapInstance={mapInstance}
            mapCenter={mapCenter}
            savedMarkers={savedMarkers}
            showSavedQuickPick
            showMyLocationOption
            onUseMyLocation={() => onUseMyLocationFor('destination')}
          />
        </div>
      </div>

      <div className="route-controls-row">
        <div style={{ display: 'flex', gap: '6px' }}>
          {travelMode !== 'TRANSIT' && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleAddWaypoint}
              disabled={waypoints.length >= 6}
            >
              <Plus size={13} /> Parada
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSwap} title="Invertir origen y destino">
            <ArrowUpDown size={13} /> Invertir
          </button>
        </div>

        {(routeResult || origin?.label || destination?.label) && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClearRoute}>
            <RotateCcw size={13} /> Limpiar
          </button>
        )}
      </div>

      {(travelMode === 'DRIVING' || waypoints.length >= 2) && (
        <div className="route-options-grid">
          {travelMode === 'DRIVING' && (
            <>
              <label className={`check-chip ${avoidTolls ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={avoidTolls}
                  onChange={(e) => onUpdateRouteState({ ...routeState, avoidTolls: e.target.checked })}
                />
                Evitar peajes
              </label>
              <label className={`check-chip ${avoidHighways ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={avoidHighways}
                  onChange={(e) => onUpdateRouteState({ ...routeState, avoidHighways: e.target.checked })}
                />
                Evitar autopistas
              </label>
            </>
          )}
          {waypoints.length >= 2 && travelMode !== 'TRANSIT' && (
            <label className={`check-chip ${optimizeWaypoints ? 'checked' : ''}`}>
              <input
                type="checkbox"
                checked={optimizeWaypoints}
                onChange={(e) => onUpdateRouteState({ ...routeState, optimizeWaypoints: e.target.checked })}
              />
              Optimizar orden
            </label>
          )}
        </div>
      )}

      <button
        type="button"
        id="calculate-route-btn"
        className="btn btn-primary btn-full"
        onClick={onCalculateRoute}
        disabled={!canCalculate || isCalculating}
      >
        {isCalculating ? <Loader2 size={16} className="spin" /> : <Route size={16} />}
        {isCalculating ? 'Calculando ruta...' : 'Calcular ruta y distancia'}
      </button>

      {routeError && (
        <div className="alert-box error">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>{routeError}</div>
        </div>
      )}

      {activeRoute && (
        <div className="route-summary-card" id="route-summary-card">
          <div className="route-metrics">
            <div className="metric-box">
              <div className="metric-label">Tiempo estimado</div>
              <div className="metric-value">{formatDuration(totalSeconds)}</div>
              <div className="metric-sub">
                {activeRoute.summary ? `Por ${activeRoute.summary}` : `${activeRoute.legs.length} tramo(s)`}
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">Distancia total</div>
              <div className="metric-value">{formatDistance(totalMeters)}</div>
              <div className="metric-sub">
                {straightMeters ? `Línea recta: ${formatDistance(straightMeters)}` : 'Calculada por ruta'}
              </div>
            </div>
          </div>

          {routeResult.routes.length > 1 && (
            <div className="alternatives-list">
              <div className="section-label">Rutas alternativas</div>
              {routeResult.routes.map((rt, idx) => {
                const dist = rt.legs.reduce((acc, l) => acc + (l.distance?.value || 0), 0);
                const dur = rt.legs.reduce((acc, l) => acc + (l.duration?.value || 0), 0);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`alt-route-btn ${idx === selectedRouteIndex ? 'active' : ''}`}
                    onClick={() => onSelectRouteIndex(idx)}
                  >
                    <span className="alt-route-title">
                      Ruta {idx + 1} {rt.summary ? `· ${rt.summary}` : ''}
                    </span>
                    <span className="alt-route-meta">
                      {formatDuration(dur)} · {formatDistance(dist)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="action-grid">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowSteps((s) => !s)}
            >
              {showSteps ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showSteps ? 'Ocultar pasos' : `Ver pasos (${allSteps.filter((s) => !s.isLegHeader).length})`}
            </button>
            <a
              href={buildExternalGoogleMapsUrl({ origin, destination, waypoints, travelMode })}
              target="_blank"
              rel="noreferrer"
              className="btn btn-soft btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> Abrir en Maps
            </a>
          </div>

          {showSteps && (
            <div className="steps-list">
              {allSteps.map((st, idx) =>
                st.isLegHeader ? (
                  <div
                    key={idx}
                    style={{
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: 'var(--accent)',
                      padding: '4px 2px',
                    }}
                  >
                    {st.text} ({st.distance})
                  </div>
                ) : (
                  <div key={idx} className="step-row">
                    <span className="step-num">{idx + 1}</span>
                    <div>
                      <div>{st.text}</div>
                      {(st.distance || st.duration) && (
                        <div className="step-dist">
                          {st.distance} {st.duration ? `· ${st.duration}` : ''}
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
