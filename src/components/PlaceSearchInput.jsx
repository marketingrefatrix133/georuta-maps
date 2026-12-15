import { useEffect, useRef, useState } from 'react';
import { Bookmark, Loader2, MapPin, Navigation, Search, X } from 'lucide-react';
import { getCategoryById } from '../constants/categories';
import { forwardGeocode, resolvePlacePrediction, searchPlacePredictions } from '../services/googleMaps';

export function PlaceSearchInput({
  id,
  value,
  onChange,
  onSelectPlace,
  placeholder = 'Buscar dirección o lugar...',
  mapInstance,
  mapCenter,
  savedMarkers = [],
  showSavedQuickPick = false,
  showMyLocationOption = false,
  onUseMyLocation,
  compact = false,
  leadingIcon = null,
}) {
  const [predictions, setPredictions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const wrapRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => clearTimeout(debounceRef.current);
  }, []);

  const fetchSuggestions = (text) => {
    clearTimeout(debounceRef.current);
    const trimmed = (text || '').trim();
    if (trimmed.length < 2) {
      setPredictions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      const results = await searchPlacePredictions(trimmed, mapCenter);
      setPredictions(results);
      setHighlighted(-1);
      setLoading(false);
    }, 260);
  };

  const handleInputChange = (e) => {
    const next = e.target.value;
    onChange(next);
    setIsOpen(true);
    fetchSuggestions(next);
  };

  const handlePickPrediction = async (prediction) => {
    setLoading(true);
    setIsOpen(false);
    const resolved = await resolvePlacePrediction(prediction, mapInstance);
    setLoading(false);
    if (resolved) {
      onChange(resolved.name === resolved.address ? resolved.address : `${resolved.name} — ${resolved.address}`);
      onSelectPlace(resolved);
    }
  };

  const handlePickMarker = (marker) => {
    setIsOpen(false);
    onChange(marker.name);
    onSelectPlace({
      name: marker.name,
      address: marker.address,
      lat: marker.lat,
      lng: marker.lng,
      markerId: marker.id,
    });
  };

  const handleKeyDown = async (e) => {
    if (!isOpen && e.key !== 'Enter') return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((prev) => Math.min(prev + 1, predictions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlighted >= 0 && predictions[highlighted]) {
        await handlePickPrediction(predictions[highlighted]);
      } else if (predictions.length > 0) {
        await handlePickPrediction(predictions[0]);
      } else if ((value || '').trim().length >= 2) {
        setLoading(true);
        setIsOpen(false);
        const geo = await forwardGeocode(value.trim());
        setLoading(false);
        if (geo) {
          onChange(geo.address);
          onSelectPlace(geo);
        }
      }
    }
  };

  const filteredMarkers = showSavedQuickPick
    ? savedMarkers
        .filter((m) => {
          const q = (value || '').trim().toLowerCase();
          if (!q) return true;
          return m.name.toLowerCase().includes(q) || m.address.toLowerCase().includes(q);
        })
        .slice(0, 4)
    : [];

  const hasDropdownContent =
    predictions.length > 0 ||
    (showMyLocationOption && !(value || '').trim()) ||
    (showSavedQuickPick && filteredMarkers.length > 0);

  return (
    <div className="place-input-wrap" ref={wrapRef}>
      <div className={`input-box ${compact ? 'compact' : ''}`}>
        {leadingIcon !== false && (
          <span className="input-leading">{leadingIcon || <Search size={16} />}</span>
        )}
        <input
          id={id}
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
        />
        {loading && <Loader2 size={15} className="spin" style={{ color: 'var(--accent)', flexShrink: 0 }} />}
        {!loading && value && (
          <button
            type="button"
            className="input-clear-btn"
            onClick={() => {
              onChange('');
              setPredictions([]);
              onSelectPlace(null);
            }}
            aria-label="Limpiar búsqueda"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {isOpen && hasDropdownContent && (
        <div className="suggestions-dropdown" role="listbox">
          {showMyLocationOption && !(value || '').trim() && (
            <button
              type="button"
              className="suggestion-item"
              onClick={() => {
                setIsOpen(false);
                onUseMyLocation?.();
              }}
            >
              <Navigation size={15} className="suggestion-icon" style={{ color: 'var(--accent)' }} />
              <div className="suggestion-text">
                <div className="suggestion-main" style={{ color: 'var(--accent)' }}>
                  Usar mi ubicación actual
                </div>
                <div className="suggestion-sub">Detectar mediante GPS del navegador</div>
              </div>
            </button>
          )}

          {predictions.length > 0 && (
            <>
              <div className="suggestions-section-label">Sugerencias de Google Maps</div>
              {predictions.map((p, idx) => (
                <button
                  key={`${p.id}-${idx}`}
                  type="button"
                  className={`suggestion-item ${idx === highlighted ? 'highlighted' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handlePickPrediction(p)}
                >
                  <MapPin size={15} className="suggestion-icon" />
                  <div className="suggestion-text">
                    <div className="suggestion-main">{p.mainText}</div>
                    {p.secondaryText && <div className="suggestion-sub">{p.secondaryText}</div>}
                  </div>
                </button>
              ))}
            </>
          )}

          {filteredMarkers.length > 0 && (
            <>
              <div className="suggestions-section-label">Tus marcadores guardados</div>
              {filteredMarkers.map((m) => {
                const cat = getCategoryById(m.category);
                return (
                  <button
                    key={m.id}
                    type="button"
                    className="suggestion-item"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handlePickMarker(m)}
                  >
                    <Bookmark size={15} className="suggestion-icon" style={{ color: cat.color }} />
                    <div className="suggestion-text">
                      <div className="suggestion-main">{m.name}</div>
                      <div className="suggestion-sub">{m.address}</div>
                    </div>
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}
