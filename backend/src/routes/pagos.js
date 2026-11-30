const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();

// RF-04: Pagar reserva y emitir recibo digital (Diagrama de Secuencia)
// POST /api/pagos { idEvento, tokenPago, metodoPago }
router.post('/', verificarToken, async (req, res) => {
  const { idEvento, tokenPago, metodoPago = 'Stripe PCI-DSS' } = req.body;

  if (!idEvento || !tokenPago) {
    return res.status(400).json({ error: 'idEvento y tokenPago son obligatorios.' });
  }

  try {
    const eventoRes = await db.query(
      `SELECT e.*, s.nombre AS salon_nombre, u.nombre AS cliente_nombre, u.correo AS cliente_correo
       FROM eventos e
       JOIN salones s ON e.id_salon = s.id_salon
       JOIN usuarios u ON e.id_cliente = u.id_usuario
       WHERE e.id_evento = $1`,
      [idEvento]
    );

    if (eventoRes.rows.length === 0) {
      return res.status(404).json({ error: 'Evento no encontrado.' });
    }

    const evento = eventoRes.rows[0];
    if (evento.estado === 'Pagado') {
      return res.status(400).json({ error: 'Este evento ya fue pagado previamente.' });
    }
    if (evento.estado === 'Cancelado') {
      return res.status(400).json({ error: 'No se puede pagar un evento cancelado.' });
    }

    // Simulación de respuesta de Pasarela de Pago (Stripe / PayPal)
    // Si el token contiene "reject" o "0000", simula rechazo por fondos insuficientes (Paso 23 del Diagrama de Secuencia)
    const esRechazado = String(tokenPago).toLowerCase().includes('reject') || String(tokenPago).endsWith('0000');

    if (esRechazado) {
      const motivo = 'Fondos insuficientes o tarjeta declinada por el banco emisor.';
      await db.query(
        `INSERT INTO pagos (id_evento, monto, estado, motivo_rechazo)
         VALUES ($1, $2, 'Rechazado', $3)`,
        [idEvento, evento.monto, motivo]
      );
      return res.status(402).json({
        estado: 'Rechazado',
        motivo,
      });
    }

    // Pago aprobado: Transacción atómica (Paso 19 del Diagrama de Secuencia)
    const recibo = await db.withTransaction(async (client) => {
      const refPasarela = `ch_${metodoPago.toLowerCase().includes('paypal') ? 'paypal' : 'stripe'}_${crypto.randomBytes(6).toString('hex')}`;
      const folioRecibo = `FL-${new Date().getFullYear()}-${String(idEvento).padStart(6, '0')}`;

      const pagoInsert = await client.query(
        `INSERT INTO pagos (id_evento, monto, estado, referencia_pasarela, folio_recibo)
         VALUES ($1, $2, 'Aprobado', $3, $4)
         RETURNING *`,
        [idEvento, evento.monto, refPasarela, folioRecibo]
      );

      await client.query(
        `UPDATE eventos SET estado = 'Pagado', actualizado_en = NOW() WHERE id_evento = $1`,
        [idEvento]
      );

      await client.query(
        `UPDATE ganancias SET monto_ingreso = $1 WHERE id_evento = $2`,
        [evento.monto, idEvento]
      );

      return {
        pago: pagoInsert.rows[0],
        folioRecibo,
        referenciaPasarela: refPasarela,
        eventoTitulo: evento.titulo_evento,
        salon: evento.salon_nombre,
        fechaEvento: evento.fecha,
        cliente: evento.cliente_nombre,
        monto: evento.monto,
        metodoPago,
      };
    });

    res.json({
      mensaje: 'Pago aprobado y recibo digital emitido.',
      estado: 'Pagado',
      folioRecibo: recibo.folioRecibo,
      recibo,
    });
  } catch (err) {
    console.error('Error procesando pago:', err);
    res.status(500).json({ error: 'Error interno al procesar el pago.' });
  }
});

module.exports = router;
