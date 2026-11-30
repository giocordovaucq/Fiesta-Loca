import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api';
import ToastAlert from './ToastAlert';

function obtenerLunesDeSemana(fechaBaseStr) {
  const fecha = new Date(`${fechaBaseStr}T12:00:00`);
  const dia = fecha.getDay();
  const diff = dia === 0 ? -6 : 1 - dia;
  fecha.setDate(fecha.getDate() + diff);
  return fecha;
}

function sumarDias(fechaDate, dias) {
  const copia = new Date(fechaDate);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function formatearISO(fechaDate) {
  return fechaDate.toISOString().split('T')[0];
}

const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export default function DuenoDashboard({ usuario }) {
  const [vistaPanel, setVistaPanel] = useState('principal');
  const [metricas, setMetricas] = useState(null);
  const [metricasMensuales, setMetricasMensuales] = useState(null);
  const [mesSeleccionado, setMesSeleccionado] = useState('TODOS');

  const [eventos, setEventos] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [recursos, setRecursos] = useState([]);

  const [eventoDetalleModal, setEventoDetalleModal] = useState(null);
  const [turnoEditarModal, setTurnoEditarModal] = useState(null);
  const [lunesSemana, setLunesSemana] = useState(() => obtenerLunesDeSemana('2026-12-12'));

  const [formAsignacion, setFormAsignacion] = useState({
    idEvento: '',
    idColaborador: '',
    horaInicio: '16:00',
    horaFin: '01:00',
    actividad: 'Coordinación operativa y atención en salón',
  });

  const [formNuevoColaborador, setFormNuevoColaborador] = useState({
    nombre: '',
    correo: '',
    contrasena: '',
    puesto: 'Capitán de Meseros y Servicio',
    fechaContratacion: new Date().toISOString().split('T')[0],
  });
  const [guardandoColaborador, setGuardandoColaborador] = useState(false);

  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);

  const cargarTodo = async () => {
    try {
      const [mData, eData, cData, aData, pData, rData] = await Promise.all([
        apiRequest('/metricas/ganancias'),
        apiRequest('/eventos'),
        apiRequest('/colaboradores'),
        apiRequest('/asignaciones'),
        apiRequest('/insumos'),
        apiRequest('/recursos'),
      ]);
      setMetricas(mData);
      setEventos(eData);
      setColaboradores(cData);
      setAsignaciones(aData);
      setPedidos(pData);
      setRecursos(rData.recursos);

      const eventosActivos = eData.filter((ev) => ev.estado !== 'Cancelado');
      if (eventosActivos.length > 0) {
        if (!formAsignacion.idEvento) {
          setFormAsignacion((prev) => ({ ...prev, idEvento: eventosActivos[0].id_evento }));
        }
        setLunesSemana(obtenerLunesDeSemana(eventosActivos[0].fecha.split('T')[0]));
      }
      if (cData.length > 0) {
        setFormAsignacion((prev) => {
          const existe = cData.some((c) => String(c.id_colaborador) === String(prev.idColaborador));
          return {
            ...prev,
            idColaborador: existe ? prev.idColaborador : cData[0].id_colaborador,
          };
        });
      } else {
        setFormAsignacion((prev) => ({ ...prev, idColaborador: '' }));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const cargarMetricasMensuales = async (mes = mesSeleccionado) => {
    try {
      const data = await apiRequest(`/metricas/mensuales?mes=${encodeURIComponent(mes)}`);
      setMetricasMensuales(data);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    cargarTodo();
    const onFocus = () => cargarTodo();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const abrirMetricasMensuales = async () => {
    setVistaPanel('metricas-mensuales');
    await cargarMetricasMensuales(mesSeleccionado);
  };

  const handleVerDetalleEvento = async (idEvento) => {
    try {
      const det = await apiRequest(`/eventos/${idEvento}`);
      setEventoDetalleModal(det);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAprobarPedido = async (idPedido) => {
    setMensaje(null);
    setError(null);
    try {
      const resp = await apiRequest(`/insumos/${idPedido}/aprobar`, { method: 'PUT' });
      setMensaje(resp.mensaje);
      cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAsignarColaborador = async (e) => {
    e.preventDefault();
    setMensaje(null);
    setError(null);
    try {
      const resp = await apiRequest('/asignaciones', {
        method: 'POST',
        body: JSON.stringify({
          idEvento: Number(formAsignacion.idEvento),
          idColaborador: Number(formAsignacion.idColaborador),
          horaInicio: formAsignacion.horaInicio,
          horaFin: formAsignacion.horaFin,
          actividad: formAsignacion.actividad,
        }),
      });
      setMensaje(resp.mensaje);
      cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleActualizarTurno = async (e) => {
    e.preventDefault();
    setMensaje(null);
    setError(null);
    try {
      const resp = await apiRequest(`/asignaciones/${turnoEditarModal.id_asignacion}`, {
        method: 'PUT',
        body: JSON.stringify({
          horaInicio: turnoEditarModal.hora_inicio.slice(0, 5),
          horaFin: turnoEditarModal.hora_fin.slice(0, 5),
          actividad: turnoEditarModal.actividad,
        }),
      });
      setMensaje(resp.mensaje);
      setTurnoEditarModal(null);
      if (eventoDetalleModal) {
        const detAct = await apiRequest(`/eventos/${eventoDetalleModal.id_evento}`);
        setEventoDetalleModal(detAct);
      }
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEliminarAsignacion = async (idAsignacion) => {
    if (!window.confirm('¿Seguro que deseas eliminar a este colaborador de la asignación de este evento?')) return;
    setMensaje(null);
    setError(null);
    try {
      const resp = await apiRequest(`/asignaciones/${idAsignacion}`, {
        method: 'DELETE',
      });
      setMensaje(resp.mensaje);
      setTurnoEditarModal(null);
      if (eventoDetalleModal) {
        const detAct = await apiRequest(`/eventos/${eventoDetalleModal.id_evento}`);
        setEventoDetalleModal(detAct);
      }
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCrearColaborador = async (e) => {
    e.preventDefault();
    setMensaje(null);
    setError(null);
    setGuardandoColaborador(true);
    try {
      const resp = await apiRequest('/colaboradores', {
        method: 'POST',
        body: JSON.stringify({
          nombre: formNuevoColaborador.nombre,
          correo: formNuevoColaborador.correo,
          contrasena: formNuevoColaborador.contrasena,
          puesto: formNuevoColaborador.puesto,
          fechaContratacion: formNuevoColaborador.fechaContratacion,
        }),
      });
      setMensaje(resp.mensaje);
      setFormNuevoColaborador({
        nombre: '',
        correo: '',
        contrasena: '',
        puesto: 'Capitán de Meseros y Servicio',
        fechaContratacion: new Date().toISOString().split('T')[0],
      });
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardandoColaborador(false);
    }
  };

  const handleDarDeBajaColaborador = async (colab) => {
    const confirmar = window.confirm(
      `¿Estás seguro de dar de baja a "${colab.nombre}" (${colab.puesto})?\n\nSe revocará su acceso al sistema y se eliminarán sus turnos asignados.`
    );
    if (!confirmar) return;
    setMensaje(null);
    setError(null);
    try {
      const resp = await apiRequest(`/colaboradores/${colab.id_colaborador}`, {
        method: 'DELETE',
      });
      setMensaje(resp.mensaje);
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  };

  const eventosActivos = eventos.filter((e) => e.estado !== 'Cancelado');
  const eventoSeleccionadoForm = eventosActivos.find(
    (ev) => String(ev.id_evento) === String(formAsignacion.idEvento)
  );

  const diasSemanaActual = Array.from({ length: 7 }, (_, idx) => {
    const fDate = sumarDias(lunesSemana, idx);
    const iso = formatearISO(fDate);
    return {
      nombreDia: DIAS_SEMANA[idx],
      fechaISO: iso,
      diaNumero: fDate.getDate(),
      mesCorto: fDate.toLocaleDateString('es-MX', { month: 'short' }),
      eventosDia: eventosActivos.filter((e) => e.fecha.split('T')[0] === iso),
      asignacionesDia: asignaciones.filter((a) => a.fecha.split('T')[0] === iso),
    };
  });

  return (
    <div>
      <ToastAlert
        mensaje={mensaje}
        error={error}
        onClose={() => { setMensaje(null); setError(null); }}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h1 style={{ margin: 0, color: 'var(--brand-primary)' }}>Panel Ejecutivo — Dueño / Administrador</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem', marginBottom: 0 }}>
            Bienvenido, <strong>{usuario.nombre}</strong> • Métricas Financieras, Eventos Activos, Personal e Inventario
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {vistaPanel === 'principal' ? (
            <>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  const el = document.getElementById('seccion-gestion-colaboradores');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                👥 Gestionar Colaboradores ({colaboradores.length})
              </button>
              <button className="btn btn-gold" onClick={abrirMetricasMensuales}>
                📊 Ver Métricas Mensuales
              </button>
            </>
          ) : (
            <button className="btn btn-primary" onClick={() => setVistaPanel('principal')}>
              ← Volver al Panel Principal
            </button>
          )}
        </div>
      </div>

      {/* APARTADO EXCLUSIVO: MÉTRICAS MENSUALES */}
      {vistaPanel === 'metricas-mensuales' && metricasMensuales && (
        <div>
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h2 style={{ margin: 0, color: 'var(--brand-primary)' }}>📊 Reporte y Métricas Mensuales (RF-07)</h2>
                <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  Gráficos financieros por mes, desglose de eventos e insumos utilizados
                </p>
              </div>
              <div className="form-group" style={{ marginBottom: 0, minWidth: '220px' }}>
                <label>Filtrar por Mes</label>
                <select
                  className="form-control"
                  value={mesSeleccionado}
                  onChange={(e) => {
                    setMesSeleccionado(e.target.value);
                    cargarMetricasMensuales(e.target.value);
                  }}
                >
                  <option value="TODOS">Todos los meses registrados</option>
                  {metricasMensuales.serieMensual.map((m) => (
                    <option key={m.mes} value={m.mes}>
                      Mes: {m.mes} ({m.total_eventos} eventos)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
            <div className="card">
              <h3 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Gráfico Financiero por Mes (Ingresos vs Costos vs Ganancia)</h3>
              {metricasMensuales.serieMensual.length === 0 ? (
                <p>No hay datos mensuales disponibles.</p>
              ) : (
                <div>
                  {(() => {
                    const maxValor = Math.max(
                      1,
                      ...metricasMensuales.serieMensual.map((m) =>
                        Math.max(Number(m.ingresos), Number(m.costos), Number(m.ganancia_neta))
                      )
                    );
                    return metricasMensuales.serieMensual.map((m) => {
                      const pctIng = Math.min(100, (Number(m.ingresos) / maxValor) * 100);
                      const pctCos = Math.min(100, (Number(m.costos) / maxValor) * 100);
                      const pctGan = Math.max(0, Math.min(100, (Number(m.ganancia_neta) / maxValor) * 100));
                      return (
                        <div key={m.mes} style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-color)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: '0.35rem' }}>
                            <span>📅 {m.mes} ({m.eventos_pagados} pagados / {m.eventos_cancelados} cancelados)</span>
                            <span>{m.total_invitados} invitados</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>
                            Ingresos Cobrados: <strong style={{ color: 'var(--green)' }}>${Number(m.ingresos).toLocaleString('es-MX')}</strong>
                            <div style={{ background: '#e5e7eb', borderRadius: '6px', height: '10px', overflow: 'hidden' }}>
                              <div style={{ width: `${pctIng}%`, background: 'var(--green)', height: '100%' }} />
                            </div>
                          </div>
                          <div style={{ fontSize: '0.8rem', marginBottom: '0.2rem' }}>
                            Costos Operativos: <strong style={{ color: 'var(--orange)' }}>${Number(m.costos).toLocaleString('es-MX')}</strong>
                            <div style={{ background: '#e5e7eb', borderRadius: '6px', height: '10px', overflow: 'hidden' }}>
                              <div style={{ width: `${pctCos}%`, background: 'var(--orange)', height: '100%' }} />
                            </div>
                          </div>
                          <div style={{ fontSize: '0.8rem' }}>
                            Ganancia Neta: <strong style={{ color: 'var(--brand-primary)' }}>${Number(m.ganancia_neta).toLocaleString('es-MX')}</strong>
                            <div style={{ background: '#e5e7eb', borderRadius: '6px', height: '10px', overflow: 'hidden' }}>
                              <div style={{ width: `${pctGan}%`, background: 'var(--brand-primary)', height: '100%' }} />
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Gráfico de Insumos y Recursos Utilizados</h3>
              {(() => {
                const maxUso = Math.max(1, ...metricasMensuales.insumosUsados.map((i) => Number(i.cantidad_usada)));
                return metricasMensuales.insumosUsados.map((ins) => {
                  const pct = Math.min(100, (Number(ins.cantidad_usada) / maxUso) * 100);
                  return (
                    <div key={ins.id_recurso} style={{ marginBottom: '0.85rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: '0.2rem' }}>
                        <span><strong>{ins.nombre}</strong> ({ins.tipo})</span>
                        <span><strong>{ins.cantidad_usada}</strong> uds usadas</span>
                      </div>
                      <div style={{ background: '#f1ebe4', borderRadius: '8px', height: '14px', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${pct}%`,
                            background: 'linear-gradient(90deg, var(--brand-primary), var(--brand-gold))',
                            height: '100%',
                          }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Desglose de Eventos ({mesSeleccionado === 'TODOS' ? 'Todos los Meses' : mesSeleccionado})</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Evento</th>
                    <th>Salón</th>
                    <th>Invitados / Menú</th>
                    <th>Estado</th>
                    <th>Ingreso Real</th>
                    <th>Costo</th>
                    <th>Ganancia Neta</th>
                  </tr>
                </thead>
                <tbody>
                  {metricasMensuales.eventosDesglose.map((ev) => (
                    <tr key={ev.id_evento}>
                      <td>{ev.fecha.split('T')[0]}</td>
                      <td><strong>{ev.titulo_evento}</strong><br /><small>{ev.cliente_nombre}</small></td>
                      <td>{ev.salon_nombre}</td>
                      <td>{ev.cantidad_invitados} pax • {ev.servicio_comida}</td>
                      <td>{ev.estado}</td>
                      <td>
                        ${Number(ev.ingreso_real).toLocaleString('es-MX')}
                        {ev.estado === 'Cancelado' && Number(ev.cargo_cancelacion) > 0 && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--orange)' }}>
                            Retención 30%: ${Number(ev.cargo_cancelacion).toLocaleString('es-MX')}
                          </div>
                        )}
                      </td>
                      <td>${Number(ev.costo_real).toLocaleString('es-MX')}</td>
                      <td style={{ fontWeight: 700, color: ev.estado === 'Cancelado' ? 'var(--text-muted)' : Number(ev.ganancia_neta) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                        {ev.estado === 'Cancelado' ? '$0 (Cancelado)' : `$${Number(ev.ganancia_neta).toLocaleString('es-MX')}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Desglose de Insumos y Recursos Usados</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Recurso / Insumo</th>
                    <th>Categoría</th>
                    <th>Cantidad Utilizada</th>
                    <th>Eventos donde se usó</th>
                    <th>Costo Unitario</th>
                    <th>Valor Total Utilizado</th>
                    <th>Stock Actual Disponible</th>
                  </tr>
                </thead>
                <tbody>
                  {metricasMensuales.insumosUsados.map((ins) => (
                    <tr key={ins.id_recurso}>
                      <td><strong>{ins.nombre}</strong></td>
                      <td>{ins.tipo}</td>
                      <td><strong>{ins.cantidad_usada}</strong></td>
                      <td>{ins.eventos_donde_se_uso}</td>
                      <td>${Number(ins.costo_unitario).toLocaleString('es-MX')}</td>
                      <td>${Number(ins.costo_total_usado).toLocaleString('es-MX')}</td>
                      <td>{ins.stock_actual}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PANEL PRINCIPAL DEL DUEÑO */}
      {vistaPanel === 'principal' && (
        <>
          {metricas && (
            <>
              <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
                <div className="card">
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Ingresos Eventos Pagados</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--green)' }}>
                    ${Number(metricas.resumen.ingresos_totales).toLocaleString('es-MX')}
                  </div>
                </div>
                <div className="card">
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Costos Operativos Activos</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--orange)' }}>
                    ${Number(metricas.resumen.costos_totales).toLocaleString('es-MX')}
                  </div>
                </div>
                <div className="card">
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Ganancia Neta por Eventos (RF-07)</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--brand-primary)' }}>
                    ${Number(metricas.resumen.ganancia_neta_total).toLocaleString('es-MX')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Excluye eventos cancelados</div>
                </div>
                <div className="card">
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Retención Cancelaciones (30%)</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#b45309' }}>
                    ${Number(metricas.resumen.retencion_cancelaciones_30 || 0).toLocaleString('es-MX')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Reembolsado (70%): ${Number(metricas.resumen.reembolsos_clientes_70 || 0).toLocaleString('es-MX')}
                  </div>
                </div>
              </div>

              <div className="card" style={{ marginBottom: '1.5rem' }}>
                <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Desglose Financiero por Evento (Tabla GANANCIAS)</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Evento</th>
                        <th>Salón</th>
                        <th>Estado</th>
                        <th>Ingreso</th>
                        <th>Costo</th>
                        <th>Ganancia Neta</th>
                      </tr>
                    </thead>
                    <tbody>
                      {metricas.detalleFinanciero.map((g) => {
                        const esCancelado = g.estado === 'Cancelado';
                        return (
                          <tr key={g.id_ganancia}>
                            <td>{g.fecha.split('T')[0]}</td>
                            <td><strong>{g.titulo_evento}</strong></td>
                            <td>{g.salon_nombre}</td>
                            <td>
                              <span className={`status-pill ${g.estado === 'Pagado' ? 'status-Pagado' : g.estado === 'Cancelado' ? 'status-Cancelado' : 'status-Pendiente'}`}>
                                <span className="dot"></span> {g.estado}
                              </span>
                            </td>
                            <td>
                              ${Number(g.monto_ingreso).toLocaleString('es-MX')}
                              {esCancelado && Number(g.cargo_cancelacion) > 0 && (
                                <div style={{ fontSize: '0.76rem', color: '#b45309', fontWeight: 600 }}>
                                  Cargo cancelación 30%: ${Number(g.cargo_cancelacion).toLocaleString('es-MX')}<br />
                                  Reembolso cliente 70%: ${Number(g.monto_reembolsado).toLocaleString('es-MX')}
                                </div>
                              )}
                            </td>
                            <td>${Number(g.monto_costo).toLocaleString('es-MX')}</td>
                            <td
                              style={{
                                fontWeight: 700,
                                color: esCancelado
                                  ? 'var(--red)'
                                  : Number(g.ganancia_neta) >= 0
                                  ? 'var(--green)'
                                  : 'var(--red)',
                              }}
                            >
                              {esCancelado
                                ? '$0 (Cancelado — No es ganancia)'
                                : `$${Number(g.ganancia_neta).toLocaleString('es-MX')}`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* EVENTOS ACTIVOS Y DETALLE DE CADA EVENTO */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>
              Eventos Activos ({eventosActivos.length})
            </h2>
            {eventosActivos.length === 0 ? (
              <p>No hay eventos activos programados.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Horario Evento</th>
                      <th>Evento</th>
                      <th>Salón</th>
                      <th>Cliente</th>
                      <th>Invitados</th>
                      <th>Estado</th>
                      <th>Total</th>
                      <th>Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventosActivos.map((ev) => (
                      <tr key={ev.id_evento}>
                        <td><strong>{ev.fecha.split('T')[0]}</strong></td>
                        <td>{ev.horario}</td>
                        <td><strong>{ev.titulo_evento}</strong><br /><small>{ev.tipo_evento}</small></td>
                        <td>{ev.salon_nombre}</td>
                        <td>{ev.cliente_nombre}</td>
                        <td>{ev.cantidad_invitados} pax</td>
                        <td>
                          <span className={`status-pill ${ev.estado === 'Pagado' ? 'status-Pagado' : 'status-Pendiente'}`}>
                            <span className="dot"></span> {ev.estado}
                          </span>
                        </td>
                        <td><strong>${Number(ev.monto).toLocaleString('es-MX')}</strong></td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.84rem' }}
                            onClick={() => handleVerDetalleEvento(ev.id_evento)}
                          >
                            Ver Detalle
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* STOCK DISPONIBLE + PEDIDOS DE INSUMOS */}
          <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
            <div className="card">
              <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Stock Disponible en Inventario (RF-05)</h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 0 }}>
                Se actualiza automáticamente cuando se gastan insumos en eventos o se aprueban reposiciones.
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Recurso</th>
                      <th>Total</th>
                      <th>Gastados / Uso</th>
                      <th>Disponibles</th>
                      <th>Costo Unit.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recursos.map((r) => (
                      <tr key={r.id_recurso}>
                        <td>
                          <strong>{r.nombre}</strong>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{r.tipo}</div>
                        </td>
                        <td>{r.cantidad_total}</td>
                        <td style={{ color: 'var(--orange)', fontWeight: 700 }}>{r.cantidad_usada ?? 0}</td>
                        <td>
                          <span className={`status-pill ${(r.cantidad_disponible ?? r.cantidad_total) > 10 ? 'status-Pagado' : (r.cantidad_disponible ?? r.cantidad_total) > 0 ? 'status-Pendiente' : 'status-Cancelado'}`}>
                            <span className="dot"></span> {r.cantidad_disponible ?? r.cantidad_total} uds
                          </span>
                        </td>
                        <td>${Number(r.costo_unitario).toLocaleString('es-MX')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Pedidos de Insumos (RF-05)</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Recurso</th>
                      <th>Cant.</th>
                      <th>Solicitante</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pedidos.map((p) => (
                      <tr key={p.id_pedido}>
                        <td>#{p.id_pedido}</td>
                        <td><strong>{p.recurso_nombre}</strong></td>
                        <td>+{p.cantidad}</td>
                        <td>{p.solicitante_nombre}</td>
                        <td>
                          <span className={`status-pill ${p.estado === 'Aprobado' ? 'status-Pagado' : 'status-Pendiente'}`}>
                            <span className="dot"></span> {p.estado}
                          </span>
                        </td>
                        <td>
                          {p.estado === 'Pendiente' ? (
                            <button className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }} onClick={() => handleAprobarPedido(p.id_pedido)}>
                              Aprobar
                            </button>
                          ) : (
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Aprobado</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* CALENDARIO SEMANAL DE EVENTOS Y PERSONAL */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ margin: 0, color: 'var(--brand-primary)' }}>Calendario Semanal de Eventos y Turnos de Personal</h2>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Semana del <strong>{formatearISO(lunesSemana)}</strong> al <strong>{formatearISO(sumarDias(lunesSemana, 6))}</strong>
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setLunesSemana(sumarDias(lunesSemana, -7))}
                >
                  ← Semana Anterior
                </button>
                {eventosActivos.slice(0, 3).map((ev) => (
                  <button
                    key={ev.id_evento}
                    type="button"
                    className="btn btn-outline"
                    style={{ fontSize: '0.8rem', padding: '0.45rem 0.7rem' }}
                    onClick={() => setLunesSemana(obtenerLunesDeSemana(ev.fecha.split('T')[0]))}
                  >
                    Ir a {ev.fecha.split('T')[0]}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setLunesSemana(sumarDias(lunesSemana, 7))}
                >
                  Semana Siguiente →
                </button>
              </div>
            </div>

            <div className="week-calendar-grid">
              {diasSemanaActual.map((dia) => {
                const tieneActividad = dia.eventosDia.length > 0 || dia.asignacionesDia.length > 0;
                return (
                  <div key={dia.fechaISO} className={`week-day-col ${tieneActividad ? 'has-items' : ''}`}>
                    <div className="week-day-header">
                      <span>{dia.nombreDia}</span>
                      <span>{dia.diaNumero} {dia.mesCorto}</span>
                    </div>
                    <div className="week-day-body">
                      {dia.eventosDia.map((ev) => (
                        <div key={`ev-${ev.id_evento}`} className="week-event-chip">
                          <strong>🎉 {ev.titulo_evento}</strong>
                          <div>{ev.salon_nombre}</div>
                          <div>Horario Evento: <strong>{ev.horario}</strong></div>
                          <button
                            type="button"
                            onClick={() => handleVerDetalleEvento(ev.id_evento)}
                            style={{ marginTop: '0.25rem', background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: '0.76rem' }}
                          >
                            Ver detalle →
                          </button>
                        </div>
                      ))}

                      {dia.asignacionesDia.map((a) => (
                        <div key={`asig-${a.id_asignacion}`} className="week-shift-chip">
                          <strong>👤 {a.colaborador_nombre}</strong>
                          <div>Turno: <strong>{a.hora_inicio.slice(0, 5)} - {a.hora_fin.slice(0, 5)}</strong></div>
                          <div style={{ color: 'var(--text-muted)' }}>{a.actividad}</div>
                          <button
                            type="button"
                            onClick={() => setTurnoEditarModal({ ...a })}
                            style={{ marginTop: '0.25rem', background: 'none', border: 'none', color: '#1d4ed8', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: '0.76rem' }}
                          >
                            Editar turno
                          </button>
                        </div>
                      ))}

                      {!tieneActividad && (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textAlign: 'center', marginTop: '2rem' }}>
                          Sin eventos
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* GESTIÓN DE COLABORADORES: ALTAS Y BAJAS */}
          <div id="seccion-gestion-colaboradores" className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <div>
                <h2 style={{ margin: 0, color: 'var(--brand-primary)' }}>
                  👥 Gestión de Colaboradores (Altas y Bajas)
                </h2>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Registra nuevos integrantes del equipo con acceso al Panel de Colaborador o da de baja al personal que ya no labora en Fiesta Loca.
                </p>
              </div>
              <span className="status-pill status-Pagado">
                <span className="dot"></span> {colaboradores.length} colaboradores activos
              </span>
            </div>

            <div className="grid-2" style={{ alignItems: 'start', marginTop: '1rem' }}>
              {/* Formulario Alta de Nuevo Colaborador */}
              <div style={{ background: '#fbf8f4', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1.1rem' }}>
                <h3 style={{ marginTop: 0, color: 'var(--brand-primary)', fontSize: '1.05rem' }}>
                  ➕ Dar de Alta Nuevo Colaborador
                </h3>
                <form onSubmit={handleCrearColaborador}>
                  <div className="form-group">
                    <label>Nombre Completo *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      placeholder="Ej. Luis Fernando Ramírez"
                      value={formNuevoColaborador.nombre}
                      onChange={(e) => setFormNuevoColaborador({ ...formNuevoColaborador, nombre: e.target.value })}
                    />
                  </div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label>Correo de Acceso *</label>
                      <input
                        type="email"
                        className="form-control"
                        required
                        placeholder="colaborador@fiestaloca.mx"
                        value={formNuevoColaborador.correo}
                        onChange={(e) => setFormNuevoColaborador({ ...formNuevoColaborador, correo: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label>Contraseña Inicial *</label>
                      <input
                        type="password"
                        minLength={6}
                        className="form-control"
                        required
                        placeholder="Mínimo 6 caracteres"
                        value={formNuevoColaborador.contrasena}
                        onChange={(e) => setFormNuevoColaborador({ ...formNuevoColaborador, contrasena: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label>Puesto / Especialidad *</label>
                      <input
                        type="text"
                        list="puestos-sugeridos"
                        className="form-control"
                        required
                        placeholder="Ej. Capitán de Meseros"
                        value={formNuevoColaborador.puesto}
                        onChange={(e) => setFormNuevoColaborador({ ...formNuevoColaborador, puesto: e.target.value })}
                      />
                      <datalist id="puestos-sugeridos">
                        <option value="Chef Ejecutivo y Banquetes" />
                        <option value="Capitán de Meseros y Servicio" />
                        <option value="Coordinador de Eventos y Protocolo" />
                        <option value="Técnico de Audio e Iluminación" />
                        <option value="Logística, Mobiliario y Montaje" />
                        <option value="Bartender y Coctelería" />
                      </datalist>
                    </div>
                    <div className="form-group">
                      <label>Fecha de Contratación</label>
                      <input
                        type="date"
                        className="form-control"
                        value={formNuevoColaborador.fechaContratacion}
                        onChange={(e) => setFormNuevoColaborador({ ...formNuevoColaborador, fechaContratacion: e.target.value })}
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={guardandoColaborador}>
                    {guardandoColaborador ? 'Registrando...' : '+ Registrar Colaborador'}
                  </button>
                </form>
              </div>

              {/* Lista de Colaboradores Activos con Opción de Dar de Baja */}
              <div>
                <h3 style={{ marginTop: 0, color: 'var(--brand-primary)', fontSize: '1.05rem' }}>
                  Plantilla Activa de Colaboradores
                </h3>
                {colaboradores.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>No hay colaboradores registrados actualmente.</p>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Colaborador</th>
                          <th>Puesto</th>
                          <th>Ingreso</th>
                          <th>Turnos</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {colaboradores.map((c) => (
                          <tr key={c.id_colaborador}>
                            <td>
                              <strong>{c.nombre}</strong>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{c.correo}</div>
                            </td>
                            <td>{c.puesto}</td>
                            <td style={{ fontSize: '0.84rem' }}>
                              {c.fecha_contratacion ? String(c.fecha_contratacion).split('T')[0] : '—'}
                            </td>
                            <td>
                              <span className="status-pill status-Pendiente">
                                {c.total_asignaciones ?? 0}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-danger"
                                style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem', whiteSpace: 'nowrap' }}
                                onClick={() => handleDarDeBajaColaborador(c)}
                              >
                                🗑️ Dar de Baja
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RF-06: ASIGNAR COLABORADORES A EVENTOS */}
          <div className="card">
            <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Asignar Colaborador a Evento (RF-06)</h2>
            <form onSubmit={handleAsignarColaborador}>
              <div className="grid-2">
                <div className="form-group">
                  <label>Evento Reservado</label>
                  <select
                    className="form-control"
                    value={formAsignacion.idEvento}
                    onChange={(e) => setFormAsignacion({ ...formAsignacion, idEvento: e.target.value })}
                  >
                    {eventosActivos.map((ev) => (
                      <option key={ev.id_evento} value={ev.id_evento}>
                        {ev.fecha.split('T')[0]} — {ev.titulo_evento} ({ev.salon_nombre}) | Evento: {ev.horario}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Colaborador</label>
                  <select
                    className="form-control"
                    value={formAsignacion.idColaborador}
                    onChange={(e) => setFormAsignacion({ ...formAsignacion, idColaborador: e.target.value })}
                  >
                    {colaboradores.map((c) => (
                      <option key={c.id_colaborador} value={c.id_colaborador}>
                        {c.nombre} — {c.puesto}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {eventoSeleccionadoForm && (
                <div className="alert alert-info" style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                  🎉 <strong>Horario del Evento seleccionado:</strong> {eventoSeleccionadoForm.horario} ({eventoSeleccionadoForm.salon_nombre}) • Define abajo el <strong>turno laboral</strong> en el que requieres presente al colaborador.
                </div>
              )}

              <div className="grid-3">
                <div className="form-group">
                  <label>Hora Inicio del Turno del Colaborador</label>
                  <input
                    type="time"
                    className="form-control"
                    value={formAsignacion.horaInicio}
                    onChange={(e) => setFormAsignacion({ ...formAsignacion, horaInicio: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Hora Fin del Turno del Colaborador</label>
                  <input
                    type="time"
                    className="form-control"
                    value={formAsignacion.horaFin}
                    onChange={(e) => setFormAsignacion({ ...formAsignacion, horaFin: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Actividad / Responsabilidad</label>
                  <input
                    className="form-control"
                    required
                    value={formAsignacion.actividad}
                    onChange={(e) => setFormAsignacion({ ...formAsignacion, actividad: e.target.value })}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Guardar Asignación</button>
            </form>

            <hr style={{ border: 0, borderTop: '1px solid var(--border-color)', margin: '1.5rem 0 1rem' }} />
            <h3 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>
              Asignaciones de Colaboradores Activas ({asignaciones.length})
            </h3>
            {asignaciones.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No hay colaboradores asignados a eventos actualmente.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Evento</th>
                      <th>Colaborador</th>
                      <th>Turno Asignado</th>
                      <th>Actividad</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asignaciones.map((a) => (
                      <tr key={a.id_asignacion}>
                        <td><strong>{a.fecha.split('T')[0]}</strong></td>
                        <td>{a.titulo_evento} ({a.salon_nombre})</td>
                        <td><strong>{a.colaborador_nombre}</strong><br /><small>{a.puesto}</small></td>
                        <td>{a.hora_inicio.slice(0, 5)} - {a.hora_fin.slice(0, 5)}</td>
                        <td>{a.actividad}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.84rem' }}
                            onClick={() => setTurnoEditarModal({ ...a })}
                          >
                            ✏️ Editar / Eliminar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* MODAL DETALLE COMPLETO DEL EVENTO */}
      {eventoDetalleModal && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: '680px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, color: 'var(--brand-primary)' }}>
                Detalle del Evento #{String(eventoDetalleModal.id_evento).padStart(5, '0')}
              </h2>
              <button className="btn btn-outline" onClick={() => setEventoDetalleModal(null)}>✕ Cerrar</button>
            </div>
            <p style={{ margin: '0.5rem 0', fontWeight: 700, fontSize: '1.05rem' }}>
              {eventoDetalleModal.titulo_evento} ({eventoDetalleModal.tipo_evento})
            </p>
            <div className="grid-2" style={{ background: '#fbf8f4', padding: '0.85rem', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.9rem' }}>
              <div>
                <strong>Cliente:</strong> {eventoDetalleModal.cliente_nombre}<br />
                <strong>Correo:</strong> {eventoDetalleModal.cliente_correo}<br />
                <strong>Salón:</strong> {eventoDetalleModal.salon_nombre}
              </div>
              <div>
                <strong>Fecha:</strong> {eventoDetalleModal.fecha.split('T')[0]}<br />
                <strong>Horario Evento:</strong> {eventoDetalleModal.horario}<br />
                <strong>Invitados / Menú:</strong> {eventoDetalleModal.cantidad_invitados} pax • {eventoDetalleModal.servicio_comida}
              </div>
            </div>

            <h4>Recursos y Mobiliario Solicitados</h4>
            {eventoDetalleModal.recursos && eventoDetalleModal.recursos.length > 0 ? (
              <div className="table-wrap" style={{ marginBottom: '1rem' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Recurso</th>
                      <th>Categoría</th>
                      <th>Cantidad</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventoDetalleModal.recursos.map((r) => (
                      <tr key={r.id_recurso}>
                        <td>{r.nombre}</td>
                        <td>{r.tipo}</td>
                        <td><strong>{r.cantidad}</strong></td>
                        <td>${(Number(r.cantidad) * Number(r.costo_unitario)).toLocaleString('es-MX')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>Sin recursos adicionales registrados.</p>
            )}

            <h4>Personal Asignado al Evento</h4>
            {eventoDetalleModal.colaboradores && eventoDetalleModal.colaboradores.length > 0 ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Colaborador</th>
                      <th>Puesto</th>
                      <th>Turno Asignado</th>
                      <th>Actividad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventoDetalleModal.colaboradores.map((c) => (
                      <tr key={c.id_asignacion}>
                        <td><strong>{c.colaborador_nombre}</strong></td>
                        <td>{c.puesto}</td>
                        <td>{c.hora_inicio.slice(0, 5)} - {c.hora_fin.slice(0, 5)}</td>
                        <td>{c.actividad}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>Aún no hay colaboradores asignados a este evento.</p>
            )}
          </div>
        </div>
      )}

      {/* MODAL EDITAR / ELIMINAR ASIGNACIÓN DE COLABORADOR */}
      {turnoEditarModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Editar Asignación de Colaborador</h2>
            <div className="alert alert-info" style={{ fontSize: '0.88rem' }}>
              <strong>Colaborador:</strong> {turnoEditarModal.colaborador_nombre}<br />
              <strong>Evento:</strong> {turnoEditarModal.titulo_evento} • <strong>Horario Evento:</strong> {turnoEditarModal.evento_horario || '18:00 - 02:00'}
            </div>
            <form onSubmit={handleActualizarTurno}>
              <div className="grid-2">
                <div className="form-group">
                  <label>Hora Inicio Turno Colaborador</label>
                  <input
                    type="time"
                    className="form-control"
                    required
                    value={String(turnoEditarModal.hora_inicio).slice(0, 5)}
                    onChange={(e) => setTurnoEditarModal({ ...turnoEditarModal, hora_inicio: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Hora Fin Turno Colaborador</label>
                  <input
                    type="time"
                    className="form-control"
                    required
                    value={String(turnoEditarModal.hora_fin).slice(0, 5)}
                    onChange={(e) => setTurnoEditarModal({ ...turnoEditarModal, hora_fin: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Actividad</label>
                <input
                  className="form-control"
                  required
                  value={turnoEditarModal.actividad}
                  onChange={(e) => setTurnoEditarModal({ ...turnoEditarModal, actividad: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleEliminarAsignacion(turnoEditarModal.id_asignacion)}
                >
                  🗑️ Eliminar del Evento
                </button>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setTurnoEditarModal(null)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Guardar Cambios
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
