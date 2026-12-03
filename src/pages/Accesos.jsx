import React from "react"
import { usePanel } from "../context/PanelContext"
import { day, clinic, photos } from "../data/demo"
export default function Accesos() {
  const {
    data,
    setData,
    view,
    collapsed,
    setCollapsed,
    selected,
    setSelected,
    modal,
    setModal,
    search,
    setSearch,
    date,
    setDate,
    status,
    setStatus,
    species,
    setSpecies,
    toast,
    error,
    photo,
    pets,
    pet,
    active,
    commit,
    update,
    open,
    avatar,
    badge,
    astate,
    alerts,
    navigate,
    loadPhoto,
    save,
    input,
    petSelect,
    appointments,
    celebrate,
  } = usePanel()
  return (
    <>
      {view === "Accesos" && (
        <section>
          <div className="section-title">
            <div>
              <h2>Acceso externo a antecedentes</h2>
              <p>Simulación: no se transmite información a ninguna clínica.</p>
            </div>
            <button onClick={() => open("Acceso")}>
              ＋ Solicitud de prueba
            </button>
          </div>
          {data.access.map((a) => (
            <article key={a.id}>
              <div className="section-title">
                <h3>{a.external}</h3>
                {badge(astate(a))}
              </div>
              <p>
                {pet(a.pet)?.name} · {a.reason}
              </p>
              <small>
                Información seleccionada:{" "}
                {a.scope.join(", ") || "Por seleccionar"} · Vigencia:{" "}
                {a.expires || "Sin definir"}
              </small>
              <div className="actions">
                {astate(a) !== "Autorizado" && (
                  <button
                    className="primary"
                    onClick={() => open("Autorizar", a)}
                  >
                    Simular autorización del dueño
                  </button>
                )}
                {astate(a) === "Autorizado" && (
                  <>
                    <button onClick={() => open("Lectura", a)}>
                      Consultar antecedentes permitidos
                    </button>
                    <button
                      className="danger"
                      onClick={() => open("Revocar", a)}
                    >
                      Revocar
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
