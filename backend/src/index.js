const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const db = require('./db');
const authRoutes = require('./routes/auth');
const eventosRoutes = require('./routes/eventos');
const pagosRoutes = require('./routes/pagos');
const recursosRoutes = require('./routes/recursos');
const colaboradoresRoutes = require('./routes/colaboradores');
const metricasRoutes = require('./routes/metricas');
const publicoRoutes = require('./routes/publico');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Asegurar columnas de cancelación (30% retención / 70% reembolso) incluso en volúmenes existentes
async function asegurarEsquemaFinanciero() {
  try {
    await db.query(`
      ALTER TABLE ganancias
        ADD COLUMN IF NOT EXISTS cargo_cancelacion NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
        ADD COLUMN IF NOT EXISTS monto_reembolsado NUMERIC(12, 2) NOT NULL DEFAULT 0.00;
    `);
    await db.query(`
      UPDATE ganancias g
      SET cargo_cancelacion = CASE
            WHEN g.cargo_cancelacion > 0 THEN g.cargo_cancelacion
            WHEN g.monto_ingreso > 0 THEN ROUND(e.monto * 0.30, 2)
            ELSE 0.00
          END,
          monto_reembolsado = CASE
            WHEN g.monto_reembolsado > 0 THEN g.monto_reembolsado
            WHEN g.monto_ingreso > 0 THEN ROUND(e.monto * 0.70, 2)
            ELSE 0.00
          END,
          monto_ingreso = 0.00,
          monto_costo = 0.00
      FROM eventos e
      WHERE g.id_evento = e.id_evento
        AND e.estado = 'Cancelado'
        AND (g.monto_ingreso > 0 OR g.monto_costo > 0);
    `);
  } catch (err) {
    console.warn('Aviso al verificar migración financiera:', err.message);
  }
}

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({
      status: 'OK',
      servicio: 'API REST Fiesta Loca',
      baseDatos: 'PostgreSQL Conectada',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ status: 'ERROR', detalle: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/eventos', eventosRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api', recursosRoutes);
app.use('/api', colaboradoresRoutes);
app.use('/api/metricas', metricasRoutes);
app.use('/api/publico', publicoRoutes);

asegurarEsquemaFinanciero().finally(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor API REST "Fiesta Loca" escuchando en http://0.0.0.0:${PORT}`);
  });
});
