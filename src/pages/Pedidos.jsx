import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import dayjs from 'dayjs';

const ESTADOS = {
  0: { label: 'Pendiente', cls: 'badge-war' },
  1: { label: 'Facturado', cls: 'badge-ok'  },
  9: { label: 'Anulado',   cls: 'badge-err' },
};
const fmt = n => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 });

export default function Pedidos() {
  const { usuario } = useAuth();
  const navigate    = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagina, setPagina]   = useState(1);
  const [total, setTotal]     = useState(0);
  const [soloMios, setSoloMios] = useState(true);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: pagina };
      if (soloMios) params.vendedor = usuario.cod_vendedor;
      const { data } = await api.get('/pedidos', { params });
      setPedidos(data.data);
      setTotal(data.total);
    } catch {}
    finally { setLoading(false); }
  }, [pagina, soloMios, usuario.cod_vendedor]);

  useEffect(() => { cargar(); }, [cargar]);

  return (
    <div className="page">
      <div className="card">
        <div className="flex gap8" style={{ alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
          <h2 style={{ flex: 1, fontSize: 17, fontWeight: 700 }}>Pedidos</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={soloMios}
              onChange={e => { setSoloMios(e.target.checked); setPagina(1); }} />
            Solo mis pedidos
          </label>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/nuevo')}>+ Nuevo</button>
        </div>

        {loading && <div style={{ textAlign: 'center', padding: 32 }}><span className="spinner" /></div>}
        {!loading && pedidos.length === 0 && <div className="empty">No hay pedidos</div>}

        {!loading && pedidos.length > 0 && (
          <>
            {/* Mobile: cards */}
            <div>
              {pedidos.map(p => {
                const est = ESTADOS[p.PRE_ESTADO] || ESTADOS[0];
                const cli = p.cliente?.CLI_NOMBRE || `Cliente #${p.PRE_CLI_ID}`;
                return (
                  <div key={p.PRE_ID} onClick={() => navigate(`/pedidos/${p.PRE_ID}`)}
                    style={{ padding: '11px 0', borderBottom: '1px solid var(--gray-100)', cursor: 'pointer' }}>
                    <div className="flex gap8" style={{ alignItems: 'flex-start' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="fw6" style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cli}</div>
                        <div className="text-sm muted" style={{ marginTop: 2 }}>
                          #{p.PRE_ID} · {dayjs(p.PRE_FECHA_EM).format('DD/MM/YY HH:mm')} · Vend. {p.PRE_CODVENDEDOR}
                        </div>
                        {p.PRE_OBSERVACION && (
                          <div className="text-sm muted" style={{ marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            📝 {p.PRE_OBSERVACION}
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <span className={`badge ${est.cls}`}>{est.label}</span>
                        <div className="fw6" style={{ marginTop: 4 }}>${fmt(p.PRE_IMPORTE)}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Paginación */}
            <div className="flex gap8 mt10" style={{ justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
              <span className="muted">{total} en total</span>
              <div className="flex gap8">
                <button className="btn btn-sm btn-outline" disabled={pagina === 1} onClick={() => setPagina(p => p - 1)}>← Ant</button>
                <span style={{ padding: '4px 8px' }}>Pág {pagina}</span>
                <button className="btn btn-sm btn-outline" disabled={pedidos.length < 25} onClick={() => setPagina(p => p + 1)}>Sig →</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
