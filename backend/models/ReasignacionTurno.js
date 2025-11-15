import { DataTypes } from "sequelize";
import { sequelize } from "./index.js";
import Turno from "./Turno.js";
import Clinica from "./Clinica.js";
import Usuario from "./Usuario.js";

const ReasignacionTurno = sequelize.define("ReasignacionTurno", {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  turnoId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Turnos',
      key: 'id'
    }
  },
  clinicaOrigenId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Clinicas',
      key: 'id'
    }
  },
  clinicaDestinoId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Clinicas',
      key: 'id'
    }
  },
  motivoReasignacion: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  usuarioReasignoId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Usuarios',
      key: 'id'
    }
  },
  fechaReasignacion: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  estadoTurnoAnterior: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  observaciones: {
    type: DataTypes.TEXT,
    allowNull: true,
  }
}, {
  tableName: "ReasignacionTurnos",
  freezeTableName: true,
  timestamps: true,
});

// Relaciones
ReasignacionTurno.belongsTo(Turno, { 
  foreignKey: "turnoId", 
  as: "turno" 
});

ReasignacionTurno.belongsTo(Clinica, { 
  foreignKey: "clinicaOrigenId", 
  as: "clinicaOrigen" 
});

ReasignacionTurno.belongsTo(Clinica, { 
  foreignKey: "clinicaDestinoId", 
  as: "clinicaDestino" 
});

ReasignacionTurno.belongsTo(Usuario, { 
  foreignKey: "usuarioReasignoId", 
  as: "usuarioReasigno" 
});

export default ReasignacionTurno;