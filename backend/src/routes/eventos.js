const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { verificarToken, verificarRol } = require('../middleware/auth');

const router = express.Router();

const PRECIOS_MENU = {
  'Menú Ejecutivo 3 Tiempos': 350,
  'Menú Gala 4 Tiempos': 480,
  'Buffet Internacional': 310,
  'Taquiza Gourmet Queretana': 240,
};

function validarAnticipacion48Horas(fechaEvento) {
  const ahora = new Date();
  const inicioEvento = new Date(`${fechaEvento}T12:00:00`);
  const diffHoras = (inicioEvento.getTime() - ahora.getTime()) / (1000 * 60 * 60);
  return diffHoras >= 48;
}

// RF-02: Consultar disponibilidad de salones y recursos por fecha
router.get('/disponibilidad', async (req, res) => {
  const { fecha, excludeEventoId } = req.query;
  if (!fecha) {
    return res.status(400).json({ error: 'El parámetro ?fecha=YYYY-MM-DD es obligatorio.' });
  }

  const excludeId = excludeEventoId ? Number(excludeEventoId) : 0;

  try {
    const salonesRes = await db.query(
      `SELECT s.*,
              NOT EXISTS (
                SELECT 1 FROM eventos e
                WHERE e.id_salon = s.id_salon
                  AND e.fecha = $1::date
                  AND e.estado <> 'Cancelado'
                  AND e.id_evento <> $2
              ) AS disponible
       FROM salones s
       ORDER BY s.id_salon ASC`,
      [fecha, excludeId]
    );

    const recursosRes = await db.query(
      `SELECT r.id_recurso, r.nombre, r.tipo, r.cantidad_total, r.costo_unitario,
              COALESCE((
                SELECT SUM(er.cantidad)
                FROM evento_recursos er
                JOIN eventos e ON e.id_evento = er.id_evento
                WHERE er.id_recurso = r.id_recurso
                  AND e.estado <> 'Cancelado'
                  AND e.id_evento <> $2
                  AND (r.tipo = 'Insumos' OR e.fecha = $1::date)
              ), 0)::int AS cantidad_reservada
       FROM recursos r
       ORDER BY r.id_recurso ASC`,
      [fecha, excludeId]
    );

    const recursos = recursosRes.rows.map((r) => ({
      ...r,
      cantidad_disponible: Math.max(0, r.cantidad_total - r.cantidad_reservada),
    }));

    res.json({
      fecha,
      salones: salonesRes.rows,
      recursos,
    });
  } catch (err) {
    console.error('Error en disponibilidad:', err);
    res.status(500).json({ error: 'Error al consultar disponibilidad.' });
  }
});

// RF-03: Consultar eventos reservados
router.get('/', verificarToken, async (req, res) => {
  try {
    let query = `
      SELECT e.*, s.nombre AS salon_nombre, s.imagen_url AS salon_imagen,
             u.nombre AS cliente_nombre, u.correo AS cliente_correo,
             (SELECT p.folio_recibo FROM pagos p WHERE p.id_evento = e.id_evento AND p.estado = 'Aprobado' AND p.monto > 0 LIMIT 1) AS folio_recibo,
             g.cargo_cancelacion, g.monto_reembolsado
      FROM eventos e
      JOIN salones s ON e.id_salon = s.id_salon
      JOIN usuarios u ON e.id_cliente = u.id_usuario
      LEFT JOIN ganancias g ON g.id_evento = e.id_evento
    `;
    const params = [];

    if (req.usuario.rol === 'Cliente') {
      query += ' WHERE e.id_cliente = $1';
      params.push(req.usuario.idUsuario);
    } else if (req.usuario.rol === 'Colaborador') {
      query += ` WHERE e.id_evento IN (
        SELECT id_evento FROM asignacion_colaboradores WHERE id_colaborador = $1
      )`;
      params.push(req.usuario.idUsuario);
    }

    query += `
      ORDER BY
        CASE e.estado
          WHEN 'Pagado' THEN 1
          WHEN 'Pendiente de pago' THEN 2
          WHEN 'Cancelado' THEN 3
        END ASC,
        e.fecha ASC
    `;

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al listar eventos:', err);
    res.status(500).json({ error: 'Error al obtener eventos.' });
  }
});

