import { mergePatients } from "../src/data/patientIdentity.js"

import { registerVisit } from "./clinical.js"

import { recordHandover } from "../src/data/handover.js"

import { saveAppointment } from "./appointments.js"

import { createOrder } from "./orders.js"

import { changeOrderStatus } from "../src/data/commerce.js"

import { useVacancy } from "../src/data/schedule.js"

import {
  administerVaccine,
  receiveLot,
  saveQuote,
  changeQuote,
  orderLab,
  advanceLab,
} from "../src/data/clinicOperations.js"

import { requireSession } from "./auth.js"

import { changeState } from "./store.js"

import { problem, validateState } from "./validation.js"

import { requireStaff, visibleState } from "./permissions.js"

import { paymentsEnabled, validatePaymentCancellation } from "./payments.js"

const commands = {
  "clinical/patients/merge": {
    roles: ["Veterinaria"],

    async run(data, input, user, db) {
      const linked = await db.query(
        "SELECT 1 FROM owner_patients WHERE clinic_id=$1 AND patient_id=ANY($2::text[])",

        [user.id, [input.keep, input.remove]],
      )

      if (linked.rowCount)
        throw problem(
          409,
          "Retira primero los accesos de propietarios a las fichas que se van a unir.",
        )

      return mergePatients(data, input.keep, input.remove, user.name)
    },
  },

  "clinical/visits": { roles: ["Veterinaria"], run: registerVisit },

  "clinical/lab/create": { roles: ["Veterinaria"], run: orderLab },

  "clinical/lab/advance": {
    roles: ["Veterinaria"],
    run: (data, input) =>
      advanceLab(data, input.id, input.status, input.employee, input.note),
  },

  "quotes/save": {
    roles: ["Recepción", "Veterinaria"],
    run: (data, input) => saveQuote(data, input, input.existing),
  },

  "quotes/status": {
    roles: ["Recepción", "Veterinaria"],
    run: (data, input, user) => {
      if (user.id !== "central-demo" && input.status !== "Enviado")
        throw problem(403, "El propietario responde desde su cuenta.")

      return changeQuote(data, input.id, input.status, input.note)
    },
  },

  "shift/deliver": {
    roles: ["Recepción"],
    run: (data, input, user) =>
      recordHandover(data, input.recipient, input.note, user.name),
  },

  "shift/receive": {
    roles: ["Recepción"],
    run: (data, input, user) => {
      const entry = data.handovers.find((item) => item.id === input.id)

      if (!entry || entry.receivedAt)
        throw problem(409, "La entrega ya no está pendiente.")

      if (
        user.role !== "Administrador" &&
        (entry.recipientId
          ? entry.recipientId !== user.employeeId
          : entry.recipient !== user.name)
      )
        throw problem(403, "La entrega está asignada a otra persona.")

      return {
        ...data,
        handovers: data.handovers.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                receivedAt: new Date().toISOString(),
                receivedBy: user.name,
              }
            : item,
        ),
      }
    },
  },

  "agenda/appointments": {
    roles: ["Recepción", "Veterinaria"],
    run: saveAppointment,
  },

  "orders/create": { roles: ["Recepción"], run: createOrder },

  "orders/status": {
    roles: ["Recepción"],

    run(data, input, user) {
      let { id, status, test } = input

      if (paymentsEnabled(user.id) && (test || status === "Pagado"))
        throw problem(422, "Mercado Pago debe verificar el cobro.")

      if (test && user.id !== "central-demo")
        throw problem(
          403,
          "El pago de prueba solo está disponible en la clínica demo.",
        )

      if (!test && status === "Pagado")
        throw problem(422, "Elige un medio de pago.")

      const payment = test
        ? status === "Pagado"
          ? "Aprobado (sandbox)"
          : "Rechazado (sandbox)"
        : undefined

      return changeOrderStatus(data, id, status, payment)
    },
  },

  "agenda/reassign": {
    roles: ["Recepción", "Veterinaria"],

    run: (data, body) => useVacancy(data, body.entry, body.slot),
  },

  "vaccination/lots": { roles: ["Veterinaria"], run: receiveLot },

  "vaccination/applications": {
    roles: ["Veterinaria"],
    run: administerVaccine,
  },
}

export function commandRoutes(app) {
  for (const [path, command] of Object.entries(commands)) {
    app.post(
      "/api/clinic/" + path,
      requireSession,
      requireStaff,
      async (req, res) => {
        if (
          req.user.role !== "Administrador" &&
          !command.roles.includes(req.user.role)
        )
          throw problem(403, "Tu rol no permite esta operación.")

        const revision = req.body?.revision

        if (!Number.isInteger(revision) || revision < 0)
          throw problem(400, "Revisión inválida.")

        const saved = await changeState(req.user.id, {
          revision,
          validate: validateState,

          async transform(data, db) {
            try {
              const { input = {} } = req.body

              const next = await command.run(
                data,
                path === "orders/create"
                  ? {
                      items: input.items,
                      phone: input.phone,
                      owner: input.owner,
                    }
                  : input,
                req.user,
                db,
              )

              await validatePaymentCancellation(db, req.user.id, data, next)

              return next
            } catch (error) {
              throw error.status ? error : problem(422, error.message)
            }
          },
        })

        if (!saved)
          throw problem(
            409,
            "Otro dispositivo guardó cambios. Revisa la información actual.",
          )

        res.json({
          ...visibleState(saved, req.user),
          payments: paymentsEnabled(req.user.id),
        })
      },
    )
  }
}
