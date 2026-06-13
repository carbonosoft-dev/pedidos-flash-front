import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import api from '../services/api';
import { ArticuloImagenThumb, ArticuloImagenModal } from '../components/ArticuloImagen';

const fmt = n => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 });

const FORMATOS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
];

// ─────────────────────────────────────────────────────────────────────────────
// Clase: Scanner
// Maneja html5-qrcode con detección automática del modo según el browser:
//   - Stream en vivo si mediaDevices está disponible (HTTPS / localhost)
//   - Captura de foto si no (HTTP en LAN)
// ─────────────────────────────────────────────────────────────────────────────
class QrScanner {
  constructor(elementId, onResult, onError) {
    this.elementId = elementId;
    this.onResult  = onResult;
    this.onError   = onError;
    this.scanner   = null;
    this.corriendo = false;
  }

  async iniciar() {
    if (this.corriendo) return;
    this.scanner = new Html5Qrcode(this.elementId, { verbose: false });
    const config = { fps: 10, qrbox: { width: 250, height: 120 }, formatsToSupport: FORMATOS };

    const tieneStream = !!(navigator.mediaDevices?.getUserMedia);

    if (tieneStream) {
      // Stream en vivo — cámara trasera
      await this.scanner.start(
        { facingMode: 'environment' },
        config,
        (texto) => this.onResult(texto),
        () => {} // ignorar errores de frame sin código
      );
    } else {
      // HTTP en LAN — modo archivo (abre cámara nativa del celular)
      await this.scanner.start(
        { facingMode: 'environment' },
        config,
        (texto) => this.onResult(texto),
        () => {}
      ).catch(async () => {
        // Fallback definitivo: escaneo por archivo
        await this.scanner.scanFile;
        this.onError('file_mode');
      });
    }
    this.corriendo = true;
  }

  async detener() {
    if (!this.corriendo || !this.scanner) return;
    try {
      await this.scanner.stop();
      this.scanner.clear();
    } catch {}
    this.corriendo = false;
    this.scanner   = null;
  }

