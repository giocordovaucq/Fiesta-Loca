import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { InicioView, SalonesView, ServiciosView, NosotrosView, SoporteView } from './components/PublicViews';
import MenusView from './components/MenusView';
import { LoginView, RegistroView, PerfilCambiarContrasenaView } from './components/AuthViews';
import ClienteDashboard from './components/ClienteDashboard';
import ColaboradorDashboard from './components/ColaboradorDashboard';
import DuenoDashboard from './components/DuenoDashboard';

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [vista, setVista] = useState('inicio');

  useEffect(() => {
    const savedUser = localStorage.getItem('fl_usuario');
    const savedToken = localStorage.getItem('fl_token');
    if (savedUser && savedToken) {
      setUsuario(JSON.parse(savedUser));
      setVista('panel');
    }
  }, []);

  const handleLoginSuccess = (token, userObj) => {
    localStorage.setItem('fl_token', token);
    localStorage.setItem('fl_usuario', JSON.stringify(userObj));
    setUsuario(userObj);
    setVista('panel');
  };

  const handleLogout = () => {
    localStorage.removeItem('fl_token');
    localStorage.removeItem('fl_usuario');
    setUsuario(null);
    setVista('inicio');
  };

  return (
    <div className="app-shell">
      <Navbar vistaActual={vista} setVista={setVista} usuario={usuario} onLogout={handleLogout} />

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
