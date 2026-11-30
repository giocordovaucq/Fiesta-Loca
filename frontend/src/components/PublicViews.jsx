import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api';
import ToastAlert from './ToastAlert';

export function InicioView({ setVista, usuario }) {
  const [salones, setSalones] = useState([]);

  useEffect(() => {
    apiRequest('/publico/salones').then(setSalones).catch(() => {});
  }, []);

  return (
    <div>
      <section className="hero">
        <div>
          <span style={{ background: 'rgba(255,255,255,0.18)', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.85rem' }}>
            Querétaro • Desde 2010
          </span>
          <h1>Creamos celebraciones inolvidables con precisión total</h1>
          <p>
            Reserva tu salón en tiempo real, personaliza banquetes de 3 y 4 tiempos, visualiza ubicaciones en Google Maps y gestiona pagos seguros en un solo lugar.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              className="btn btn-gold"
              onClick={() => setVista(usuario ? 'panel' : 'login')}
            >
              {usuario ? 'Ir a Mi Panel de Eventos' : 'Agendar mi Evento Ahora'}
            </button>
            <button className="btn btn-outline" onClick={() => setVista('salones')}>
              Explorar Salones
            </button>
          </div>
        </div>
        <img
          src="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1000&q=80"
          alt="Salón Fiesta Loca"
        />
      </section>

      <h2>Nuestros Salones Destacados</h2>
      <div className="grid-3">
        {salones.map((s) => (
          <div className="card" key={s.id_salon} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <img
                src={s.imagen_url}
                alt={s.nombre}
                style={{ width: '100%', height: '180px', objectFit: 'cover', borderRadius: '10px', marginBottom: '0.85rem' }}
              />
              <h3 style={{ margin: '0 0 0.4rem', color: 'var(--brand-primary)' }}>{s.nombre}</h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{s.descripcion}</p>
            </div>
            <div>
              <div style={{ fontWeight: 700, marginBottom: '0.65rem' }}>
                Capacidad: {s.capacidad_maxima} pax • Desde ${Number(s.precio_base).toLocaleString('es-MX')} MXN
              </div>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => setVista('salones')}>
                Ver Detalles y Ubicación
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SalonesView({ setVista, usuario }) {
  const [salones, setSalones] = useState([]);
  const [seleccionado, setSeleccionado] = useState(null);

  useEffect(() => {
    apiRequest('/publico/salones').then((data) => {
      setSalones(data);
      if (data.length > 0) setSeleccionado(data[0]);
    });
  }, []);

  return (
    <div>
      <h1 style={{ color: 'var(--brand-primary)' }}>Presentación de Salones</h1>
      <div style={{ display: 'flex', gap: '0.65rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {salones.map((s) => (
          <button
            key={s.id_salon}
            className={`btn ${seleccionado?.id_salon === s.id_salon ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setSeleccionado(s)}
          >
            {s.nombre}
          </button>
        ))}
      </div>

      {seleccionado && (
        <div className="card grid-2">
          <div>
            <img
              src={seleccionado.imagen_url}
              alt={seleccionado.nombre}
              style={{ width: '100%', height: '300px', objectFit: 'cover', borderRadius: '12px' }}
            />
            <h2 style={{ color: 'var(--brand-primary)', marginBottom: '0.35rem' }}>{seleccionado.nombre}</h2>
            <p>{seleccionado.descripcion}</p>
            <ul>
              {(seleccionado.ventajas || []).map((v, idx) => (
                <li key={idx}>{v}</li>
              ))}
            </ul>
            <p style={{ fontWeight: 700, fontSize: '1.1rem' }}>
              Renta base: ${Number(seleccionado.precio_base).toLocaleString('es-MX')} MXN
            </p>
            <button className="btn btn-primary" onClick={() => setVista(usuario ? 'panel' : 'login')}>
              Reservar este Salón
            </button>
          </div>

          <div>
            <h3>Localización en Google Maps</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{seleccionado.direccion}</p>
            <iframe
              title={`Mapa ${seleccionado.nombre}`}
              width="100%"
              height="300"
              style={{ border: 0, borderRadius: '12px' }}
              loading="lazy"
              src={`https://maps.google.com/maps?q=${seleccionado.latitud},${seleccionado.longitud}&z=15&output=embed`}
            />
            <div style={{ marginTop: '0.75rem' }}>
              <a
                className="btn btn-outline"
                href={`https://www.google.com/maps/search/?api=1&query=${seleccionado.latitud},${seleccionado.longitud}`}
                target="_blank"
                rel="noreferrer"
              >
                Abrir ruta en Google Maps
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ServiciosView({ setVista, usuario }) {
  const servicios = [
    {
      titulo: 'Los Mejores Salones en Querétaro',
      detalle: 'Instalaciones climatizadas, pista iluminada, jardines privados y estacionamiento vigilado en las mejores zonas de Querétaro.',
    },
    {
      titulo: 'Los Mejores Meseros y Coordinación',
      detalle: 'Capitanes de sala y personal certificado asignado por evento para garantizar atención puntual a cada mesa.',
    },
    {
      titulo: 'Menús, Chef Ejecutivo y Banquetes',
      detalle: 'Menú Ejecutivo 3 Tiempos ($350/pax), Menú Gala 4 Tiempos ($480/pax), Buffet Internacional ($310/pax) y Taquiza Gourmet ($240/pax).',
      esApartadoMenu: true,
    },
    {
      titulo: 'Invitaciones, Agendas y Facturación',
      detalle: 'Sincronización directa con Google Calendar y Outlook (.ics), emisión automática de recibos digitales y soporte personalizado.',
    },
  ];

  return (
    <div>
      <h1 style={{ color: 'var(--brand-primary)' }}>Servicios Integrales Fiesta Loca</h1>
      <p style={{ maxWidth: '760px', color: 'var(--text-muted)' }}>
        En Fiesta Loca nos gusta brindarle la mejor experiencia para su celebración. Contamos con infraestructura propia, inventario garantizado y personal especializado.
      </p>
      <div className="grid-2" style={{ marginTop: '1.25rem' }}>
        {servicios.map((srv, i) => (
          <div
            className="card"
            key={i}
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              ...(srv.esApartadoMenu ? { borderColor: 'var(--brand-gold)', borderWidth: '2px' } : {}),
            }}
          >
            <div>
              <h3 style={{ color: 'var(--brand-primary)', marginTop: 0 }}>{srv.titulo}</h3>
              <p style={{ marginBottom: srv.esApartadoMenu ? '1rem' : 0 }}>{srv.detalle}</p>
            </div>
            {srv.esApartadoMenu && (
              <div>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => setVista('menus')}
                >
                  Explorar Menús, Platillos por Tiempo y Recomendaciones →
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ marginTop: '1.5rem' }}>
        <button className="btn btn-primary" onClick={() => setVista(usuario ? 'panel' : 'login')}>
          Cotizar y Reservar en Línea
        </button>
      </div>
    </div>
  );
}

export function NosotrosView() {
  return (
    <div className="card">
      <h1 style={{ color: 'var(--brand-primary)', marginTop: 0 }}>Nosotros — Fiesta Loca</h1>
      <p style={{ fontSize: '1.05rem' }}>
        <strong>Fiesta Loca</strong> es una empresa queretana dedicada a la organización y administración de eventos sociales y corporativos desde <strong>2010</strong>.
      </p>

      <div className="grid-3" style={{ margin: '1.5rem 0' }}>
        <div className="card" style={{ background: '#fbf8f4' }}>
          <h4 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Logro 1</h4>
          <p style={{ marginBottom: 0 }}>Más de 1,800 bodas, XV años y congresos realizados con éxito en Santiago de Querétaro.</p>
        </div>
        <div className="card" style={{ background: '#fbf8f4' }}>
          <h4 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Logro 2</h4>
          <p style={{ marginBottom: 0 }}>Zero sobreventas gracias a nuestro sistema digital de bloqueo transaccional de salones e inventario.</p>
        </div>
        <div className="card" style={{ background: '#fbf8f4' }}>
          <h4 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Logro 3</h4>
          <p style={{ marginBottom: 0 }}>Certificación de calidad gastronómica y atención personalizada 24/7 para nuestros clientes.</p>
        </div>
      </div>

      <div className="grid-2">
        <div>
          <h3 style={{ color: 'var(--brand-primary)' }}>Misión</h3>
          <p>Optimizar la planeación y ejecución de cada evento mediante tecnología ágil, calidez humana y excelencia operativa.</p>
        </div>
        <div>
          <h3 style={{ color: 'var(--brand-primary)' }}>Visión</h3>
          <p>Ser la agencia líder en gestión digital de eventos en el Bajío, reconocida por nuestra puntualidad, innovación y confianza.</p>
        </div>
      </div>
    </div>
  );
}

export function SoporteView() {
  const [form, setForm] = useState({
    nombre: '',
    correo: '',
    telefono: '',
    canalPreferido: 'WhatsApp',
    mensaje: '',
  });
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setError(null);
    try {
      const resp = await apiRequest('/publico/soporte', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setFeedback(resp.mensaje);
      setForm({ nombre: '', correo: '', telefono: '', canalPreferido: 'WhatsApp', mensaje: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="card" style={{ maxWidth: '640px', margin: '0 auto' }}>
      <h1 style={{ color: 'var(--brand-primary)', marginTop: 0 }}>Soporte y Atención al Cliente</h1>
      <p style={{ color: 'var(--text-muted)' }}>
        Comparta sus datos y un especialista de Fiesta Loca se pondrá en contacto con usted.
      </p>

      <ToastAlert mensaje={feedback} error={error} onClose={() => { setFeedback(null); setError(null); }} />

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Nombre *</label>
          <input
            className="form-control"
            required
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>Correo Electrónico *</label>
          <input
            type="email"
            className="form-control"
            required
            value={form.correo}
            onChange={(e) => setForm({ ...form, correo: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>Teléfono / WhatsApp</label>
          <input
            className="form-control"
            placeholder="Ej. 442-555-1234"
            value={form.telefono}
            onChange={(e) => setForm({ ...form, telefono: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>¿Cómo prefiere ser contactado? *</label>
          <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.35rem' }}>
            <label style={{ fontWeight: 500, cursor: 'pointer' }}>
              <input
                type="radio"
                name="canal"
                value="WhatsApp"
                checked={form.canalPreferido === 'WhatsApp'}
                onChange={(e) => setForm({ ...form, canalPreferido: e.target.value })}
              />{' '}
              WhatsApp
            </label>
            <label style={{ fontWeight: 500, cursor: 'pointer' }}>
              <input
                type="radio"
                name="canal"
                value="Correo"
                checked={form.canalPreferido === 'Correo'}
                onChange={(e) => setForm({ ...form, canalPreferido: e.target.value })}
              />{' '}
              Correo Electrónico
            </label>
          </div>
        </div>
        <div className="form-group">
          <label>Mensaje para el soporte *</label>
          <textarea
            className="form-control"
            rows="4"
            required
            value={form.mensaje}
            onChange={(e) => setForm({ ...form, mensaje: e.target.value })}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button type="submit" className="btn btn-primary">Enviar</button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setForm({ nombre: '', correo: '', telefono: '', canalPreferido: 'WhatsApp', mensaje: '' })}
          >
            Limpiar
          </button>
        </div>
      </form>
    </div>
  );
}
