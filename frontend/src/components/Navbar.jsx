import React from 'react';

export default function Navbar({ vistaActual, setVista, usuario, onLogout }) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button className="brand-logo" onClick={() => setVista(usuario ? 'panel' : 'inicio')}>
          <span className="brand-badge">FL</span>
          <span>Fiesta Loca</span>
        </button>

        <nav className="nav-links">
          <button
            className={`nav-btn ${vistaActual === 'inicio' ? 'active' : ''}`}
            onClick={() => setVista('inicio')}
          >
            Inicio
          </button>
          <button
            className={`nav-btn ${vistaActual === 'salones' ? 'active' : ''}`}
            onClick={() => setVista('salones')}
          >
            Salones
          </button>
          <button
            className={`nav-btn ${vistaActual === 'servicios' ? 'active' : ''}`}
            onClick={() => setVista('servicios')}
          >
            Servicios
          </button>
          <button
            className={`nav-btn ${vistaActual === 'nosotros' ? 'active' : ''}`}
            onClick={() => setVista('nosotros')}
          >
            Nosotros
          </button>
          <button
            className={`nav-btn ${vistaActual === 'soporte' ? 'active' : ''}`}
            onClick={() => setVista('soporte')}
          >
            Soporte
          </button>

          {!usuario ? (
            <>
              <button className="btn btn-outline" onClick={() => setVista('login')}>
                Iniciar Sesión
              </button>
              <button className="btn btn-primary" onClick={() => setVista('registro')}>
                Registrarse
              </button>
            </>
          ) : (
            <>
              <button
                className={`btn ${vistaActual === 'panel' ? 'btn-primary' : 'btn-gold'}`}
                onClick={() => setVista('panel')}
              >
                Panel {usuario.rol}
              </button>
              <button
                className={`nav-btn ${vistaActual === 'perfil' ? 'active' : ''}`}
                onClick={() => setVista('perfil')}
                title="Cambiar contraseña"
              >
                Perfil ({usuario.nombre.split(' ')[0]})
              </button>
              <button className="btn btn-outline" onClick={onLogout}>
                Cerrar Sesión
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
