import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api';
import ToastAlert from './ToastAlert';

function obtenerInfoVajilla(servicioComida) {
  switch (servicioComida) {
    case 'Menú Gala 4 Tiempos':
      return {
        nombre: 'Vajilla Porcelana Fina 4 Tiempos (Set 10 pax)',
        detalle: 'Incluye plato base dorado, plato entrada, plato crema, plato fuerte, plato postre, cubertería de gala y copas de cristal.',
        tiempos: 4,
      };
    case 'Buffet Internacional':
      return {
        nombre: 'Vajilla Buffet Loza Blanca + Platos Trincheros (Set 10 pax)',
        detalle: 'Incluye platos amplios para estación buffet, tazones para guarniciones, plato postre y cubertería completa.',
        tiempos: 2,
      };
    case 'Taquiza Gourmet Queretana':
      return {
        nombre: 'Vajilla Artesanal de Barro Vidriado y Talavera (Set 10 pax)',
        detalle: 'Incluye platos extendidos tipo talavera, cazuelitas individuales para salsas/guarniciones y vasos artesanales.',
        tiempos: 2,
      };
    case 'Menú Ejecutivo 3 Tiempos':
    default:
      return {
        nombre: 'Vajilla Porcelana 3 Tiempos (Set 10 pax)',
        detalle: 'Incluye plato trinchero, plato sopero/ensalada, plato postre, cubertería plata y cristalería estándar.',
        tiempos: 3,
      };
  }
}