// Detalle completo de un evento
router.get('/:id', verificarToken, async (req, res) => {
  const { id } = req.params;
  try {
    const eventoRes = await db.query(
      `SELECT e.*, s.nombre AS salon_nombre, s.descripcion AS salon_descripcion,
              s.imagen_url AS salon_imagen, s.ventajas AS salon_ventajas, s.capacidad_maxima,
              u.nombre AS cliente_nombre, u.correo AS cliente_correo,
              g.cargo_cancelacion, g.monto_reembolsado
       FROM eventos e
       JOIN salones s ON e.id_salon = s.id_salon
       JOIN usuarios u ON e.id_cliente = u.id_usuario
       LEFT JOIN ganancias g ON g.id_evento = e.id_evento
       WHERE e.id_evento = $1`,
      [id]
    );

    if (eventoRes.rows.length === 0) {
      return res.status(404).json({ error: 'Evento no encontrado.' });
    }

    const evento = eventoRes.rows[0];
    if (req.usuario.rol === 'Cliente' && evento.id_cliente !== req.usuario.idUsuario) {
      return res.status(403).json({ error: 'No tiene permiso para ver este evento.' });
    }

    const recursosRes = await db.query(
      `SELECT er.id_recurso, r.nombre, r.tipo, er.cantidad, r.costo_unitario
       FROM evento_recursos er
       JOIN recursos r ON er.id_recurso = r.id_recurso
       WHERE er.id_evento = $1
       ORDER BY r.id_recurso ASC`,
      [id]
    );

    const colaboradoresRes = await db.query(
      `SELECT ac.*, u.nombre AS colaborador_nombre, col.puesto
       FROM asignacion_colaboradores ac
       JOIN usuarios u ON ac.id_colaborador = u.id_usuario
       JOIN colaboradores col ON ac.id_colaborador = col.id_colaborador
       WHERE ac.id_evento = $1
       ORDER BY ac.hora_inicio ASC`,
      [id]
    );

    const pagosRes = await db.query(
      'SELECT * FROM pagos WHERE id_evento = $1 ORDER BY fecha DESC',
      [id]
    );

    res.json({
      ...evento,
      puedeModificarse: evento.estado !== 'Cancelado' && validarAnticipacion48Horas(evento.fecha.toISOString().split('T')[0]),
      recursos: recursosRes.rows,
      colaboradores: colaboradoresRes.rows,
      pagos: pagosRes.rows,
    });
  } catch (err) {
    console.error('Error detalle evento:', err);
    res.status(500).json({ error: 'Error al consultar detalle del evento.' });
  }
});

