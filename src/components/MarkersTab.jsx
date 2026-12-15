import { useRef, useState } from 'react';
import {
  Bookmark,
  Download,
  FileSpreadsheet,
  Maximize2,
  Navigation,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getCategoryById, MARKER_CATEGORIES } from '../constants/categories';
import { exportMarkersAsCsv, exportMarkersAsJson, parseImportedMarkers } from '../services/storage';

export function MarkersTab({
  markers,
  activeCategory,
  onCategoryChange,
  selectedMarkerId,
  onFocusMarker,
  onEditMarker,
  onDeleteMarker,
  onRouteToMarker,
  onFitAllMarkers,
  onImportMarkers,
  onNotify,
}) {
  const [filterText, setFilterText] = useState('');
  const fileInputRef = useRef(null);

  const filtered = markers.filter((m) => {
    const matchesCategory = activeCategory === 'all' || m.category === activeCategory;
    const q = filterText.trim().toLowerCase();
    const matchesText =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.address.toLowerCase().includes(q) ||
      (m.notes || '').toLowerCase().includes(q);
    return matchesCategory && matchesText;
  });

  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedMarkers(text);
      onImportMarkers(imported);
    } catch (err) {
      onNotify(err.message || 'No se pudo importar el archivo JSON.');
    }
  };

  return (
    <>
      <div className="input-box compact">
        <span className="input-leading">
          <Search size={15} />
        </span>
        <input
          id="filter-markers-input"
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filtrar tus marcadores..."
        />
        {filterText && (
          <button type="button" className="input-clear-btn" onClick={() => setFilterText('')} aria-label="Limpiar">
            <X size={14} />
          </button>
        )}
      </div>

      <div className="category-strip" role="tablist" aria-label="Filtrar por categoría">
        <button
          type="button"
          className={`cat-pill ${activeCategory === 'all' ? 'active' : ''}`}
          onClick={() => onCategoryChange('all')}
        >
          Todos ({markers.length})
        </button>
        {MARKER_CATEGORIES.map((cat) => {
          const count = markers.filter((m) => m.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              className={`cat-pill ${activeCategory === cat.id ? 'active' : ''}`}
              onClick={() => onCategoryChange(cat.id)}
            >
              <span className="cat-dot" style={{ background: cat.color }} />
              {cat.label}
              {count > 0 ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Bookmark size={22} />
          </div>
          <h3>{markers.length === 0 ? 'Aún no tienes marcadores' : 'Sin coincidencias'}</h3>
          <p>
            {markers.length === 0
              ? 'Busca un lugar o haz clic en cualquier punto del mapa y presiona "Guardar marcador".'
              : 'Prueba con otro término de búsqueda o selecciona otra categoría.'}
          </p>
        </div>
      ) : (
        <div className="markers-list">
          {filtered.map((marker) => {
            const cat = getCategoryById(marker.category);
            const isSelected = selectedMarkerId === marker.id;
            return (
              <article key={marker.id} className={`marker-card ${isSelected ? 'selected' : ''}`}>
                <div className="marker-card-top" onClick={() => onFocusMarker(marker)}>
                  <div
                    className="marker-pin-badge"
                    style={{ background: cat.bg, color: cat.color, borderColor: cat.border }}
                  >
                    <Bookmark size={15} />
                  </div>
                  <div className="marker-card-info">
                    <div className="marker-card-title-row">
                      <span className="marker-card-name">{marker.name}</span>
                      <span
                        className="marker-cat-tag"
                        style={{ background: cat.bg, color: cat.color, border: `1px solid ${cat.border}` }}
                      >
                        {cat.label}
                      </span>
                    </div>
                    <div className="marker-card-addr">{marker.address}</div>
                  </div>
                </div>

                {marker.notes && <div className="marker-card-notes">{marker.notes}</div>}

                <div className="marker-card-actions">
                  <div className="marker-card-actions-left">
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => onRouteToMarker(marker)}
                    >
                      <Navigation size={13} /> Ir aquí
                    </button>
                  </div>
                  <div className="marker-card-actions-right">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onEditMarker(marker)}
                      title="Editar marcador"
                      aria-label={`Editar ${marker.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => onDeleteMarker(marker.id)}
                      title="Eliminar marcador"
                      aria-label={`Eliminar ${marker.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="markers-toolbar">
        {markers.length > 0 && (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onFitAllMarkers}>
              <Maximize2 size={13} /> Ver todos
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                exportMarkersAsJson(markers);
                onNotify('Marcadores exportados en formato JSON.');
              }}
            >
              <Download size={13} /> JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                exportMarkersAsCsv(markers);
                onNotify('Marcadores exportados en formato CSV.');
              }}
            >
              <FileSpreadsheet size={13} /> CSV
            </button>
          </>
        )}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={13} /> Importar JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleFileImport}
        />
      </div>
    </>
  );
}
