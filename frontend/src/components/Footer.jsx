import React from 'react';

export default function Footer({ setVista }) {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <strong>Fiesta Loca</strong> — Empresa Queretana de Eventos desde 2010.
          <div style={{ fontSize: '0.82rem', opacity: 0.8, marginTop: '0.2rem' }}>
            Todos los derechos reservados Fiesta Loca Inc. 2027
          </div>
        </div>
        <div className="footer-links">
          <button onClick={() => setVista('nosotros')}>Nosotros</button>
          <button onClick={() => setVista('servicios')}>Facturación y Servicios</button>
          <button onClick={() => setVista('soporte')}>Soporte</button>
        </div>
      </div>
    </footer>
  );
}
