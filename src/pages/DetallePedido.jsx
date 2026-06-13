import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import dayjs from 'dayjs';

const ESTADOS = {
  0: { label: 'Pendiente', cls: 'badge-war' },
  1: { label: 'Facturado', cls: 'badge-ok'  },
  9: { label: 'Anulado',   cls: 'badge-err' },
};
const fmt = n => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 });
const FP = { CONTADO: { id: 1 }, CTA_CTE: { id: 21 } };

// ── Buscador de clientes ──────────────────────────────────────────────────────
function BuscadorCliente({ value, onChange }) {
  const [q, setQ]         = useState('');
  const [lista, setLista] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    if (q.length < 2) { setLista([]); return; }
    timer.current = setTimeout(async () => {
      const { data } = await api.get('/clientes', { params: { q, limit: 15 } });
      setLista(data);
    }, 280);
    return () => clearTimeout(timer.current);
  }, [q]);

  if (value) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--primary-light)', border: '1px solid var(--primary)', borderRadius: 'var(--radius)', padding: '8px 11px' }}>
      <div style={{ flex: 1 }}>
        <strong style={{ fontSize: 14 }}>{value.CLI_NOMBRE}</strong>
        <div className="text-sm muted">CUIT: {value.CLI_NROCUIT}</div>
      </div>
      <button className="btn btn-sm btn-outline" onClick={() => { onChange(null); setQ(''); }}>Cambiar</button>
    </div>
  );

  return (
    <div style={{ position: 'relative' }}>
      <div className="search-box">
        <span className="search-icon">🔍</span>
        <input className="input" placeholder="Buscar cliente..."
          value={q} onChange={e => { setQ(e.target.value); setAbierto(true); }}
          onFocus={() => setAbierto(true)} autoFocus />
      </div>
      {abierto && q.length >= 2 && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50, background: 'white', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)', maxHeight: 220, overflowY: 'auto', marginTop: 3 }}>
          {lista.length === 0
            ? <div style={{ padding: 12 }} className="muted text-sm">Sin resultados</div>
            : lista.map(c => (
              <div key={c.CLI_ID} onClick={() => { onChange(c); setAbierto(false); setQ(''); }}
                style={{ padding: '9px 13px', cursor: 'pointer', borderBottom: '1px solid var(--gray-100)' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--gray-50)'}
                onMouseLeave={e => e.currentTarget.style.background = 'white'}>
                <strong style={{ fontSize: 14 }}>{c.CLI_NOMBRE}</strong>
                <div className="text-sm muted">CUIT: {c.CLI_NROCUIT}</div>
              </div>
            ))
          }
        </div>
      )}
    </div>
  );
}

