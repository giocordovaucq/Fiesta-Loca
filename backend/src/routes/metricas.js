const express = require('express');
const db = require('../db');
const { verificarToken, verificarRol } = require('../middleware/auth');

const router = express.Router();

// RF-07: Consultar métricas de ganancias (excluyendo eventos cancelados como ganancia)
router.get('/ganancias', verificarToken, verificarRol('Dueño'), async (req, res) => {
  try {
    const resumenRes = await db.query(`
      SELECT
        COALESCE(SUM(CASE WHEN e.estado = 'Pagado' THEN g.monto_ingreso ELSE 0 END), 0)::numeric(12,2) AS ingresos_totales,
        COALESCE(SUM(CASE WHEN e.estado <> 'Cancelado' THEN g.monto_costo ELSE 0 END), 0)::numeric(12,2) AS costos_totales,
        COALESCE(SUM(CASE WHEN e.estado <> 'Cancelado' THEN g.ganancia_neta ELSE 0 END), 0)::numeric(12,2) AS ganancia_neta_total,
        COALESCE(SUM(CASE WHEN e.estado = 'Cancelado' THEN g.cargo_cancelacion ELSE 0 END), 0)::numeric(12,2) AS retencion_cancelaciones_30,
        COALESCE(SUM(CASE WHEN e.estado = 'Cancelado' THEN g.monto_reembolsado ELSE 0 END), 0)::numeric(12,2) AS reembolsos_clientes_70
      FROM ganancias g
      JOIN eventos e ON g.id_evento = e.id_evento
    `);

    const porEstadoRes = await db.query(`
      SELECT estado, COUNT(*)::int AS total, COALESCE(SUM(monto), 0)::numeric(12,2) AS monto_acumulado
      FROM eventos
      GROUP BY estado
    `);

    const porSalonRes = await db.query(`
      SELECT s.nombre AS salon,
             COUNT(e.id_evento)::int AS total_eventos,
             COALESCE(SUM(CASE WHEN e.estado = 'Pagado' THEN e.monto ELSE 0 END), 0)::numeric(12,2) AS ingresos_pagados
      FROM salones s
      LEFT JOIN eventos e ON s.id_salon = e.id_salon AND e.estado <> 'Cancelado'
      GROUP BY s.id_salon, s.nombre
      ORDER BY ingresos_pagados DESC
    `);

    const detalleFinancieroRes = await db.query(`
      SELECT g.id_ganancia, g.fecha,
             CASE WHEN e.estado = 'Cancelado' THEN 0.00 ELSE g.monto_ingreso END AS monto_ingreso,
             CASE WHEN e.estado = 'Cancelado' THEN 0.00 ELSE g.monto_costo END AS monto_costo,
             CASE WHEN e.estado = 'Cancelado' THEN 0.00 ELSE g.ganancia_neta END AS ganancia_neta,
             g.cargo_cancelacion,
             g.monto_reembolsado,
             e.id_evento, e.titulo_evento, e.tipo_evento, e.estado, e.monto AS monto_evento_original,
             s.nombre AS salon_nombre
      FROM ganancias g
      JOIN eventos e ON g.id_evento = e.id_evento
      JOIN salones s ON e.id_salon = s.id_salon
      ORDER BY g.fecha ASC
    `);

    res.json({
      resumen: resumenRes.rows[0],
      eventosPorEstado: porEstadoRes.rows,
      rendimientoPorSalon: porSalonRes.rows,
      detalleFinanciero: detalleFinancieroRes.rows,
    });
  } catch (err) {
    console.error('Error métricas ganancias:', err);
    res.status(500).json({ error: 'Error al consultar métricas de ganancias.' });
  }
});

