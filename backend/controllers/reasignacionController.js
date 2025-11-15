import Turno from "../models/Turno.js";
import Paciente from "../models/Paciente.js";
import Clinica from "../models/Clinica.js";
import Usuario from "../models/Usuario.js";
import ReasignacionTurno from "../models/ReasignacionTurno.js";
import HistorialTurno from "../models/HistorialTurno.js";
import { Op } from "sequelize";
import { io } from "../index.js";
import { sequelize } from "../models/index.js";

// ==========================
// Reasignar turno a otra clínica
// ==========================
export const reasignarTurno = async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { id } = req.params;
    const { clinicaDestinoId, motivoReasignacion, observaciones } = req.body;
    const usuarioId = req.usuario.id;

    // Solo admin y enfermero pueden reasignar turnos
    const rolUsuario = req.usuario.Rol.nombre_rol.toLowerCase();
    if (!['admin', 'enfermero'].includes(rolUsuario)) {
      await transaction.rollback();
      return res.status(403).json({ 
        mensaje: "Solo administradores o enfermeros pueden reasignar turnos." 
      });
    }

    // Validaciones
    if (!motivoReasignacion || motivoReasignacion.trim().length === 0) {
      await transaction.rollback();
      return res.status(400).json({ 
        mensaje: "El motivo de reasignación es obligatorio." 
      });
    }

    if (!clinicaDestinoId) {
      await transaction.rollback();
      return res.status(400).json({ 
        mensaje: "Debe especificar la clínica de destino." 
      });
    }

    // Buscar el turno
    const turno = await Turno.findByPk(id, {
      include: [
        { model: Paciente, as: 'paciente' },
        { model: Clinica, as: 'clinica' }
      ],
      transaction
    });

    if (!turno) {
      await transaction.rollback();
      return res.status(404).json({ mensaje: "Turno no encontrado." });
    }

    // Validar que el turno no esté finalizado o cancelado
    if (['finalizado', 'cancelado'].includes(turno.estado)) {
      await transaction.rollback();
      return res.status(400).json({ 
        mensaje: "No se puede reasignar un turno finalizado o cancelado." 
      });
    }

    // Validar que la clínica destino exista
    const clinicaDestino = await Clinica.findByPk(clinicaDestinoId, { transaction });
    if (!clinicaDestino) {
      await transaction.rollback();
      return res.status(404).json({ 
        mensaje: "La clínica de destino no existe." 
      });
    }

    // Validar que no sea la misma clínica
    if (turno.clinicaId === clinicaDestinoId) {
      await transaction.rollback();
      return res.status(400).json({ 
        mensaje: "La clínica de destino debe ser diferente a la actual." 
      });
    }

    const clinicaOrigenId = turno.clinicaId;
    const estadoAnterior = turno.estado;

    // Generar nuevo número de turno para la clínica destino
    const hoy = new Date().toISOString().split('T')[0];
    
    const turnosHoyDestino = await Turno.count({
      where: {
        clinicaId: clinicaDestinoId,
        fecha: hoy
      },
      transaction
    });

    const prefijoClinica = clinicaDestino.nombre_clinica
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .substring(0, 3)
      .toUpperCase()
      .padEnd(3, 'X');

    const numeroSecuencial = turnosHoyDestino + 1;
    const fechaCorta = hoy.split('-').slice(1).join('');
    const nuevoNumeroTurno = `${prefijoClinica}-${clinicaDestinoId}-${fechaCorta}-${String(numeroSecuencial).padStart(3, '0')}`;

    // Actualizar el turno con la nueva clínica
    await turno.update({
      clinicaId: clinicaDestinoId,
      numeroTurno: nuevoNumeroTurno,
      estado: 'espera', // Resetear a espera al reasignar
      horaLlamado: null,
      horaInicioAtencion: null,
      atendidoPorId: null
    }, { transaction });

    // Registrar la reasignación
    const reasignacion = await ReasignacionTurno.create({
      turnoId: id,
      clinicaOrigenId,
      clinicaDestinoId,
      motivoReasignacion: motivoReasignacion.trim(),
      usuarioReasignoId: usuarioId,
      estadoTurnoAnterior: estadoAnterior,
      observaciones: observaciones?.trim() || null,
      fechaReasignacion: new Date()
    }, { transaction });

    // Registrar en historial del turno
    await HistorialTurno.create({
      turnoId: id,
      estadoAnterior,
      estadoNuevo: 'espera',
      usuarioId,
      comentario: `Turno reasignado de ${turno.clinica.nombre_clinica} a ${clinicaDestino.nombre_clinica}. Motivo: ${motivoReasignacion.trim()}`
    }, { transaction });

    await transaction.commit();

    // Obtener turno completo actualizado
    const turnoActualizado = await Turno.findByPk(id, {
      include: [
        { model: Paciente, as: 'paciente' },
        { model: Clinica, as: 'clinica' },
        { model: Usuario, as: 'asignadoPor', attributes: ['id', 'nombre'] }
      ]
    });

    // Obtener reasignación completa
    const reasignacionCompleta = await ReasignacionTurno.findByPk(reasignacion.id, {
      include: [
        { model: Clinica, as: 'clinicaOrigen', attributes: ['id', 'nombre_clinica'] },
        { model: Clinica, as: 'clinicaDestino', attributes: ['id', 'nombre_clinica'] },
        { model: Usuario, as: 'usuarioReasigno', attributes: ['id', 'nombre'] }
      ]
    });

    // EMISIÓN DE EVENTOS WEBSOCKET
    console.log('📡 [WebSocket] Emitiendo evento turno:reasignado');
    
    // Notificar a ambas clínicas
    io.to(`clinica-${clinicaOrigenId}`).emit('turno:reasignado', {
      turno: turnoActualizado,
      reasignacion: reasignacionCompleta,
      tipo: 'salida'
    });

    io.to(`clinica-${clinicaDestinoId}`).emit('turno:reasignado', {
      turno: turnoActualizado,
      reasignacion: reasignacionCompleta,
      tipo: 'entrada'
    });

    // Notificar globalmente
    io.emit('turno:cambioEstado', {
      ...turnoActualizado.toJSON(),
      estadoAnterior,
      estadoNuevo: 'espera',
      reasignado: true,
      clinicaAnterior: clinicaOrigenId,
      clinicaNueva: clinicaDestinoId
    });

    // Actualizar pantalla pública
    io.to('pantalla-publica').emit('turno:actualizado', turnoActualizado);

    res.json({
      mensaje: "Turno reasignado exitosamente.",
      turno: turnoActualizado,
      reasignacion: reasignacionCompleta
    });

  } catch (error) {
    await transaction.rollback();
    console.error("❌ Error al reasignar turno:", error);
    
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ 
        mensaje: "Error al generar número de turno único. Por favor, intente nuevamente."
      });
    }
    
    res.status(500).json({ mensaje: "Error interno del servidor." });
  }
};

