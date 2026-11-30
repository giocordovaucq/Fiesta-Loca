import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api';
import ToastAlert from './ToastAlert';

export default function ColaboradorDashboard({ usuario }) {
  const [asignaciones, setAsignaciones] = useState([]);
  const [recursos, setRecursos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [nuevoPedido, setNuevoPedido] = useState({ idRecurso: '', cantidad: 5 });
  const [consumoDirecto, setConsumoDirecto] = useState({ idRecurso: '', cantidad: 1, motivo: '' });
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);

  const cargarDatos = async () => {
    try {
      const [asigData, recData, pedData] = await Promise.all([
        apiRequest('/asignaciones'),
        apiRequest('/recursos'),
        apiRequest('/insumos'),
      ]);
      setAsignaciones(asigData);
      setRecursos(recData.recursos);
      setPedidos(pedData);
      if (recData.recursos.length > 0) {
        setNuevoPedido((prev) => ({
          ...prev,
          idRecurso: prev.idRecurso || recData.recursos[0].id_recurso,
        }));
        setConsumoDirecto((prev) => ({
          ...prev,
          idRecurso: prev.idRecurso || recData.recursos[0].id_recurso,
        }));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    cargarDatos();
    const onFocus = () => cargarDatos();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const handleSolicitarInsumo = async (e) => {
    e.preventDefault();
    setMensaje(null);
    setError(null);
    try {
      const resp = await apiRequest('/insumos', {
        method: 'POST',
        body: JSON.stringify({
          idRecurso: Number(nuevoPedido.idRecurso),
          cantidad: Number(nuevoPedido.cantidad),
        }),
      });
      setMensaje(resp.mensaje);
      await cargarDatos();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRegistrarConsumo = async (e) => {
    e.preventDefault();
    setMensaje(null);
    setError(null);
    try {
      const resp = await apiRequest(`/recursos/${consumoDirecto.idRecurso}/consumo`, {
        method: 'POST',
        body: JSON.stringify({
          cantidad: Number(consumoDirecto.cantidad),
          motivo: consumoDirecto.motivo,
        }),
      });
      setMensaje(resp.mensaje);
      setConsumoDirecto((prev) => ({ ...prev, cantidad: 1, motivo: '' }));
      await cargarDatos();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <ToastAlert
        mensaje={mensaje}
        error={error}
        onClose={() => { setMensaje(null); setError(null); }}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, color: 'var(--brand-primary)' }}>Panel de Colaborador</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem', marginBottom: 0 }}>
            Bienvenido, <strong>{usuario.nombre}</strong> • Consulta de Eventos, Turnos Asignados e Inventario
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={cargarDatos}>
          🔄 Actualizar Datos
        </button>
      </div>

      {/* RF-06: Eventos y Horarios (Solo lectura para el colaborador; solo el Dueño puede asignar o editar turnos) */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Mis Eventos y Turnos Asignados (RF-06)</h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
          Consulta tus fechas, horarios oficiales del evento y el turno laboral asignado por la administración.
        </p>
        {asignaciones.length === 0 ? (
          <p>No tienes asignaciones programadas actualmente.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha y Evento</th>
                  <th>Salón</th>
                  <th>Horario del Evento</th>
                  <th>Mi Turno Asignado</th>
                  <th>Actividad Asignada</th>
                </tr>
              </thead>
              <tbody>
                {asignaciones.map((a) => (
                  <tr key={a.id_asignacion}>
                    <td>
                      <strong>{a.fecha.split('T')[0]}</strong> — {a.titulo_evento}
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {a.tipo_evento}
                      </div>
                    </td>
                    <td>{a.salon_nombre}</td>
                    <td>
                      <span className="status-pill status-Pendiente" title="Horario oficial del evento">
                        🎉 {a.evento_horario || '18:00 - 02:00'}
                      </span>
                    </td>
                    <td>
                      <span className="status-pill status-Pagado" title="Horario asignado por el dueño">
                        🕒 {String(a.hora_inicio).slice(0, 5)} - {String(a.hora_fin).slice(0, 5)}
                      </span>
                    </td>
                    <td>{a.actividad}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RF-05: Inventario en tiempo real y Solicitud / Gasto de Insumos */}
      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Inventario de Recursos e Insumos (RF-05)</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
            Descuenta automáticamente los insumos gastados o reservados en eventos activos.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Recurso</th>
                  <th>Tipo</th>
                  <th>Total</th>
                  <th>Gastados / Uso</th>
                  <th>Disponibles</th>
                </tr>
              </thead>
              <tbody>
                {recursos.map((r) => (
                  <tr key={r.id_recurso}>
                    <td>
                      <strong>{r.nombre}</strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {r.proveedor_nombre || 'Interno'}
                      </div>
                    </td>
                    <td>{r.tipo}</td>
                    <td>{r.cantidad_total}</td>
                    <td style={{ color: 'var(--orange)', fontWeight: 700 }}>{r.cantidad_usada}</td>
                    <td>
                      <span className={`status-pill ${r.cantidad_disponible > 5 ? 'status-Pagado' : r.cantidad_disponible > 0 ? 'status-Pendiente' : 'status-Cancelado'}`}>
                        <span className="dot"></span> {r.cantidad_disponible}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--border-color)', margin: '1.25rem 0' }} />
          <h3 style={{ marginTop: 0, color: 'var(--brand-primary)', fontSize: '1.05rem' }}>
            Registrar Gasto / Consumo Directo de Insumos
          </h3>
          <form onSubmit={handleRegistrarConsumo}>
            <div className="grid-2">
              <div className="form-group">
                <label>Recurso / Insumo Gastado</label>
                <select
                  className="form-control"
                  value={consumoDirecto.idRecurso}
                  onChange={(e) => setConsumoDirecto({ ...consumoDirecto, idRecurso: e.target.value })}
                >
                  {recursos.map((r) => (
                    <option key={r.id_recurso} value={r.id_recurso}>
                      {r.nombre} (Disp: {r.cantidad_disponible})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Cantidad Gastada</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  required
                  value={consumoDirecto.cantidad}
                  onChange={(e) => setConsumoDirecto({ ...consumoDirecto, cantidad: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label>Motivo / Evento (Opcional)</label>
              <input
                className="form-control"
                placeholder="Ej. Consumo en degustación o montaje de salón"
                value={consumoDirecto.motivo}
                onChange={(e) => setConsumoDirecto({ ...consumoDirecto, motivo: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-outline">
              Descontar Insumos Gastados
            </button>
          </form>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Solicitar Reposición de Insumos al Dueño (RF-05)</h2>
          <form onSubmit={handleSolicitarInsumo}>
            <div className="form-group">
              <label>Recurso / Insumo a Reponer</label>
              <select
                className="form-control"
                value={nuevoPedido.idRecurso}
                onChange={(e) => setNuevoPedido({ ...nuevoPedido, idRecurso: e.target.value })}
              >
                {recursos.map((r) => (
                  <option key={r.id_recurso} value={r.id_recurso}>
                    {r.nombre} (Disponibles: {r.cantidad_disponible} / Total: {r.cantidad_total})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Cantidad Solicitada</label>
              <input
                type="number"
                min="1"
                className="form-control"
                required
                value={nuevoPedido.cantidad}
                onChange={(e) => setNuevoPedido({ ...nuevoPedido, cantidad: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary">Enviar Solicitud</button>
          </form>

          <h4 style={{ marginTop: '1.25rem' }}>Historial Reciente de Solicitudes</h4>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Recurso</th>
                  <th>Cant.</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {pedidos.slice(0, 6).map((p) => (
                  <tr key={p.id_pedido}>
                    <td>{p.recurso_nombre}</td>
                    <td>{p.cantidad}</td>
                    <td>
                      <span className={`status-pill ${p.estado === 'Aprobado' ? 'status-Pagado' : 'status-Pendiente'}`}>
                        <span className="dot"></span> {p.estado}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