// RF-02: Reservar evento
router.post('/', verificarToken, verificarRol('Cliente', 'Dueño'), async (req, res) => {
  const {
    idSalon,
    tituloEvento,
    tipoEvento,
    fecha,
    horario,
    cantidadInvitados,
    servicioComida,
    recursos = [],
  } = req.body;

  if (!idSalon || !fecha || !tipoEvento || !cantidadInvitados) {
    return res.status(400).json({ error: 'Salón, fecha, tipo de evento y cantidad de invitados son obligatorios.' });
  }

  try {
    const eventoCreado = await db.withTransaction(async (client) => {
      const salonRes = await client.query('SELECT * FROM salones WHERE id_salon = $1 FOR UPDATE', [idSalon]);
      if (salonRes.rows.length === 0) {
        const err = new Error('El salón seleccionado no existe.');
        err.status = 404;
        throw err;
      }
      const salon = salonRes.rows[0];

      if (Number(cantidadInvitados) > salon.capacidad_maxima) {
        const err = new Error(`El ${salon.nombre} tiene capacidad máxima de ${salon.capacidad_maxima} invitados.`);
        err.status = 400;
        throw err;
      }

      const choqueSalon = await client.query(
        `SELECT id_evento FROM eventos
         WHERE id_salon = $1 AND fecha = $2::date AND estado <> 'Cancelado'
         FOR UPDATE`,
        [idSalon, fecha]
      );
      if (choqueSalon.rows.length > 0) {
        const err = new Error('Recursos no disponibles para esta fecha: el salón ya está reservado.');
        err.status = 409;
        throw err;
      }

      let costoRecursos = 0;
      for (const item of recursos) {
        if (!item.cantidad || Number(item.cantidad) <= 0) continue;

        const recRes = await client.query('SELECT * FROM recursos WHERE id_recurso = $1 FOR UPDATE', [item.idRecurso]);
        if (recRes.rows.length === 0) {
          const err = new Error(`Recurso ID ${item.idRecurso} no encontrado.`);
          err.status = 404;
          throw err;
        }
        const recurso = recRes.rows[0];

        const usadosRes = await client.query(
          `SELECT COALESCE(SUM(er.cantidad), 0)::int AS usados
           FROM evento_recursos er
           JOIN eventos e ON e.id_evento = er.id_evento
           WHERE er.id_recurso = $1
             AND e.estado <> 'Cancelado'
             AND ($3 = 'Insumos' OR e.fecha = $2::date)`,
          [item.idRecurso, fecha, recurso.tipo]
        );

        const disponibles = recurso.cantidad_total - usadosRes.rows[0].usados;
        if (Number(item.cantidad) > disponibles) {
          const err = new Error(`Recursos no disponibles para esta fecha (${recurso.nombre}: disponibles ${disponibles}).`);
          err.status = 409;
          throw err;
        }

        costoRecursos += Number(recurso.costo_unitario) * Number(item.cantidad);
      }

      const precioPorInvitado = PRECIOS_MENU[servicioComida] || 350;
      const montoTotal = Number(salon.precio_base) + Number(cantidadInvitados) * precioPorInvitado + costoRecursos;
      const costoEstimado = Number((montoTotal * 0.38).toFixed(2));

      const idCliente = req.usuario.idUsuario;

      await client.query(
        `INSERT INTO clientes (id_cliente, telefono, historial_reservas)
         VALUES ($1, '442-000-0000', 1)
         ON CONFLICT (id_cliente) DO UPDATE SET historial_reservas = clientes.historial_reservas + 1`,
        [idCliente]
      );

      const insertEvento = await client.query(
        `INSERT INTO eventos (
          id_cliente, id_salon, titulo_evento, tipo_evento, fecha, horario,
          cantidad_invitados, servicio_comida, direccion, latitud, longitud, monto, estado
        )
        VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12, 'Pendiente de pago')
        RETURNING *`,
        [
          idCliente,
          idSalon,
          tituloEvento || `${tipoEvento} - ${req.usuario.nombre}`,
          tipoEvento,
          fecha,
          horario || '18:00 - 02:00',
          cantidadInvitados,
          servicioComida || 'Menú Ejecutivo 3 Tiempos',
          salon.direccion,
          salon.latitud,
          salon.longitud,
          montoTotal,
        ]
      );

      const evento = insertEvento.rows[0];

      for (const item of recursos) {
        if (!item.cantidad || Number(item.cantidad) <= 0) continue;
        await client.query(
          'INSERT INTO evento_recursos (id_evento, id_recurso, cantidad) VALUES ($1, $2, $3)',
          [evento.id_evento, item.idRecurso, Number(item.cantidad)]
        );
      }

      await client.query(
        `INSERT INTO ganancias (id_evento, fecha, monto_ingreso, monto_costo, cargo_cancelacion, monto_reembolsado)
         VALUES ($1, $2::date, 0.00, $3, 0.00, 0.00)`,
        [evento.id_evento, fecha, costoEstimado]
      );

      return evento;
    });

    res.status(201).json({
      mensaje: 'Reservación creada exitosamente. Pendiente de pago.',
      idEvento: eventoCreado.id_evento,
      estado: eventoCreado.estado,
      evento: eventoCreado,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error al reservar evento.' });
  }
});

// RF-03: Modificar evento completo (todos los requisitos iniciales + Restricción 48h)
router.put('/:id', verificarToken, async (req, res) => {
  const { id } = req.params;
  const {
    idSalon,
    tituloEvento,
    tipoEvento,
    fecha,
    horario,
    cantidadInvitados,
    servicioComida,
    recursos,
  } = req.body;

  try {
    const eventoActualizado = await db.withTransaction(async (client) => {
      const actualRes = await client.query('SELECT * FROM eventos WHERE id_evento = $1 FOR UPDATE', [id]);
      if (actualRes.rows.length === 0) {
        const err = new Error('Evento no encontrado.');
        err.status = 404;
        throw err;
      }

      const evento = actualRes.rows[0];
      if (req.usuario.rol === 'Cliente' && evento.id_cliente !== req.usuario.idUsuario) {
        const err = new Error('No autorizado para modificar este evento.');
        err.status = 403;
        throw err;
      }
      if (evento.estado === 'Cancelado') {
        const err = new Error('No se puede modificar un evento cancelado.');
        err.status = 400;
        throw err;
      }

      const fechaActualStr = evento.fecha.toISOString().split('T')[0];
      if (!validarAnticipacion48Horas(fechaActualStr)) {
        const err = new Error('Restricción 3: Solo se pueden modificar reservas con al menos 48 horas de anticipación a la fecha del evento.');
        err.status = 400;
        throw err;
      }

      const salonFinalId = Number(idSalon || evento.id_salon);
      const nuevaFecha = fecha || fechaActualStr;
      if (!validarAnticipacion48Horas(nuevaFecha)) {
        const err = new Error('La nueva fecha seleccionada debe tener al menos 48 horas de anticipación.');
        err.status = 400;
        throw err;
      }

      const nuevosInvitados = Number(cantidadInvitados || evento.cantidad_invitados);
      const nuevoMenu = servicioComida || evento.servicio_comida;
      const nuevoTipo = tipoEvento || evento.tipo_evento;
      const nuevoHorario = horario || evento.horario;
      const nuevoTitulo = tituloEvento || evento.titulo_evento;

      const salonRes = await client.query('SELECT * FROM salones WHERE id_salon = $1 FOR UPDATE', [salonFinalId]);
      if (salonRes.rows.length === 0) {
        const err = new Error('El salón seleccionado no existe.');
        err.status = 404;
        throw err;
      }
      const salon = salonRes.rows[0];

      if (nuevosInvitados > salon.capacidad_maxima) {
        const err = new Error(`La capacidad máxima de ${salon.nombre} es de ${salon.capacidad_maxima} invitados.`);
        err.status = 400;
        throw err;
      }

      const choqueSalon = await client.query(
        `SELECT id_evento FROM eventos
         WHERE id_salon = $1 AND fecha = $2::date AND estado <> 'Cancelado' AND id_evento <> $3
         FOR UPDATE`,
        [salonFinalId, nuevaFecha, id]
      );
      if (choqueSalon.rows.length > 0) {
        const err = new Error(`El ${salon.nombre} ya está ocupado en la fecha ${nuevaFecha}.`);
        err.status = 409;
        throw err;
      }

      let costoRecursos = 0;
      let listaRecursosFinal = [];

      if (Array.isArray(recursos)) {
        for (const item of recursos) {
          if (!item.cantidad || Number(item.cantidad) <= 0) continue;

          const recRes = await client.query('SELECT * FROM recursos WHERE id_recurso = $1 FOR UPDATE', [item.idRecurso]);
          if (recRes.rows.length === 0) {
            const err = new Error(`Recurso ID ${item.idRecurso} no encontrado.`);
            err.status = 404;
            throw err;
          }
          const recurso = recRes.rows[0];

          const usadosRes = await client.query(
            `SELECT COALESCE(SUM(er.cantidad), 0)::int AS usados
             FROM evento_recursos er
             JOIN eventos e ON e.id_evento = er.id_evento
             WHERE er.id_recurso = $1
               AND e.estado <> 'Cancelado'
               AND e.id_evento <> $3
               AND ($4 = 'Insumos' OR e.fecha = $2::date)`,
            [item.idRecurso, nuevaFecha, id, recurso.tipo]
          );

          const disponibles = recurso.cantidad_total - usadosRes.rows[0].usados;
          if (Number(item.cantidad) > disponibles) {
            const err = new Error(`Disponibilidad insuficiente para ${recurso.nombre} en ${nuevaFecha} (disponibles: ${disponibles}).`);
            err.status = 409;
            throw err;
          }

          costoRecursos += Number(recurso.costo_unitario) * Number(item.cantidad);
          listaRecursosFinal.push({ idRecurso: Number(item.idRecurso), cantidad: Number(item.cantidad) });
        }

        await client.query('DELETE FROM evento_recursos WHERE id_evento = $1', [id]);
        for (const item of listaRecursosFinal) {
          await client.query(
            'INSERT INTO evento_recursos (id_evento, id_recurso, cantidad) VALUES ($1, $2, $3)',
            [id, item.idRecurso, item.cantidad]
          );
        }
      } else {
        const prevRec = await client.query(
          `SELECT er.cantidad, r.costo_unitario
           FROM evento_recursos er JOIN recursos r ON er.id_recurso = r.id_recurso
           WHERE er.id_evento = $1`,
          [id]
        );
        for (const r of prevRec.rows) {
          costoRecursos += Number(r.costo_unitario) * Number(r.cantidad);
        }
      }

      const nuevoMonto = Number(salon.precio_base) + nuevosInvitados * (PRECIOS_MENU[nuevoMenu] || 350) + costoRecursos;
      const nuevoCosto = Number((nuevoMonto * 0.38).toFixed(2));

      const updated = await client.query(
        `UPDATE eventos
         SET id_salon = $1,
             titulo_evento = $2,
             tipo_evento = $3,
             fecha = $4::date,
             horario = $5,
             cantidad_invitados = $6,
             servicio_comida = $7,
             direccion = $8,
             latitud = $9,
             longitud = $10,
             monto = $11,
             actualizado_en = NOW()
         WHERE id_evento = $12
         RETURNING *`,
        [
          salonFinalId,
          nuevoTitulo,
          nuevoTipo,
          nuevaFecha,
          nuevoHorario,
          nuevosInvitados,
          nuevoMenu,
          salon.direccion,
          salon.latitud,
          salon.longitud,
          nuevoMonto,
          id,
        ]
      );

      await client.query(
        `UPDATE asignacion_colaboradores SET fecha = $1::date WHERE id_evento = $2`,
        [nuevaFecha, id]
      );

      await client.query(
        `UPDATE ganancias
         SET fecha = $1::date,
             monto_costo = $2,
             monto_ingreso = CASE WHEN $3 = 'Pagado' THEN $4 ELSE 0.00 END
         WHERE id_evento = $5`,
        [nuevaFecha, nuevoCosto, evento.estado, nuevoMonto, id]
      );

      return updated.rows[0];
    });

    res.json({
      mensaje: 'Evento y todos sus requisitos actualizados correctamente.',
      evento: eventoActualizado,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error al modificar el evento.' });
  }
});

// RF-03: Cancelar reserva (si estaba pagada, retiene 30% y reembolsa 70%, sin marcarse como ganancia)
router.delete('/:id', verificarToken, async (req, res) => {
  const { id } = req.params;

  try {
    const resultadoCancelacion = await db.withTransaction(async (client) => {
      const actualRes = await client.query('SELECT * FROM eventos WHERE id_evento = $1 FOR UPDATE', [id]);
      if (actualRes.rows.length === 0) {
        const err = new Error('Evento no encontrado.');
        err.status = 404;
        throw err;
      }

      const evento = actualRes.rows[0];
      if (req.usuario.rol === 'Cliente' && evento.id_cliente !== req.usuario.idUsuario) {
        const err = new Error('No autorizado para cancelar este evento.');
        err.status = 403;
        throw err;
      }
      if (evento.estado === 'Cancelado') {
        const err = new Error('El evento ya se encuentra cancelado.');
        err.status = 400;
        throw err;
      }

      const fechaStr = evento.fecha.toISOString().split('T')[0];
      if (!validarAnticipacion48Horas(fechaStr)) {
        const err = new Error('Restricción 3: Solo se pueden cancelar reservas con al menos 48 horas de anticipación a la fecha del evento.');
        err.status = 400;
        throw err;
      }

      const estabaPagado = evento.estado === 'Pagado';
      const montoTotal = Number(evento.monto);
      const cargoCancelacion = estabaPagado ? Number((montoTotal * 0.30).toFixed(2)) : 0.00;
      const montoReembolsado = estabaPagado ? Number((montoTotal * 0.70).toFixed(2)) : 0.00;

      await client.query(
        `UPDATE eventos SET estado = 'Cancelado', actualizado_en = NOW() WHERE id_evento = $1`,
        [id]
      );

      await client.query(
        `UPDATE ganancias
         SET monto_ingreso = 0.00,
             monto_costo = 0.00,
             cargo_cancelacion = $1,
             monto_reembolsado = $2
         WHERE id_evento = $3`,
        [cargoCancelacion, montoReembolsado, id]
      );

      if (estabaPagado) {
        const refReembolso = `rfnd_${crypto.randomBytes(6).toString('hex')}`;
        const folioReembolso = `RMB-${new Date().getFullYear()}-${String(id).padStart(6, '0')}`;
        await client.query(
          `INSERT INTO pagos (id_evento, monto, estado, referencia_pasarela, motivo_rechazo, folio_recibo)
           VALUES ($1, $2, 'Aprobado', $3, $4, $5)`,
          [
            id,
            -montoReembolsado,
            refReembolso,
            `Cancelación de evento pagado: se retiene 30% ($${cargoCancelacion.toLocaleString('es-MX')} MXN) y se reembolsa 70% ($${montoReembolsado.toLocaleString('es-MX')} MXN) al cliente.`,
            folioReembolso,
          ]
        );
      }

      return { estabaPagado, cargoCancelacion, montoReembolsado };
    });

    if (resultadoCancelacion.estabaPagado) {
      return res.json({
        mensaje: `Reserva cancelada. Al estar pagada, se cobra únicamente el 30% ($${resultadoCancelacion.cargoCancelacion.toLocaleString('es-MX')} MXN) por cancelación y se reembolsa el 70% ($${resultadoCancelacion.montoReembolsado.toLocaleString('es-MX')} MXN) al cliente. No se contabiliza como ganancia.`,
        ...resultadoCancelacion,
      });
    }

    res.json({
      mensaje: 'Reserva cancelada exitosamente. Los recursos y el salón han sido liberados.',
      ...resultadoCancelacion,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error al cancelar la reserva.' });
  }
});

// RF-08: Sincronizar con calendario (.ics)
router.get('/:id/calendario.ics', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query(
      `SELECT e.*, s.nombre AS salon_nombre
       FROM eventos e
       JOIN salones s ON e.id_salon = s.id_salon
       WHERE e.id_evento = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).send('Evento no encontrado');
    }

    const ev = result.rows[0];
    const fechaCompacta = ev.fecha.toISOString().split('T')[0].replace(/-/g, '');
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Fiesta Loca//Sistema de Administracion de Eventos//ES',
      'BEGIN:VEVENT',
      `UID:evento-${ev.id_evento}@fiestaloca.mx`,
      `DTSTAMP:${fechaCompacta}T120000Z`,
      `DTSTART:${fechaCompacta}T180000`,
      `DTEND:${fechaCompacta}T235900`,
      `SUMMARY:${ev.titulo_evento} (${ev.salon_nombre})`,
      `DESCRIPTION:Tipo: ${ev.tipo_evento} | Invitados: ${ev.cantidad_invitados} | Menu: ${ev.servicio_comida} | Estado: ${ev.estado}`,
      `LOCATION:${ev.direccion}`,
      `GEO:${ev.latitud};${ev.longitud}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="FiestaLoca_Evento_${ev.id_evento}.ics"`);
    res.send(icsContent);
  } catch (err) {
    res.status(500).send('Error al generar archivo de calendario.');
  }
});

module.exports = router;
