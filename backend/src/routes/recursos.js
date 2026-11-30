const express = require('express');
const db = require('../db');
const { verificarToken, verificarRol } = require('../middleware/auth');

const router = express.Router();

// RF-05: Consultar inventario de recursos con cálculo en tiempo real de gastados/en uso y disponibles
router.get('/recursos', verificarToken, async (req, res) => {
  try {
    const recursosRes = await db.query(
      `SELECT r.*,
              p.nombre AS proveedor_nombre,
              p.contacto AS proveedor_contacto,
              COALESCE((
                SELECT SUM(er.cantidad)
                FROM evento_recursos er
                JOIN eventos e ON e.id_evento = er.id_evento
                WHERE er.id_recurso = r.id_recurso
                  AND e.estado <> 'Cancelado'
              ), 0)::int AS cantidad_usada
       FROM recursos r
       LEFT JOIN proveedores p ON r.id_proveedor = p.id_proveedor
       ORDER BY r.id_recurso ASC`
    );

    const recursos = recursosRes.rows.map((r) => ({
      ...r,
      cantidad_disponible: Math.max(0, Number(r.cantidad_total) - Number(r.cantidad_usada)),
    }));

    const proveedores = await db.query('SELECT * FROM proveedores ORDER BY id_proveedor ASC');
    res.json({
      recursos,
      proveedores: proveedores.rows,
    });
  } catch (err) {
    console.error('Error al consultar recursos:', err);
    res.status(500).json({ error: 'Error al consultar inventario de recursos.' });
  }
});

// RF-05: Registrar consumo / gasto directo de insumos en inventario (Colaborador / Dueño)
router.post('/recursos/:id/consumo', verificarToken, verificarRol('Colaborador', 'Dueño'), async (req, res) => {
  const { id } = req.params;
  const { cantidad, motivo } = req.body;
  const cantNum = Number(cantidad);

  if (!cantNum || cantNum <= 0) {
    return res.status(400).json({ error: 'La cantidad gastada debe ser mayor a 0.' });
  }

  try {
    const actualizado = await db.withTransaction(async (client) => {
      const recRes = await client.query('SELECT * FROM recursos WHERE id_recurso = $1 FOR UPDATE', [id]);
      if (recRes.rows.length === 0) {
        const err = new Error('Recurso / insumo no encontrado.');
        err.status = 404;
        throw err;
      }

      const rec = recRes.rows[0];
      const usadosRes = await client.query(
        `SELECT COALESCE(SUM(er.cantidad), 0)::int AS usados
         FROM evento_recursos er
         JOIN eventos e ON e.id_evento = er.id_evento
         WHERE er.id_recurso = $1 AND e.estado <> 'Cancelado'`,
        [id]
      );

      const disponibles = Math.max(0, Number(rec.cantidad_total) - Number(usadosRes.rows[0].usados));
      if (cantNum > disponibles) {
        const err = new Error(`No hay suficiente stock disponible para descontar ${cantNum} unidades de "${rec.nombre}" (Disponibles: ${disponibles}).`);
        err.status = 400;
        throw err;
      }

      const upd = await client.query(
        'UPDATE recursos SET cantidad_total = cantidad_total - $1 WHERE id_recurso = $2 RETURNING *',
        [cantNum, id]
      );

      return {
        recurso: upd.rows[0],
        disponiblesRestantes: disponibles - cantNum,
      };
    });

    res.json({
      mensaje: `Gasto registrado: -${cantNum} uds de "${actualizado.recurso.nombre}"${motivo ? ` (${motivo})` : ''}. Disponibles actuales: ${actualizado.disponiblesRestantes}.`,
      recurso: actualizado.recurso,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error al registrar consumo de insumos.' });
  }
});

// RF-05: Listar pedidos de insumos
router.get('/insumos', verificarToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT pi.*, r.nombre AS recurso_nombre, r.tipo AS recurso_tipo, r.costo_unitario,
              u.nombre AS solicitante_nombre,
              ap.nombre AS aprobador_nombre,
              pr.nombre AS proveedor_nombre
       FROM pedido_insumos pi
       JOIN recursos r ON pi.id_recurso = r.id_recurso
       JOIN usuarios u ON pi.id_solicitante = u.id_usuario
       LEFT JOIN usuarios ap ON pi.id_aprobador = ap.id_usuario
       LEFT JOIN proveedores pr ON pi.id_proveedor = pr.id_proveedor
       ORDER BY
         CASE pi.estado WHEN 'Pendiente' THEN 1 WHEN 'Aprobado' THEN 2 ELSE 3 END ASC,
         pi.id_pedido DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener pedidos de insumos.' });
  }
});

// RF-05: Solicitar insumos (Colaborador / Dueño)
router.post('/insumos', verificarToken, verificarRol('Colaborador', 'Dueño'), async (req, res) => {
  const { idRecurso, cantidad, idProveedor } = req.body;
  if (!idRecurso || !cantidad || Number(cantidad) <= 0) {
    return res.status(400).json({ error: 'Recurso y cantidad mayor a 0 son obligatorios.' });
  }

  try {
    const recRes = await db.query('SELECT id_proveedor FROM recursos WHERE id_recurso = $1', [idRecurso]);
    if (recRes.rows.length === 0) {
      return res.status(404).json({ error: 'Recurso no encontrado.' });
    }

    const provFinal = idProveedor || recRes.rows[0].id_proveedor;
    const insert = await db.query(
      `INSERT INTO pedido_insumos (id_recurso, id_solicitante, id_proveedor, cantidad, estado)
       VALUES ($1, $2, $3, $4, 'Pendiente')
       RETURNING *`,
      [idRecurso, req.usuario.idUsuario, provFinal, cantidad]
    );

    res.status(201).json({
      mensaje: 'Solicitud de insumos registrada correctamente.',
      pedido: insert.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear solicitud de insumos.' });
  }
});

// RF-05: Aprobar pedido de insumos y actualizar stock (Dueño)
router.put('/insumos/:id/aprobar', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const { id } = req.params;

  try {
    const pedidoActualizado = await db.withTransaction(async (client) => {
      const pedRes = await client.query('SELECT * FROM pedido_insumos WHERE id_pedido = $1 FOR UPDATE', [id]);
      if (pedRes.rows.length === 0) {
        const err = new Error('Pedido de insumos no encontrado.');
        err.status = 404;
        throw err;
      }

      const pedido = pedRes.rows[0];
      if (pedido.estado !== 'Pendiente') {
        const err = new Error('Este pedido ya fue aprobado previamente.');
        err.status = 400;
        throw err;
      }

      await client.query(
        'UPDATE recursos SET cantidad_total = cantidad_total + $1 WHERE id_recurso = $2',
        [pedido.cantidad, pedido.id_recurso]
      );

      const upd = await client.query(
        `UPDATE pedido_insumos
         SET estado = 'Aprobado', id_aprobador = $1
         WHERE id_pedido = $2
         RETURNING *`,
        [req.usuario.idUsuario, id]
      );

      return upd.rows[0];
    });

    res.json({
      mensaje: 'Pedido aprobado y stock actualizado exitosamente.',
      pedido: pedidoActualizado,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error al aprobar pedido de insumos.' });
  }
});

module.exports = router;
