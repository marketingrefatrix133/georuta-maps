import { useState } from 'react';
import {
  BookmarkPlus,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  MousePointerClick,
  Navigation,
  Phone,
  Route,
  Star,
  X,
} from 'lucide-react';
import { buildExternalPlaceUrl } from '../services/googleMaps';
import { PlaceSearchInput } from './PlaceSearchInput';

export function ExploreTab({
  mapInstance,
  mapCenter,
  selectedPlace,
  onSelectPlace,
  onClearSelected,
  onOpenSaveMarker,
  onSetRouteOrigin,
  onSetRouteDestination,
  recents,
  onClearRecents,
  savedMarkers,
  onCopyCoords,
}) {
  const [query, setQuery] = useState('');

  const handlePlacePicked = (place) => {
    if (!place) return;
    onSelectPlace(place, { flyTo: true, addToRecents: true });
  };

  return (
    <>
      <PlaceSearchInput
        id="explore-search-input"
        value={query}
        onChange={setQuery}
        onSelectPlace={handlePlacePicked}
        placeholder="Buscar ciudad, dirección, negocio..."
        mapInstance={mapInstance}
        mapCenter={mapCenter}
        savedMarkers={savedMarkers}
        showSavedQuickPick
      />

      {selectedPlace ? (
        <div className="detail-card" id="selected-place-card">
          <div className="detail-card-head">
            <div style={{ minWidth: 0 }}>
              <h2 className="detail-title">{selectedPlace.name}</h2>
              <p className="detail-address">{selectedPlace.address}</p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onClearSelected}
              aria-label="Cerrar detalle"
              style={{ flexShrink: 0 }}
            >
              <X size={16} />
            </button>
          </div>

          <button
            type="button"
            className="coords-chip"
            onClick={() => onCopyCoords(selectedPlace.lat, selectedPlace.lng)}
            title="Copiar coordenadas"
          >
            <span>
              {selectedPlace.lat.toFixed(6)}, {selectedPlace.lng.toFixed(6)}
            </span>
            <Copy size={12} />
          </button>

          {(selectedPlace.rating || selectedPlace.phone || selectedPlace.website) && (
            <div className="place-meta-row">
              {selectedPlace.rating && (
                <span className="place-meta-pill">
                  <Star size={12} style={{ color: '#f59e0b', fill: '#f59e0b' }} />
                  <strong>{selectedPlace.rating}</strong>
                  {selectedPlace.userRatingsTotal ? ` (${selectedPlace.userRatingsTotal})` : ''}
                </span>
              )}
              {selectedPlace.phone && (
                <span className="place-meta-pill">
                  <Phone size={12} />
                  {selectedPlace.phone}
                </span>
              )}
              {selectedPlace.website && (
                <a
                  href={selectedPlace.website}
                  target="_blank"
                  rel="noreferrer"
                  className="place-meta-pill"
                  style={{ color: 'var(--accent)', textDecoration: 'none' }}
                >
                  <Globe size={12} /> Sitio web
                </a>
              )}
            </div>
          )}

          <div className="action-grid">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              id="action-save-marker-btn"
              onClick={() => onOpenSaveMarker(selectedPlace)}
            >
              <BookmarkPlus size={14} /> Guardar marcador
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              id="action-route-to-btn"
              onClick={() => onSetRouteDestination(selectedPlace)}
            >
              <Navigation size={14} /> Cómo llegar
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onSetRouteOrigin(selectedPlace)}
            >
              <Route size={14} /> Usar como origen
            </button>
            <a
              href={buildExternalPlaceUrl(selectedPlace)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> Google Maps
            </a>
          </div>
        </div>
      ) : (
        <div className="tip-banner">
          <MousePointerClick size={18} />
          <div>
            <strong>Explora libremente:</strong> busca un lugar arriba o haz clic en cualquier punto del mapa para ver
            su dirección exacta, guardarlo como marcador o trazar una ruta.
          </div>
        </div>
      )}

      {recents.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="section-label">
            <span>Búsquedas recientes</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '2px 6px', fontSize: '11.5px' }}
              onClick={onClearRecents}
            >
              Limpiar
            </button>
          </div>

          <div className="recent-list">
            {recents.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lng}-${idx}`}
                type="button"
                className="recent-item"
                onClick={() => onSelectPlace(item, { flyTo: true, addToRecents: false })}
              >
                <Clock size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <div className="recent-item-body">
                  <div className="recent-item-name">{item.name}</div>
                  <div className="recent-item-addr">{item.address}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
