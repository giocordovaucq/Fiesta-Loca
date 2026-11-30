const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { verificarToken, verificarRol } = require('../middleware/auth');

const router = express.Router();

// Consultar todos los colaboradores registrados (Dueño)
router.get('/colaboradores', verificarToken, verificarRol('Dueño'), async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.id_usuario AS id_colaborador,
              u.nombre,
              u.correo,
              u.fecha_nacimiento,
              c.puesto,
              c.fecha_contratacion,
              COUNT(ac.id_asignacion)::int AS total_asignaciones
       FROM usuarios u
       JOIN colaboradores c ON u.id_usuario = c.id_colaborador
       LEFT JOIN asignacion_colaboradores ac ON ac.id_colaborador = c.id_colaborador
       WHERE u.rol = 'Colaborador'
       GROUP BY u.id_usuario, u.nombre, u.correo, u.fecha_nacimiento, c.puesto, c.fecha_contratacion
       ORDER BY u.nombre ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error al consultar colaboradores:', err);
    res.status(500).json({ error: 'Error al consultar colaboradores.' });
  }
});

// Dar de alta un nuevo colaborador (Dueño)
router.post('/colaboradores', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const { nombre, correo, contrasena, puesto, fechaNacimiento, fechaContratacion } = req.body;

  if (!nombre || !correo || !contrasena || !puesto) {
    return res.status(400).json({ error: 'Nombre, correo, contraseña y puesto son obligatorios.' });
  }
  if (contrasena.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  const correoNorm = correo.toLowerCase().trim();

  try {
    const nuevoColaborador = await db.withTransaction(async (client) => {
      const existe = await client.query('SELECT id_usuario FROM usuarios WHERE correo = $1', [correoNorm]);
      if (existe.rows.length > 0) {
        const err = new Error('El correo electrónico ya está registrado en el sistema.');
        err.status = 409;
        throw err;
      }

      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(contrasena, salt);

      const userInsert = await client.query(
        `INSERT INTO usuarios (nombre, correo, contrasena_hash, fecha_nacimiento, rol)
         VALUES ($1, $2, $3, $4, 'Colaborador')
         RETURNING id_usuario, nombre, correo, fecha_nacimiento, rol`,
        [nombre.trim(), correoNorm, hash, fechaNacimiento || null]
      );

      const usuario = userInsert.rows[0];

      const colabInsert = await client.query(
        `INSERT INTO colaboradores (id_colaborador, puesto, fecha_contratacion)
         VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE))
         RETURNING puesto, fecha_contratacion`,
        [usuario.id_usuario, puesto.trim(), fechaContratacion || null]
      );

      return {
        id_colaborador: usuario.id_usuario,
        nombre: usuario.nombre,
        correo: usuario.correo,
        fecha_nacimiento: usuario.fecha_nacimiento,
        puesto: colabInsert.rows[0].puesto,
        fecha_contratacion: colabInsert.rows[0].fecha_contratacion,
        total_asignaciones: 0,
      };
    });

    res.status(201).json({
      mensaje: `Colaborador "${nuevoColaborador.nombre}" dado de alta exitosamente.`,
      colaborador: nuevoColaborador,
    });
  } catch (err) {
    console.error('Error al registrar colaborador:', err);
    res.status(err.status || 500).json({ error: err.message || 'Error al registrar el nuevo colaborador.' });
  }
});

// Dar de baja a un colaborador del sistema (Dueño)
router.delete('/colaboradores/:id', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const idColaborador = Number(req.params.id);

  if (!idColaborador) {
    return res.status(400).json({ error: 'ID de colaborador inválido.' });
  }
  if (idColaborador === Number(req.usuario.idUsuario)) {
    return res.status(400).json({ error: 'No puedes dar de baja tu propia cuenta de administrador.' });
  }

  try {
    const eliminado = await db.withTransaction(async (client) => {
      const colabRes = await client.query(
        `SELECT u.id_usuario, u.nombre, u.correo, c.puesto
         FROM usuarios u
         JOIN colaboradores c ON u.id_usuario = c.id_colaborador
         WHERE u.id_usuario = $1 AND u.rol = 'Colaborador'
         FOR UPDATE`,
        [idColaborador]
      );

      if (colabRes.rows.length === 0) {
        const err = new Error('El colaborador especificado no existe o ya fue dado de baja.');
        err.status = 404;
        throw err;
      }

      const colab = colabRes.rows[0];

      // Reasignar solicitudes históricas de insumos al Dueño para conservar la trazabilidad del inventario
      await client.query(
        'UPDATE pedido_insumos SET id_solicitante = $1 WHERE id_solicitante = $2',
        [Number(req.usuario.idUsuario), idColaborador]
      );

      // Eliminar usuario (elimina en cascada su registro en colaboradores y sus asignaciones de turnos)
      await client.query('DELETE FROM usuarios WHERE id_usuario = $1', [idColaborador]);

      return colab;
    });

    res.json({
      mensaje: `Colaborador "${eliminado.nombre}" dado de baja exitosamente del sistema.`,
      colaborador: eliminado,
    });
  } catch (err) {
    console.error('Error al dar de baja colaborador:', err);
    res.status(err.status || 500).json({ error: err.message || 'Error al dar de baja al colaborador.' });
  }
});