// ==========================
// Obtener historial de reasignaciones de un turno
// ==========================
export const obtenerReasignacionesTurno = async (req, res) => {
  try {
    const { id } = req.params;

    const reasignaciones = await ReasignacionTurno.findAll({
      where: { turnoId: id },
      include: [
        { 
          model: Clinica, 
          as: 'clinicaOrigen',
          attributes: ['id', 'nombre_clinica', 'direccion']
        },
        { 
          model: Clinica, 
          as: 'clinicaDestino',
          attributes: ['id', 'nombre_clinica', 'direccion']
        },
        {
          model: Usuario,
          as: 'usuarioReasigno',
          attributes: ['id', 'nombre']
        }
      ],
      order: [['fechaReasignacion', 'DESC']]
    });

    res.json({ 
      turnoId: id,
      total: reasignaciones.length,
      reasignaciones 
    });
  } catch (error) {
    console.error("Error al obtener reasignaciones:", error);
    res.status(500).json({ mensaje: "Error interno del servidor." });
  }
};

// ==========================
// Obtener todas las reasignaciones (con filtros)
// ==========================
export const obtenerTodasReasignaciones = async (req, res) => {
  try {
    const { clinicaId, fecha, usuarioId } = req.query;

    const whereClause = {};

    if (clinicaId) {
      whereClause[Op.or] = [
        { clinicaOrigenId: clinicaId },
        { clinicaDestinoId: clinicaId }
      ];
    }

    if (fecha) {
      const fechaInicio = new Date(fecha);
      fechaInicio.setHours(0, 0, 0, 0);
      const fechaFin = new Date(fecha);
      fechaFin.setHours(23, 59, 59, 999);
      
      whereClause.fechaReasignacion = {
        [Op.between]: [fechaInicio, fechaFin]
      };
    }

    if (usuarioId) {
      whereClause.usuarioReasignoId = usuarioId;
    }

    const reasignaciones = await ReasignacionTurno.findAll({
      where: whereClause,
      include: [
        {
          model: Turno,
          as: 'turno',
          include: [
            { model: Paciente, as: 'paciente', attributes: ['id', 'nombre', 'dpi'] }
          ]
        },
        { 
          model: Clinica, 
          as: 'clinicaOrigen',
          attributes: ['id', 'nombre_clinica']
        },
        { 
          model: Clinica, 
          as: 'clinicaDestino',
          attributes: ['id', 'nombre_clinica']
        },
        {
          model: Usuario,
          as: 'usuarioReasigno',
          attributes: ['id', 'nombre']
        }
      ],
      order: [['fechaReasignacion', 'DESC']],
      limit: 50
    });

    res.json({ 
      total: reasignaciones.length,
      reasignaciones 
    });
  } catch (error) {
    console.error("Error al obtener reasignaciones:", error);
    res.status(500).json({ mensaje: "Error interno del servidor." });
  }
};