// RF-07: Métricas Mensuales con desglose de eventos e insumos/recursos usados
router.get('/mensuales', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const { mes } = req.query;
  try {
    const serieMensualRes = await db.query(`
      SELECT
        TO_CHAR(e.fecha, 'YYYY-MM') AS mes,
        COUNT(e.id_evento)::int AS total_eventos,
        COUNT(CASE WHEN e.estado = 'Pagado' THEN 1 END)::int AS eventos_pagados,
        COUNT(CASE WHEN e.estado = 'Pendiente de pago' THEN 1 END)::int AS eventos_pendientes,
        COUNT(CASE WHEN e.estado = 'Cancelado' THEN 1 END)::int AS eventos_cancelados,
        COALESCE(SUM(CASE WHEN e.estado = 'Pagado' THEN g.monto_ingreso ELSE 0 END), 0)::numeric(12,2) AS ingresos,
        COALESCE(SUM(CASE WHEN e.estado <> 'Cancelado' THEN g.monto_costo ELSE 0 END), 0)::numeric(12,2) AS costos,
        COALESCE(SUM(CASE WHEN e.estado <> 'Cancelado' THEN g.ganancia_neta ELSE 0 END), 0)::numeric(12,2) AS ganancia_neta,
        COALESCE(SUM(CASE WHEN e.estado = 'Cancelado' THEN g.cargo_cancelacion ELSE 0 END), 0)::numeric(12,2) AS retencion_cancelaciones,
        COALESCE(SUM(e.cantidad_invitados) FILTER (WHERE e.estado <> 'Cancelado'), 0)::int AS total_invitados
      FROM eventos e
      LEFT JOIN ganancias g ON g.id_evento = e.id_evento
      GROUP BY TO_CHAR(e.fecha, 'YYYY-MM')
      ORDER BY mes ASC
    `);

    const filtroMesSql = mes && mes !== 'TODOS' ? `WHERE TO_CHAR(e.fecha, 'YYYY-MM') = $1` : '';
    const params = mes && mes !== 'TODOS' ? [mes] : [];

    const eventosDesgloseRes = await db.query(
      `SELECT e.id_evento, e.fecha, e.titulo_evento, e.tipo_evento, e.horario,
              e.cantidad_invitados, e.servicio_comida, e.estado, e.monto,
              s.nombre AS salon_nombre, u.nombre AS cliente_nombre,
              CASE WHEN e.estado = 'Cancelado' THEN 0.00 ELSE COALESCE(g.monto_ingreso, 0) END AS ingreso_real,
              CASE WHEN e.estado = 'Cancelado' THEN 0.00 ELSE COALESCE(g.monto_costo, 0) END AS costo_real,
              CASE WHEN e.estado = 'Cancelado' THEN 0.00 ELSE COALESCE(g.ganancia_neta, 0) END AS ganancia_neta,
              COALESCE(g.cargo_cancelacion, 0) AS cargo_cancelacion,
              COALESCE(g.monto_reembolsado, 0) AS monto_reembolsado
       FROM eventos e
       JOIN salones s ON e.id_salon = s.id_salon
       JOIN usuarios u ON e.id_cliente = u.id_usuario
       LEFT JOIN ganancias g ON g.id_evento = e.id_evento
       ${filtroMesSql}
       ORDER BY e.fecha ASC`,
      params
    );

    const filtroInsumosSql = mes && mes !== 'TODOS'
      ? `AND TO_CHAR(e.fecha, 'YYYY-MM') = $1`
      : '';

    const insumosUsadosRes = await db.query(
      `SELECT r.id_recurso, r.nombre, r.tipo, r.cantidad_total AS stock_actual, r.costo_unitario,
              COALESCE(SUM(er.cantidad), 0)::int AS cantidad_usada,
              COUNT(DISTINCT e.id_evento)::int AS eventos_donde_se_uso,
              (COALESCE(SUM(er.cantidad), 0) * r.costo_unitario)::numeric(12,2) AS costo_total_usado
       FROM recursos r
       LEFT JOIN evento_recursos er ON r.id_recurso = er.id_recurso
       LEFT JOIN eventos e ON er.id_evento = e.id_evento AND e.estado <> 'Cancelado' ${filtroInsumosSql}
       GROUP BY r.id_recurso, r.nombre, r.tipo, r.cantidad_total, r.costo_unitario
       ORDER BY cantidad_usada DESC, r.id_recurso ASC`,
      params
    );

    res.json({
      serieMensual: serieMensualRes.rows,
      eventosDesglose: eventosDesgloseRes.rows,
      insumosUsados: insumosUsadosRes.rows,
    });
  } catch (err) {
    console.error('Error métricas mensuales:', err);
    res.status(500).json({ error: 'Error al consultar métricas mensuales.' });
  }
});

module.exports = router;
