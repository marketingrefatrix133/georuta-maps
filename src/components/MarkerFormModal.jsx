import { useState } from 'react';
import { Bookmark, MapPin, X } from 'lucide-react';
import { MARKER_CATEGORIES } from '../constants/categories';

export function MarkerFormModal({ initialData, onSave, onClose }) {
  const isEditing = Boolean(initialData?.id);
  const [name, setName] = useState(initialData?.name || '');
  const [category, setCategory] = useState(initialData?.category || 'favorite');
  const [address, setAddress] = useState(initialData?.address || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Escribe un nombre para identificar este marcador.');
      return;
    }
    onSave({
      id: initialData?.id || `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      category,
      address: address.trim() || `${initialData.lat.toFixed(5)}, ${initialData.lng.toFixed(5)}`,
      lat: initialData.lat,
      lng: initialData.lng,
      notes: notes.trim(),
      createdAt: initialData?.createdAt || new Date().toISOString(),
    });
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="marker-form-title">
        <div className="modal-header">
          <div>
            <h2 id="marker-form-title">{isEditing ? 'Editar marcador' : 'Guardar marcador personalizado'}</h2>
            <p>Organiza tus ubicaciones favoritas con categoría y notas propias.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-field">
            <label htmlFor="marker-name-input">Nombre del lugar</label>
            <input
              id="marker-name-input"
              type="text"
              className="text-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ej. Oficina Central, Café favorito..."
              autoFocus
            />
            {error && <span style={{ fontSize: '12px', color: 'var(--danger)' }}>{error}</span>}
          </div>

          <div className="form-field">
            <label>Categoría</label>
            <div className="category-grid">
              {MARKER_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`category-choice ${category === cat.id ? 'selected' : ''}`}
                  onClick={() => setCategory(cat.id)}
                >
                  <span className="cat-dot" style={{ background: cat.color }} />
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="marker-address-input">Dirección</label>
            <input
              id="marker-address-input"
              type="text"
              className="text-input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Dirección completa"
            />
          </div>

          <div className="form-field">
            <label htmlFor="marker-notes-input">Notas (opcional)</label>
            <textarea
              id="marker-notes-input"
              className="textarea-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Horario, referencia de acceso, contacto..."
            />
          </div>

          <div className="coords-chip" style={{ pointerEvents: 'none' }}>
            <MapPin size={13} />
            <span>
              {Number(initialData.lat).toFixed(6)}, {Number(initialData.lng).toFixed(6)}
            </span>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" id="save-marker-submit-btn">
              <Bookmark size={15} />
              {isEditing ? 'Guardar cambios' : 'Guardar marcador'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
