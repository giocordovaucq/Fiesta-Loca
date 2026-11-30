const express = require('express');
const db = require('../db');

const router = express.Router();

// Catálogo público de salones (Wireframe 2)
router.get('/salones', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM salones ORDER BY id_salon ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener salones.' });
  }
});

// Formulario de soporte público (Wireframe 5: elección de contacto por WhatsApp o Correo)
router.post('/soporte', async (req, res) => {
  const { nombre, correo, telefono, canalPreferido, mensaje } = req.body;

  if (!nombre || !correo || !mensaje) {
    return res.status(400).json({ error: 'Nombre, correo y mensaje son obligatorios.' });
  }

  const canal = canalPreferido === 'WhatsApp' ? 'WhatsApp' : 'Correo';

  try {
    const result = await db.query(
      `INSERT INTO mensajes_soporte (nombre, correo, telefono, canal_preferido, mensaje)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [nombre.trim(), correo.trim(), telefono || null, canal, mensaje.trim()]
    );

    res.status(201).json({
      mensaje: `Solicitud recibida. Un especialista de Fiesta Loca te contactará por ${canal}.`,
      ticket: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al enviar mensaje de soporte.' });
  }
});

module.exports = router;