// ==========================
// Estadísticas de reasignaciones
// ==========================
export const obtenerEstadisticasReasignaciones = async (req, res) => {
  try {
    const { fecha } = req.query;
    const fechaBusqueda = fecha || new Date().toISOString().split('T')[0];

    const fechaInicio = new Date(fechaBusqueda);
    fechaInicio.setHours(0, 0, 0, 0);
    const fechaFin = new Date(fechaBusqueda);
    fechaFin.setHours(23, 59, 59, 999);

    const reasignaciones = await ReasignacionTurno.findAll({
      where: {
        fechaReasignacion: {
          [Op.between]: [fechaInicio, fechaFin]
        }
      },
      include: [
        { model: Clinica, as: 'clinicaOrigen', attributes: ['id', 'nombre_clinica'] },
        { model: Clinica, as: 'clinicaDestino', attributes: ['id', 'nombre_clinica'] }
      ]
    });

    // Estadísticas por clínica
    const porClinica = {};
    
    reasignaciones.forEach(r => {
      const origenId = r.clinicaOrigenId;
      const destinoId = r.clinicaDestinoId;
      
      if (!porClinica[origenId]) {
        porClinica[origenId] = {
          clinicaId: origenId,
          nombre: r.clinicaOrigen.nombre_clinica,
          salidas: 0,
          entradas: 0
        };
      }
      
      if (!porClinica[destinoId]) {
        porClinica[destinoId] = {
          clinicaId: destinoId,
          nombre: r.clinicaDestino.nombre_clinica,
          salidas: 0,
          entradas: 0
        };
      }
      
      porClinica[origenId].salidas++;
      porClinica[destinoId].entradas++;
    });

    const estadisticas = {
      fecha: fechaBusqueda,
      totalReasignaciones: reasignaciones.length,
      porClinica: Object.values(porClinica),
      motivosMasComunes: await obtenerMotivosFrecuentes(fechaInicio, fechaFin)
    };

    res.json({ estadisticas });
  } catch (error) {
    console.error("Error al obtener estadísticas:", error);
    res.status(500).json({ mensaje: "Error interno del servidor." });
  }
};

// Función auxiliar para obtener motivos más frecuentes
const obtenerMotivosFrecuentes = async (fechaInicio, fechaFin) => {
  try {
    const reasignaciones = await ReasignacionTurno.findAll({
      where: {
        fechaReasignacion: {
          [Op.between]: [fechaInicio, fechaFin]
        }
      },
      attributes: ['motivoReasignacion']
    });

    const conteoMotivos = {};
    
    reasignaciones.forEach(r => {
      const motivo = r.motivoReasignacion.toLowerCase().trim();
      conteoMotivos[motivo] = (conteoMotivos[motivo] || 0) + 1;
    });

    return Object.entries(conteoMotivos)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([motivo, cantidad]) => ({ motivo, cantidad }));
  } catch (error) {
    console.error("Error al obtener motivos frecuentes:", error);
    return [];
  }
};