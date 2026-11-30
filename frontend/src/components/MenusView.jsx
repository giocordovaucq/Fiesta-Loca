import React, { useState, useEffect } from 'react';

const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
      <rect width="800" height="450" fill="#4f1116"/>
      <circle cx="400" cy="200" r="95" fill="#7c1d24" stroke="#c9963b" stroke-width="6"/>
      <text x="400" y="208" font-family="sans-serif" font-size="28" font-weight="bold" fill="#fbf8f4" text-anchor="middle">Fiesta Loca</text>
      <text x="400" y="340" font-family="sans-serif" font-size="22" fill="#c9963b" text-anchor="middle">Alta Gastronomía para Eventos</text>
    </svg>`
  );

const MENUS_DATA = [
  {
    id: 'ejecutivo-3',
    nombre: 'Menú Ejecutivo 3 Tiempos',
    precio: 350,
    badge: 'Más Solicitado',
    descripcion:
      'Equilibrio perfecto entre elegancia, sabor y agilidad de servicio en mesa. Ideal para celebraciones formales y eventos empresariales.',
    tiempos: [
      {
        numero: '1er Tiempo',
        categoria: 'Entrada / Crema',
        platilloPrincipal: 'Crema de Elote Rostizado con Croutones de Hierbas',
        opciones: [
          'Crema de Elote Rostizado con aceite de chile pasilla y croutones',
          'Ensalada César Clásica con lascas de parmesano y aderezo de la casa',
          'Crema de Champiñones al Vino Blanco con toque de nuez moscada',
        ],
      },
      {
        numero: '2do Tiempo',
        categoria: 'Plato Fuerte',
        platilloPrincipal: 'Pechuga Rellena en Salsa de Poblano',
        opciones: [
          'Pechuga de Pollo rellena de espinacas y queso crema en salsa cremosa de poblano',
          'Lomo de Cerdo Mechado en salsa de ciruela pasa con puré rústico de papa',
          'Filete de Pescado a las finas hierbas con vegetales baby al vapor',
        ],
      },
      {
        numero: '3er Tiempo',
        categoria: 'Postre',
        platilloPrincipal: 'Pastel Tres Leches Artesanal con Frutos Rojos',
        opciones: [
          'Pastel Tres Leches Artesanal bañado en crema ligera y frutos rojos',
          'Flan Napolitano de la casa con caramelo tostado',
          'Mousse de Chocolate semi-amargo con crocante de almendra',
        ],
      },
    ],
    carruselPlatillos: [
      {
        tiempo: '1er Tiempo • Entrada',
        platillo: 'Crema de Elote Rostizado y Ensalada César',
        detalle: 'Servida caliente al centro con guarnición crocante o ensalada fresca recién aderezada.',
        imagen: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '2do Tiempo • Plato Fuerte',
        platillo: 'Pechuga Rellena en Salsa Poblana o Lomo Mechado',
        detalle: 'Proteína jugosa acompañada de guarnición caliente y espejo de salsa artesanal.',
        imagen: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '3er Tiempo • Postre',
        platillo: 'Pastel Tres Leches con Frutos Rojos',
        detalle: 'Cierre dulce acompañado de servicio de café americano o té para todos los invitados.',
        imagen: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=900&q=80',
      },
    ],
  },
  {
    id: 'gala-4',
    nombre: 'Menú Gala 4 Tiempos',
    precio: 480,
    badge: 'Alta Cocina',
    descripcion:
      'Experiencia gastronómica de etiqueta diseñada por nuestro Chef Ejecutivo para bodas de noche y galas de aniversario.',
    tiempos: [
      {
        numero: '1er Tiempo',
        categoria: 'Entrada Fría',
        platilloPrincipal: 'Carpaccio de Betabel con Queso de Cabra',
        opciones: [
          'Carpaccio de Betabel rostizado con queso de cabra cenizo y nuez caramelizada',
          'Ensalada de Peras al vino tinto, arúgula fresca y vinagreta balsámica',
        ],
      },
      {
        numero: '2do Tiempo',
        categoria: 'Sopa o Crema',
        platilloPrincipal: 'Bisque de Langostinos al Brandy',
        opciones: [
          'Bisque de Langostinos aromatizado al brandy',
          'Crema de Espárragos blancos con aceite de trufa negra',
        ],
      },
      {
        numero: '3er Tiempo',
        categoria: 'Plato Fuerte de Gala',
        platilloPrincipal: 'Medallón de Filete de Res en Reducción de Vino Tinto',
        opciones: [
          'Medallón de Filete de Res en reducción de vino tinto y romero con espárragos',
          'Salmón Sellado en costra de pistache sobre puré de papa trufado',
        ],
      },
      {
        numero: '4to Tiempo',
        categoria: 'Postre de Autor',
        platilloPrincipal: 'Coulant de Chocolate Belga con Helado de Vainilla',
        opciones: [
          'Coulant de Chocolate Belga tibio con helado artesanal de vainilla',
          'Cheesecake cremoso de maracuyá y mango fresco',
        ],
      },
    ],
    carruselPlatillos: [
      {
        tiempo: '1er Tiempo • Entrada Fría',
        platillo: 'Carpaccio de Betabel y Queso de Cabra',
        detalle: 'Presentación gourmet de apertura con contraste dulce, ácido y cremoso.',
        imagen: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '2do Tiempo • Crema',
        platillo: 'Crema de Espárragos con Aceite de Trufa',
        detalle: 'Textura aterciopelada servida a temperatura exacta antes del plato principal.',
        imagen: 'https://images.unsplash.com/photo-1476718406336-bb5a9690ee2a?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '3er Tiempo • Plato Fuerte',
        platillo: 'Medallón de Filete de Res en Vino Tinto',
        detalle: 'Corte premium sellado al término elegido con guarnición de temporada.',
        imagen: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '4to Tiempo • Postre',
        platillo: 'Coulant de Chocolate Belga',
        detalle: 'Corazón fundido de cacao al 70% acompañado de quenelle de vainilla.',
        imagen: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=900&q=80',
      },
    ],
  },
  {
    id: 'buffet-internacional',
    nombre: 'Buffet Internacional',
    precio: 310,
    badge: 'Variedad Total',
    descripcion:
      'Estaciones asistidas por chefs y capitanes donde cada invitado elige sus combinaciones favoritas sin límite de variedad.',
    tiempos: [
      {
        numero: '1er Tiempo',
        categoria: 'Barra Fría y Ensaladas',
        platilloPrincipal: 'Barra Gourmet de Ensaladas y Ceviche',
        opciones: [
          'Barra de Ensaladas frescas con 8 toppings y 4 aderezos artesanales',
          'Ceviche estilo Pacífico con tostadas horneadas',
          'Tabla de Quesos Queretanos y carnes frías selectas',
        ],
      },
      {
        numero: '2do Tiempo',
        categoria: 'Estación Caliente',
        platilloPrincipal: 'Lasagna Boloñesa, Pollo Teriyaki y Pasta Alfredo',
        opciones: [
          'Lasagna Boloñesa gratinada al horno',
          'Pechuga Teriyaki glaseada con ajonjolí tostado',
          'Fettuccine Alfredo con camarones, arroz salvaje y vegetales salteados',
        ],
      },
      {
        numero: '3er Tiempo',
        categoria: 'Isla de Postres',
        platilloPrincipal: 'Mini Tartaletas, Brownies y Fuente de Chocolate',
        opciones: [
          'Mini tartaletas de frutas de estación',
          'Brownies de chocolate con nuez pecana',
          'Fuente de chocolate con brochetas de fresa y malvavisco',
        ],
      },
    ],
    carruselPlatillos: [
      {
        tiempo: '1er Tiempo • Barra Fría',
        platillo: 'Barra de Ensaladas y Quesos Artesanales',
        detalle: 'Frescura inmediata desde la apertura del salón para recibir a tus invitados.',
        imagen: 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '2do Tiempo • Estación Caliente',
        platillo: 'Pastas Artesanales, Cortes y Guarniciones',
        detalle: 'Tres proteínas principales y dos guarniciones mantenidas a temperatura ideal.',
        imagen: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '3er Tiempo • Isla Dulce',
        platillo: 'Mesa de Repostería Fina y Café',
        detalle: 'Variedad de bocadillos dulces individuales para disfrutar durante el baile.',
        imagen: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=80',
      },
    ],
  },
  {
    id: 'taquiza-queretana',
    nombre: 'Taquiza Gourmet Queretana',
    precio: 240,
    badge: 'Tradición Mexicana',
    descripcion:
      'Sabor auténtico mexicano con cazuelas de barro, tortillas hechas al momento y salsas artesanales para celebraciones relajadas.',
    tiempos: [
      {
        numero: '1er Tiempo',
        categoria: 'Entradas y Botanas',
        platilloPrincipal: 'Guacamole Machacado y Sopesitos Tradicionales',
        opciones: [
          'Guacamole fresco machacado al momento con totopos de maíz nixtamalizado',
          'Sopesitos de frijol negro refrito, crema de rancho y queso fresco',
          'Esquites tradicionales con limón, chile piquín y mayonesa casera',
        ],
      },
      {
        numero: '2do Tiempo',
        categoria: 'Cazuelas de Guisados (6 a elegir)',
        platilloPrincipal: 'Cochinita Pibil, Mole Queretano y Rajas con Elote',
        opciones: [
          'Cochinita Pibil tradicional con cebolla morada encurtida en habanero',
          'Mole Queretano artesanal con pechuga deshebrada y ajonjolí',
          'Rajas poblanas con granos de elote tierno y crema',
          'Chicharrón en salsa verde, Tinga poblana y Bistec a la mexicana',
        ],
      },
      {
        numero: '3er Tiempo',
        categoria: 'Postres Típicos',
        platilloPrincipal: 'Buñuelos con Miel de Piloncillo y Arroz con Leche',
        opciones: [
          'Buñuelos crujientes bañados en miel de piloncillo y canela',
          'Arroz con leche cremoso con pasas y canela en rama',
          'Ate de membrillo con queso panela artesanal',
        ],
      },
    ],
    carruselPlatillos: [
      {
        tiempo: '1er Tiempo • Botana Regional',
        platillo: 'Guacamole Artesanal y Antojitos Queretanos',
        detalle: 'Ideal para abrir apetito en recepciones de jardín o eventos de tarde.',
        imagen: 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '2do Tiempo • Cazuelas Principales',
        platillo: '6 Guisados Tradicionales + Tortillas al Momento',
        detalle: 'Incluye frijoles charros, arroz rojo mexicano y barra de 5 salsas.',
        imagen: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=900&q=80',
      },
      {
        tiempo: '3er Tiempo • Postre Típico',
        platillo: 'Buñuelos de Piloncillo y Arroz con Leche',
        detalle: 'El toque dulce tradicional de Querétaro para cerrar la convivencia.',
        imagen: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=900&q=80',
      },
    ],
  },
];

const RECOMENDACIONES_EVENTO = [
  {
    tipo: 'Boda',
    icono: '💍',
    menuRecomendadoId: 'gala-4',
    menuNombre: 'Menú Gala 4 Tiempos',
    alternativa: 'Menú Ejecutivo 3 Tiempos',
    salonSugerido: 'Salón Diamante (hasta 250 pax)',
    horarioIdeal: 'Nocturno (18:00 - 02:00)',
    razon:
      'El servicio emplatado a 4 tiempos aporta distinción y ritmo solemne entre el brindis, el vals y la apertura de pista, evitando filas en mesas de gala.',
  },
  {
    tipo: 'XV Años',
    icono: '👑',
    menuRecomendadoId: 'ejecutivo-3',
    menuNombre: 'Menú Ejecutivo 3 Tiempos',
    alternativa: 'Buffet Internacional',
    salonSugerido: 'Salón Zafiro (hasta 150 pax)',
    horarioIdeal: 'Nocturno (19:00 - 02:00)',
    razon:
      'Combina una cena formal en 3 tiempos para familia y padrinos con tiempos ágiles para dar paso rápido al baile sorpresa y show de luces.',
  },
  {
    tipo: 'Graduación',
    icono: '🎓',
    menuRecomendadoId: 'ejecutivo-3',
    menuNombre: 'Menú Ejecutivo 3 Tiempos',
    alternativa: 'Buffet Internacional',
    salonSugerido: 'Salón Diamante o Salón Zafiro',
    horarioIdeal: 'Nocturno (18:00 - 02:00)',
    razon:
      'Permite servir simultáneamente a grupos numerosos (150 a 250 invitados) manteniendo temperatura perfecta y un costo equilibrado por boleto.',
  },
  {
    tipo: 'Evento Corporativo',
    icono: '💼',
    menuRecomendadoId: 'buffet-internacional',
    menuNombre: 'Buffet Internacional',
    alternativa: 'Menú Ejecutivo 3 Tiempos',
    salonSugerido: 'Salón Zafiro o Salón Esmeralda',
    horarioIdeal: 'Vespertino (14:00 - 21:00)',
    razon:
      'Ofrece variedad para dietas diversas (ejecutivos, vegetarianos, internacionales) y agiliza los tiempos de comida durante congresos o cenas de fin de año.',
  },
  {
    tipo: 'Bautizo / Aniversario',
    icono: '🌿',
    menuRecomendadoId: 'taquiza-queretana',
    menuNombre: 'Taquiza Gourmet Queretana',
    alternativa: 'Buffet Internacional',
    salonSugerido: 'Salón Esmeralda (Jardín hasta 100 pax)',
    horarioIdeal: 'Vespertino (14:00 - 21:00)',
    razon:
      'Su ambiente cálido y familiar encaja de maravilla con celebraciones de día al aire libre, permitiendo que los invitados convivan con total libertad.',
  },
];

export default function MenusView({ setVista, usuario }) {
  // Carrusel principal destacado (muestra 1 platillo estrella de cada menú)
  const slidesDestacados = MENUS_DATA.map((m) => ({
    menuId: m.id,
    menuNombre: m.nombre,
    precio: m.precio,
    badge: m.badge,
    platillo: m.carruselPlatillos[1]?.platillo || m.carruselPlatillos[0].platillo,
    tiempo: m.carruselPlatillos[1]?.tiempo || m.carruselPlatillos[0].tiempo,
    detalle: m.descripcion,
    imagen: m.carruselPlatillos[1]?.imagen || m.carruselPlatillos[0].imagen,
  }));

  const [slideHeroIdx, setSlideHeroIdx] = useState(0);
  const [menuActivoId, setMenuActivoId] = useState(MENUS_DATA[0].id);
  const [slidePlatilloIdx, setSlidePlatilloIdx] = useState(0);
  const [eventoSeleccionado, setEventoSeleccionado] = useState(RECOMENDACIONES_EVENTO[0].tipo);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideHeroIdx((prev) => (prev + 1) % slidesDestacados.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [slidesDestacados.length]);

  const menuActivo = MENUS_DATA.find((m) => m.id === menuActivoId) || MENUS_DATA[0];
  const platillosMenu = menuActivo.carruselPlatillos;
  const platilloActual = platillosMenu[slidePlatilloIdx % platillosMenu.length];
  const recomendacionActual =
    RECOMENDACIONES_EVENTO.find((r) => r.tipo === eventoSeleccionado) || RECOMENDACIONES_EVENTO[0];

  const seleccionarMenu = (idMenu) => {
    setMenuActivoId(idMenu);
    setSlidePlatilloIdx(0);
  };

  const irAlCatalogoConMenu = (idMenu) => {
    seleccionarMenu(idMenu);
    const el = document.getElementById('catalogo-tiempos-menus');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const heroSlide = slidesDestacados[slideHeroIdx];

  return (
    <div>
      {/* Barra superior de regreso exclusivo a Servicios */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        <button className="btn btn-outline" onClick={() => setVista('servicios')}>
          ← Regresar a Servicios
        </button>
        <span
          style={{
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
            background: '#f5ece3',
            padding: '0.3rem 0.75rem',
            borderRadius: '999px',
            fontWeight: 600,
          }}
        >
          Servicios / Apartado de Menús y Banquetes
        </span>
      </div>

      {/* CARRUSEL PRINCIPAL DE BANQUETES */}
      <section className="menu-hero-carousel">
        <div className="menu-hero-content">
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
            <span className="menu-badge-gold">{heroSlide.badge}</span>
            <span style={{ fontSize: '0.88rem', opacity: 0.9 }}>
              ${heroSlide.precio} MXN por invitado
            </span>
          </div>
          <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.95rem', lineHeight: 1.2 }}>
            {heroSlide.menuNombre}
          </h1>
          <p style={{ margin: '0 0 0.45rem', fontWeight: 700, color: '#fde68a' }}>
            {heroSlide.tiempo}: {heroSlide.platillo}
          </p>
          <p style={{ margin: '0 0 1.25rem', opacity: 0.92, fontSize: '0.98rem' }}>
            {heroSlide.detalle}
          </p>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              className="btn btn-gold"
              onClick={() => irAlCatalogoConMenu(heroSlide.menuId)}
            >
              Ver Tiempos y Platillos
            </button>
            <button
              className="btn btn-outline"
              onClick={() => setVista(usuario ? 'panel' : 'login')}
            >
              {usuario ? 'Reservar en Mi Panel' : 'Agendar Evento'}
            </button>
          </div>

          {/* Controles del carrusel principal */}
          <div className="carousel-controls-row">
            <button
              type="button"
              className="carousel-arrow"
              aria-label="Menú anterior"
              onClick={() =>
                setSlideHeroIdx((prev) => (prev - 1 + slidesDestacados.length) % slidesDestacados.length)
              }
            >
              ‹
            </button>
            <div className="carousel-dots">
              {slidesDestacados.map((s, idx) => (
                <button
                  key={s.menuId}
                  type="button"
                  aria-label={`Ir a ${s.menuNombre}`}
                  className={`carousel-dot ${idx === slideHeroIdx ? 'active' : ''}`}
                  onClick={() => setSlideHeroIdx(idx)}
                />
              ))}
            </div>
            <button
              type="button"
              className="carousel-arrow"
              aria-label="Siguiente menú"
              onClick={() => setSlideHeroIdx((prev) => (prev + 1) % slidesDestacados.length)}
            >
              ›
            </button>
          </div>
        </div>

        <div className="menu-hero-image-wrap">
          <img
            src={heroSlide.imagen}
            alt={heroSlide.platillo}
            onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }}
          />
        </div>
      </section>

      {/* SECCIÓN DE CATÁLOGO INTERACTIVO: CARRUSEL DE PLATILLOS + DESGLOSE POR TIEMPO */}
      <section id="catalogo-tiempos-menus" style={{ marginTop: '2rem' }}>
        <h2 style={{ color: 'var(--brand-primary)', marginBottom: '0.35rem' }}>
          Catálogo de Menús y Platillos por Tiempo
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: 0 }}>
          Selecciona un paquete gastronómico para recorrer el carrusel de platillos y conocer qué se sirve en cada tiempo.
        </p>

        {/* Selector de Menús */}
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
          {MENUS_DATA.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`btn ${menuActivoId === m.id ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => seleccionarMenu(m.id)}
            >
              {m.nombre} (${m.precio}/pax)
            </button>
          ))}
        </div>

        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '0.75rem',
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <div>
              <span className="status-pill status-Pagado" style={{ marginBottom: '0.4rem' }}>
                {menuActivo.badge} • {menuActivo.tiempos.length} Tiempos
              </span>
              <h3 style={{ margin: '0.2rem 0', color: 'var(--brand-primary)', fontSize: '1.45rem' }}>
                {menuActivo.nombre}
              </h3>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>{menuActivo.descripcion}</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--brand-primary)' }}>
                ${menuActivo.precio} MXN
              </div>
              <small style={{ color: 'var(--text-muted)' }}>por invitado (incluye loza y meseros)</small>
            </div>
          </div>

          {/* Carrusel de Platillos del Menú Seleccionado */}
          <div className="dish-carousel-box">
            <div className="dish-carousel-media">
              <img
                src={platilloActual.imagen}
                alt={platilloActual.platillo}
                onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }}
              />
              <button
                type="button"
                className="dish-nav-btn prev"
                aria-label="Platillo anterior"
                onClick={() =>
                  setSlidePlatilloIdx((prev) => (prev - 1 + platillosMenu.length) % platillosMenu.length)
                }
              >
                ‹
              </button>
              <button
                type="button"
                className="dish-nav-btn next"
                aria-label="Platillo siguiente"
                onClick={() => setSlidePlatilloIdx((prev) => (prev + 1) % platillosMenu.length)}
              >
                ›
              </button>
            </div>

            <div className="dish-carousel-info">
              <span className="tiempo-chip">{platilloActual.tiempo}</span>
              <h4 style={{ margin: '0.5rem 0', fontSize: '1.25rem', color: 'var(--brand-dark)' }}>
                {platilloActual.platillo}
              </h4>
              <p style={{ margin: '0 0 1rem', color: 'var(--text-muted)' }}>
                {platilloActual.detalle}
              </p>

              {/* Miniaturas / Pasos del carrusel por tiempo */}
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                {platillosMenu.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`btn ${idx === slidePlatilloIdx ? 'btn-gold' : 'btn-outline'}`}
                    style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}
                    onClick={() => setSlidePlatilloIdx(idx)}
                  >
                    {item.tiempo.split('•')[0].trim()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Desglose completo: ¿Qué se sirve en cada tiempo? */}
          <h4 style={{ color: 'var(--brand-primary)', marginTop: '1.5rem', marginBottom: '0.75rem' }}>
            Secuencia de Servicio — ¿Qué se sirve en cada tiempo?
          </h4>
          <div className="grid-2">
            {menuActivo.tiempos.map((t, idx) => (
              <div
                key={idx}
                className="card"
                style={{ background: '#fbf8f4', borderLeft: '4px solid var(--brand-primary)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <strong style={{ color: 'var(--brand-primary)', fontSize: '1.05rem' }}>{t.numero}</strong>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--brand-gold)' }}>
                    {t.categoria}
                  </span>
                </div>
                <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.15rem', fontSize: '0.92rem' }}>
                  {t.opciones.map((op, i) => (
                    <li key={i} style={{ marginBottom: '0.25rem' }}>{op}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RECOMENDACIONES SEGÚN EL TIPO DE EVENTO */}
      <section style={{ marginTop: '2.25rem' }}>
        <h2 style={{ color: 'var(--brand-primary)', marginBottom: '0.35rem' }}>
          Recomendaciones según el Tipo de Evento
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: 0 }}>
          Elige la celebración que planeas realizar para conocer nuestro menú sugerido, salón ideal y logística de servicio.
        </p>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
          {RECOMENDACIONES_EVENTO.map((rec) => (
            <button
              key={rec.tipo}
              type="button"
              className={`btn ${eventoSeleccionado === rec.tipo ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setEventoSeleccionado(rec.tipo)}
            >
              <span>{rec.icono}</span> {rec.tipo}
            </button>
          ))}
        </div>

        <div className="card" style={{ borderTop: '4px solid var(--brand-gold)' }}>
          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div>
              <span className="status-pill status-Pendiente" style={{ marginBottom: '0.5rem' }}>
                Recomendación del Chef para {recomendacionActual.tipo}
              </span>
              <h3 style={{ margin: '0.35rem 0', color: 'var(--brand-primary)', fontSize: '1.4rem' }}>
                {recomendacionActual.icono} {recomendacionActual.menuNombre}
              </h3>
              <p style={{ margin: '0.5rem 0 1rem' }}>{recomendacionActual.razon}</p>

              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => irAlCatalogoConMenu(recomendacionActual.menuRecomendadoId)}
                >
                  Inspeccionar Platillos de este Menú
                </button>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => setVista(usuario ? 'panel' : 'login')}
                >
                  {usuario ? 'Cotizar en Mi Panel' : 'Iniciar Sesión para Reservar'}
                </button>
              </div>
            </div>

            <div className="card" style={{ background: '#fbf8f4' }}>
              <h4 style={{ marginTop: 0, color: 'var(--brand-dark)' }}>Ficha Sugerida del Evento</h4>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Menú Estrella:</strong> {recomendacionActual.menuNombre}
              </p>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Opción Alternativa:</strong> {recomendacionActual.alternativa}
              </p>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Salón Recomendado:</strong> {recomendacionActual.salonSugerido}
              </p>
              <p style={{ margin: '0.35rem 0 0' }}>
                <strong>Horario Ideal:</strong> {recomendacionActual.horarioIdeal}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
