import { backendEnabled } from "../data/backend"
import FeatureGallery from "../components/FeatureGallery"
import React, { useEffect, useRef, useState } from "react"

import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  HeartPulse,
  ShoppingBag,
  ShieldCheck,
  Check,
  Menu,
  X,
  MessageCircle,
  PawPrint,
  Plus,
  Minus,
} from "lucide-react"

import Brand from "../components/Brand"

const slides = [
  {
    name: "Benito",

    role: "Tu guía de la agenda",

    title: "Cada cita, en su momento.",

    text: "Una agenda para todo el equipo. Confirma solicitudes y encuentra el siguiente espacio para cuidar.",

    image: "/images/photo-1552053831-71594a27632d.webp",

    alt: "Perro golden retriever",

    icon: CalendarDays,

    detail: "Agenda organizada",

    tag: "Control de Firulais",

    value: "Hoy · 09:30 a. m.",
  },

  {
    name: "Toby",

    role: "Un amigo con buena memoria",

    title: "Su historia siempre cerca.",

    text: "Atenciones, vacunas y próximos controles en una ficha con la procedencia de cada registro.",

    image: "/images/photo-1514888286974-6c03e2ca1dba.webp",

    alt: "Gato descansando",

    icon: HeartPulse,

    detail: "Ficha de salud",

    tag: "Vacunación de Luna",

    value: "Próximo control disponible",
  },

  {
    name: "Mila",

    role: "Tu guía de la tienda",

    title: "Tu clínica. Tu propia tienda.",

    text: "Presenta tus productos con tu identidad. Organiza existencias, pedidos y retiros desde un mismo lugar.",

    image: "/images/photo-1583337130417-3346a1be7dee.webp",

    alt: "Perro con accesorios de paseo",

    icon: ShoppingBag,

    detail: "Tienda de la clínica",

    tag: "Pedido PM-1001",

    value: "Preparando para retiro",
  },

  {
    name: "Nube",

    role: "Para un cuidado conectado",

    title: "Una conversación más cercana.",

    text: "Acompaña al propietario y comparte antecedentes seleccionados con permisos temporales.",

    image: "/images/photo-1573865526739-10659fec78a5.webp",

    alt: "Gato naranja mirando hacia arriba",

    icon: MessageCircle,

    detail: "Comunicación y permisos",

    tag: "Un nuevo mensaje",

    value: "Todo en su contexto",
  },
]

const resourcePhotos = ["beagle", "shiba", "photo-1514888286974-6c03e2ca1dba", "samoyed", "photo-1573865526739-10659fec78a5", "dachshund", "schnauzer", "photo-1552053831-71594a27632d"].map(photo => "/images/" + photo + ".webp")

const tips = [
  [
    "Una agenda que el equipo entiende",

    "Distingue las solicitudes pendientes de las citas confirmadas y conserva el motivo de los cambios.",
  ],

  [
    "Antecedentes con procedencia",

    "Identifica la clínica y el profesional que registró cada atención.",
  ],

  [
    "El inventario acompaña a la venta",

    "Consulta el stock disponible antes de preparar un pedido para retiro.",
  ],

  [
    "Las tareas tienen responsable",

    "Cada actividad tiene un encargado, una fecha y un estado visible.",
  ],

  [
    "Una foto para reconocer a cada paciente",

    "Sube una imagen o utiliza la cámara de un dispositivo compatible al agendar.",
  ],

  [
    "La privacidad también es parte del cuidado",

    "Comparte categorías concretas de antecedentes, por un plazo definido.",
  ],

  [
    "Un comienzo con tus datos",

    "Revisa la plantilla CSV antes de confirmar una importación de pacientes.",
  ],

  [
    "Información que puede acompañar al dueño",

    "Emite una copia de los antecedentes registrados, con su origen y fecha.",
  ],
]

