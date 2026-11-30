-- =============================================================================
-- SISTEMA DE ADMINISTRACIÓN DE EVENTOS "FIESTA LOCA"
-- Base de Datos Relacional (PostgreSQL 16)
-- Alineada con Diagrama de Clases UML y Diagrama Entidad-Relación (DER)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Tipos Enumerados (según Act4_FiestaLoca_Diagramas.md)
DO $$ BEGIN
    CREATE TYPE rol_usuario AS ENUM ('Cliente', 'Colaborador', 'Dueño');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE estado_evento AS ENUM ('Pendiente de pago', 'Pagado', 'Cancelado');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE estado_pago AS ENUM ('Aprobado', 'Rechazado');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE estado_pedido AS ENUM ('Pendiente', 'Aprobado', 'Enviado a proveedor');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- -----------------------------------------------------------------------------
-- 1. USUARIOS (Superclase UML + Tabla USUARIOS del DER)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    correo VARCHAR(150) UNIQUE NOT NULL,
    contrasena_hash VARCHAR(255) NOT NULL,
    fecha_nacimiento DATE,
    rol rol_usuario NOT NULL DEFAULT 'Cliente',
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. CLIENTES (Especialización de Usuario)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clientes (
    id_cliente INTEGER PRIMARY KEY REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    telefono VARCHAR(25) NOT NULL,
    historial_reservas INTEGER NOT NULL DEFAULT 0
);

-- -----------------------------------------------------------------------------
-- 3. COLABORADORES (Especialización de Usuario)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS colaboradores (
    id_colaborador INTEGER PRIMARY KEY REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    puesto VARCHAR(100) NOT NULL,
    fecha_contratacion DATE NOT NULL DEFAULT CURRENT_DATE
);

-- -----------------------------------------------------------------------------
-- 4. SALONES (Espacios de Fiesta Loca en Querétaro)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS salones (
    id_salon SERIAL PRIMARY KEY,
    nombre VARCHAR(100) UNIQUE NOT NULL,
    descripcion TEXT NOT NULL,
    capacidad_maxima INTEGER NOT NULL,
    precio_base NUMERIC(12, 2) NOT NULL,
    direccion VARCHAR(255) NOT NULL,
    latitud DOUBLE PRECISION NOT NULL,
    longitud DOUBLE PRECISION NOT NULL,
    ventajas TEXT[] NOT NULL DEFAULT '{}',
    imagen_url TEXT NOT NULL
);

-- -----------------------------------------------------------------------------
-- 5. PROVEEDORES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS proveedores (
    id_proveedor SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    contacto VARCHAR(150) NOT NULL
);

-- -----------------------------------------------------------------------------
-- 6. RECURSOS / INVENTARIO (Clase Recurso)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recursos (
    id_recurso SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    tipo VARCHAR(80) NOT NULL,
    cantidad_total INTEGER NOT NULL CHECK (cantidad_total >= 0),
    costo_unitario NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    id_proveedor INTEGER REFERENCES proveedores(id_proveedor) ON DELETE SET NULL
);