// ── Buscador de artículos ─────────────────────────────────────────────────────
function BuscadorArticulo({ onAgregar, cliId }) {
  const [q, setQ]         = useState('');
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    if (q.length < 2) { setLista([]); return; }
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const params = { q, perPage: 30 };
        if (cliId) params.cli_id = cliId;
        const { data } = await api.get('/articulos', { params });
        setLista(data.products || data);
      } finally { setLoading(false); }
    }, 280);
    return () => clearTimeout(timer.current);
  }, [q, cliId]);

  function agregar(art) { onAgregar(art); setQ(''); setLista([]); }

  return (
    <div style={{ marginTop: 12 }}>
      <div className="search-box" style={{ marginBottom: 8 }}>
        <span className="search-icon">🔍</span>
        <input className="input" placeholder="Agregar artículo..." value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {loading && <div style={{ textAlign: 'center', padding: 10 }}><span className="spinner" /></div>}
      {lista.length > 0 && (
        <div style={{ border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', maxHeight: 260, overflowY: 'auto' }}>
          {lista.map(a => (
            <div key={a.id} onClick={() => agregar(a)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderBottom: '1px solid var(--gray-100)', cursor: 'pointer', background: 'white' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--primary-light)'}
              onMouseLeave={e => e.currentTarget.style.background = 'white'}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ fontSize: 13, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.art_descripcion || a.descripcion}</strong>
                <span className="text-sm muted">{a.art_codigo} · Stock: {a.stock}</span>
              </div>
              <div style={{ textAlign: 'right', minWidth: 70 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--primary)' }}>${fmt(a.precio)}</div>
                <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>IVA {a.iva_porc}%</div>
              </div>
              <button className="btn btn-primary btn-sm">+</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function DetallePedido() {
  const { id }    = useParams();
  const navigate  = useNavigate();

  const [pedido, setPedido]     = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [msgOk, setMsgOk]       = useState('');

  // Estado de edición
  const [cliente, setCliente]       = useState(null);
  const [items, setItems]           = useState([]);
  const [descuento, setDescuento]   = useState('');
  const [obs, setObs]               = useState('');
  const [modoPago, setModoPago]     = useState('contado');

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/pedidos/${id}`);
      setPedido(data);
    } catch { setError('No se pudo cargar el pedido'); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { cargar(); }, [cargar]);

  // Inicializar estado de edición con datos del pedido
  function iniciarEdicion() {
    if (!pedido) return;
    setCliente(pedido.cliente || { CLI_ID: pedido.PRE_CLI_ID, CLI_NOMBRE: `Cliente #${pedido.PRE_CLI_ID}`, CLI_NROCUIT: '' });
    setItems((pedido.detalles || []).map(d => ({
      art_id:      d.PRED_ART_ID,
      descripcion: d.PRED_DESCRIPCION,
      codigo:      String(d.PRED_ART_ID),
      precio_unit: parseFloat(d.PRED_IMPUNIT),
      porc_iva:    parseFloat(d.PRED_PORCIVA),
      cant:        parseFloat(d.PRED_CANT),
      dcto_porc:   parseFloat(d.PRED_DCTO_PORC || 0),
      stock:       0,
    })));
    setDescuento(pedido.PRE_DCTOGRAL_PORC ? String(pedido.PRE_DCTOGRAL_PORC) : '');
    setObs(pedido.PRE_OBSERVACION || '');
    // Detectar modo de pago actual desde formas_pago
    const fps = pedido.formas_pago || [];
    const tieneCta = fps.some(f => f.PREFP_FP_ID === 21);
    setModoPago(tieneCta ? 'cta_cte' : 'contado');
    setEditando(true);
    setMsgOk('');
  }

  function cancelarEdicion() {
    setEditando(false);
    setMsgOk('');
  }

  function upd(idx, campo, val) {
    setItems(p => p.map((it, i) => i === idx ? { ...it, [campo]: val } : it));
  }
  function quitar(idx) { setItems(p => p.filter((_, i) => i !== idx)); }

  function agregar(art) {
    setItems(prev => {
      const idx = prev.findIndex(i => i.art_id === art.id);
      if (idx >= 0) {
        const n = [...prev]; n[idx] = { ...n[idx], cant: n[idx].cant + 1 }; return n;
      }
      return [...prev, {
        art_id:      art.id,
        descripcion: art.art_descripcion || art.descripcion,
        codigo:      art.art_codigo || String(art.id),
        precio_unit: parseFloat(art.precio),
        porc_iva:    art.iva_porc,
        cant:        1, dcto_porc: 0, stock: art.stock,
      }];
    });
  }

  const descPct  = parseFloat(descuento) || 0;
  const subtotal = items.reduce((s, it) => s + it.precio_unit * it.cant * (1 - (it.dcto_porc || 0) / 100), 0);
  const total    = subtotal * (1 - descPct / 100);

  async function guardar() {
    if (!cliente)      { alert('Seleccioná un cliente'); return; }
    if (!items.length) { alert('Agregá al menos un artículo'); return; }
    setGuardando(true);
    try {
      await api.put(`/pedidos/${id}`, {
        cli_id:         cliente.CLI_ID,
        items:          items.map(it => ({
          art_id: it.art_id, descripcion: it.descripcion,
          precio_unit: it.precio_unit, cant: it.cant,
          porc_iva: it.porc_iva, dcto_porc: it.dcto_porc || 0,
        })),
        descuento_porc: descPct || null,
        observacion:    obs || null,
        formas_pago: [{
          fp_id:       modoPago === 'cta_cte' ? FP.CTA_CTE.id : FP.CONTADO.id,
          importe:     total,
          cant_cuotas: 1,
        }],
      });
      setMsgOk('✓ Pedido actualizado');
      setEditando(false);
      cargar();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al guardar');
    } finally { setGuardando(false); }
  }

  async function anular() {
    if (!confirm('¿Anular este pedido?')) return;
    try {
      await api.delete(`/pedidos/${id}`);
      navigate('/pedidos');
    } catch (err) { alert(err.response?.data?.error || 'Error al anular'); }
  }

  if (loading) return <div className="page"><div style={{ textAlign: 'center', padding: 48 }}><span className="spinner" /></div></div>;
  if (error)   return <div className="page"><div className="err-msg">{error}</div></div>;
  if (!pedido) return null;

  const est     = ESTADOS[pedido.PRE_ESTADO] || ESTADOS[0];
  const cli     = pedido.cliente;
  const editable = pedido.PRE_ESTADO === 0;

  // ── Modo edición ────────────────────────────────────────────────────────────
  if (editando) return (
    <div className="page">
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-outline btn-sm" onClick={cancelarEdicion}>← Cancelar</button>
        <h2 style={{ fontSize: 17, fontWeight: 700, flex: 1 }}>Editando pedido #{pedido.PRE_ID}</h2>
        <button className="btn btn-success" onClick={guardar} disabled={guardando}>
          {guardando ? <span className="spinner" /> : '💾 Guardar cambios'}
        </button>
      </div>

      {/* Cliente */}
      <div className="card">
        <div className="card-title">👤 Cliente</div>
        <BuscadorCliente value={cliente} onChange={setCliente} />
      </div>

      {/* Ítems */}
      <div className="card">
        <div className="card-title">🛒 Ítems ({items.length})</div>
        {items.map((it, idx) => (
          <div key={idx} className="item-row">
            <div className="item-desc">
              <strong>{it.descripcion}</strong>
              <span>${fmt(it.precio_unit)} · IVA {it.porc_iva}%</span>
            </div>
            <div className="qty-ctrl">
              <button className="qty-btn" onClick={() => it.cant > 1 ? upd(idx, 'cant', it.cant - 1) : quitar(idx)}>
                {it.cant <= 1 ? '🗑' : '−'}
              </button>
              <input type="number" className="input qty-input" min="0.01" step="0.01"
                value={it.cant} onChange={e => upd(idx, 'cant', parseFloat(e.target.value) || 1)} />
              <button className="qty-btn" onClick={() => upd(idx, 'cant', it.cant + 1)}>+</button>
            </div>
            <div style={{ minWidth: 90, textAlign: 'right' }}>
              <div className="fw6">${fmt(it.precio_unit * it.cant * (1 - (it.dcto_porc || 0) / 100))}</div>
              <input type="number" className="input" min="0" max="100"
                style={{ width: 65, fontSize: 12, padding: '2px 5px', marginTop: 3, textAlign: 'right' }}
                placeholder="Dcto%" value={it.dcto_porc || ''}
                onChange={e => upd(idx, 'dcto_porc', parseFloat(e.target.value) || 0)} />
            </div>
          </div>
        ))}

        {/* Agregar artículos */}
        <BuscadorArticulo onAgregar={agregar} cliId={cliente?.CLI_ID} />

        <hr className="divider" />
        <div className="flex gap8" style={{ alignItems: 'center', marginBottom: 8 }}>
          <span className="label" style={{ marginBottom: 0 }}>Dcto gral %:</span>
          <input type="number" className="input" style={{ width: 80 }} min="0" max="100"
            value={descuento} onChange={e => setDescuento(e.target.value)} placeholder="0" />
        </div>
        {descPct > 0 && <div className="tot-row muted"><span>Subtotal</span><span>${fmt(subtotal)}</span></div>}
        {descPct > 0 && <div className="tot-row" style={{ color: 'var(--success)' }}><span>Descuento {descPct}%</span><span>-${fmt(subtotal - total)}</span></div>}
        <div className="tot-row big"><span>Total</span><span>${fmt(total)}</span></div>
      </div>

      {/* Forma de pago */}
      <div className="card">
        <div className="card-title">💳 Forma de pago</div>
        <div style={{ display: 'flex', gap: 12 }}>
          {[
            { key: 'contado', icon: '💵', label: 'Contado' },
            { key: 'cta_cte', icon: '📒', label: 'Cta. Cte.' },
          ].map(op => (
            <button key={op.key} onClick={() => setModoPago(op.key)} style={{
              flex: 1, padding: '12px 8px', borderRadius: 'var(--radius)', cursor: 'pointer',
              border: `2px solid ${modoPago === op.key ? 'var(--primary)' : 'var(--gray-200)'}`,
              background: modoPago === op.key ? 'var(--primary-light)' : 'white',
              fontWeight: 600, fontSize: 14, textAlign: 'center',
            }}>
              <div style={{ fontSize: 22, marginBottom: 4 }}>{op.icon}</div>
              {op.label}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 10, padding: '10px 14px', background: 'var(--gray-50)', borderRadius: 'var(--radius)', display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
          <span>{modoPago === 'cta_cte' ? 'Cuenta Corriente' : 'Contado'}</span>
          <span style={{ color: 'var(--primary)' }}>${fmt(total)}</span>
        </div>
      </div>

      {/* Observación */}
      <div className="card">
        <div className="card-title">📝 Observación</div>
        <textarea className="input" rows={2} value={obs}
          onChange={e => setObs(e.target.value)} style={{ resize: 'vertical' }} />
      </div>
    </div>
  );

  // ── Modo vista ──────────────────────────────────────────────────────────────
  return (
    <div className="page">
      <button className="btn btn-outline btn-sm" style={{ marginBottom: 10 }} onClick={() => navigate('/pedidos')}>← Volver</button>

      {msgOk && <div className="ok-msg">{msgOk}</div>}

      <div className="card">
        <div className="flex gap8" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>Pedido #{pedido.PRE_ID}</h2>
            <div className="muted text-sm" style={{ marginTop: 3 }}>
              {dayjs(pedido.PRE_FECHA_EM).format('DD/MM/YYYY HH:mm')} · Vendedor {pedido.PRE_CODVENDEDOR}
            </div>
          </div>
          <span className={`badge ${est.cls}`} style={{ fontSize: 13 }}>{est.label}</span>
        </div>

        <hr className="divider" />

        {cli && (
          <div style={{ marginBottom: 12 }}>
            <div className="fw6">{cli.CLI_NOMBRE}</div>
            <div className="text-sm muted">CUIT: {cli.CLI_NROCUIT}</div>
            {cli.CLI_DIRECCION && <div className="text-sm muted">{cli.CLI_DIRECCION}</div>}
            {(cli.CLI_TEL1 || cli.CLI_MOVIL) && <div className="text-sm muted">📞 {cli.CLI_TEL1 || cli.CLI_MOVIL}</div>}
          </div>
        )}

        {pedido.PRE_OBSERVACION && (
          <div style={{ background: 'var(--gray-50)', padding: '8px 11px', borderRadius: 'var(--radius)', fontSize: 14 }}>
            📝 {pedido.PRE_OBSERVACION}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-title">Ítems</div>
        {(pedido.detalles || []).map(d => (
          <div key={d.PRED_ID} className="item-row">
            <div className="item-desc">
              <strong>{d.PRED_DESCRIPCION}</strong>
              <span>IVA {d.PRED_PORCIVA}%{parseFloat(d.PRED_DCTO_PORC) > 0 ? ` · Dcto ${d.PRED_DCTO_PORC}%` : ''}</span>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div className="fw6">${fmt(d.PRED_TOTAL_RENGLON)}</div>
              <div className="text-sm muted">{parseFloat(d.PRED_CANT)} × ${fmt(d.PRED_IMPUNIT)}</div>
            </div>
          </div>
        ))}
        <hr className="divider" />
        {parseFloat(pedido.PRE_DCTOGRAL_PORC) > 0 && (
          <div className="tot-row muted"><span>Descuento {pedido.PRE_DCTOGRAL_PORC}%</span><span>aplicado</span></div>
        )}
        <div className="tot-row big"><span>Total</span><span>${fmt(pedido.PRE_IMPORTE)}</span></div>
      </div>

      {editable && (
        <div className="flex gap8" style={{ marginBottom: 30, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={iniciarEdicion}>✏️ Editar pedido</button>
          <button className="btn btn-danger btn-outline" onClick={anular}>🗑 Anular</button>
        </div>
      )}
    </div>
  );
}