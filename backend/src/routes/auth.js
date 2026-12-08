const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { verificarToken, verificarRol, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

const MAX_INTENTOS_LOGIN = 4;
const MINUTOS_BLOQUEO = 15;

// RF-01: Registrarse (Crea Usuario + registro especializado en Clientes)
router.post('/registro', async (req, res) => {
  const { nombre, correo, telefono, contrasena, fecha_nacimiento } = req.body;

  if (!nombre || !correo || !contrasena) {
    return res.status(400).json({ error: 'Nombre, correo y contraseña son obligatorio.' });
  }
  if (contrasena.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  try {
    const resultado = await db.withTransaction(async (client) => {
      const existe = await client.query('SELECT id_usuario FROM usuarios WHERE correo = $1', [correo.toLowerCase().trim()]);
      if (existe.rows.length > 0) {
        const err = new Error('El correo electrónico ya está registrado.');
        err.status = 409;
        throw err;
      }

      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(contrasena, salt);

      const userInsert = await client.query(
        `INSERT INTO usuarios (nombre, correo, contrasena_hash, fecha_nacimiento, rol)
         VALUES ($1, $2, $3, $4, 'Cliente')
         RETURNING id_usuario, nombre, correo, rol`,
        [nombre.trim(), correo.toLowerCase().trim(), hash, fecha_nacimiento || null]
      );

      const usuario = userInsert.rows[0];

      await client.query(
        `INSERT INTO clientes (id_cliente, telefono, historial_reservas)
         VALUES ($1, $2, 0)`,
        [usuario.id_usuario, telefono || 'Sin teléfono']
      );

      return usuario;
    });

    const token = jwt.sign(
      {
        idUsuario: resultado.id_usuario,
        nombre: resultado.nombre,
        correo: resultado.correo,
        rol: resultado.rol,
      },
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.status(201).json({
      mensaje: 'Registro exitoso.',
      token,
      usuario: {
        idUsuario: resultado.id_usuario,
        nombre: resultado.nombre,
        correo: resultado.correo,
        rol: resultado.rol,
      },
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error al registrar usuario.' });
  }
});

// RF-01: Iniciar sesión con bloqueo automático tras 4 intentos fallidos
router.post('/login', async (req, res) => {
  const { correo, contrasena } = req.body;

  if (!correo || !contrasena) {
    return res.status(400).json({ error: 'Debe ingresar correo y contraseña.' });
  }

  try {
    const result = await db.query(
      `SELECT id_usuario, nombre, correo, contrasena_hash, rol,
              COALESCE(intentos_fallidos, 0) AS intentos_fallidos,
              bloqueado_hasta
       FROM usuarios
       WHERE correo = $1`,
      [correo.toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const user = result.rows[0];
    const ahora = new Date();

    // Si existía un bloqueo temporal que ya venció, restablecer contador automáticamente
    let intentosPrevios = Number(user.intentos_fallidos || 0);
    if (user.bloqueado_hasta) {
      const finBloqueo = new Date(user.bloqueado_hasta);
      if (finBloqueo > ahora) {
        const minutosRestantes = Math.max(1, Math.ceil((finBloqueo - ahora) / 60000));
        return res.status(423).json({
          error: `Cuenta bloqueada por seguridad tras ${MAX_INTENTOS_LOGIN} intentos fallidos. Intenta nuevamente en ${minutosRestantes} minuto(s) o solicita desbloqueo al administrador.`,
          bloqueado: true,
          bloqueadoHasta: user.bloqueado_hasta,
        });
      } else {
        intentosPrevios = 0;
        await db.query(
          'UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id_usuario = $1',
          [user.id_usuario]
        );
      }
    }

    const valida = await bcrypt.compare(contrasena, user.contrasena_hash);

    if (!valida) {
      const nuevosIntentos = intentosPrevios + 1;

      if (nuevosIntentos >= MAX_INTENTOS_LOGIN) {
        const bloqueoRes = await db.query(
          `UPDATE usuarios
           SET intentos_fallidos = $1,
               bloqueado_hasta = NOW() + ($2 || ' minutes')::interval
           WHERE id_usuario = $3
           RETURNING bloqueado_hasta`,
          [nuevosIntentos, String(MINUTOS_BLOQUEO), user.id_usuario]
        );
        return res.status(423).json({
          error: `Usuario bloqueado por superar ${MAX_INTENTOS_LOGIN} intentos fallidos de contraseña. Podrás reintentar en ${MINUTOS_BLOQUEO} minutos.`,
          bloqueado: true,
          bloqueadoHasta: bloqueoRes.rows[0].bloqueado_hasta,
        });
      }

      await db.query(
        'UPDATE usuarios SET intentos_fallidos = $1 WHERE id_usuario = $2',
        [nuevosIntentos, user.id_usuario]
      );

      const restantes = MAX_INTENTOS_LOGIN - nuevosIntentos;
      return res.status(401).json({
        error: `Contraseña incorrecta. Te ${restantes === 1 ? 'queda 1 intento' : `quedan ${restantes} intentos`} antes de bloquear la cuenta.`,
        intentosRestantes: restantes,
      });
    }

    // Login exitoso: limpiar contador de intentos fallidos y bloqueo
    if (intentosPrevios > 0 || user.bloqueado_hasta) {
      await db.query(
        'UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id_usuario = $1',
        [user.id_usuario]
      );
    }

    const token = jwt.sign(
      {
        idUsuario: user.id_usuario,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol,
      },
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      mensaje: 'Sesión iniciada correctamente.',
      token,
      usuario: {
        idUsuario: user.id_usuario,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol,
      },
    });
  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).json({ error: 'Error interno al iniciar sesión.' });
  }
});

// Desbloquear cuenta de usuario (Exclusivo Dueño)
router.put('/desbloquear/:id', verificarToken, verificarRol('Dueño'), async (req, res) => {
  const idUsuario = Number(req.params.id);
  try {
    const upd = await db.query(
      `UPDATE usuarios
       SET intentos_fallidos = 0,
           bloqueado_hasta = NULL
       WHERE id_usuario = $1
       RETURNING id_usuario, nombre, correo`,
      [idUsuario]
    );
    if (upd.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }
    res.json({
      mensaje: `Cuenta de "${upd.rows[0].nombre}" desbloqueada exitosamente.`,
      usuario: upd.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al desbloquear la cuenta del usuario.' });
  }
});

// RF-01: Cambiar contraseña (requiere sesión autenticada)
router.put('/cambiar-contrasena', verificarToken, async (req, res) => {
  const { contrasenaActual, contrasenaNueva } = req.body;

  if (!contrasenaActual || !contrasenaNueva || contrasenaNueva.length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  try {
    const result = await db.query('SELECT contrasena_hash FROM usuarios WHERE id_usuario = $1', [req.usuario.idUsuario]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    const coincide = await bcrypt.compare(contrasenaActual, result.rows[0].contrasena_hash);
    if (!coincide) {
      return res.status(400).json({ error: 'La contraseña actual es incorrecta.' });
    }

    const salt = await bcrypt.genSalt(10);
    const nuevoHash = await bcrypt.hash(contrasenaNueva, salt);

    await db.query('UPDATE usuarios SET contrasena_hash = $1 WHERE id_usuario = $2', [nuevoHash, req.usuario.idUsuario]);

    res.json({ mensaje: 'Contraseña actualizada exitosamente.' });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar la contraseña.' });
  }
});

// Perfil actual
router.get('/perfil', verificarToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.id_usuario, u.nombre, u.correo, u.rol, u.fecha_nacimiento,
              c.telefono, c.historial_reservas, col.puesto, col.fecha_contratacion
       FROM usuarios u
       LEFT JOIN clientes c ON u.id_usuario = c.id_cliente
       LEFT JOIN colaboradores col ON u.id_usuario = col.id_colaborador
       WHERE u.id_usuario = $1`,
      [req.usuario.idUsuario]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener perfil.' });
  }
});

module.exports = router;
