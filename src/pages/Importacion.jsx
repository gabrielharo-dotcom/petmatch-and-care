import React, { useState } from "react"
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
} from "lucide-react"
import { usePanel } from "../context/PanelContext"
import { parseCSV, download } from "../utils"
import { id } from "../data/demo"
export default function Importacion() {
  const { data, commit, notify } = usePanel(),
    [rows, setRows] = useState([]),
    [error, setError] = useState(""),
    [skip, setSkip] = useState(false),
    [fileName, setFileName] = useState("")
  async function read(e) {
    const f = e.target.files?.[0]
    setRows([])
    setError("")
    if (!f) return
    if (f.size > 1024 * 1024) return setError("Usa un CSV de hasta 1 MB.")
    try {
      const parsed = parseCSV(await f.text())
      if (!parsed.length) throw Error("El archivo no contiene pacientes.")
      if (parsed.length > 500) throw Error("Importa hasta 500 filas por lote.")
      const seen = new Set()
      const validated = parsed.map((r) => {
        const v = r.values,
          key = (v.nombre + "|" + v.dni).toLowerCase(),
          problems = []
        if (!v.nombre || !v.propietario)
          problems.push("Falta mascota o propietario")
        if (!/^\d{8}$/.test(v.dni)) problems.push("DNI debe tener 8 dígitos")
        if (!/^\d{9}$/.test(v.telefono))
          problems.push("Teléfono debe tener 9 dígitos")
        if (!Number.isFinite(Number(v.peso)) || Number(v.peso) <= 0)
          problems.push("Peso inválido")
        if (!["Perro", "Gato", "Otro"].includes(v.especie))
          problems.push("Especie no válida")
        if (
          seen.has(key) ||
          data.pets.some((p) => (p.name + "|" + p.dni).toLowerCase() === key)
        )
          problems.push("Posible duplicado")
        seen.add(key)
        return { ...r, problems }
      })
      setRows(validated)
      setFileName(f.name)
    } catch (err) {
      setError(err.message)
    }
  }
  const valid = rows.filter((r) => !r.problems.length),
    invalid = rows.length - valid.length
  async function confirm() {
    if (!valid.length || (invalid && !skip)) return
    const created = valid.map(({ values: v }) => ({
      id: id(),
      name: v.nombre,
      species: v.especie,
      breed: v.raza || "No especificada",
      age: v.edad || "No especificada",
      weight: Number(v.peso),
      owner: v.propietario,
      dni: v.dni,
      phone: v.telefono,
      photo: "",
    }))
    if (
      await commit(
        (d) => ({
          ...d,
          pets: [...d.pets, ...created],
          imports: [
            {
              id: id(),
              file: fileName,
              count: created.length,
              rejected: invalid,
              date: new Date().toISOString(),
            },
            ...d.imports,
          ],
        }),
        `${created.length} pacientes importados`,
      )
    ) {
      setRows([])
      setFileName("")
    }
  }
  return (
    <>
      <section>
        <div className="section-title">
          <div>
            <h2>Un comienzo con tus datos</h2>
            <p>
              Adapta tu Excel a la plantilla CSV y revisa cada fila antes de
              guardar.
            </p>
          </div>
          <button
            onClick={() =>
              download(
                "Plantilla-pacientes.csv",
                "nombre,especie,raza,edad,peso,propietario,dni,telefono\nMilo,Gato,Mestizo,2 años,4.2,Nombre de prueba,00000009,900000009\n",
                "text/csv;charset=utf-8",
              )
            }
          >
            <Download size={17} /> Descargar plantilla
          </button>
        </div>
        <label className="upload-zone">
          <FileSpreadsheet size={38} />
          <strong>Selecciona tu archivo CSV</strong>
          <span>Hasta 500 filas · 1 MB · Datos ficticios</span>
          <input type="file" accept=".csv,text/csv" onChange={read} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {rows.length > 0 && (
          <>
            <div className="import-summary">
              <b>
                <CheckCircle size={19} /> {valid.length} filas válidas
              </b>
              <b>
                <AlertTriangle size={19} /> {invalid} por corregir
              </b>
              <span>{fileName}</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fila</th>
                    <th>Mascota</th>
                    <th>Propietario</th>
                    <th>Validación</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.line}>
                      <td>{r.line}</td>
                      <td>{r.values.nombre || "Vacío"}</td>
                      <td>{r.values.propietario || "Vacío"}</td>
                      <td>
                        {r.problems.length ? (
                          <span className="overdue">
                            {r.problems.join(" · ")}
                          </span>
                        ) : (
                          <span className="text-green">
                            Lista para importar
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {invalid > 0 && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={skip}
                  onChange={(e) => setSkip(e.target.checked)}
                />{" "}
                Importar únicamente las filas válidas y omitir las indicadas con
                error.
              </label>
            )}
            <button
              className="primary"
              disabled={!valid.length || Boolean(invalid && !skip)}
              onClick={confirm}
            >
              Confirmar importación de {valid.length} pacientes
            </button>
          </>
        )}
      </section>
      <section>
        <h2>Lotes de importación</h2>
        {data.imports.length ? (
          data.imports.map((i) => (
            <div className="row" key={i.id}>
              <FileSpreadsheet size={22} />
              <div>
                <b>{i.file}</b>
                <small>
                  {i.count} importados · {i.rejected} omitidos ·{" "}
                  {new Date(i.date).toLocaleString("es-PE")}
                </small>
              </div>
            </div>
          ))
        ) : (
          <p className="empty">Los archivos que confirmes aparecerán aquí.</p>
        )}
      </section>
    </>
  )
}