  async escanearArchivo(file) {
    const tmp = new Html5Qrcode('__qr_tmp__', { verbose: false });
    try {
      const resultado = await tmp.scanFile(file, true);
      return resultado;
    } finally {
      tmp.clear();
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente: Scanner
// Renderiza el visor y delega la lógica a QrScanner
// ─────────────────────────────────────────────────────────────────────────────
function ScannerView({ activo, onResult }) {
  const scannerRef   = useRef(null);
  const fileRef      = useRef(null);
  const [error, setError]       = useState('');
  const [modoFile, setModoFile] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const ELEMENT_ID = 'html5qr-visor';

  useEffect(() => {
    if (!activo) {
      scannerRef.current?.detener();
      setError(''); setModoFile(false);
      return;
    }
    arrancar();
    return () => { scannerRef.current?.detener(); };
  }, [activo]);

  async function arrancar() {
    setError('');
    const sc = new QrScanner(
      ELEMENT_ID,
      (texto) => { onResult(texto); },
      (msg) => { if (msg === 'file_mode') setModoFile(true); }
    );
    scannerRef.current = sc;

    try {
      await sc.iniciar();
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        setError('Permiso de cámara denegado. Habilitalo en la configuración del browser.');
      } else {
        // No se pudo abrir stream → modo foto
        setModoFile(true);
      }
    }
  }

  async function onFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setProcesando(true);
    try {
      // Crear div temporal para escanear
      let div = document.getElementById('__qr_tmp__');
      if (!div) { div = document.createElement('div'); div.id = '__qr_tmp__'; div.style.display = 'none'; document.body.appendChild(div); }
      const sc = new QrScanner('__qr_tmp__', () => {}, () => {});
      const resultado = await sc.escanearArchivo(file);
      onResult(resultado);
    } catch {
      setError('No se detectó código. Intentá con mejor luz o más cerca.');
    } finally {
      setProcesando(false);
      e.target.value = '';
    }
  }

  if (!activo) return null;

  // Modo foto (HTTP en LAN)
  if (modoFile) return (
    <div style={{ marginBottom: 12 }}>
      <div id="__qr_tmp__" style={{ display: 'none' }} />
      <input ref={fileRef} type="file" accept="image/*" capture="environment"
        style={{ display: 'none' }} onChange={onFileChange} />
      <button className="btn btn-primary btn-block"
        style={{ fontSize: 15, padding: 14 }}
        disabled={procesando}
        onClick={() => { setError(''); fileRef.current?.click(); }}>
        {procesando ? <><span className="spinner" /> Procesando...</> : '📷 Fotografiar código de barras'}
      </button>
      <div style={{ marginTop: 6, fontSize: 12, color: 'var(--gray-400)', textAlign: 'center' }}>
        Apuntá al código · Tomá la foto · Se detecta automáticamente
      </div>
      {error && <div className="err-msg" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );

  // Modo stream (HTTPS / localhost)
  return (
    <div style={{ marginBottom: 12 }}>
      <div id={ELEMENT_ID}
        style={{ width: '100%', borderRadius: 'var(--radius)', overflow: 'hidden' }} />
      {error && <div className="err-msg" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente: SelectorCliente
// ─────────────────────────────────────────────────────────────────────────────
function SelectorCliente({ value, onChange }) {
  const [q, setQ]         = useState('');
  const [lista, setLista] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    if (q.length < 2) { setLista([]); return; }
    timer.current = setTimeout(async () => {
      const { data } = await api.get('/clientes', { params: { q, limit: 10 } });
      setLista(data);
    }, 280);
    return () => clearTimeout(timer.current);
  }, [q]);

  if (value) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span className="badge badge-blue" style={{ fontSize: 13 }}>{value.CLI_NOMBRE}</span>
      <button className="btn btn-sm btn-outline" onClick={() => { onChange(null); setQ(''); }}>✕</button>
    </div>
  );

  return (
    <div style={{ position: 'relative', flex: 1 }}>
      <input className="input" placeholder="Buscar cliente para ver su precio..."
        value={q} onChange={e => { setQ(e.target.value); setAbierto(true); }}
        onFocus={() => setAbierto(true)} style={{ fontSize: 13 }} />
      {abierto && q.length >= 2 && lista.length > 0 && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50, background: 'white', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)', maxHeight: 200, overflowY: 'auto', marginTop: 2 }}>
          {lista.map(c => (
            <div key={c.CLI_ID}
              onClick={() => { onChange(c); setAbierto(false); setQ(''); }}
              style={{ padding: '8px 12px', cursor: 'pointer', fontSize: 13, borderBottom: '1px solid var(--gray-100)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--gray-50)'}
              onMouseLeave={e => e.currentTarget.style.background = 'white'}>
              <strong>{c.CLI_NOMBRE}</strong>
              <span className="muted" style={{ marginLeft: 8 }}>{c.CLI_NROCUIT}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente: ResultadoArticulo
// ─────────────────────────────────────────────────────────────────────────────
function ResultadoArticulo({ art, modoConsulta, onAgregar }) {
  const [modalImg, setModalImg] = React.useState(false);
  if (!art) return null;

  const ORIGEN = {
    oferta:         '🏷 Precio de oferta',
    lista_cliente:  '📋 Lista del cliente',
    lista_sucursal: '📋 Lista de sucursal',
    base:           '📌 Precio base',
  };

  return (
    <div style={{ border: '2px solid var(--primary)', borderRadius: 'var(--radius)', overflow: 'hidden', marginBottom: 14 }}>
      <div style={{ background: 'var(--primary)', color: 'white', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <ArticuloImagenThumb imagen={art.imagen} descripcion={art.art_descripcion}
          size={56}
          onClick={() => setModalImg(true)}
          style={{ border: '2px solid rgba(255,255,255,.4)' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>{art.art_descripcion}</div>
          <div style={{ fontSize: 12, opacity: .85, marginTop: 2 }}>Cód: {art.art_codigo}</div>
        </div>
        <button onClick={() => setModalImg(true)}
          style={{ background: 'rgba(255,255,255,.2)', border: 'none', borderRadius: 6, padding: '6px 10px', color: 'white', cursor: 'pointer', fontSize: 18 }}
          title="Ver imagen">🔍</button>
      </div>

      <div style={{ padding: '12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
          <span style={{ fontSize: 28, fontWeight: 800, color: 'var(--primary)' }}>${fmt(art.precio)}</span>
          <span className="muted text-sm">IVA {art.iva_porc}%{art.art_ivaincluido ? ' incl.' : ''}</span>
        </div>

        {art.precio_origen && (
          <div style={{ fontSize: 12, color: 'var(--success)', fontWeight: 600, marginBottom: 8 }}>
            {ORIGEN[art.precio_origen] || art.precio_origen}
          </div>
        )}

        <div style={{ display: 'flex', gap: 16, marginBottom: 10, flexWrap: 'wrap' }}>
          {[
            { label: 'Minorista',  val: art.art_nprecioventa },
            { label: 'Mayorista',  val: art.art_npreciomayorista },
            { label: 'Stock',      val: art.stock, color: art.stock <= 0 ? 'var(--danger)' : 'var(--success)' },
          ].map(({ label, val, color }) => (
            <div key={label}>
              <div style={{ fontSize: 11, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div>
              <div style={{ fontWeight: 600, color }}>{label === 'Stock' ? val : '$' + fmt(val)}</div>
            </div>
          ))}
        </div>

        {art.desc_auto_min?.activo && (
          <div style={{ background: 'var(--success-light)', borderRadius: 'var(--radius)', padding: '6px 10px', fontSize: 12, color: 'var(--success)', fontWeight: 600, marginBottom: 6 }}>
            🏷 Promo min: desde {art.desc_auto_min.cant} u. →
            {art.desc_auto_min.tipo === 1 && ' precio mayorista'}
            {art.desc_auto_min.tipo === 2 && ` -${art.desc_auto_min.importe}%`}
            {art.desc_auto_min.tipo === 3 && ` -$${fmt(art.desc_auto_min.importe)}/u.`}
          </div>
        )}
        {art.desc_auto_may?.activo && (
          <div style={{ background: 'var(--primary-light)', borderRadius: 'var(--radius)', padding: '6px 10px', fontSize: 12, color: 'var(--primary)', fontWeight: 600, marginBottom: 6 }}>
            🏷 Promo may: desde {art.desc_auto_may.cant} u. →
            {art.desc_auto_may.tipo === 1 && ' precio mayorista'}
            {art.desc_auto_may.tipo === 2 && ` -${art.desc_auto_may.importe}%`}
            {art.desc_auto_may.tipo === 3 && ` -$${fmt(art.desc_auto_may.importe)}/u.`}
          </div>
        )}

        {!modoConsulta && onAgregar && (
          <button className="btn btn-success btn-block" style={{ marginTop: 8 }} onClick={() => onAgregar(art)}>
            + Agregar al pedido
          </button>
        )}
      </div>

      {modalImg && (
        <ArticuloImagenModal imagen={art.imagen} descripcion={art.art_descripcion}
          onClose={() => setModalImg(false)} />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Clase: PreciosService
// Lógica de negocio desacoplada del componente
// ─────────────────────────────────────────────────────────────────────────────
class PreciosService {
  static async buscarArticulo(q, cliId) {
    const params = { q: q.trim(), perPage: 1 };
    if (cliId) params.cli_id = cliId;
    const { data } = await api.get('/articulos', { params });
    const lista = data.products || data;
    return lista[0] || null;
  }

  static async getPedidoActivo(codVendedor) {
    const { data } = await api.get('/pedidos', {
      params: { vendedor: codVendedor, estado: 0, page: 1 }
    });
    return data.data?.[0] || null;
  }

  static async agregarAlPedido(pedidoId, artItem) {
    const { data: pedido } = await api.get('/pedidos/' + pedidoId);
    const detalles = pedido.detalles || [];
    const idx = detalles.findIndex(d => d.PRED_ART_ID === artItem.id);

    const nuevosItems = detalles.map((d, i) => ({
      art_id:      d.PRED_ART_ID,
      descripcion: d.PRED_DESCRIPCION,
      precio_unit: parseFloat(d.PRED_IMPUNIT),
      cant:        parseFloat(d.PRED_CANT) + (i === idx ? 1 : 0),
      porc_iva:    parseFloat(d.PRED_PORCIVA),
      dcto_porc:   parseFloat(d.PRED_DCTO_PORC || 0),
    }));

    if (idx < 0) {
      nuevosItems.push({
        art_id:      artItem.id,
        descripcion: artItem.art_descripcion,
        precio_unit: artItem.precio,
        cant:        1,
        porc_iva:    artItem.iva_porc,
        dcto_porc:   0,
      });
    }

    await api.put('/pedidos/' + pedidoId, { items: nuevosItems });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Página principal: PreciosPage
// ─────────────────────────────────────────────────────────────────────────────
export default function PreciosPage() {
  const { usuario } = useAuth();
  const navigate    = useNavigate();

  const [modo, setModo]           = useState('consulta'); // 'consulta' | 'pedido'
  const [camaraOn, setCamaraOn]   = useState(false);
  const [query, setQuery]         = useState('');
  const [cliente, setCliente]     = useState(null);
  const [art, setArt]             = useState(null);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [pedidoActivo, setPedidoActivo] = useState(null);
  const [agregado, setAgregado]   = useState(false);

  const lastScan  = useRef('');
  const scanTimer = useRef(null);

  useEffect(() => {
    if (modo === 'pedido') cargarPedidoActivo();
  }, [modo]);

  async function cargarPedidoActivo() {
    try {
      const p = await PreciosService.getPedidoActivo(usuario.cod_vendedor);
      setPedidoActivo(p);
    } catch {}
  }

  async function buscar(q) {
    if (!q?.trim()) return;
    setLoading(true); setError(''); setArt(null); setAgregado(false);
    try {
      const resultado = await PreciosService.buscarArticulo(q, cliente?.CLI_ID);
      if (!resultado) setError('No se encontró ningún artículo con ese código');
      else setArt(resultado);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al buscar');
    } finally { setLoading(false); }
  }

  function onScan(valor) {
    if (valor === lastScan.current) return;
    lastScan.current = valor;
    clearTimeout(scanTimer.current);
    scanTimer.current = setTimeout(() => { lastScan.current = ''; }, 3000);
    setQuery(valor);
    buscar(valor);
  }

  async function agregarAlPedido(artItem) {
    if (!pedidoActivo) {
      alert('No hay pedido activo. Creá uno primero.');
      navigate('/nuevo');
      return;
    }
    setLoading(true);
    try {
      await PreciosService.agregarAlPedido(pedidoActivo.PRE_ID, artItem);
      setAgregado(true);
      setTimeout(() => setAgregado(false), 2500);
    } catch (err) {
      alert(err.response?.data?.error || 'Error al agregar');
    } finally { setLoading(false); }
  }

  function cambiarModo(nuevoModo) {
    setModo(nuevoModo);
    setArt(null);
    setError('');
    setCamaraOn(false);
  }

  return (
    <div className="page">
      {/* Selector de modo */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        {[
          { key: 'consulta', icon: '🔍', label: 'Consultar precio' },
          { key: 'pedido',   icon: '🛒', label: 'Agregar a pedido' },
        ].map(m => (
          <button key={m.key} onClick={() => cambiarModo(m.key)} style={{
            flex: 1, padding: '12px 8px', borderRadius: 'var(--radius)', cursor: 'pointer',
            border: `2px solid ${modo === m.key ? 'var(--primary)' : 'var(--gray-200)'}`,
            background: modo === m.key ? 'var(--primary-light)' : 'white',
            fontWeight: 600, fontSize: 14, textAlign: 'center',
          }}>
            <div style={{ fontSize: 22, marginBottom: 4 }}>{m.icon}</div>
            {m.label}
          </button>
        ))}
      </div>

      {/* Info pedido activo */}
      {modo === 'pedido' && (
        <div style={{ marginBottom: 12 }}>
          {pedidoActivo
            ? <div style={{ background: 'var(--success-light)', borderRadius: 'var(--radius)', padding: '8px 12px', fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                  ✓ Pedido #{pedidoActivo.PRE_ID} — ${fmt(pedidoActivo.PRE_IMPORTE)}
                </span>
                <button className="btn btn-sm btn-outline" onClick={() => navigate('/pedidos/' + pedidoActivo.PRE_ID)}>Ver →</button>
              </div>
            : <div style={{ background: 'var(--warning-light)', borderRadius: 'var(--radius)', padding: '8px 12px', fontSize: 13, color: 'var(--warning)', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>⚠ Sin pedido activo</span>
                <button className="btn btn-sm btn-outline" onClick={() => navigate('/nuevo')}>Crear →</button>
              </div>
          }
        </div>
      )}

      {/* Selector de cliente */}
      <div className="card" style={{ marginBottom: 12, padding: '10px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap' }}>Cliente:</span>
          <SelectorCliente value={cliente} onChange={setCliente} />
          {!cliente && <span className="muted text-sm">Sin cliente = precio base</span>}
        </div>
      </div>

      {/* Escáner */}
      <ScannerView activo={camaraOn} onResult={onScan} />

      {/* Barra de búsqueda */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <input className="input" style={{ flex: 1 }}
          placeholder="Código de barras o descripción..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && buscar(query)} />
        <button className="btn btn-primary" onClick={() => buscar(query)} disabled={loading}>
          {loading ? <span className="spinner" /> : 'Buscar'}
        </button>
        <button className={`btn ${camaraOn ? 'btn-danger' : 'btn-outline'}`}
          onClick={() => setCamaraOn(v => !v)}
          title={camaraOn ? 'Apagar cámara' : 'Activar cámara'}>
          📷
        </button>
      </div>

      {error && <div className="err-msg">{error}</div>}

      {agregado && (
        <div className="ok-msg" style={{ marginBottom: 12 }}>✓ Agregado al pedido</div>
      )}

      <ResultadoArticulo
        art={art}
        modoConsulta={modo === 'consulta'}
        onAgregar={agregarAlPedido}
      />

      {!art && !loading && !error && (
        <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--gray-300)' }}>
          <div style={{ fontSize: 56, marginBottom: 10 }}>📷</div>
          <div style={{ fontSize: 15, fontWeight: 500 }}>
            {camaraOn ? 'Apuntá la cámara al código' : 'Activá la cámara o ingresá un código'}
          </div>
        </div>
      )}
    </div>
  );
}