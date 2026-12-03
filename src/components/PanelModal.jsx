import VaccineApplication from "./VaccineApplication"
import ClinicalFields from "./ClinicalFields"
import { PatientIdentityFields } from "./PatientIdentity"
import AppointmentFields from "./AppointmentFields"
import CameraCapture from "./CameraCapture"

import React from "react"
import { usePanel } from "../context/PanelContext"
import { day, clinic, photos } from "../data/demo"
export default function PanelModal() {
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
      {modal && (
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modal.type}
            className="modal"
          >
            <div className="section-title">
              <h2>{modal.type === "Cita" ? "Agendar cita" : modal.type}</h2>
              <button aria-label="Cerrar" onClick={() => setModal(null)}>
                ✕
              </button>
            </div>
            {modal.type === "Vacuna" ? <VaccineApplication petId={modal.item?.pet || active?.id}/> : <form onSubmit={save}>
              {modal.type === "Mascota" && (
                <>
                  <CameraCapture />
                  <div className="photo-preview">
                    {photo ? (
                      <img src={photo} alt="Foto seleccionada" />
                    ) : (
                      "Foto"
                    )}
                  </div>
                  <label>
                    Foto de perfil
                    <input type="file" accept="image/*" onChange={loadPhoto} />
                  </label>
                  <label>
                    Tomar foto con dispositivo compatible
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={loadPhoto}
                    />
                  </label>
                  <PatientIdentityFields key={modal.item.id || "new"} initial={modal.item}/>
                </>
              )}
              {["Cita", "Reprogramar"].includes(modal.type) && (
                <>
                  <CameraCapture />
                  {petSelect(modal.item.pet)}
                  <button type="button" onClick={() => open("Mascota")}>
                    Registrar mascota nueva
                  </button>
                  <label>
                    Foto de la mascota (opcional)
                    <input type="file" accept="image/*" onChange={loadPhoto} />
                  </label>
                  <label>
                    Tomar foto en dispositivo compatible
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={loadPhoto}
                    />
                  </label>
                  {photo && (
                    <div className="photo-preview">
                      <img src={photo} alt="Foto para el perfil" />
                    </div>
                  )}
                  <AppointmentFields key={modal.type + (modal.item.id || "")} item={modal.item} data={data} />
                  {input("Motivo", "reason", "text", modal.item.reason)}
                </>
              )}
              {modal.type === "Atención" && (
                <>
                  <ClinicalFields/>
                  {input(
                    "Peso actual (kg)",
                    "weight",
                    "number",
                    active.weight,
                    { min: 0.1, step: 0.1 },
                  )}
                  <label>Responsable del seguimiento<select name="followUpAssignee"><option value="">Por asignar</option>{data.employees.filter(e=>e.status==="Activo").map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
                  {input("Próximo control sugerido", "next", "date", "", {
                    required: false,
                    min: day(),
                  })}
                </>
              )}
              {modal.type === "Acceso" && (
                <>
                  {petSelect()}
                  {input("Clínica solicitante ficticia", "external")}
                  {input("Motivo", "reason")}
                </>
              )}
              {modal.type === "Autorizar" && (
                <>
                  <p>
                    Representas al dueño en esta simulación. Solo se permitirá
                    lectura de las categorías seleccionadas.
                  </p>
                  <label>
                    Actor de la autorización
                    <select name="actor">
                      <option>Dueño (simulado)</option>
                    </select>
                  </label>
                  {["Atenciones", "Vacunas"].map((s) => (
                    <label className="check" key={s}>
                      <input type="checkbox" name="scope" value={s} />
                      {s}
                    </label>
                  ))}
                  {input("Fecha de vencimiento", "expires", "date", day(7), {
                    min: day(),
                  })}
                </>
              )}
              {modal.type === "Lectura" && (
                <>
                  <p>Solo lectura · {modal.item.external}</p>
                  {modal.item.scope.includes("Atenciones") &&
                    data.visits
                      .filter((v) => v.pet === modal.item.pet)
                      .map((v) => (
                        <article key={v.id}>
                          <b>
                            {v.date} · {v.origin}
                          </b>
                          <p>
                            {v.reason} · {v.diagnosis}
                          </p>
                          <p>{v.treatment}</p>
                        </article>
                      ))}
                  {modal.item.scope.includes("Vacunas") &&
                    data.vaccines
                      .filter((v) => v.pet === modal.item.pet)
                      .map((v) => (
                        <article key={v.id}>
                          {v.name} · {v.date} · Próxima dosis: {v.next}
                        </article>
                      ))}
                  <small>
                    Si no hay registros en las categorías autorizadas, esta
                    vista estará vacía.
                  </small>
                </>
              )}
              {["Cancelar", "Revocar"].includes(modal.type) && (
                <>
                  <p>
                    ¿Confirmas que deseas {modal.type.toLowerCase()} este
                    registro?
                  </p>
                  <label>
                    Motivo
                    <input
                      name="changeReason"
                      required
                      placeholder="Motivo del cambio"
                    />
                  </label>
                  <button
                    type="button"
                    className="danger"
                    onClick={(e) => {
                      const reason =
                        e.currentTarget.closest("form").elements.changeReason
                      if (!reason.reportValidity()) return
                      modal.type === "Cancelar"
                        ? update(
                            "appointments",
                            {
                              ...modal.item,
                              status: "Cancelada",
                              cancelReason: reason.value,
                            },
                            "Cita cancelada",
                          )
                        : update(
                            "access",
                            {
                              ...modal.item,
                              status: "Revocado",
                              revokeReason: reason.value,
                            },
                            "Permiso revocado",
                          )
                    }}
                  >
                    Confirmar {modal.type.toLowerCase()}
                  </button>
                </>
              )}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <div className="modal-footer">
                <button type="button" onClick={() => setModal(null)}>
                  Cerrar
                </button>
                {!["Cancelar", "Revocar", "Lectura"].includes(modal.type) && (
                  <button className="primary" type="submit">
                    Guardar {modal.type === "Autorizar" ? "autorización" : ""}
                  </button>
                )}
              </div>
            </form>}
          </div>
        </div>
      )}
    </>
  )
}
