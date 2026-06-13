import { useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || '';

function resolverUrl(imagen) {
  const nombre = (!imagen || imagen.trim() === '') ? 'sinfoto.gif' : imagen.trim();
  return `${API_BASE}/catalogo/${nombre}`;
}

// ── Thumbnail clickeable ──────────────────────────────────────────────────────
export function ArticuloImagenThumb({ imagen, descripcion, size = 48, onClick }) {
  const [error, setError] = useState(false);
  const url = error ? `${API_BASE}/catalogo/sinfoto.gif` : resolverUrl(imagen);
  return (
    <img src={url} alt={descripcion || ''} title={descripcion}
      onError={() => setError(true)} onClick={onClick}
      style={{
        width: size, height: size, objectFit: 'contain',
        borderRadius: 6, background: 'var(--gray-50)',
        border: '1px solid var(--gray-200)',
        cursor: onClick ? 'pointer' : 'default', flexShrink: 0,
      }} />
  );
}

// ── Modal de imagen grande ────────────────────────────────────────────────────
export function ArticuloImagenModal({ imagen, descripcion, onClose }) {
  const [error, setError] = useState(false);
  const url      = error ? `${API_BASE}/catalogo/sinfoto.gif` : resolverUrl(imagen);
  const esSinFoto = !imagen || imagen.trim() === '' || imagen === 'sinfoto.gif';

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1000 }}>
      <div className="modal" onClick={e => e.stopPropagation()}
        style={{ maxWidth: 420, padding: 0, overflow: 'hidden' }}>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--gray-200)' }}>
          <span style={{ fontWeight: 600, fontSize: 14, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {descripcion || 'Artículo'}
          </span>
          <button className="modal-close" onClick={onClose} style={{ marginLeft: 8 }}>×</button>
        </div>

        <div style={{ background: '#f8f9fa', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 280, padding: 16 }}>
          {esSinFoto
            ? <div style={{ textAlign: 'center', color: 'var(--gray-300)' }}>
                <div style={{ fontSize: 64, marginBottom: 12 }}>📷</div>
                <div style={{ fontSize: 14 }}>Sin imagen disponible</div>
              </div>
            : <img src={url} alt={descripcion} onError={() => setError(true)}
                style={{ maxWidth: '100%', maxHeight: 360, objectFit: 'contain', borderRadius: 8 }} />
          }
        </div>

        {!esSinFoto && (
          <div style={{ padding: '8px 16px', fontSize: 11, color: 'var(--gray-400)', borderTop: '1px solid var(--gray-100)', textAlign: 'center' }}>
            {imagen}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Botón thumbnail → abre modal ──────────────────────────────────────────────
export default function ArticuloImagenBtn({ imagen, descripcion, size = 44 }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <ArticuloImagenThumb imagen={imagen} descripcion={descripcion}
        size={size} onClick={() => setAbierto(true)} />
      {abierto && (
        <ArticuloImagenModal imagen={imagen} descripcion={descripcion}
          onClose={() => setAbierto(false)} />
      )}
    </>
  );
}