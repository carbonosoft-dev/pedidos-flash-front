import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function Login() {
  const { login } = useAuth();
  const navigate  = useNavigate();

  const [form, setForm]       = useState({ username: '', password: '' });
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  // Paso 2 — elegir puesto
  const [eligiendo, setEligiendo]         = useState(false);
  const [puestos, setPuestos]             = useState([]);
  const [tempToken, setTempToken]         = useState('');
  const [empleadoNombre, setEmpleadoNombre] = useState('');
  const [puestoSel, setPuestoSel]         = useState('');

  // ── Paso 1: autenticar ────────────────────────────────────────────────────
  async function handleLogin(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/login', {
        username: form.username.trim(),
        password: form.password,
      });

      if (data.elegir_puesto) {
        // Los puestos ya vienen en la respuesta del login
        setPuestos(data.puestos || []);
        setTempToken(data.temp_token);
        setEmpleadoNombre(data.empleado?.nombre || form.username);
        setPuestoSel(data.puestos?.[0]?.PST_ID || '');
        setEligiendo(true);
      } else {
        // Tiene puesto fijo → login directo
        localStorage.setItem('ps_token',   data.token);
        localStorage.setItem('ps_usuario', JSON.stringify(data.usuario));
        window.location.href = '/nuevo';
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Usuario o contraseña incorrectos');
    } finally { setLoading(false); }
  }

  // ── Paso 2: confirmar puesto elegido ──────────────────────────────────────
  async function handleElegirPuesto(e) {
    e.preventDefault();
    if (!puestoSel) { setError('Seleccioná un puesto'); return; }
    setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/elegir-puesto', {
        temp_token: tempToken,
        pst_id:     puestoSel,
      });
      localStorage.setItem('ps_token',   data.token);
      localStorage.setItem('ps_usuario', JSON.stringify(data.usuario));
      window.location.href = '/nuevo';
    } catch (err) {
      const msg = err.response?.data?.error || 'Error al confirmar puesto';
      setError(msg);
      if (err.response?.status === 401) {
        // Token expirado → volver al login
        setEligiendo(false);
        setForm({ username: '', password: '' });
      }
    } finally { setLoading(false); }
  }

  // ── Render: elegir puesto ─────────────────────────────────────────────────
  if (eligiendo) return (
    <div style={s.outer}>
      <div className="card" style={s.card}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: 36 }}>🖥️</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 8 }}>Elegí tu puesto</h2>
          <p className="muted text-sm" style={{ marginTop: 4 }}>
            Bienvenido/a, <strong>{empleadoNombre}</strong>
          </p>
        </div>

        {error && <div className="err-msg">{error}</div>}

        <form onSubmit={handleElegirPuesto}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
            {puestos.map(p => (
              <label key={p.PST_ID} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 14px', cursor: 'pointer',
                border: `2px solid ${puestoSel == p.PST_ID ? 'var(--primary)' : 'var(--gray-200)'}`,
                borderRadius: 'var(--radius)',
                background: puestoSel == p.PST_ID ? 'var(--primary-light)' : 'white',
                transition: 'all .15s',
              }}>
                <input type="radio" name="puesto" value={p.PST_ID}
                  checked={puestoSel == p.PST_ID}
                  onChange={() => setPuestoSel(p.PST_ID)}
                  style={{ width: 18, height: 18, accentColor: 'var(--primary)' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>
                    Puesto {p.PST_NRO}{p.PST_DESC ? ` — ${p.PST_DESC}` : ''}
                  </div>
                  {p.SUC_NOMBRE && (
                    <div className="text-sm muted">{p.SUC_NOMBRE}</div>
                  )}
                  {p.PST_PTOVTA_DEFA && (
                    <div className="text-sm muted">PV AFIP: {p.PST_PTOVTA_DEFA}</div>
                  )}
                </div>
              </label>
            ))}
            {puestos.length === 0 && (
              <div className="err-msg">No hay puestos disponibles. Contactá al administrador.</div>
            )}
          </div>

          <button className="btn btn-primary btn-block btn-lg" type="submit"
            disabled={loading || !puestoSel || puestos.length === 0}>
            {loading ? <span className="spinner" /> : '✓ Ingresar a este puesto'}
          </button>
          <button type="button" className="btn btn-outline btn-block"
            style={{ marginTop: 8 }}
            onClick={() => { setEligiendo(false); setError(''); }}>
            ← Volver
          </button>
        </form>
      </div>
    </div>
  );

  // ── Render: login normal ──────────────────────────────────────────────────
  return (
    <div style={s.outer}>
      <div className="card" style={s.card}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div style={{ fontSize: 40 }}>📋</div>
          <h1 style={{ fontSize: 20, fontWeight: 700, marginTop: 8 }}>Toma de Pedidos</h1>
          <p className="muted text-sm" style={{ marginTop: 4 }}>Ingresá con tu usuario y contraseña</p>
        </div>
        {error && <div className="err-msg">{error}</div>}
        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label className="label">Usuario</label>
            <input className="input" type="text" autoFocus
              placeholder="usuario"
              value={form.username}
              onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="label">Contraseña</label>
            <input className="input" type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
          </div>
          <button className="btn btn-primary btn-block btn-lg" type="submit"
            disabled={loading} style={{ marginTop: 6 }}>
            {loading ? <span className="spinner" /> : 'Ingresar'}
          </button>
        </form>
      </div>
    </div>
  );
}

const s = {
  outer: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--gray-100)', padding: 16 },
  card:  { width: '100%', maxWidth: 400 },
};