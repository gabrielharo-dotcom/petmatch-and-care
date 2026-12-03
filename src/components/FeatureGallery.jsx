import React from "react"

const windows = [
  { title: "Agenda de citas", rows: [["09:30","Firulais","Control general"],["11:00","Luna","Vacunación"],["15:00","Benito","Control de peso"]] },
  { title: "Ficha de Benito", rows: [["03 nov","Consulta preventiva","Atención"],["12 nov","Triple felina","Vacuna"],["09 dic","Control de peso","Agenda"]] },
  { title: "Pedidos de la clínica", rows: [["1001","Arnés de paseo","Pagado"],["1002","Correa ajustable","Preparando"],["1003","Comedero de acero","Para retiro"]] },
  { title: "Mensajes", rows: [["Camila","¿Hay cupo para Benito?","09:12"],["Clínica","Sí, a las 15:00.","09:14"],["Camila","¡Nos vemos en consulta!","09:16"]] },
]

export default function FeatureGallery({ slides, position, reset, galleryRef, visible }) {
  const cards = [slides.at(-1), ...slides, slides[0]]
  return <div ref={galleryRef} className="pm-gallery" aria-label="Funciones de PetMatch & Care">
    <div className="pm-gallery-track" style={{ "--position": position, transition: position === 0 ? "none" : undefined }} onTransitionEnd={event => {
      if (event.target === event.currentTarget && position === slides.length) reset()
    }}>
      {cards.map((slide, i) => {
        const n = (i + slides.length - 1) % slides.length
        const preview = windows[n]
        const Icon = slide.icon
        return <article className={"pm-slide pm-slide-" + n} key={i} aria-hidden={i !== position + 1}>
          <div className="pm-slide-copy">
            <span className="pm-module"><Icon size={20}/>{slide.detail}</span>
            <h3>{slide.title}</h3><p>{slide.text}</p>
            <div className="pm-guide"><b>{slide.name}</b><small>{slide.role}</small></div>
            {visible && <div aria-hidden="true" className="mascot-sprite" style={{backgroundPosition: (n / 3 * 100) + "% center"}}/>}
          </div>
          <div className="pm-preview">
            <img loading="lazy" src={slide.image} alt={slide.alt} width="960" height="640"/>
            <div className="pm-window">
              <div className="pm-window-title"><Icon size={18}/><b>{preview.title}</b></div>
              {preview.rows.map(([a,b,c]) => <div className="pm-preview-row" key={a+b}><small>{a}</small><strong>{b}</strong><span>{c}</span></div>)}
            </div>
          </div>
        </article>
      })}
    </div>
  </div>
}