// RF-06: Consultar eventos y horarios asignados (incluye horario del evento y turno requerido del colaborador)
router.get('/asignaciones', verificarToken, verificarRol('Colaborador', 'Dueño'), async (req, res) => {
  try {
    let query = `
      SELECT ac.*, e.titulo_evento, e.tipo_evento, e.estado AS evento_estado,
             e.horario AS evento_horario, e.cantidad_invitados,
             s.nombre AS salon_nombre, s.direccion AS salon_direccion,
             u.nombre AS colaborador_nombre, c.puesto
      FROM asignacion_colaboradores ac
      JOIN eventos e ON ac.id_evento = e.id_evento
      JOIN salones s ON e.id_salon = s.id_salon
      JOIN usuarios u ON ac.id_colaborador = u.id_usuario
      JOIN colaboradores c ON ac.id_colaborador = c.id_colaborador
    `;
    const params = [];

    if (req.usuario.rol === 'Colaborador') {
      query += ' WHERE ac.id_colaborador = $1';
      params.push(Number(req.usuario.idUsuario));
    }

    query += ' ORDER BY ac.fecha ASC, ac.hora_inicio ASC';

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Error al consultar asignaciones y horarios.' });
  }
});

// RF-06: Asignar colaborador a un evento (Dueño)
router.post('/asignaciones', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const { idEvento, idColaborador, horaInicio, horaFin, actividad } = req.body;

  if (!idEvento || !idColaborador || !horaInicio || !horaFin || !actividad) {
    return res.status(400).json({ error: 'Todos los campos de la asignación son obligatorios.' });
  }

  try {
    const evRes = await db.query('SELECT fecha, estado FROM eventos WHERE id_evento = $1', [idEvento]);
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: 'Evento no encontrado.' });
    }
    if (evRes.rows[0].estado === 'Cancelado') {
      return res.status(400).json({ error: 'No se pueden asignar colaboradores a un evento cancelado.' });
    }

    const fechaEvento = evRes.rows[0].fecha;

    const choque = await db.query(
      `SELECT id_asignacion FROM asignacion_colaboradores
       WHERE id_colaborador = $1 AND fecha = $2`,
      [idColaborador, fechaEvento]
    );
    if (choque.rows.length > 0) {
      return res.status(409).json({ error: 'El colaborador ya tiene una asignación programada para esa fecha.' });
    }

    const insert = await db.query(
      `INSERT INTO asignacion_colaboradores (id_evento, id_colaborador, fecha, hora_inicio, hora_fin, actividad)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [idEvento, idColaborador, fechaEvento, horaInicio, horaFin, actividad]
    );

    res.status(201).json({
      mensaje: 'Colaborador asignado exitosamente al evento.',
      asignacion: insert.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al asignar colaborador.' });
  }
});

// RF-06: Modificar horario del turno del colaborador (Exclusivo Dueño)
router.put('/asignaciones/:id', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const { id } = req.params;
  const { horaInicio, horaFin, actividad } = req.body;

  if (!horaInicio || !horaFin) {
    return res.status(400).json({ error: 'La hora de inicio y hora de fin del turno son obligatorias.' });
  }

  try {
    const actualRes = await db.query('SELECT * FROM asignacion_colaboradores WHERE id_asignacion = $1', [id]);
    if (actualRes.rows.length === 0) {
      return res.status(404).json({ error: 'Asignación no encontrada.' });
    }

    const updated = await db.query(
      `UPDATE asignacion_colaboradores
       SET hora_inicio = $1,
           hora_fin = $2,
           actividad = COALESCE($3, actividad)
       WHERE id_asignacion = $4
       RETURNING *`,
      [horaInicio, horaFin, actividad || null, id]
    );

    res.json({
      mensaje: 'Horario del turno actualizado correctamente.',
      asignacion: updated.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar el horario del turno.' });
  }
});

// RF-06: Eliminar asignación de un colaborador a un evento (Dueño)
router.delete('/asignaciones/:id', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const { id } = req.params;

  try {
    const deleted = await db.query(
      'DELETE FROM asignacion_colaboradores WHERE id_asignacion = $1 RETURNING *',
      [id]
    );
    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'La asignación que intentas eliminar no existe.' });
    }

    res.json({
      mensaje: 'Colaborador eliminado del evento correctamente.',
      asignacion: deleted.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar la asignación del colaborador.' });
  }
});

module.exports = router;
