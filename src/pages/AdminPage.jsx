import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const fmt = n => Number(n || 0).toLocaleString('es-AR');

// ── Tab: Config ───────────────────────────────────────────────────────────────
function TabConfig({ config }) {
  if (!config) return <div style={{ padding: 32, textAlign: 'center' }}><span className="spinner" /></div>;
  return (
    <div className="card">
      <div className="card-title">⚙️ Variables activas (.env)</div>
      <p className="muted text-sm" style={{ marginBottom: 14 }}>
        Solo estas variables son necesarias en el <code>.env</code>. Todo lo demás se configura desde este panel.
      </p>
      <table>
        <thead><tr><th>Variable</th><th>Valor</th></tr></thead>
        <tbody>
          {Object.entries(config).map(([k, v]) => (
            <tr key={k}>
              <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{k}</td>
              <td><span className="badge badge-blue" style={{ fontFamily: 'monospace' }}>{v ?? '—'}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Tab: ABM Puestos ──────────────────────────────────────────────────────────
function TabPuestos({ puestos, sucursales, depositos, vendedores, onRefresh }) {
  const [modal, setModal]   = useState(null); // null | 'nuevo' | puesto para editar
  const [form, setForm]     = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]       = useState('');

  function abrirNuevo() {
    setForm({ pst_nro: '', pst_desc: '', pst_suc_id: '', pst_depo_id: '', pst_ptovta_defa: '' });
    setModal('nuevo');
    setMsg('');
  }

  function abrirEditar(p) {
    setForm({
      pst_nro:        p.PST_NRO,
      pst_desc:       p.PST_DESC || '',
      pst_suc_id:     p.PST_SUC_ID || '',
      pst_depo_id:    p.PST_DEPO_ID || '',
      pst_ptovta_defa:p.PST_PTOVTA_DEFA || '',
    });
    setModal(p);
    setMsg('');
  }

  async function guardar() {
    if (!form.pst_nro) { setMsg('El número de puesto es requerido'); return; }
    setSaving(true); setMsg('');
    try {
      if (modal === 'nuevo') {
        await api.post('/admin/puestos', form);
      } else {
        await api.put('/admin/puestos/' + modal.PST_ID, form);
      }
      setModal(null);
      onRefresh();
    } catch (err) { setMsg(err.response?.data?.error || 'Error al guardar'); }
    finally { setSaving(false); }
  }

  async function eliminar(p) {
    if (!confirm(`¿Dar de baja el puesto ${p.PST_NRO} — ${p.PST_DESC}?`)) return;
    try {
      await api.delete('/admin/puestos/' + p.PST_ID);
      onRefresh();
    } catch (err) { alert(err.response?.data?.error || 'Error'); }
  }

  async function asignar(pst_id, emp_id) {
    try {
      await api.post('/admin/asignar-puesto', { emp_id: emp_id || null, pst_id });
      onRefresh();
    } catch (err) { alert(err.response?.data?.error || 'Error'); }
  }
localStorage.getItem('ps_token')
localStorage.getItem('ps_usuario')
  const inputStyle = { marginBottom: 12 };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <button className="btn btn-primary" onClick={abrirNuevo}>+ Nuevo puesto</button>
      </div>

      {puestos.length === 0 && <div className="empty">No hay puestos activos</div>}

      {puestos.map(p => (
        <div key={p.PST_ID} className="card" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            {/* Info puesto */}
            <div style={{ minWidth: 160 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                Puesto {p.PST_NRO}{p.PST_DESC ? ` — ${p.PST_DESC}` : ''}
              </div>
              <div className="text-sm muted">
                {p.SUC_NOMBRE ? `Suc: ${p.SUC_NOMBRE}` : 'Sin sucursal'}
                {p.PST_DEPO_ID ? ` · Depósito: ${p.PST_DEPO_ID}` : ''}
              </div>
              <div className="text-sm muted">
                PV AFIP: <strong>{p.PST_PTOVTA_DEFA || p.PTC_PTOVTA_NRO || '—'}</strong>
                {p.PTC_ULT_NRO != null ? ` · Último N°: ${fmt(p.PTC_ULT_NRO)}` : ''}
              </div>
            </div>

            {/* Usuario asignado */}
            <div style={{ flex: 1, minWidth: 180 }}>
              <div className="label" style={{ marginBottom: 4 }}>Usuario asignado</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <select className="input" style={{ flex: 1 }}
                  value={p.vend_emp_id || ''}
                  onChange={e => asignar(p.PST_ID, e.target.value || null)}>
                  <option value="">— Sin asignación fija —</option>
                  {vendedores.map(v => (
                    <option key={v.USR_ID} value={v.USR_ID}>
                      {v.USR_USUARIO} — {v.USR_NOMAPEL}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Acciones */}
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button className="btn btn-sm btn-outline" onClick={() => abrirEditar(p)}>✏️ Editar</button>
              <button className="btn btn-sm btn-danger" onClick={() => eliminar(p)}>🗑</button>
            </div>
          </div>
        </div>
      ))}

      {/* Modal crear/editar */}
      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">{modal === 'nuevo' ? 'Nuevo puesto' : `Editar puesto ${modal.PST_NRO}`}</span>
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
            </div>

            {msg && <div className="err-msg">{msg}</div>}

            <div style={inputStyle}>
              <label className="label">Número de puesto *</label>
              <input className="input" type="number" value={form.pst_nro}
                onChange={e => setForm(f => ({ ...f, pst_nro: e.target.value }))} placeholder="Ej: 10" />
            </div>
            <div style={inputStyle}>
              <label className="label">Descripción</label>
              <input className="input" value={form.pst_desc}
                onChange={e => setForm(f => ({ ...f, pst_desc: e.target.value }))} placeholder="Ej: Caja 1" />
            </div>
            <div style={inputStyle}>
              <label className="label">Sucursal</label>
              <select className="input" value={form.pst_suc_id}
                onChange={e => setForm(f => ({ ...f, pst_suc_id: e.target.value }))}>
                <option value="">— Sin sucursal —</option>
                {sucursales.map(s => (
                  <option key={s.SUC_ID} value={s.SUC_ID}>{s.SUC_NRO} — {s.SUC_DESCRIPCION}</option>
                ))}
              </select>
            </div>
            <div style={inputStyle}>
              <label className="label">Depósito</label>
              <select className="input" value={form.pst_depo_id}
                onChange={e => setForm(f => ({ ...f, pst_depo_id: e.target.value }))}>
                <option value="">— Sin depósito —</option>
                {depositos.map(d => (
                  <option key={d.DEPO_ID} value={d.DEPO_ID}>{d.DEPO_ID} — {d.DEPO_DESCRIPCION}</option>
                ))}
              </select>
            </div>
            <div style={inputStyle}>
              <label className="label">Punto de venta AFIP</label>
              <input className="input" value={form.pst_ptovta_defa}
                onChange={e => setForm(f => ({ ...f, pst_ptovta_defa: e.target.value }))}
                placeholder="Ej: 0001" maxLength={4} />
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setModal(null)}>Cancelar</button>
              <button className="btn btn-primary" style={{ flex: 2 }} onClick={guardar} disabled={saving}>
                {saving ? <span className="spinner" /> : '💾 Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tab: Asignaciones ─────────────────────────────────────────────────────────
// Vista por puesto: seleccionás un puesto y ves/gestionás sus usuarios asignados
function TabAsignaciones({ puestos, vendedores, onRefresh }) {
  const [pstSel, setPstSel]         = useState('');
  const [asignados, setAsignados]   = useState([]);
  const [loading, setLoading]       = useState(false);
  const [agregando, setAgregando]   = useState(false);
  const [usrSel, setUsrSel]         = useState('');
  const [msg, setMsg]               = useState('');

  async function cargarAsignados(pst_id) {
    setLoading(true); setMsg('');
    try {
      const { data } = await api.get('/admin/asignaciones/' + pst_id);
      setAsignados(data);
    } catch {}
    finally { setLoading(false); }
  }

  function selPuesto(pst_id) {
    setPstSel(pst_id);
    setAsignados([]);
    setAgregando(false);
    setUsrSel('');
    setMsg('');
    if (pst_id) cargarAsignados(pst_id);
  }

  async function agregar() {
    if (!usrSel) { setMsg('Seleccioná un usuario'); return; }
    setMsg('');
    try {
      await api.post('/admin/asignar-puesto', { emp_id: usrSel, pst_id: pstSel });
      setAgregando(false); setUsrSel('');
      setMsg('✓ Usuario agregado');
      cargarAsignados(pstSel);
      onRefresh();
    } catch (err) { setMsg(err.response?.data?.error || 'Error'); }
  }

  async function quitar(usr_id) {
    if (!confirm('¿Quitar este usuario del puesto?')) return;
    try {
      await api.delete('/admin/asignar-puesto', { data: { emp_id: usr_id, pst_id: pstSel } });
      setMsg('✓ Usuario removido');
      cargarAsignados(pstSel);
      onRefresh();
    } catch (err) { setMsg(err.response?.data?.error || 'Error'); }
  }

  // Usuarios que aún no están asignados a este puesto
  const asignadosIds = new Set(asignados.map(a => a.USR_ID));
  const disponibles  = vendedores.filter(v => !asignadosIds.has(v.USR_ID));

  const puestoActual = puestos.find(p => p.PST_ID == pstSel);

  return (
    <div>
      {/* Selector de puesto */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-title">Seleccioná un puesto</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {puestos.map(p => (
            <div key={p.PST_ID} onClick={() => selPuesto(p.PST_ID)}
              style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '11px 14px', borderRadius: 'var(--radius)', cursor: 'pointer',
                border: `2px solid ${pstSel == p.PST_ID ? 'var(--primary)' : 'var(--gray-200)'}`,
                background: pstSel == p.PST_ID ? 'var(--primary-light)' : 'white',
                transition: 'all .15s',
              }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>
                  Puesto {p.PST_NRO}{p.PST_DESC ? ` — ${p.PST_DESC}` : ''}
                </div>
                <div className="text-sm muted">
                  {p.SUC_NOMBRE || 'Sin sucursal'}
                  {p.PST_PTOVTA_DEFA ? ` · PV: ${p.PST_PTOVTA_DEFA}` : ''}
                </div>
              </div>
              {/* Badge con cantidad de usuarios asignados */}
              {p.vend_emp_id && (
                <span className="badge badge-blue">con usuario</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Panel de usuarios del puesto seleccionado */}
      {pstSel && (
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ flex: 1 }}>
              <div className="card-title" style={{ marginBottom: 0 }}>
                Usuarios del puesto {puestoActual?.PST_NRO}
                {puestoActual?.PST_DESC ? ` — ${puestoActual.PST_DESC}` : ''}
              </div>
              <div className="text-sm muted">Un usuario puede estar en múltiples puestos</div>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => { setAgregando(true); setMsg(''); }}>
              + Agregar usuario
            </button>
          </div>

          {msg && (
            <div className={msg.startsWith('✓') ? 'ok-msg' : 'err-msg'} style={{ marginBottom: 10 }}>
              {msg}
            </div>
          )}

          {/* Formulario agregar */}
          {agregando && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, padding: '10px 12px', background: 'var(--gray-50)', borderRadius: 'var(--radius)' }}>
              <select className="input" style={{ flex: 1 }}
                value={usrSel} onChange={e => setUsrSel(e.target.value)}>
                <option value="">— Elegir usuario —</option>
                {disponibles.map(v => (
                  <option key={v.USR_ID} value={v.USR_ID}>
                    {v.USR_USUARIO} — {v.USR_NOMAPEL}
                    {!v.tiene_clave ? ' ⚠ sin clave' : ''}
                  </option>
                ))}
              </select>
              <button className="btn btn-success btn-sm" onClick={agregar}>✓ Agregar</button>
              <button className="btn btn-outline btn-sm" onClick={() => { setAgregando(false); setUsrSel(''); }}>✕</button>
            </div>
          )}

          {loading && <div style={{ textAlign: 'center', padding: 20 }}><span className="spinner" /></div>}

          {!loading && asignados.length === 0 && (
            <div className="empty">Este puesto no tiene usuarios asignados</div>
          )}

          {!loading && asignados.length > 0 && (
            <div>
              {asignados.map(u => (
                <div key={u.USR_ID} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 0', borderBottom: '1px solid var(--gray-100)',
                }}>
                  <span className="badge badge-gray">{u.USR_USUARIO}</span>
                  <span style={{ flex: 1, fontWeight: 500 }}>{u.USR_NOMAPEL}</span>
                  <span className={`badge ${u.tiene_clave ? 'badge-ok' : 'badge-err'}`}>
                    {u.tiene_clave ? '✓ clave OK' : '✗ sin clave'}
                  </span>
                  <button className="btn btn-sm btn-danger" onClick={() => quitar(u.USR_ID)}
                    title="Quitar de este puesto">✕ Quitar</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Tab: Tipo Comprobante ─────────────────────────────────────────────────────
function TabTipoComprobante({ puestos }) {
  const [pstSel, setPstSel]   = useState('');
  const [tcs, setTcs]         = useState([]);
  const [loading, setLoading] = useState(false);
  const [editando, setEditando] = useState(null);
  const [editVals, setEditVals] = useState({});
  const [msg, setMsg]           = useState('');

  async function cargarTC(pst_id) {
    setLoading(true); setTcs([]); setEditando(null); setMsg('');
    try {
      const { data } = await api.get('/admin/puesto-tc/' + pst_id);
      setTcs(data);
    } catch {}
    finally { setLoading(false); }
  }

  async function guardarTC(ptc_id) {
    try {
      await api.put('/admin/puesto-tc/' + ptc_id, editVals);
      setMsg('✓ Guardado'); setEditando(null);
      cargarTC(pstSel);
    } catch (err) { setMsg('Error: ' + (err.response?.data?.error || err.message)); }
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-title">Seleccioná un puesto</div>
        <select className="input" value={pstSel}
          onChange={e => { setPstSel(e.target.value); if (e.target.value) cargarTC(e.target.value); }}>
          <option value="">— Elegir —</option>
          {puestos.map(p => (
            <option key={p.PST_ID} value={p.PST_ID}>
              Puesto {p.PST_NRO}{p.PST_DESC ? ` — ${p.PST_DESC}` : ''}
            </option>
          ))}
        </select>
      </div>

      {pstSel && (
        <div className="card">
          <div className="card-title">Tipos de comprobante</div>
          {msg && <div className={msg.startsWith('✓') ? 'ok-msg' : 'err-msg'}>{msg}</div>}
          {loading && <div style={{ textAlign: 'center', padding: 16 }}><span className="spinner" /></div>}
          {!loading && tcs.length === 0 && <div className="empty">Sin configuración para este puesto</div>}
          {!loading && tcs.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Tipo</th><th>Pto Venta</th><th>Último N°</th><th>e-Fac</th><th></th></tr></thead>
                <tbody>
                  {tcs.map(tc => (
                    <tr key={tc.PTC_ID}>
                      <td className="fw6">[{tc.PTC_TC_ID}] {tc.TC_DESCRIPCION}</td>
                      <td>
                        {editando === tc.PTC_ID
                          ? <input className="input" style={{ width: 80 }} value={editVals.ptovta_nro}
                              onChange={e => setEditVals(v => ({ ...v, ptovta_nro: e.target.value }))} />
                          : <span className="badge badge-blue">{tc.PTC_PTOVTA_NRO || '—'}</span>}
                      </td>
                      <td>
                        {editando === tc.PTC_ID
                          ? <input className="input" type="number" style={{ width: 100 }} value={editVals.ult_nro}
                              onChange={e => setEditVals(v => ({ ...v, ult_nro: e.target.value }))} />
                          : <span className="muted text-sm">{fmt(tc.PTC_ULT_NRO)}</span>}
                      </td>
                      <td><span className={`badge ${tc.PTC_ES_EFAC ? 'badge-ok' : 'badge-gray'}`}>{tc.PTC_ES_EFAC ? 'Sí' : 'No'}</span></td>
                      <td>
                        {editando === tc.PTC_ID
                          ? <div style={{ display: 'flex', gap: 4 }}>
                              <button className="btn btn-success btn-sm" onClick={() => guardarTC(tc.PTC_ID)}>✓</button>
                              <button className="btn btn-outline btn-sm" onClick={() => setEditando(null)}>✕</button>
                            </div>
                          : <button className="btn btn-sm btn-outline"
                              onClick={() => { setEditando(tc.PTC_ID); setEditVals({ ptovta_nro: tc.PTC_PTOVTA_NRO || '', ult_nro: tc.PTC_ULT_NRO || 0 }); }}>
                              ✏️
                            </button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function AdminPage() {
  const navigate = useNavigate();
  const [tab, setTab]             = useState('puestos');
  const [config, setConfig]       = useState(null);
  const [puestos, setPuestos]     = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [depositos, setDepositos] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [loading, setLoading]     = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, psts, sucs, deps, vends] = await Promise.all([
        api.get('/admin/config'),
        api.get('/admin/puestos'),
        api.get('/admin/sucursales'),
        api.get('/admin/depositos'),
        api.get('/admin/vendedores'),
      ]);
      setConfig(cfg.data);
      setPuestos(psts.data);
      setSucursales(sucs.data);
      setDepositos(deps.data);
      setVendedores(vends.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const TABS = [
    { key: 'puestos',       label: '🖥️ Puestos'        },
    { key: 'asignaciones',  label: '👤 Asignaciones'   },
    { key: 'tc',            label: '📄 Comprobantes'   },
    { key: 'config',        label: '⚙️ Config'          },
  ];

  return (
    <div className="page">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, flex: 1 }}>⚙️ Panel de Administración</h1>
        <button className="btn btn-outline btn-sm" onClick={() => navigate('/pedidos/nuevo')}>← Volver</button>
        <button className="btn btn-outline btn-sm" onClick={cargar} disabled={loading}>
          {loading ? <span className="spinner" /> : '🔄'}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 4, marginBottom: 16, flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button key={t.key}
            className={`btn btn-sm ${tab === t.key ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'puestos'      && <TabPuestos puestos={puestos} sucursales={sucursales} depositos={depositos} vendedores={vendedores} onRefresh={cargar} />}
      {tab === 'asignaciones' && <TabAsignaciones vendedores={vendedores} puestos={puestos} onRefresh={cargar} />}
      {tab === 'tc'           && <TabTipoComprobante puestos={puestos} />}
      {tab === 'config'       && <TabConfig config={config} />}
    </div>
  );
}