export default function ClienteDashboard({ usuario }) {
  const [tab, setTab] = useState('mis-eventos');
  const [eventos, setEventos] = useState([]);
  const [salonesCatalogo, setSalonesCatalogo] = useState([]);
  const [recursosGlobales, setRecursosGlobales] = useState([]);
  const [eventoDetalle, setEventoDetalle] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);

  const [fechaConsulta, setFechaConsulta] = useState('');
  const [salonConsultaId, setSalonConsultaId] = useState('');
  const [disponibilidad, setDisponibilidad] = useState(null);
  const [verificacionEstado, setVerificacionEstado] = useState({
    verificado: false,
    disponible: false,
    mensaje: '',
  });

  const [formReserva, setFormReserva] = useState({
    tituloEvento: '',
    tipoEvento: 'Boda',
    horario: '18:00 - 02:00',
    cantidadInvitados: 100,
    servicioComida: 'Menú Ejecutivo 3 Tiempos',
    recursosSeleccionados: {},
  });

  const [modalPagoEvento, setModalPagoEvento] = useState(null);
  const [datosTarjeta, setDatosTarjeta] = useState({
    numero: '4242 •••• •••• 4242',
    titular: usuario.nombre,
    exp: '12/29',
    cvv: '888',
    metodo: 'Stripe PCI-DSS',
  });
  const [reciboEmitido, setReciboEmitido] = useState(null);

  const [modalEditar, setModalEditar] = useState(null);
  const [dispEditar, setDispEditar] = useState(null);

  const cargarEventos = async () => {
    try {
      const [evData, salData, recData] = await Promise.all([
        apiRequest('/eventos'),
        apiRequest('/publico/salones'),
        apiRequest('/recursos'),
      ]);
      setEventos(evData);
      setSalonesCatalogo(salData);
      setRecursosGlobales(recData.recursos || []);
      if (fechaConsulta) {
        const dispActualizada = await apiRequest(`/eventos/disponibilidad?fecha=${fechaConsulta}`);
        setDisponibilidad(dispActualizada);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    cargarEventos();
    const onFocus = () => cargarEventos();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const handleVerificarDisponibilidad = async () => {
    setError(null);
    setMensaje(null);

    if (!fechaConsulta || !salonConsultaId) {
      const msg = 'Debes seleccionar primero el día del evento y el salón antes de verificar disponibilidad.';
      setError(msg);
      setVerificacionEstado({ verificado: false, disponible: false, mensaje: msg });
      return;
    }

    try {
      const data = await apiRequest(`/eventos/disponibilidad?fecha=${fechaConsulta}`);
      setDisponibilidad(data);
      const salonElegido = data.salones.find((s) => String(s.id_salon) === String(salonConsultaId));

      if (salonElegido && salonElegido.disponible) {
        const msgOk = `✅ Disponible: El ${salonElegido.nombre} está libre para el ${fechaConsulta}. Ya puedes completar y confirmar tu reservación.`;
        setVerificacionEstado({ verificado: true, disponible: true, mensaje: msgOk });
        setMensaje(msgOk);
      } else {
        const msgOcupado = `❌ No disponible: El ${salonElegido ? salonElegido.nombre : 'salón seleccionado'} ya está reservado para el ${fechaConsulta}. Elige otro salón u otra fecha.`;
        setVerificacionEstado({ verificado: true, disponible: false, mensaje: msgOcupado });
        setError(msgOcupado);
      }
    } catch (err) {
      setError(err.message);
      setVerificacionEstado({ verificado: false, disponible: false, mensaje: err.message });
    }
  };

  const handleReservar = async (e) => {
    e.preventDefault();
    setError(null);
    setMensaje(null);

    if (!verificacionEstado.verificado || !verificacionEstado.disponible) {
      setError('No puedes continuar con la reserva hasta seleccionar el día y el salón y obtener el check de disponibilidad.');
      return;
    }

    try {
      const recursos = Object.entries(formReserva.recursosSeleccionados)
        .filter(([, cant]) => Number(cant) > 0)
        .map(([idRecurso, cantidad]) => ({ idRecurso: Number(idRecurso), cantidad: Number(cantidad) }));

      const resp = await apiRequest('/eventos', {
        method: 'POST',
        body: JSON.stringify({
          idSalon: Number(salonConsultaId),
          tituloEvento: formReserva.tituloEvento,
          tipoEvento: formReserva.tipoEvento,
          fecha: fechaConsulta,
          horario: formReserva.horario,
          cantidadInvitados: Number(formReserva.cantidadInvitados),
          servicioComida: formReserva.servicioComida,
          recursos,
        }),
      });

      setMensaje(`Reservación #${resp.idEvento} creada en estado "Pendiente de pago". Ahora puedes realizar el pago.`);
      setVerificacionEstado({ verificado: false, disponible: false, mensaje: '' });
      setFormReserva({
        tituloEvento: '',
        tipoEvento: 'Boda',
        horario: '18:00 - 02:00',
        cantidadInvitados: 100,
        servicioComida: 'Menú Ejecutivo 3 Tiempos',
        recursosSeleccionados: {},
      });
      await cargarEventos();
      setTab('mis-eventos');
    } catch (err) {
      setError(err.message);
    }
  };

  const abrirDetalle = async (idEvento) => {
    setError(null);
    try {
      const det = await apiRequest(`/eventos/${idEvento}`);
      setEventoDetalle(det);
      setTab('detalle');
    } catch (err) {
      setError(err.message);
    }
  };

  const abrirModalModificar = async (ev) => {
    setError(null);
    setMensaje(null);
    try {
      const fechaISO = ev.fecha.split('T')[0];
      const [det, disp] = await Promise.all([
        apiRequest(`/eventos/${ev.id_evento}`),
        apiRequest(`/eventos/disponibilidad?fecha=${fechaISO}&excludeEventoId=${ev.id_evento}`),
      ]);

      const recursosMap = {};
      (det.recursos || []).forEach((r) => {
        recursosMap[r.id_recurso] = r.cantidad;
      });

      setDispEditar(disp);
      setModalEditar({
        id_evento: det.id_evento,
        id_salon: det.id_salon,
        titulo_evento: det.titulo_evento,
        tipo_evento: det.tipo_evento,
        fecha: fechaISO,
        horario: det.horario,
        cantidad_invitados: det.cantidad_invitados,
        servicio_comida: det.servicio_comida,
        recursosSeleccionados: recursosMap,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCambioFechaEnEdicion = async (nuevaFecha) => {
    setModalEditar((prev) => ({ ...prev, fecha: nuevaFecha }));
    if (!nuevaFecha) return;
    try {
      const disp = await apiRequest(`/eventos/disponibilidad?fecha=${nuevaFecha}&excludeEventoId=${modalEditar.id_evento}`);
      setDispEditar(disp);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const recursos = Object.entries(modalEditar.recursosSeleccionados || {})
        .filter(([, cant]) => Number(cant) > 0)
        .map(([idRecurso, cantidad]) => ({ idRecurso: Number(idRecurso), cantidad: Number(cantidad) }));

      const resp = await apiRequest(`/eventos/${modalEditar.id_evento}`, {
        method: 'PUT',
        body: JSON.stringify({
          idSalon: Number(modalEditar.id_salon),
          tituloEvento: modalEditar.titulo_evento,
          tipoEvento: modalEditar.tipo_evento,
          fecha: modalEditar.fecha,
          horario: modalEditar.horario,
          cantidadInvitados: Number(modalEditar.cantidad_invitados),
          servicioComida: modalEditar.servicio_comida,
          recursos,
        }),
      });
      setMensaje(resp.mensaje);
      setModalEditar(null);
      await cargarEventos();
      if (tab === 'detalle') abrirDetalle(modalEditar.id_evento);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProcesarPago = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const tokenPago = datosTarjeta.numero.endsWith('0000')
        ? 'tok_visa_reject_0000'
        : `tok_pci_${Date.now()}`;

      const resp = await apiRequest('/pagos', {
        method: 'POST',
        body: JSON.stringify({
          idEvento: modalPagoEvento.id_evento,
          tokenPago,
          metodoPago: datosTarjeta.metodo,
        }),
      });

      setReciboEmitido(resp.recibo);
      setModalPagoEvento(null);
      await cargarEventos();
      if (eventoDetalle && eventoDetalle.id_evento === modalPagoEvento.id_evento) {
        abrirDetalle(modalPagoEvento.id_evento);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancelarEvento = async (idEvento) => {
    if (!window.confirm('¿Seguro que deseas cancelar esta reserva? Si ya está pagada, se retendrá únicamente el 30% y se te reembolsará el 70% restante (solo permitido con >= 48h de anticipación).')) return;
    setError(null);
    setMensaje(null);
    try {
      const resp = await apiRequest(`/eventos/${idEvento}`, { method: 'DELETE' });
      setMensaje(resp.mensaje);
      await cargarEventos();
      if (tab === 'detalle') setTab('mis-eventos');
    } catch (err) {
      setError(err.message);
    }
  };

  const descargarCalendario = async (idEvento) => {
    try {
      const blob = await apiRequest(`/eventos/${idEvento}/calendario.ics`);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `FiestaLoca_Evento_${idEvento}.ics`;
      a.click();
    } catch (err) {
      setError(err.message);
    }
  };

  const getStatusClass = (estado) => {
    if (estado === 'Pagado') return 'status-Pagado';
    if (estado === 'Pendiente de pago') return 'status-Pendiente';
    return 'status-Cancelado';
  };

  const calcularResumenRecursosDetalle = (det) => {
    const lista = det.recursos || [];
    const mesas = lista
      .filter((r) => r.nombre.toLowerCase().includes('mesa'))
      .reduce((acc, r) => acc + Number(r.cantidad), 0);
    const sillas = lista
      .filter((r) => r.nombre.toLowerCase().includes('silla'))
      .reduce((acc, r) => acc + Number(r.cantidad), 0);
    const sonido = lista
      .filter((r) => r.tipo.toLowerCase().includes('audio') || r.nombre.toLowerCase().includes('audio'))
      .reduce((acc, r) => acc + Number(r.cantidad), 0);
    const setsVajilla = lista
      .filter((r) => r.tipo.toLowerCase().includes('banquete') || r.nombre.toLowerCase().includes('vajilla'))
      .reduce((acc, r) => acc + Number(r.cantidad), 0);
    const bebidas = lista
      .filter((r) => r.nombre.toLowerCase().includes('bebida') || r.tipo.toLowerCase().includes('insumos'))
      .reduce((acc, r) => acc + Number(r.cantidad), 0);

    const infoMenu = obtenerInfoVajilla(det.servicio_comida);
    const platosBanquete = Number(det.cantidad_invitados) * infoMenu.tiempos;

    return { mesas, sillas, sonido, setsVajilla, platosBanquete, bebidas };
  };

  const vajillaActualReserva = obtenerInfoVajilla(formReserva.servicioComida);

  return (
    <div>
      <ToastAlert
        mensaje={mensaje}
        error={error}
        onClose={() => { setMensaje(null); setError(null); }}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h1 style={{ margin: 0, color: 'var(--brand-primary)' }}>Bienvenido, {usuario.nombre}</h1>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>Panel de Cliente • Gestión de Reservaciones y Pagos</p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button
            className={`btn ${tab === 'agendar' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setTab('agendar'); setMensaje(null); setError(null); }}
          >
            + Agendar Evento
          </button>
          <button
            className={`btn ${tab === 'mis-eventos' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setTab('mis-eventos'); setMensaje(null); setError(null); }}
          >
            Mis Eventos ({eventos.length})
          </button>
        </div>
      </div>

      {/* VISTA 1: MIS EVENTOS */}
      {tab === 'mis-eventos' && (
        <div>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', fontSize: '0.85rem', flexWrap: 'wrap' }}>
            <span className="status-pill status-Pagado"><span className="dot"></span> Pagado y Confirmado</span>
            <span className="status-pill status-Pendiente"><span className="dot"></span> Pendiente de Pago</span>
            <span className="status-pill status-Cancelado"><span className="dot"></span> Cancelado</span>
          </div>

          {eventos.length === 0 ? (
            <div className="card">
              <p>Aún no tienes eventos registrados. Haz clic en <strong>+ Agendar Evento</strong> para comenzar.</p>
            </div>
          ) : (
            <div className="grid-2">
              {eventos.map((ev) => (
                <div className="card" key={ev.id_evento}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <h3 style={{ margin: 0, color: 'var(--brand-primary)' }}>{ev.titulo_evento}</h3>
                    <span className={`status-pill ${getStatusClass(ev.estado)}`}>
                      <span className="dot"></span> {ev.estado}
                    </span>
                  </div>
                  <p style={{ margin: '0.45rem 0', fontWeight: 600 }}>
                    {ev.salon_nombre} — {ev.cantidad_invitados} pax
                  </p>
                  <p style={{ margin: '0.25rem 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                    Fecha: <strong>{ev.fecha.split('T')[0]}</strong> ({ev.horario})
                  </p>
                  <p style={{ margin: '0.25rem 0 0.9rem', fontSize: '0.95rem' }}>
                    Total: <strong>${Number(ev.monto).toLocaleString('es-MX')} MXN</strong>
                    {ev.folio_recibo && <span style={{ marginLeft: '0.6rem', color: 'var(--green)', fontWeight: 700 }}>• Folio: {ev.folio_recibo}</span>}
                  </p>

                  {ev.estado === 'Cancelado' && Number(ev.cargo_cancelacion) > 0 && (
                    <div className="alert alert-info" style={{ fontSize: '0.82rem', padding: '0.55rem 0.75rem' }}>
                      Cargo cancelación (30%): <strong>${Number(ev.cargo_cancelacion).toLocaleString('es-MX')}</strong> • Reembolso (70%): <strong>${Number(ev.monto_reembolsado).toLocaleString('es-MX')}</strong>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button className="btn btn-outline" onClick={() => abrirDetalle(ev.id_evento)}>
                      Ver Detalle
                    </button>
                    {ev.estado === 'Pendiente de pago' && (
                      <button className="btn btn-gold" onClick={() => setModalPagoEvento(ev)}>
                        Hacer Pago
                      </button>
                    )}
                    {ev.estado !== 'Cancelado' && (
                      <>
                        <button
                          className="btn btn-outline"
                          onClick={() => abrirModalModificar(ev)}
                        >
                          Modificar
                        </button>
                        <button className="btn btn-danger" onClick={() => handleCancelarEvento(ev.id_evento)}>
                          Cancelar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VISTA 2: AGENDAR EVENTO */}
      {tab === 'agendar' && (
        <div className="card">
          <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Agendar Nuevo Evento (RF-02)</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 0 }}>
            Paso 1: Selecciona el <strong>día del evento</strong> y el <strong>salón deseado</strong>, luego haz clic en <strong>Verificar Disponibilidad</strong> para habilitar la reservación.
          </p>

          <div className="grid-3" style={{ alignItems: 'end', marginBottom: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>1. Día del Evento *</label>
              <input
                type="date"
                className="form-control"
                value={fechaConsulta}
                onChange={(e) => {
                  setFechaConsulta(e.target.value);
                  setVerificacionEstado({ verificado: false, disponible: false, mensaje: '' });
                }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>2. Salón *</label>
              <select
                className="form-control"
                value={salonConsultaId}
                onChange={(e) => {
                  setSalonConsultaId(e.target.value);
                  setVerificacionEstado({ verificado: false, disponible: false, mensaje: '' });
                }}
              >
                <option value="">-- Selecciona un salón --</option>
                {salonesCatalogo.map((s) => (
                  <option key={s.id_salon} value={s.id_salon}>
                    {s.nombre} (Máx {s.capacidad_maxima} pax) — ${Number(s.precio_base).toLocaleString('es-MX')} MXN
                  </option>
                ))}
              </select>
            </div>

            <div>
              <button
                type="button"
                className="btn btn-gold"
                style={{ width: '100%' }}
                onClick={handleVerificarDisponibilidad}
              >
                🔍 Verificar Disponibilidad
              </button>
            </div>
          </div>

          {verificacionEstado.mensaje && (
            <div className={`alert ${verificacionEstado.disponible ? 'alert-success' : 'alert-error'}`}>
              {verificacionEstado.mensaje}
            </div>
          )}

          {!verificacionEstado.verificado || !verificacionEstado.disponible ? (
            <div>
              <div className="alert alert-info" style={{ marginTop: '0.5rem' }}>
                🔒 El formulario de reservación permanecerá bloqueado hasta que selecciones el <strong>día</strong> y el <strong>salón</strong> y obtengas la confirmación de disponibilidad.
              </div>
              {recursosGlobales.length > 0 && (
                <div style={{ marginTop: '1rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem', color: 'var(--brand-primary)' }}>
                    Disponibilidad General Actual de Mobiliario e Insumos
                  </h4>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Recurso / Insumo</th>
                          <th>Categoría</th>
                          <th>Disponibles</th>
                          <th>Costo Unitario</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recursosGlobales.map((r) => (
                          <tr key={r.id_recurso}>
                            <td><strong>{r.nombre}</strong></td>
                            <td>{r.tipo}</td>
                            <td>
                              <span className={`status-pill ${r.cantidad_disponible > 5 ? 'status-Pagado' : r.cantidad_disponible > 0 ? 'status-Pendiente' : 'status-Cancelado'}`}>
                                <span className="dot"></span> {r.cantidad_disponible} / {r.cantidad_total}
                              </span>
                            </td>
                            <td>${Number(r.costo_unitario).toLocaleString('es-MX')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleReservar} style={{ marginTop: '1.25rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
              <div className="grid-2">
                <div className="form-group">
                  <label>Título del Evento *</label>
                  <input
                    className="form-control"
                    placeholder="Ej. Boda Ana y Luis"
                    required
                    value={formReserva.tituloEvento}
                    onChange={(e) => setFormReserva({ ...formReserva, tituloEvento: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Tipo de Evento *</label>
                  <select
                    className="form-control"
                    value={formReserva.tipoEvento}
                    onChange={(e) => setFormReserva({ ...formReserva, tipoEvento: e.target.value })}
                  >
                    <option value="Boda">Boda</option>
                    <option value="XV Años">XV Años</option>
                    <option value="Graduación">Graduación</option>
                    <option value="Evento Corporativo">Evento Corporativo</option>
                    <option value="Bautizo / Aniversario">Bautizo / Aniversario</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Horario del Evento *</label>
                  <select
                    className="form-control"
                    value={formReserva.horario}
                    onChange={(e) => setFormReserva({ ...formReserva, horario: e.target.value })}
                  >
                    <option value="14:00 - 21:00">Vespertino (14:00 - 21:00)</option>
                    <option value="18:00 - 02:00">Nocturno (18:00 - 02:00)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Cantidad de Invitados *</label>
                  <input
                    type="number"
                    min="20"
                    max="250"
                    className="form-control"
                    required
                    value={formReserva.cantidadInvitados}
                    onChange={(e) => setFormReserva({ ...formReserva, cantidadInvitados: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label>Servicios de Comida / Banquete *</label>
                  <select
                    className="form-control"
                    value={formReserva.servicioComida}
                    onChange={(e) => setFormReserva({ ...formReserva, servicioComida: e.target.value })}
                  >
                    <option value="Menú Ejecutivo 3 Tiempos">Menú Ejecutivo 3 Tiempos ($350 MXN/pax)</option>
                    <option value="Menú Gala 4 Tiempos">Menú Gala 4 Tiempos ($480 MXN/pax)</option>
                    <option value="Buffet Internacional">Buffet Internacional ($310 MXN/pax)</option>
                    <option value="Taquiza Gourmet Queretana">Taquiza Gourmet Queretana ($240 MXN/pax)</option>
                  </select>
                  <small style={{ color: 'var(--brand-primary)', fontWeight: 600, display: 'block', marginTop: '0.35rem' }}>
                    🍽️ Vajilla asignada al menú: {vajillaActualReserva.nombre} — {vajillaActualReserva.detalle}
                  </small>
                </div>
              </div>

              <h3>3. Recursos Adicionales Disponibles en {fechaConsulta}</h3>
              <div className="table-wrap" style={{ marginBottom: '1rem' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Recurso</th>
                      <th>Categoría</th>
                      <th>Disponibles en fecha</th>
                      <th>Costo Unitario</th>
                      <th>Cantidad a Reservar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {disponibilidad.recursos.map((r) => {
                      const esVajilla = r.tipo.toLowerCase().includes('banquete') || r.nombre.toLowerCase().includes('vajilla');
                      const valorActual = formReserva.recursosSeleccionados[r.id_recurso] ?? 0;

                      return (
                        <tr key={r.id_recurso}>
                          <td>
                            <strong>{esVajilla ? vajillaActualReserva.nombre : r.nombre}</strong>
                            {esVajilla && (
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                                {vajillaActualReserva.detalle}
                              </div>
                            )}
                          </td>
                          <td>{r.tipo}</td>
                          <td><strong>{r.cantidad_disponible}</strong> / {r.cantidad_total}</td>
                          <td>${Number(r.costo_unitario).toLocaleString('es-MX')}</td>
                          <td style={{ width: '150px' }}>
                            <input
                              type="number"
                              min="0"
                              max={r.cantidad_disponible}
                              className="form-control"
                              value={valorActual}
                              onFocus={() => {
                                if (Number(valorActual) === 0) {
                                  setFormReserva((prev) => ({
                                    ...prev,
                                    recursosSeleccionados: {
                                      ...prev.recursosSeleccionados,
                                      [r.id_recurso]: '',
                                    },
                                  }));
                                }
                              }}
                              onBlur={() => {
                                if (formReserva.recursosSeleccionados[r.id_recurso] === '') {
                                  setFormReserva((prev) => ({
                                    ...prev,
                                    recursosSeleccionados: {
                                      ...prev.recursosSeleccionados,
                                      [r.id_recurso]: 0,
                                    },
                                  }));
                                }
                              }}
                              onChange={(e) =>
                                setFormReserva({
                                  ...formReserva,
                                  recursosSeleccionados: {
                                    ...formReserva.recursosSeleccionados,
                                    [r.id_recurso]: e.target.value,
                                  },
                                })
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <button type="submit" className="btn btn-primary">
                Confirmar Reservación
              </button>
            </form>
          )}
        </div>
      )}

      {/* VISTA 3: DETALLE COMPLETO DEL EVENTO */}
      {tab === 'detalle' && eventoDetalle && (() => {
        const resumenRec = calcularResumenRecursosDetalle(eventoDetalle);
        return (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button className="btn btn-outline" onClick={() => setTab('mis-eventos')}>
                ← Regresar a Mis Eventos
              </button>
              <span className={`status-pill ${getStatusClass(eventoDetalle.estado)}`}>
                <span className="dot"></span> {eventoDetalle.estado}
              </span>
            </div>

            <h2 style={{ color: 'var(--brand-primary)', marginTop: 0 }}>
              Detalle del Evento (ID: {String(eventoDetalle.id_evento).padStart(5, '0')}) — {eventoDetalle.titulo_evento}
            </h2>
            <p style={{ background: '#fbf8f4', padding: '0.75rem 1rem', borderRadius: '10px', fontWeight: 600 }}>
              Salón Elegido: {eventoDetalle.salon_nombre} | Fecha: {eventoDetalle.fecha.split('T')[0]} | Horario: {eventoDetalle.horario}
            </p>

            <h3 style={{ color: 'var(--brand-primary)', marginBottom: '0.65rem' }}>
              Mobiliario, Sonido, Platos y Bebidas Solicitados
            </h3>
            <div className="grid-4" style={{ marginBottom: '1rem' }}>
              <div className="card" style={{ background: '#fbf8f4', padding: '0.9rem' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>🪑 Mesas Solicitadas</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-primary)' }}>{resumenRec.mesas} mesas</div>
              </div>
              <div className="card" style={{ background: '#fbf8f4', padding: '0.9rem' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>💺 Sillas Solicitadas</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-primary)' }}>{resumenRec.sillas} sillas</div>
              </div>
              <div className="card" style={{ background: '#fbf8f4', padding: '0.9rem' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>🔊 Sonido / Audio</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-primary)' }}>{resumenRec.sonido} equipo(s)</div>
              </div>
              <div className="card" style={{ background: '#fbf8f4', padding: '0.9rem' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>🍽️ Platos / Vajilla</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--brand-primary)' }}>
                  {resumenRec.setsVajilla} sets ({resumenRec.setsVajilla * 10} pax)
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Banquete: {resumenRec.platosBanquete} platos ({eventoDetalle.cantidad_invitados} pax)
                </div>
              </div>
              <div className="card" style={{ background: '#fbf8f4', padding: '0.9rem' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>🥂 Bebidas Solicitadas</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-primary)' }}>
                  {resumenRec.bebidas} paquete(s)
                </div>
              </div>
            </div>

            {eventoDetalle.recursos && eventoDetalle.recursos.length > 0 && (
              <div className="table-wrap" style={{ marginBottom: '1rem' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Recurso Solicitado</th>
                      <th>Categoría</th>
                      <th>Cantidad</th>
                      <th>Costo Unitario</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventoDetalle.recursos.map((r) => (
                      <tr key={r.id_recurso}>
                        <td><strong>{r.nombre}</strong></td>
                        <td>{r.tipo}</td>
                        <td><strong>{r.cantidad}</strong></td>
                        <td>${Number(r.costo_unitario).toLocaleString('es-MX')}</td>
                        <td>${(Number(r.cantidad) * Number(r.costo_unitario)).toLocaleString('es-MX')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid-2" style={{ marginTop: '1rem' }}>
              <div>
                <h4>Ubicación en Google Maps (RF-08)</h4>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>{eventoDetalle.direccion}</p>
                <iframe
                  title="Mapa del evento"
                  width="100%"
                  height="240"
                  style={{ border: 0, borderRadius: '12px' }}
                  loading="lazy"
                  src={`https://maps.google.com/maps?q=${eventoDetalle.latitud},${eventoDetalle.longitud}&z=15&output=embed`}
                />
              </div>
              <div>
                <h4>Fotos del Salón</h4>
                <img
                  src={eventoDetalle.salon_imagen}
                  alt={eventoDetalle.salon_nombre}
                  style={{ width: '100%', height: '240px', objectFit: 'cover', borderRadius: '12px', marginTop: '1.8rem' }}
                />
              </div>
            </div>

            <div className="card" style={{ marginTop: '1rem', background: '#fbf8f4' }}>
              <p style={{ margin: '0.25rem 0' }}>👥 Se esperan <strong>{eventoDetalle.cantidad_invitados} personas</strong> al evento.</p>
              <p style={{ margin: '0.25rem 0' }}>🍽️ Servicios de comida: <strong>{eventoDetalle.servicio_comida}</strong>.</p>
              <p style={{ margin: '0.25rem 0' }}>💳 Monto Total: <strong>${Number(eventoDetalle.monto).toLocaleString('es-MX')} MXN</strong>.</p>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
              <button className="btn btn-outline" onClick={() => descargarCalendario(eventoDetalle.id_evento)}>
                📅 Sincronizar con Calendario (.ics)
              </button>
              {eventoDetalle.estado === 'Pendiente de pago' && (
                <button className="btn btn-gold" onClick={() => setModalPagoEvento(eventoDetalle)}>
                  💳 Hacer Pago Ahora
                </button>
              )}
              {eventoDetalle.estado !== 'Cancelado' && (
                <>
                  <button className="btn btn-outline" onClick={() => abrirModalModificar(eventoDetalle)}>
                    ✏️ Modificar Requisitos
                  </button>
                  <button className="btn btn-danger" onClick={() => handleCancelarEvento(eventoDetalle.id_evento)}>
                    Cancelar Reserva
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* MODAL DE PAGO */}
      {modalPagoEvento && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Pasarela de Pago Segura (RF-04)</h2>
            <p>
              Evento: <strong>{modalPagoEvento.titulo_evento}</strong><br />
              Monto a pagar: <strong>${Number(modalPagoEvento.monto).toLocaleString('es-MX')} MXN</strong>
            </p>
            <form onSubmit={handleProcesarPago}>
              <div className="form-group">
                <label>Pasarela Externa</label>
                <select className="form-control" value={datosTarjeta.metodo} onChange={(e) => setDatosTarjeta({ ...datosTarjeta, metodo: e.target.value })}>
                  <option value="Stripe PCI-DSS">Stripe (Tarjeta Crédito/Débito)</option>
                  <option value="PayPal Checkout">PayPal</option>
                </select>
              </div>
              <div className="form-group">
                <label>Número de Tarjeta (Terminación 0000 simula rechazo)</label>
                <input
                  className="form-control"
                  required
                  value={datosTarjeta.numero}
                  onChange={(e) => setDatosTarjeta({ ...datosTarjeta, numero: e.target.value })}
                />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Expiración</label>
                  <input className="form-control" required value={datosTarjeta.exp} onChange={(e) => setDatosTarjeta({ ...datosTarjeta, exp: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>CVV</label>
                  <input className="form-control" required value={datosTarjeta.cvv} onChange={(e) => setDatosTarjeta({ ...datosTarjeta, cvv: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalPagoEvento(null)}>Cerrar</button>
                <button type="submit" className="btn btn-primary">Confirmar Pago</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RECIBO DIGITAL */}
      {reciboEmitido && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="alert alert-success" style={{ textAlign: 'center' }}>
              ✅ Pago Aprobado — Recibo Digital Emitido
            </div>
            <h3 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Folio: {reciboEmitido.folioRecibo}</h3>
            <p><strong>Cliente:</strong> {reciboEmitido.cliente}</p>
            <p><strong>Evento:</strong> {reciboEmitido.eventoTitulo} ({reciboEmitido.salon})</p>
            <p><strong>Fecha del Evento:</strong> {String(reciboEmitido.fechaEvento).split('T')[0]}</p>
            <p><strong>Monto Pagado:</strong> ${Number(reciboEmitido.monto).toLocaleString('es-MX')} MXN</p>
            <p><strong>Referencia Pasarela:</strong> <code>{reciboEmitido.referenciaPasarela}</code></p>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => setReciboEmitido(null)}>
              Listo
            </button>
          </div>
        </div>
      )}

      {/* MODAL EDITAR RESERVA COMPLETA */}
      {modalEditar && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: '760px' }}>
            <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Modificar Todos los Requisitos del Evento (RF-03)</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Restricción 3: Solo se permite modificar con al menos 48 horas de anticipación. Puedes editar salón, fecha, horario, invitados, banquete y recursos adicionales.
            </p>
            <form onSubmit={handleGuardarEdicion}>
              <div className="grid-2">
                <div className="form-group">
                  <label>Salón</label>
                  <select
                    className="form-control"
                    value={modalEditar.id_salon}
                    onChange={(e) => setModalEditar({ ...modalEditar, id_salon: e.target.value })}
                  >
                    {(dispEditar ? dispEditar.salones : salonesCatalogo).map((s) => (
                      <option key={s.id_salon} value={s.id_salon} disabled={s.disponible === false}>
                        {s.nombre} (Máx {s.capacidad_maxima} pax) — ${Number(s.precio_base).toLocaleString('es-MX')} {s.disponible === false ? '✗ Ocupado' : '✓ Disponible'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Título del Evento</label>
                  <input
                    className="form-control"
                    required
                    value={modalEditar.titulo_evento}
                    onChange={(e) => setModalEditar({ ...modalEditar, titulo_evento: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Tipo de Evento</label>
                  <select
                    className="form-control"
                    value={modalEditar.tipo_evento}
                    onChange={(e) => setModalEditar({ ...modalEditar, tipo_evento: e.target.value })}
                  >
                    <option value="Boda">Boda</option>
                    <option value="XV Años">XV Años</option>
                    <option value="Graduación">Graduación</option>
                    <option value="Evento Corporativo">Evento Corporativo</option>
                    <option value="Bautizo / Aniversario">Bautizo / Aniversario</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Fecha del Evento</label>
                  <input
                    type="date"
                    className="form-control"
                    required
                    value={modalEditar.fecha}
                    onChange={(e) => handleCambioFechaEnEdicion(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Horario del Evento</label>
                  <select
                    className="form-control"
                    value={modalEditar.horario}
                    onChange={(e) => setModalEditar({ ...modalEditar, horario: e.target.value })}
                  >
                    <option value="14:00 - 21:00">Vespertino (14:00 - 21:00)</option>
                    <option value="18:00 - 02:00">Nocturno (18:00 - 02:00)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Cantidad de Invitados</label>
                  <input
                    type="number"
                    min="20"
                    max="250"
                    className="form-control"
                    required
                    value={modalEditar.cantidad_invitados}
                    onChange={(e) => setModalEditar({ ...modalEditar, cantidad_invitados: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label>Servicio de Comida / Banquete</label>
                  <select
                    className="form-control"
                    value={modalEditar.servicio_comida}
                    onChange={(e) => setModalEditar({ ...modalEditar, servicio_comida: e.target.value })}
                  >
                    <option value="Menú Ejecutivo 3 Tiempos">Menú Ejecutivo 3 Tiempos ($350 MXN/pax)</option>
                    <option value="Menú Gala 4 Tiempos">Menú Gala 4 Tiempos ($480 MXN/pax)</option>
                    <option value="Buffet Internacional">Buffet Internacional ($310 MXN/pax)</option>
                    <option value="Taquiza Gourmet Queretana">Taquiza Gourmet Queretana ($240 MXN/pax)</option>
                  </select>
                  <small style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>
                    🍽️ {obtenerInfoVajilla(modalEditar.servicio_comida).nombre}: {obtenerInfoVajilla(modalEditar.servicio_comida).detalle}
                  </small>
                </div>
              </div>

              {dispEditar && (
                <>
                  <h4>Recursos Adicionales en {modalEditar.fecha}</h4>
                  <div className="table-wrap" style={{ marginBottom: '1rem' }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Recurso</th>
                          <th>Disponibles</th>
                          <th>Costo Unit.</th>
                          <th>Cantidad</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dispEditar.recursos.map((r) => {
                          const esVajilla = r.tipo.toLowerCase().includes('banquete') || r.nombre.toLowerCase().includes('vajilla');
                          const infoVajillaEdit = obtenerInfoVajilla(modalEditar.servicio_comida);
                          const cantActual = modalEditar.recursosSeleccionados?.[r.id_recurso] ?? 0;
                          return (
                            <tr key={r.id_recurso}>
                              <td>
                                <strong>{esVajilla ? infoVajillaEdit.nombre : r.nombre}</strong>
                              </td>
                              <td>{r.cantidad_disponible} / {r.cantidad_total}</td>
                              <td>${Number(r.costo_unitario).toLocaleString('es-MX')}</td>
                              <td style={{ width: '130px' }}>
                                <input
                                  type="number"
                                  min="0"
                                  max={r.cantidad_disponible}
                                  className="form-control"
                                  value={cantActual}
                                  onFocus={() => {
                                    if (Number(cantActual) === 0) {
                                      setModalEditar((prev) => ({
                                        ...prev,
                                        recursosSeleccionados: {
                                          ...prev.recursosSeleccionados,
                                          [r.id_recurso]: '',
                                        },
                                      }));
                                    }
                                  }}
                                  onBlur={() => {
                                    if (modalEditar.recursosSeleccionados?.[r.id_recurso] === '') {
                                      setModalEditar((prev) => ({
                                        ...prev,
                                        recursosSeleccionados: {
                                          ...prev.recursosSeleccionados,
                                          [r.id_recurso]: 0,
                                        },
                                      }));
                                    }
                                  }}
                                  onChange={(e) =>
                                    setModalEditar((prev) => ({
                                      ...prev,
                                      recursosSeleccionados: {
                                        ...prev.recursosSeleccionados,
                                        [r.id_recurso]: e.target.value,
                                      },
                                    }))
                                  }
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalEditar(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Guardar Todos los Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
