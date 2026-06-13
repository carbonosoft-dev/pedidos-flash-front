import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login        from './pages/Login';
import NuevoPedido  from './pages/NuevoPedido';
import Pedidos      from './pages/Pedidos';
import DetallePedido from './pages/DetallePedido';
import AdminPage     from './pages/AdminPage';
import PreciosPage   from './pages/PreciosPage';

function Guard({ children }) {
  const { usuario } = useAuth();
  return usuario ? children : <Navigate to="/login" replace />;
}

function AdminGuard({ children }) {
  const { usuario } = useAuth();
  if (!usuario) return <Navigate to="/login" replace />;
  if (!usuario.es_admin) return <Navigate to="/nuevo" replace />;
  return children;
}

function Shell() {
  const { usuario, logout } = useAuth();
  return (
    <div className="app">
      <header className="topbar">
        <span style={{ fontSize: 20 }}>📋</span>
        <span className="topbar-title">Toma de Pedidos</span>
        {usuario && (
          <>
            <span className="topbar-sub">{usuario.nombre}</span>
            <button className="topbar-btn" onClick={logout}>Salir</button>
          </>
        )}
      </header>

      {usuario && (
        <nav className="nav">
          <NavLink to="/nuevo"   className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>＋ Nuevo</NavLink>
          <NavLink to="/pedidos" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>📋 Pedidos</NavLink>
          <NavLink to="/precios" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>💰 Precios</NavLink>
          {usuario?.es_admin && (
            <NavLink to="/admin" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>⚙️ Admin</NavLink>
          )}
        </nav>
      )}

      <Routes>
        <Route path="/login"        element={<Login />} />
        <Route path="/"             element={<Navigate to="/nuevo" replace />} />
        <Route path="/nuevo"        element={<Guard><NuevoPedido /></Guard>} />
        <Route path="/pedidos"      element={<Guard><Pedidos /></Guard>} />
        <Route path="/pedidos/:id"  element={<Guard><DetallePedido /></Guard>} />
        <Route path="/admin"        element={<AdminGuard><AdminPage /></AdminGuard>} />
        <Route path="/precios"      element={<Guard><PreciosPage /></Guard>} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AuthProvider>
  );
}