import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import ArticuloImagenBtn, { ArticuloImagenModal } from '../components/ArticuloImagen';

const fmt = n => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 });

const FP = {
  CONTADO: { id: 1,  label: 'Contado',          icon: '💵' },
  CTA_CTE: { id: 21, label: 'Cuenta Corriente',  icon: '📒' },
};
/**
 * Evalúa si aplica descuento automático por cantidad y retorna el precio
 * y descuento ajustados para el renglón.
 *
 * @param {object} art   — artículo con desc_auto_min / desc_auto_may
 * @param {number} cant  — cantidad ingresada
 * @param {number} cliCategoria — 0=may, 1=min, 2=costo
 * @returns {{ precio_unit, dcto_porc, dcto_pesos, promo_label }}
 */
function calcularDescuentoAuto(art, cant, cliCategoria) {
  // Elegir config según categoría del cliente
  const cfg = cliCategoria === 0 ? art.desc_auto_may : art.desc_auto_min;

  // Sin descuento automático o cantidad no alcanzada
  if (!cfg?.activo || cant < cfg.cant) {
    return { precio_unit: art.precio, dcto_porc: 0, dcto_pesos: 0, promo_label: null };
  }

  // Tipo 1: cambiar al precio mayorista
  if (cfg.tipo === 1) {
    return {
      precio_unit:  parseFloat(art.precio_may || art.precio),
      dcto_porc:    0,
      dcto_pesos:   0,
      promo_label:  `🏷 Precio may. (≥${cfg.cant} u.)`,
    };
  }

  // Tipo 2: descuento porcentual sobre el precio actual
  if (cfg.tipo === 2) {
    return {
      precio_unit:  art.precio,
      dcto_porc:    parseFloat(cfg.importe),   // % de descuento
      dcto_pesos:   0,
      promo_label:  `🏷 -${cfg.importe}% (≥${cfg.cant} u.)`,
    };
  }

  // Tipo 3: descuento en pesos por unidad
  if (cfg.tipo === 3) {
    return {
      precio_unit:  Math.max(0, art.precio - parseFloat(cfg.importe)),
      dcto_porc:    0,
      dcto_pesos:   parseFloat(cfg.importe),
      promo_label:  `🏷 -$${cfg.importe}/u. (≥${cfg.cant} u.)`,
    };
  }

  return { precio_unit: art.precio, dcto_porc: 0, dcto_pesos: 0, promo_label: null };
}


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
        <input className="input" placeholder="Buscar cliente por nombre o CUIT..."
          value={q} onChange={e => { setQ(e.target.value); setAbierto(true); }}
          onFocus={() => setAbierto(true)} />
      </div>
      {abierto && q.length >= 2 && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50, background: 'white', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)', maxHeight: 260, overflowY: 'auto', marginTop: 3 }}>
          {lista.length === 0
            ? <div style={{ padding: 14, textAlign: 'center' }} className="muted text-sm">Sin resultados</div>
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
    <div>
      <div className="search-box" style={{ marginBottom: 10 }}>
        <span className="search-icon">🔍</span>
        <input className="input" placeholder="Buscar por nombre, código o código de barras..."
          value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {loading && <div style={{ textAlign: 'center', padding: 12 }}><span className="spinner" /></div>}
      {lista.length > 0 && (
        <div style={{ border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', maxHeight: 300, overflowY: 'auto' }}>
          {lista.map(a => (
            <div key={a.id} onClick={() => agregar(a)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 13px', borderBottom: '1px solid var(--gray-100)', cursor: 'pointer', background: 'white' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--primary-light)'}
              onMouseLeave={e => e.currentTarget.style.background = 'white'}>
              <ArticuloImagenBtn imagen={a.imagen} descripcion={a.art_descripcion || a.descripcion} size={42} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ fontSize: 14, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {a.art_descripcion || a.descripcion}
                </strong>
                <span className="text-sm muted">
                  {a.art_codigo || a.codigo} · <span style={{ color: a.stock <= 0 ? 'var(--danger)' : 'var(--success)', fontWeight: 500 }}>Stock: {a.stock}</span>
                </span>
              </div>
              <div style={{ textAlign: 'right', minWidth: 80 }}>
                <div style={{ fontWeight: 700, color: 'var(--primary)' }}>${fmt(a.precio)}</div>
                <div className="text-sm muted">IVA {a.iva_porc}%</div>
                {a.precio_origen && a.precio_origen !== 'base' && (
                  <div style={{ fontSize: 10, color: 'var(--success)', fontWeight: 600 }}>
                    {a.precio_origen === 'oferta' ? '🏷 OFERTA' : a.precio_origen === 'lista_cliente' ? '📋 LP CLI' : '📋 LP SUC'}
                  </div>
                )}
              </div>
              <button className="btn btn-primary btn-sm" style={{ flexShrink: 0 }}>+</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Selector de forma de pago ─────────────────────────────────────────────────
function SelectorPago({ total, modo, onChange }) {
  const btnBase = {
    flex: 1, padding: '14px 8px', borderRadius: 'var(--radius)',
    border: '2px solid var(--gray-200)', background: 'white',
    cursor: 'pointer', transition: 'all .15s', textAlign: 'center',
    fontWeight: 600, fontSize: 14,
  };
  const btnActive = {
    ...btnBase, borderColor: 'var(--primary)',
    background: 'var(--primary-light)', color: 'var(--primary)',
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        {[
          { key: 'contado', ...FP.CONTADO },
          { key: 'cta_cte', ...FP.CTA_CTE },
        ].map(op => (
          <button key={op.key} style={modo === op.key ? btnActive : btnBase}
            onClick={() => onChange(op.key)}>
            <div style={{ fontSize: 26, marginBottom: 6 }}>{op.icon}</div>
            <div>{op.label}</div>
          </button>
        ))}
      </div>

      {/* Resumen del modo elegido */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        background: modo === 'cta_cte' ? 'var(--primary-light)' : 'var(--success-light)',
        borderRadius: 'var(--radius)', padding: '12px 16px',
      }}>
        <span style={{ fontSize: 24 }}>{modo === 'cta_cte' ? '📒' : '💵'}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700 }}>{modo === 'cta_cte' ? 'Cuenta Corriente' : 'Contado'}</div>
          <div className="text-sm muted">
            {modo === 'cta_cte'
              ? 'Se acredita el total a la cuenta del cliente'
              : 'Pago en efectivo por el total'}
          </div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 20, color: 'var(--primary)' }}>
          ${fmt(total)}
        </div>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function NuevoPedido() {
  const navigate = useNavigate();
  const [cliente, setCliente]       = useState(null);
  const [items, setItems]           = useState([]);
  const [descuento, setDescuento]   = useState('');
  const [obs, setObs]               = useState('');
  const [modoPago, setModoPago]     = useState('contado');
  const [cliCategoria, setCliCategoria] = useState(1); // 0=may 1=min 2=costo
  const [loading, setLoading]       = useState(false);
  const [recargando, setRecargando] = useState(false);
  const [error, setError]           = useState('');
  const [exito, setExito]           = useState(null);

  // Recargar precios del carrito cuando cambia el cliente
  const recargarPrecios = useCallback(async (cliId, itemsActuales) => {
    if (!itemsActuales.length || !cliId) return;
    setRecargando(true);
    try {
      // Buscar cada art_id para obtener el precio actualizado
      const artIds = [...new Set(itemsActuales.map(i => i.art_id))];
      const params = { perPage: artIds.length + 10, cli_id: cliId };

      // Usar el primer artículo como query para traer todos por ID
      // La forma más eficiente es un endpoint por IDs, pero con los datos existentes
      // hacemos una búsqueda por código y actualizamos
      const updates = await Promise.all(
        itemsActuales.map(async item => {
          try {
            const { data } = await api.get('/articulos', {
              params: { q: item.codigo, perPage: 5, cli_id: cliId },
            });
            const lista = data.products || data;
            const art = lista.find(a => a.id === item.art_id);
            if (art) {
              return { ...item, precio_unit: parseFloat(art.precio) };
            }
          } catch {}
          return item; // sin cambio si falla
        })
      );
      setItems(updates);
    } finally {
      setRecargando(false);
    }
  }, []);

  // Al cambiar cliente → recargar precios del carrito
  function handleClienteChange(cli) {
    setCliente(cli);
    const cat = parseInt(cli?.CLI_CATEGORIA ?? 1);
    setCliCategoria(cat);
    if (cli && items.length > 0) {
      recargarPrecios(cli.CLI_ID, items);
    }
  }

  function agregar(art) {
    setItems(prev => {
      const idx = prev.findIndex(i => i.art_id === art.id);
      if (idx >= 0) {
        // Al aumentar cant, recalcular descuento automático
        const nuevaCant = prev[idx].cant + 1;
        const desc = calcularDescuentoAuto(art, nuevaCant, cliCategoria);
        const n = [...prev];
        n[idx] = { ...n[idx], cant: nuevaCant, ...desc };
        return n;
      }
      const desc = calcularDescuentoAuto(art, 1, cliCategoria);
      return [...prev, {
        art_id:         art.id,
        descripcion:    art.art_descripcion || art.descripcion,
        codigo:         art.art_codigo      || art.codigo,
        precio_unit:    desc.precio_unit,
        precio_base:    parseFloat(art.precio),    // precio original sin promo
        precio_may:     parseFloat(art.precio_may || art.precio),
        porc_iva:       art.iva_porc,
        cant:           1,
        dcto_porc:      desc.dcto_porc,
        dcto_pesos:     desc.dcto_pesos,
        promo_label:    desc.promo_label,
        stock:          art.stock,
        // Config de promo para recalcular al cambiar cant
        desc_auto_min:  art.desc_auto_min,
        desc_auto_may:  art.desc_auto_may,
      }];
    });
  }

  function upd(idx, campo, val) {
    setItems(p => p.map((it, i) => {
      if (i !== idx) return it;
      const updated = { ...it, [campo]: val };
      // Si cambia la cantidad, recalcular descuento automático
      if (campo === 'cant') {
        const artProxy = {
          precio:        it.precio_base || it.precio_unit,
          precio_may:    it.precio_may,
          desc_auto_min: it.desc_auto_min,
          desc_auto_may: it.desc_auto_may,
        };
        const desc = calcularDescuentoAuto(artProxy, parseFloat(val) || 0, cliCategoria);
        return { ...updated, precio_unit: desc.precio_unit, dcto_porc: desc.dcto_porc, dcto_pesos: desc.dcto_pesos, promo_label: desc.promo_label };
      }
      return updated;
    }));
  }
  function quitar(idx) { setItems(p => p.filter((_, i) => i !== idx)); }

  const descPct  = parseFloat(descuento) || 0;
  const subtotal = items.reduce((s, it) => s + it.precio_unit * it.cant * (1 - (it.dcto_porc || 0) / 100), 0);
  const total    = subtotal * (1 - descPct / 100);

  function buildFormasPago() {
    return [{
      fp_id:       modoPago === 'cta_cte' ? FP.CTA_CTE.id : FP.CONTADO.id,
      importe:     total,
      cant_cuotas: 1,
    }];
  }

  async function guardar() {
    if (!cliente)      { setError('Seleccioná un cliente'); return; }
    if (!items.length) { setError('Agregá al menos un artículo'); return; }
    setError(''); setLoading(true);
    try {
      const { data } = await api.post('/pedidos', {
        cli_id:         cliente.CLI_ID,
        items:          items.map(it => ({
          art_id:      it.art_id,
          descripcion: it.descripcion,
          precio_unit: it.precio_unit,
          cant:        it.cant,
          porc_iva:    it.porc_iva,
          dcto_porc:   it.dcto_porc || 0,
        })),
        descuento_porc: descPct || null,
        observacion:    obs || null,
        formas_pago:    buildFormasPago(),
      });
      setExito(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar');
    } finally { setLoading(false); }
  }

  if (exito) return (
    <div className="page">
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 52 }}>✅</div>
        <h2 style={{ marginTop: 10 }}>Pedido guardado</h2>
        <p className="muted" style={{ margin: '6px 0 4px' }}>Comprobante: <strong>{exito.nro_compr}</strong></p>
        <p className="muted text-sm" style={{ marginBottom: 22 }}>{exito.mov_nro}</p>
        <div className="flex gap8" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => navigate('/pedidos/' + exito.pre_id)}>Ver pedido</button>
          <button className="btn btn-outline" onClick={() => {
            setCliente(null); setItems([]); setDescuento(''); setObs('');
            setModoPago('contado'); setExito(null);
          }}>Nuevo pedido</button>
          <button className="btn btn-outline" onClick={() => navigate('/pedidos')}>Ver todos</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="page">
      {/* Cliente */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>👤 Cliente</div>
          {cliente && items.length > 0 && (
            <button className="btn btn-sm btn-outline" onClick={() => recargarPrecios(cliente.CLI_ID, items)} disabled={recargando}>
              {recargando ? <span className="spinner" /> : '🔄 Actualizar precios'}
            </button>
          )}
        </div>
        <BuscadorCliente value={cliente} onChange={handleClienteChange} />
      </div>

      {/* Artículos */}
      <div className="card">
        <div className="card-title">📦 Agregar artículos</div>
        <BuscadorArticulo onAgregar={agregar} cliId={cliente?.CLI_ID} />
      </div>

      {/* Carrito */}
      {items.length > 0 && (
        <div className="card">
          <div className="card-title">
            🛒 Carrito ({items.length})
            {recargando && <span className="spinner" style={{ marginLeft: 8 }} />}
          </div>
          {items.map((it, idx) => (
            <div key={idx} className="item-row">
              <ArticuloImagenBtn imagen={it.imagen} descripcion={it.descripcion} size={40} />
              <div className="item-desc">
                <strong>{it.descripcion}</strong>
                <span>
                  ${fmt(it.precio_unit)} · IVA {it.porc_iva}%
                  {it.stock <= 0 && <span style={{ color: 'var(--danger)', marginLeft: 6 }}>⚠ sin stock</span>}
                </span>
                {it.promo_label && (
                  <span style={{ fontSize: 11, color: 'var(--success)', fontWeight: 600 }}>{it.promo_label}</span>
                )}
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
                  placeholder="Dcto%"
                  value={it.dcto_porc || ''}
                  onChange={e => upd(idx, 'dcto_porc', parseFloat(e.target.value) || 0)} />
              </div>
            </div>
          ))}

          <hr className="divider" />
          <div className="flex gap8" style={{ alignItems: 'center', marginBottom: 10 }}>
            <span className="label" style={{ marginBottom: 0, whiteSpace: 'nowrap' }}>Dcto gral %:</span>
            <input type="number" className="input" style={{ width: 80 }} min="0" max="100"
              value={descuento} onChange={e => setDescuento(e.target.value)} placeholder="0" />
          </div>
          {descPct > 0 && <div className="tot-row muted"><span>Subtotal</span><span>${fmt(subtotal)}</span></div>}
          {descPct > 0 && <div className="tot-row" style={{ color: 'var(--success)' }}><span>Descuento {descPct}%</span><span>-${fmt(subtotal - total)}</span></div>}
          <div className="tot-row big"><span>Total</span><span>${fmt(total)}</span></div>
        </div>
      )}

      {/* Forma de pago */}
      {items.length > 0 && (
        <div className="card">
          <div className="card-title">💳 Forma de pago</div>
          <SelectorPago total={total} modo={modoPago} onChange={setModoPago} />
        </div>
      )}

      {/* Observación */}
      <div className="card">
        <div className="card-title">📝 Observación</div>
        <textarea className="input" rows={2} value={obs}
          onChange={e => setObs(e.target.value)} placeholder="Observaciones..." style={{ resize: 'vertical' }} />
      </div>

      {error && <div className="err-msg">{error}</div>}

      <button className="btn btn-success btn-block btn-lg" style={{ marginBottom: 30 }}
        onClick={guardar} disabled={loading || !cliente || !items.length}>
        {loading ? <><span className="spinner" /> Guardando...</> : '💾 Guardar pedido'}
      </button>
    </div>
  );
}