import { useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, Map, ShieldCheck, Trash2, X } from 'lucide-react';

export function ApiKeyModal({ currentKey, keySource, onSave, onClear, onClose, allowDismiss, authError }) {
  const [value, setValue] = useState(currentKey || '');
  const [showKey, setShowKey] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setLocalError('Ingresa tu API Key de Google Maps Platform para conectar el mapa.');
      return;
    }
    if (trimmed.length < 20) {
      setLocalError('La clave parece demasiado corta. Verifica que la copiaste completa.');
      return;
    }
    setLocalError('');
    onSave(trimmed);
  };

  const cardContent = (
    <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="apikey-modal-title">
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          <div className="brand-mark" style={{ width: 40, height: 40 }}>
            <Map size={20} />
          </div>
          <div>
            <h2 id="apikey-modal-title">
              {currentKey ? 'Configurar API Key de Google Maps' : 'Conecta tu Google Maps API Key'}
            </h2>
            <p>
              Pega tu clave de Google Maps Platform para activar el mapa interactivo, búsqueda de lugares y cálculo de
              rutas.
            </p>
          </div>
        </div>
        {allowDismiss && (
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        )}
      </div>

      {authError && (
        <div className="alert-box error">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>{authError}</div>
        </div>
      )}

      {keySource === 'env' && (
        <div className="alert-box info">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            Actualmente la clave se carga desde la variable de entorno <code>VITE_GOOGLE_MAPS_API_KEY</code>. Si
            guardas otra aquí, deberá actualizarse en el archivo <code>.env</code>.
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="form-field">
          <label htmlFor="gmaps-api-key-input">API Key de Google Maps</label>
          <div className="input-box">
            <span className="input-leading">
              <KeyRound size={16} />
            </span>
            <input
              id="gmaps-api-key-input"
              type={showKey ? 'text' : 'password'}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (localError) setLocalError('');
              }}
              placeholder="AIzaSy..."
              autoComplete="off"
              spellCheck="false"
              style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px' }}
              autoFocus
            />
            <button
              type="button"
              className="input-clear-btn"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'Ocultar clave' : 'Mostrar clave'}
              title={showKey ? 'Ocultar clave' : 'Mostrar clave'}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {localError && (
            <span style={{ fontSize: '12px', color: 'var(--danger)', fontWeight: 500 }}>{localError}</span>
          )}
        </div>

        <div className="api-checklist">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span className="api-checklist-title">APIs recomendadas en Google Cloud Console</span>
            <a
              href="https://console.cloud.google.com/google/maps-apis/api-list"
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11.5px',
                fontWeight: 600,
                color: 'var(--accent)',
                textDecoration: 'none',
              }}
            >
              Abrir consola <ExternalLink size={12} />
            </a>
          </div>
          <ul>
            <li>Maps JavaScript API</li>
            <li>Places API (o Places New)</li>
            <li>Directions API</li>
            <li>Geocoding API</li>
          </ul>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          <ShieldCheck size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span>
            Tu API Key se guarda solo de forma local en este navegador (<code>localStorage</code>) y nunca se envía a
            servidores externos distintos de Google Maps.
          </span>
        </div>

        <div className="modal-footer">
          {currentKey && keySource === 'local' && (
            <button
              type="button"
              className="btn btn-danger-soft btn-sm"
              onClick={onClear}
              style={{ marginRight: 'auto' }}
            >
              <Trash2 size={14} /> Quitar clave
            </button>
          )}
          {allowDismiss && (
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
          )}
          <button type="submit" className="btn btn-primary" id="connect-gmaps-btn">
            {currentKey ? 'Guardar y reconectar' : 'Conectar Google Maps'}
          </button>
        </div>
      </form>
    </div>
  );

  if (!allowDismiss) {
    return <div className="topo-backdrop">{cardContent}</div>;
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      {cardContent}
    </div>
  );
}
