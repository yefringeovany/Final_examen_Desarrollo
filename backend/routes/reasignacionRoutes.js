import express from "express";
import {
  reasignarTurno,
  obtenerReasignacionesTurno,
  obtenerTodasReasignaciones,
  obtenerEstadisticasReasignaciones
} from "../controllers/reasignacionController.js";
import { 
  verificarToken, 
  verificarRoles,
  personalAutorizado
} from "../middlewares/authMiddleware.js";
import { validarReasignacion } from "../validator/reasignacionValidator.js";

const router = express.Router();

// ==========================
// Reasignar turno (solo admin y enfermero)
// ==========================
router.patch(
  "/:id/reasignar",
  verificarToken,
  verificarRoles("admin", "enfermero"),
  validarReasignacion,
  reasignarTurno
);

// ==========================
// Obtener historial de reasignaciones de un turno
// ==========================
router.get(
  "/turno/:id",
  verificarToken,
  personalAutorizado,
  obtenerReasignacionesTurno
);

// ==========================
// Obtener todas las reasignaciones (con filtros)
// ==========================
router.get(
  "/",
  verificarToken,
  personalAutorizado,
  obtenerTodasReasignaciones
);

// ==========================
// Estadísticas de reasignaciones
// ==========================
router.get(
  "/estadisticas",
  verificarToken,
  verificarRoles("admin", "enfermero"),
  obtenerEstadisticasReasignaciones
);

export default router;