-- -----------------------------------------------------------------------------
-- 7. EVENTOS (Clase Evento - Agrupador principal de transacciones)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventos (
    id_evento SERIAL PRIMARY KEY,
    id_cliente INTEGER NOT NULL REFERENCES clientes(id_cliente) ON DELETE RESTRICT,
    id_salon INTEGER NOT NULL REFERENCES salones(id_salon) ON DELETE RESTRICT,
    titulo_evento VARCHAR(150) NOT NULL,
    tipo_evento VARCHAR(80) NOT NULL,
    fecha DATE NOT NULL,
    horario VARCHAR(50) NOT NULL,
    cantidad_invitados INTEGER NOT NULL CHECK (cantidad_invitados > 0),
    servicio_comida VARCHAR(120) NOT NULL DEFAULT 'Menú Ejecutivo 3 Tiempos',
    direccion VARCHAR(255) NOT NULL,
    latitud DOUBLE PRECISION NOT NULL,
    longitud DOUBLE PRECISION NOT NULL,
    monto NUMERIC(12, 2) NOT NULL CHECK (monto >= 0),
    estado estado_evento NOT NULL DEFAULT 'Pendiente de pago',
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eventos_fecha_estado ON eventos(fecha, estado);
CREATE INDEX IF NOT EXISTS idx_eventos_cliente ON eventos(id_cliente);

-- -----------------------------------------------------------------------------
-- 8. EVENTO_RECURSOS (Relación N:M Evento <-> Recurso)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evento_recursos (
    id_evento INTEGER NOT NULL REFERENCES eventos(id_evento) ON DELETE CASCADE,
    id_recurso INTEGER NOT NULL REFERENCES recursos(id_recurso) ON DELETE RESTRICT,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    PRIMARY KEY (id_evento, id_recurso)
);

-- -----------------------------------------------------------------------------
-- 9. PAGOS (Clase Pago - Registro atómico financiero)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pagos (
    id_pago SERIAL PRIMARY KEY,
    id_evento INTEGER NOT NULL REFERENCES eventos(id_evento) ON DELETE RESTRICT,
    monto NUMERIC(12, 2) NOT NULL,
    fecha TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    estado estado_pago NOT NULL,
    referencia_pasarela VARCHAR(120),
    motivo_rechazo TEXT,
    folio_recibo VARCHAR(60) UNIQUE
);

-- -----------------------------------------------------------------------------
-- 10. ASIGNACION_COLABORADORES (Clase AsignacionColaborador)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asignacion_colaboradores (
    id_asignacion SERIAL PRIMARY KEY,
    id_evento INTEGER NOT NULL REFERENCES eventos(id_evento) ON DELETE CASCADE,
    id_colaborador INTEGER NOT NULL REFERENCES colaboradores(id_colaborador) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    actividad VARCHAR(150) NOT NULL
);

-- -----------------------------------------------------------------------------
-- 11. PEDIDO_INSUMOS (Clase PedidoInsumo / SOLICITUDES_STOCK)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedido_insumos (
    id_pedido SERIAL PRIMARY KEY,
    id_recurso INTEGER NOT NULL REFERENCES recursos(id_recurso) ON DELETE RESTRICT,
    id_solicitante INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE RESTRICT,
    id_aprobador INTEGER REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
    id_proveedor INTEGER REFERENCES proveedores(id_proveedor) ON DELETE SET NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    fecha_solicitud DATE NOT NULL DEFAULT CURRENT_DATE,
    estado estado_pedido NOT NULL DEFAULT 'Pendiente'
);

-- -----------------------------------------------------------------------------
-- 12. GANANCIAS (DER Físico - Separación financiera para reportes del Dueño)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ganancias (
    id_ganancia SERIAL PRIMARY KEY,
    id_evento INTEGER UNIQUE NOT NULL REFERENCES eventos(id_evento) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    monto_ingreso NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    monto_costo NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    cargo_cancelacion NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    monto_reembolsado NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    ganancia_neta NUMERIC(12, 2) GENERATED ALWAYS AS (monto_ingreso - monto_costo) STORED
);

-- -----------------------------------------------------------------------------
-- 13. MENSAJES_SOPORTE (Wireframe 5 - Contacto por WhatsApp o Correo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mensajes_soporte (
    id_mensaje SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    correo VARCHAR(150) NOT NULL,
    telefono VARCHAR(30),
    canal_preferido VARCHAR(30) NOT NULL CHECK (canal_preferido IN ('WhatsApp', 'Correo')),
    mensaje TEXT NOT NULL,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- DATOS SEMILLA (SEED) PARA PRUEBAS INMEDIATAS
-- Contraseña para todos los usuarios demo: Fiesta2026!
-- =============================================================================

INSERT INTO usuarios (id_usuario, nombre, correo, contrasena_hash, fecha_nacimiento, rol)
VALUES
    (1, 'Don Roberto Mendoza (Dueño)', 'dueno@fiestaloca.mx', crypt('Fiesta2026!', gen_salt('bf', 10)), '1980-05-14', 'Dueño'),
    (2, 'María Fernanda Ríos', 'cliente@fiestaloca.mx', crypt('Fiesta2026!', gen_salt('bf', 10)), '1994-08-22', 'Cliente'),
    (3, 'Carlos Hernández (Chef / Logística)', 'colab@fiestaloca.mx', crypt('Fiesta2026!', gen_salt('bf', 10)), '1992-03-10', 'Colaborador'),
    (4, 'Sofía Navarro (Coordinadora)', 'sofia.colab@fiestaloca.mx', crypt('Fiesta2026!', gen_salt('bf', 10)), '1996-11-02', 'Colaborador')
ON CONFLICT (correo) DO NOTHING;

SELECT setval('usuarios_id_usuario_seq', (SELECT MAX(id_usuario) FROM usuarios));

INSERT INTO clientes (id_cliente, telefono, historial_reservas)
VALUES (2, '442-555-0198', 2)
ON CONFLICT (id_cliente) DO NOTHING;

INSERT INTO colaboradores (id_colaborador, puesto, fecha_contratacion)
VALUES
    (3, 'Chef Ejecutivo y Coordinador de Banquetes', '2021-04-15'),
    (4, 'Capitana de Meseros y Montaje', '2022-09-01')
ON CONFLICT (id_colaborador) DO NOTHING;

INSERT INTO salones (id_salon, nombre, descripcion, capacidad_maxima, precio_base, direccion, latitud, longitud, ventajas, imagen_url)
VALUES
    (
        1,
        'Salón Diamante',
        'Nuestro salón insignia de gala con candelabros de cristal, pista de baile iluminada y jardín privado panorámico en Querétaro.',
        250,
        35000.00,
        'Blvd. Bernardo Quintana 4100, Álamos 3ra Secc, 76160 Santiago de Querétaro, Qro.',
        20.6122,
        -100.3881,
        ARRAY['Capacidad hasta 250 invitados', 'Pista LED interactiva', 'Suite nupcial privada', 'Estacionamiento valet para 120 autos'],
        'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80'
    ),
    (
        2,
        'Salón Zafiro',
        'Espacio moderno y versátil ideal para XV años, graduaciones y eventos corporativos con acústica envolvente y terraza lounge.',
        150,
        24000.00,
        'Av. Paseo de la República 11500, Juriquilla, 76230 Santiago de Querétaro, Qro.',
        20.7036,
        -100.4439,
        ARRAY['Capacidad hasta 150 invitados', 'Audio e iluminación robótica', 'Terraza lounge techada', 'Cocina industrial equipada'],
        'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80'
    ),
    (
        3,
        'Salón Esmeralda',
        'Jardín botánico con pabellón de cristal diseñado para celebraciones íntimas, bautizos y recepciones ejecutivas al aire libre.',
        100,
        18000.00,
        'Calz. de los Arcos 210, Loma Dorada, 76060 Santiago de Querétaro, Qro.',
        20.5945,
        -100.3712,
        ARRAY['Capacidad hasta 100 invitados', 'Jardín con iluminación cálida', 'Área infantil segura', 'Acceso directo frente a Los Arcos'],
        'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80'
    )
ON CONFLICT (nombre) DO NOTHING;

SELECT setval('salones_id_salon_seq', (SELECT MAX(id_salon) FROM salones));

INSERT INTO proveedores (id_proveedor, nombre, contacto)
VALUES
    (1, 'Banquetes & Cristalería del Bajío S.A.', 'ventas@cristaleriabajio.mx | 442-210-8899'),
    (2, 'AudioPro Querétaro Iluminación', 'contacto@audioproqro.com | 442-390-1122'),
    (3, 'Insumos Gastronómicos El Marqués', 'pedidos@insumoselmarques.mx | 442-480-3344')
ON CONFLICT DO NOTHING;

SELECT setval('proveedores_id_proveedor_seq', (SELECT MAX(id_proveedor) FROM proveedores));

INSERT INTO recursos (id_recurso, nombre, tipo, cantidad_total, costo_unitario, id_proveedor)
VALUES
    (1, 'Mesa Redonda Imperial (10 pax)', 'Mobiliario', 40, 180.00, 1),
    (2, 'Silla Tiffany Dorada', 'Mobiliario', 400, 35.00, 1),
    (3, 'Equipo de Audio Line Array + DJ', 'Audio e Iluminación', 4, 4500.00, 2),
    (4, 'Vajilla Porcelana 3 Tiempos (Set 10 pax)', 'Banquete', 45, 220.00, 1),
    (5, 'Paquete Insumos Bebidas y Coctelería', 'Insumos', 30, 950.00, 3)
ON CONFLICT DO NOTHING;

SELECT setval('recursos_id_recurso_seq', (SELECT MAX(id_recurso) FROM recursos));

-- Eventos de ejemplo (incluye los del Wireframe: Boda María y Juan, XV Años Lucía)
INSERT INTO eventos (id_evento, id_cliente, id_salon, titulo_evento, tipo_evento, fecha, horario, cantidad_invitados, servicio_comida, direccion, latitud, longitud, monto, estado)
VALUES
    (
        1, 2, 1,
        'Boda María y Juan',
        'Boda',
        '2026-12-12',
        '18:00 - 02:00',
        150,
        'Menú Ejecutivo 3 Tiempos',
        'Blvd. Bernardo Quintana 4100, Álamos 3ra Secc, 76160 Santiago de Querétaro, Qro.',
        20.6122, -100.3881,
        87500.00,
        'Pagado'
    ),
    (
        2, 2, 2,
        'XV Años Lucía',
        'XV Años',
        '2027-01-05',
        '19:00 - 02:00',
        100,
        'Menú Gala 4 Tiempos',
        'Av. Paseo de la República 11500, Juriquilla, 76230 Santiago de Querétaro, Qro.',
        20.7036, -100.4439,
        62000.00,
        'Pendiente de pago'
    )
ON CONFLICT DO NOTHING;

SELECT setval('eventos_id_evento_seq', (SELECT MAX(id_evento) FROM eventos));

INSERT INTO evento_recursos (id_evento, id_recurso, cantidad)
VALUES
    (1, 1, 15),
    (1, 2, 150),
    (1, 3, 1),
    (2, 1, 10),
    (2, 2, 100),
    (2, 3, 1)
ON CONFLICT DO NOTHING;

INSERT INTO pagos (id_pago, id_evento, monto, fecha, estado, referencia_pasarela, folio_recibo)
VALUES
    (1, 1, 87500.00, '2026-10-15 14:30:00-06', 'Aprobado', 'ch_stripe_9988776655', 'FL-2026-000001')
ON CONFLICT DO NOTHING;

SELECT setval('pagos_id_pago_seq', (SELECT MAX(id_pago) FROM pagos));

INSERT INTO ganancias (id_evento, fecha, monto_ingreso, monto_costo)
VALUES
    (1, '2026-12-12', 87500.00, 31200.00),
    (2, '2027-01-05', 0.00, 21500.00)
ON CONFLICT (id_evento) DO NOTHING;

INSERT INTO asignacion_colaboradores (id_asignacion, id_evento, id_colaborador, fecha, hora_inicio, hora_fin, actividad)
VALUES
    (1, 1, 3, '2026-12-12', '15:00', '23:30', 'Supervisión de cocina y servicio de banquete 3 tiempos'),
    (2, 1, 4, '2026-12-12', '16:30', '02:00', 'Coordinación de sala, recepción y equipo de meseros'),
    (3, 2, 4, '2027-01-05', '17:00', '02:00', 'Montaje Salón Zafiro y coordinación protocolos XV Años')
ON CONFLICT DO NOTHING;

SELECT setval('asignacion_colaboradores_id_asignacion_seq', (SELECT MAX(id_asignacion) FROM asignacion_colaboradores));

INSERT INTO pedido_insumos (id_pedido, id_recurso, id_solicitante, id_proveedor, cantidad, fecha_solicitud, estado)
VALUES
    (1, 5, 3, 3, 10, CURRENT_DATE, 'Pendiente'),
    (2, 4, 4, 1, 5, CURRENT_DATE - INTERVAL '3 days', 'Pendiente')
ON CONFLICT DO NOTHING;

SELECT setval('pedido_insumos_id_pedido_seq', (SELECT MAX(id_pedido) FROM pedido_insumos));