export default function Landing() {
  const [index, setIndex] = useState(0),
    [carouselVisible, setCarouselVisible] = useState(false),
    [menu, setMenu] = useState(false),
    [faq, setFaq] = useState(null),
    [visible, setVisible] = useState(3)

  const sentinel = useRef(null)

  const carousel = useRef(null)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setCarouselVisible(entry.isIntersecting),
    )

    if (carousel.current) observer.observe(carousel.current)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!carouselVisible) return

    const timer = setInterval(
      () => setIndex((n) => n >= slides.length ? 1 : n + 1),

      6500,
    )

    return () => clearInterval(timer)
  }, [carouselVisible])

  useEffect(() => {
    const ob = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting)
          setVisible((n) => Math.min(n + 2, tips.length))
      },

      { rootMargin: "100px" },
    )

    if (sentinel.current) ob.observe(sentinel.current)

    return () => ob.disconnect()
  }, [visible])

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add("arrived")
        observer.unobserve(entry.target)
      }
    })
    const elements = document.querySelectorAll(".landing .section-heading, .landing .feature-stage, .landing .step, .landing .shop-promo, .landing .learning-grid article, .landing .faq, .landing .closing")
    for (const element of elements) {
      if (element.getBoundingClientRect().top >= window.innerHeight && !element.classList.contains("arrived")) {
        element.classList.add("awaiting-scroll")
        observer.observe(element)
      } else if (element.classList.contains("awaiting-scroll")) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [visible])



  return (
    <div className="landing">
      <div className="public-top">
        <Brand />
        <nav
          aria-label="Navegación principal"
          className={menu ? "public-nav open" : "public-nav"}
        >
          {[
            ["La plataforma", "#plataforma"],

            ["Cómo funciona", "#como-funciona"],

            ["Para tu clínica", "#tu-clinica"],
          ].map(([label, target]) => (
            <a
              key={target}
              href={target}
              onClick={(e) => {
                e.preventDefault()

                setMenu(false)

                document

                  .querySelector(target)

                  ?.scrollIntoView({ behavior: "smooth" })
              }}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="public-actions">
          <a className="login-link" href="#/login">
            Iniciar sesión
          </a>
          <a className="button primary" href="#/registro">
            Registrar mi clínica <ArrowUpRight size={17} />
          </a>
          <button
            className="mobile-menu"
            aria-label={menu ? "Cerrar navegación" : "Abrir navegación"}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <main id="main-content" tabIndex={-1} className="landing-main">
        <div className="landing-hero">
          <div className="hero-copy">
            <div className="landing-eyebrow">
              <span /> GESTIÓN VETERINARIA
            </div>
            <h1>
              Más tiempo para ellos.
              <br />
              <span>Todo en su lugar.</span>
            </h1>
            <p>
              La gestión de tu veterinaria, con una mirada más cercana. Citas,
              historias, equipo y tienda, conectados en PetMatch & Care.
            </p>
            <div className="hero-ctas">
              <a className="button primary" href="#/registro">
                Registrar mi clínica <ArrowUpRight size={20} />
              </a>
              <a className="button soft" href="#/login?demo">
                Explorar la demo <ArrowRight size={18} />
              </a>
            </div>
          </div>
          <div className="hero-visual">
            <div className="photo-orbit">
              <img
                width="960"
                height="960"
                fetchPriority="high"
                decoding="async"
                srcSet="/images/benito-small.webp 480w, /images/benito-medium.webp 640w, /images/photo-1573865526739-10659fec78a5.webp 960w"
                sizes="(max-width: 760px) 100vw, 62vw"
                src="/images/photo-1573865526739-10659fec78a5.webp"
                alt="Gato naranja, inspiración de PetMatch & Care"
              />
            </div>
          </div>
        </div>
        <div className="brand-strip">
          <span>EL DÍA A DÍA, CONECTADO</span>
          {[
            [CalendarDays, "Citas"],

            [HeartPulse, "Historiales"],

            [ShoppingBag, "Tu tienda"],

            [ShieldCheck, "Permisos"],
          ].map(([I, t]) => (
            <b key={t}>
              <I size={20} />
              {t}
            </b>
          ))}
        </div>
        <section id="plataforma" className="public-section carousel-section">
          <div className="section-heading">
            <div>
              <span className="landing-eyebrow">CONOCE TU NUEVO ESPACIO</span>
              <h2>
                Tu clínica en acción.
              </h2>
            </div>
            <p>Recorre la agenda, las historias clínicas, los pedidos y las conversaciones con los dueños.</p>
          </div>
          <FeatureGallery slides={slides} position={index} reset={() => setIndex(0)} galleryRef={carousel} visible={carouselVisible}/>
        </section>
        <section id="como-funciona" className="public-section how-section">
          <div className="section-heading">
            <div>
              <span className="landing-eyebrow">UN COMIENZO SENCILLO</span>
              <h2>Tu clínica, a tu manera.</h2>
            </div>
            <p>
              Empieza con los datos de prueba y recorre cada parte de tu
              operación.
            </p>
          </div>
          <div className="steps">
            {[
              [
                "01",

                "Crea el espacio de tu clínica",

                "Registra tu cuenta y configura su nombre, logo y datos de contacto.",
              ],

              [
                "02",

                "Organiza el cuidado",

                "Registra pacientes, agenda atenciones y distribuye tareas entre el equipo.",
              ],

              [
                "03",

                "Mantén todo conectado",

                "Gestiona tu catálogo, conversa con propietarios y comparte antecedentes seleccionados.",
              ],
            ].map(([n, title, t]) => (
              <div className="step" key={n}>
                <span>{n}</span>
                <h3>{title}</h3>
                <p>{t}</p>
              </div>
            ))}
          </div>
        </section>
        <section id="tu-clinica" className="public-section shop-promo">
          <div>
            <span className="landing-eyebrow">TU NOMBRE, TU TIENDA</span>
            <h2>
              Una tienda que sigue
              <br />
              siendo muy tuya.
            </h2>
            <p>
              Tu catálogo y tus pedidos con la identidad de tu veterinaria. El
              propietario compra y retira sus productos en tu establecimiento.
            </p>
            <a className="button primary" href="#/registro">
              Crear mi espacio <ArrowUpRight size={18} />
            </a>
          </div>
          <div className="shop-story">
            <span className="browser-url">
              <span>● ● ●</span> central.petmatch.pe
            </span>
            <img className="storefront-mark" src="/images/central-lima.png" width="76" height="76" alt="" loading="lazy"/>
            <h3>
              Clínica Veterinaria
              <br />
              Central Lima
            </h3>
            <p>Alimentación, accesorios y cuidado.</p>
            <div className="story-tags">
              <span>Catálogo propio</span>
              <span>Retiro en tienda</span>
            </div>
            <small>Dirección ilustrativa del prototipo</small>
          </div>
        </section>
        <section className="public-section learn-section">
          <div className="section-heading">
            <div>
              <span className="landing-eyebrow">SIGUE EXPLORANDO</span>
              <h2>
                Pequeños detalles.
                <br />
                Un mejor día de trabajo.
              </h2>
            </div>
            <p>Descubre más al desplazarte.</p>
          </div>
          <div className="learning-grid">
            {tips.slice(0, visible).map(([title, t], i) => (
              <article key={title}>
                <img src={resourcePhotos[i]} width="96" height="112" loading="lazy" alt=""/>
                <h3>{title}</h3>
                <p>{t}</p>
              </article>
            ))}
          </div>
          {visible < tips.length && (
            <div ref={sentinel} className="load-sentinel">
              <button
                onClick={() => setVisible((n) => Math.min(n + 2, tips.length))}
              >
                Descubrir más <ArrowRight size={17} />
              </button>
            </div>
          )}
        </section>
        <section className="public-section faq-section">
          <div>
            <span className="landing-eyebrow">ANTES DE EMPEZAR</span>
            <h2>
              Conversemos
              <br />
              sobre tu clínica.
            </h2>
          </div>
          <div>
            {[
              [
                "¿Qué puedo probar?",

                "Puedes registrar citas y pacientes, cargar fotos, registrar atenciones y vacunas, asignar tareas, administrar productos y probar pedidos y mensajes. " + (backendEnabled ? " Los cambios se guardan en PostgreSQL." : " Los cambios se conservan en este navegador."),
              ],

              [
                "¿La tienda conserva la imagen de mi veterinaria?",

                "Sí. Configura nombre, color y logotipo. La vista de tienda utiliza ese perfil y un catálogo propio de cada cuenta local. El subdominio mostrado es ilustrativo.",
              ],

              [
                "¿Se realizan cobros reales?",

                "No. Los pedidos utilizan un simulador de pago sandbox. Esta demostración académica no cobra ni envía mensajes o datos a otras clínicas.",
              ],

              [
                "¿Cómo funciona el acceso?",

                backendEnabled ? "Puedes crear una cuenta de prueba o usar la demo. Cada cuenta tiene su propia sesión y espacio de trabajo." : "Puedes crear una cuenta de prueba o usar la demo. El acceso y los datos se conservan en el navegador.",
              ],
            ].map(([q, a], i) => (
              <div className="faq" key={q}>
                <button
                  aria-expanded={faq === i}
                  onClick={() => setFaq(faq === i ? null : i)}
                >
                  {q}
                  {faq === i ? <Minus size={18} /> : <Plus size={18} />}
                </button>
                {faq === i && <p>{a}</p>}
              </div>
            ))}
          </div>
        </section>
        <div className="closing">
          <PawPrint size={36} />
          <h2>
            Su bienestar empieza
            <br />
            con un equipo conectado.
          </h2>
          <a className="button primary" href="#/registro">
            Registrar mi clínica <ArrowUpRight size={19} />
          </a>
          <span>PetMatch & Care · Un espacio para cuidar.</span>
        </div>
      </main>
      <footer className="public-footer">
        <Brand />
        <a href="#/login">
          Acceder al panel web <ArrowUpRight size={15} />
        </a>
      </footer>
    </div>
  )
}
