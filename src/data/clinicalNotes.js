const intake = [
  ["Sacudidas de cabeza al despertar, según la propietaria", "Eritema leve del pabellón auricular derecho. Sin secreción visible.", "Se registra el aspecto inicial del oído para compararlo en el control."],
  ["Valoración nutricional inicial", "Condición corporal 5/9. Costillas palpables y cintura visible.", "Se solicita un registro de las porciones de alimento ofrecidas en casa."],
  ["Rascado intermitente en el abdomen, referido por la propietaria", "Piel abdominal íntegra, sin costras ni pérdida de pelo en la zona examinada.", "Se pide anotar la frecuencia del rascado hasta la próxima revisión."],
  ["Mal aliento referido por el propietario", "Depósito leve de cálculo en premolares superiores. Sin sangrado gingival visible.", "Se registra la localización del cálculo para el control odontológico."],
  ["Dificultad para levantarse después del reposo", "Rigidez en los primeros pasos. Mantiene el apoyo de los cuatro miembros.", "Se programa una revisión de la marcha y se solicita un video de los primeros pasos en casa."],
  ["Primera consulta preventiva", "Paciente alerta. Mucosas rosadas y cavidad oral sin lesiones visibles.", "Se solicita el carné de vacunación para cotejar las fechas de aplicación."],
]

const followUp = [
  ["Persistencia de eritema leve en el oído derecho, sin exudado visible.", "Se registra la evolución del oído derecho y se acuerda una nueva revisión con la propietaria."],
  ["Peso sin variación respecto de la consulta anterior. Condición corporal 5/9.", "Se revisa el registro de porciones con el propietario y se mantiene el seguimiento del peso."],
  ["La propietaria refiere menor frecuencia de rascado. Piel abdominal sin lesiones visibles.", "Se deja constancia de la evolución y se acuerda vigilar si reaparece el rascado."],
  ["Cálculo leve en premolares superiores, sin sangrado durante la inspección.", "Se revisan con el propietario los hallazgos dentales y se acuerda seguimiento odontológico."],
  ["Persiste la rigidez al iniciar la marcha. Apoyo conservado durante el recorrido en consultorio.", "Se compara la marcha con el video aportado y se registra el hallazgo para el próximo control."],
  ["Paciente activo durante el examen. Sin cambios clínicos respecto de la primera consulta.", "Se coteja el carné con el registro de vacunas y se informa al propietario de la próxima dosis registrada."],
]

const routine = {
  dachshund: ["Paciente alerta, con marcha coordinada y apoyo simétrico durante la consulta.", "Se registra el peso como referencia para los siguientes controles."],
  beagle: ["Placa dental visible en la cara externa de los premolares. Encías sin sangrado espontáneo.", "Se muestran al propietario las piezas afectadas y se acuerda revisión odontológica."],
  samoyed: ["Condición corporal 5/9. Masa muscular conservada a la palpación.", "Se registra la condición corporal y se solicita traer el detalle de la ración habitual al siguiente control."],
  schnauzer: ["Piel del tronco sin eritema, descamación ni áreas de alopecia en la inspección.", "Se documenta el aspecto del pelaje para compararlo en la próxima revisión."],
  shiba: ["Marcha regular en consultorio. Sin claudicación visible durante los giros.", "Se revisa con el propietario la evolución de la movilidad en casa."],
}

function replacement(visit) {
  if (visit.id === "v1" && visit.pet === "1" && visit.treatment === "Seguimiento de prueba" && visit.diagnosis === "Evaluación de demostración")
    return ["Paciente alerta. Mucosas rosadas y auscultación cardiopulmonar sin alteraciones evidentes.", "Se registra el peso basal y se programa el siguiente control preventivo."]
  if (visit.id === "central-check-" + visit.pet && visit.treatment === "Control de seguimiento programado" && visit.diagnosis === "Condición general estable en la revisión") {
    if (visit.pet === "3") return ["La propietaria refiere apetito y actividad habituales. A la palpación, abdomen blando, sin respuesta de dolor.", "Se revisa el registro de peso y se acuerda repetir el pesaje en el próximo control."]
    if (visit.pet === "2") return ["Paciente alerta. Mucosas rosadas y pelaje uniforme, sin áreas de alopecia visibles.", "Se revisa el carné con el propietario y se confirma la fecha registrada para el próximo refuerzo."]
  }
  if (visit.pet?.startsWith("central-2026-") && visit.id === visit.pet + "-visit" && visit.treatment === "Seguimiento en consulta de control" && visit.diagnosis === "Evaluación de rutina registrada")
    return routine[visit.pet.slice("central-2026-".length)]
  const match = /^demo-patient-([1-6])$/.exec(visit.pet)
  if (!match) return
  const i = Number(match[1]) - 1
  if (visit.id === visit.pet + "-visit-initial" && visit.treatment === "Registro de antecedentes y programación de control" && visit.diagnosis === "Evaluación general de demostración")
    return [intake[i][1], intake[i][2], visit.reason === "Primera evaluación" ? intake[i][0] : visit.reason]
  const originalFindings = ["Irritación leve del oído externo", "Peso estable respecto al último control", "Piel sin lesiones visibles durante la revisión", "Acumulación leve de sarro", "Rigidez leve observada en la consulta", "Evaluación general sin observaciones"]
  if (visit.id === visit.pet + "-visit-followup" && visit.treatment === "Seguimiento registrado en el escenario de demostración" && visit.diagnosis === originalFindings[i]) return followUp[i]
}

export function updateSampleNotes(data, account) {
  if (account.id !== "central-demo" || data.clinicalNotesUpdated) return data
  return { ...data, clinicalNotesUpdated: true, visits: data.visits.map(visit => {
    const note = replacement(visit)
    if (!note) return visit
    const [diagnosis, treatment, reason = visit.reason] = note
    return { ...visit, reason, diagnosis, treatment }
  }) }
}

