import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { InicioView, SalonesView, ServiciosView, NosotrosView, SoporteView } from './components/PublicViews';
import MenusView from './components/MenusView';
import { LoginView, RegistroView, PerfilCambiarContrasenaView } from './components/AuthViews';
import ClienteDashboard from './components/ClienteDashboard';
import ColaboradorDashboard from './components/ColaboradorDashboard';
import DuenoDashboard from './components/DuenoDashboard';
import ToastAlert from './components/ToastAlert';

const INACTIVIDAD_MS = 5 * 60 * 1000; // 5 minutos sin actividad

function tokenExpirado(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (!payload.exp) return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [vista, setVista] = useState('inicio');
  const [avisoSesion, setAvisoSesion] = useState(null);
  const timerInactividadRef = useRef(null);

  const cerrarSesionPorMotivo = useCallback((motivo = null, irALogin = false) => {
    localStorage.removeItem('fl_token');
    localStorage.removeItem('fl_usuario');
    setUsuario(null);
    setVista(irALogin ? 'login' : 'inicio');
    if (motivo) {
      setAvisoSesion(motivo);
    }
  }, []);

  useEffect(() => {
    const savedUser = localStorage.getItem('fl_usuario');
    const savedToken = localStorage.getItem('fl_token');
    if (savedUser && savedToken) {
      if (tokenExpirado(savedToken)) {
        cerrarSesionPorMotivo('Tu sesión expiró por tiempo límite. Por favor inicia sesión nuevamente.', true);
      } else {
        setUsuario(JSON.parse(savedUser));
        setVista('panel');
      }
    }
  }, [cerrarSesionPorMotivo]);

  // Escuchar expiración del JWT detectada por apiRequest (401)
  useEffect(() => {
    const onExpired = (e) => {
      cerrarSesionPorMotivo(
        e.detail?.motivo || 'Tu sesión ha expirado. Inicia sesión nuevamente.',
        true
      );
    };
    window.addEventListener('fl:session-expired', onExpired);
    return () => window.removeEventListener('fl:session-expired', onExpired);
  }, [cerrarSesionPorMotivo]);

  // Temporizador de cierre de sesión automático por inactividad (5 minutos)
  useEffect(() => {
    if (!usuario) {
      if (timerInactividadRef.current) clearTimeout(timerInactividadRef.current);
      return;
    }

    const reiniciarTemporizador = () => {
      if (timerInactividadRef.current) clearTimeout(timerInactividadRef.current);
      timerInactividadRef.current = setTimeout(() => {
        cerrarSesionPorMotivo(
          'Tu sesión se cerró automáticamente tras 5 minutos de inactividad por seguridad.',
          true
        );
      }, INACTIVIDAD_MS);
    };

    const eventosActividad = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    eventosActividad.forEach((ev) => window.addEventListener(ev, reiniciarTemporizador, { passive: true }));
    reiniciarTemporizador();

    // Revisar cada 30s si el token JWT ya cumplió su hora de expiración
    const intervaloToken = setInterval(() => {
      const tok = localStorage.getItem('fl_token');
      if (!tok || tokenExpirado(tok)) {
        cerrarSesionPorMotivo(
          'Tu sesión expiró automáticamente. Inicia sesión nuevamente para continuar.',
          true
        );
      }
    }, 30000);

    return () => {
      if (timerInactividadRef.current) clearTimeout(timerInactividadRef.current);
      clearInterval(intervaloToken);
      eventosActividad.forEach((ev) => window.removeEventListener(ev, reiniciarTemporizador));
    };
  }, [usuario, cerrarSesionPorMotivo]);

  const handleLoginSuccess = (token, userObj) => {
    localStorage.setItem('fl_token', token);
    localStorage.setItem('fl_usuario', JSON.stringify(userObj));
    setAvisoSesion(null);
    setUsuario(userObj);
    setVista('panel');
  };

  const handleLogout = () => {
    cerrarSesionPorMotivo(null, false);
  };

  return (
    <div className="app-shell">
      <Navbar vistaActual={vista} setVista={setVista} usuario={usuario} onLogout={handleLogout} />

      <ToastAlert info={avisoSesion} onClose={() => setAvisoSesion(null)} />

      <main className="main-container">
        {vista === 'inicio' && <InicioView setVista={setVista} usuario={usuario} />}
        {vista === 'salones' && <SalonesView setVista={setVista} usuario={usuario} />}
        {vista === 'servicios' && <ServiciosView setVista={setVista} usuario={usuario} />}
        {vista === 'menus' && <MenusView setVista={setVista} usuario={usuario} />}
        {vista === 'nosotros' && <NosotrosView />}
        {vista === 'soporte' && <SoporteView />}

        {vista === 'login' && <LoginView onLoginSuccess={handleLoginSuccess} setVista={setVista} />}
        {vista === 'registro' && <RegistroView onLoginSuccess={handleLoginSuccess} setVista={setVista} />}

        {vista === 'perfil' && usuario && <PerfilCambiarContrasenaView usuario={usuario} />}

        {vista === 'panel' && usuario && (
          <>
            {usuario.rol === 'Cliente' && <ClienteDashboard usuario={usuario} />}
            {usuario.rol === 'Colaborador' && <ColaboradorDashboard usuario={usuario} />}
            {usuario.rol === 'Dueño' && <DuenoDashboard usuario={usuario} />}
          </>
        )}
      </main>

      <Footer setVista={setVista} />
    </div>
  );
}
