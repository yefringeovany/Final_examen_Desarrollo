import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  RefreshCw,
  Building2,
  Clock,
  User,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ArrowRightLeft,
  FileText,
  Eye,
} from "lucide-react";
import "../styles/ReasignarTurno.css";

const ReasignarTurno = () => {
  const { usuario, token } = useAuth();
  const navigate = useNavigate();

  const [turnos, setTurnos] = useState([]);
  const [clinicas, setClinicas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState({ tipo: "", texto: "" });

  // Estado del modal de reasignación
  const [modalAbierto, setModalAbierto] = useState(false);
  const [turnoSeleccionado, setTurnoSeleccionado] = useState(null);
  const [formReasignacion, setFormReasignacion] = useState({
    clinicaDestinoId: "",
    motivoReasignacion: "",
    observaciones: "",
  });

  // Estado del modal de historial
  const [modalHistorial, setModalHistorial] = useState(false);
  const [historial, setHistorial] = useState([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);

  const API_URL = import.meta.env.VITE_API_URL;

  // Verificar permisos
  useEffect(() => {
    if (!["admin", "enfermero"].includes(usuario?.rol?.toLowerCase())) {
      navigate("/dashboard");
    }
  }, [usuario, navigate]);

  // Cargar datos iniciales
  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [resTurnos, resClinicas] = await Promise.all([
        fetch(`${API_URL}/api/turnos/clinica/1?fecha=${new Date().toISOString().split("T")[0]}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/api/clinicas`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const dataTurnos = await resTurnos.json();
      const dataClinicas = await resClinicas.json();

      // Filtrar solo turnos que se pueden reasignar
      const turnosReasignables = (dataTurnos.turnos || []).filter(
        (t) => !["finalizado", "cancelado"].includes(t.estado)
      );

      setTurnos(turnosReasignables);
      setClinicas(dataClinicas.clinicas || []);
    } catch (err) {
      console.error(err);
      setError("Error al cargar los datos");
    } finally {
      setLoading(false);
    }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje({ tipo: "", texto: "" }), 5000);
  };

  const abrirModalReasignacion = (turno) => {
    setTurnoSeleccionado(turno);
    setFormReasignacion({
      clinicaDestinoId: "",
      motivoReasignacion: "",
      observaciones: "",
    });
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setTurnoSeleccionado(null);
    setFormReasignacion({
      clinicaDestinoId: "",
      motivoReasignacion: "",
      observaciones: "",
    });
  };

  const handleChange = (field, value) => {
    setFormReasignacion((prev) => ({ ...prev, [field]: value }));
  };

  const handleReasignar = async (e) => {
    e.preventDefault();

    if (!formReasignacion.clinicaDestinoId) {
      mostrarMensaje("error", "Debe seleccionar una clínica de destino");
      return;
    }

    if (formReasignacion.motivoReasignacion.trim().length < 10) {
      mostrarMensaje("error", "El motivo debe tener al menos 10 caracteres");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/reasignaciones/${turnoSeleccionado.id}/reasignar`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formReasignacion),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.mensaje || "Error al reasignar turno");
      }

      mostrarMensaje("success", "✅ Turno reasignado exitosamente");
      cerrarModal();
      cargarDatos();
    } catch (err) {
      mostrarMensaje("error", err.message);
    }
  };

  const abrirHistorial = async (turnoId) => {
    setLoadingHistorial(true);
    setModalHistorial(true);

    try {
      const res = await fetch(`${API_URL}/api/reasignaciones/turno/${turnoId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      setHistorial(data.reasignaciones || []);
    } catch (err) {
      console.error(err);
      setHistorial([]);
    } finally {
      setLoadingHistorial(false);
    }
  };

  const obtenerBadgeEstado = (estado) => {
    const badges = {
      espera: { class: "badge-espera", icon: <Clock size={14} />, text: "En Espera" },
      llamando: { class: "badge-llamando", icon: <AlertTriangle size={14} />, text: "Llamando" },
      atendiendo: { class: "badge-atendiendo", icon: <User size={14} />, text: "Atendiendo" },
    };
    return badges[estado] || badges.espera;
  };

  const obtenerBadgePrioridad = (prioridad) => {
    const badges = {
      normal: { class: "prioridad-normal", text: "Normal" },
      urgente: { class: "prioridad-urgente", text: "Urgente" },
      emergencia: { class: "prioridad-emergencia", text: "Emergencia" },
    };
    return badges[prioridad] || badges.normal;
  };

  if (loading) {
    return (
      <div className="no-access-container">
        <div className="spinner-border text-light" role="status"></div>
        <p className="mt-3">Cargando turnos...</p>
      </div>
    );
  }

  return (
    <div className="reasignar-turno-page">
      {/* HEADER */}
      <div className="header-top">
        <button className="btn-modern btn-back" onClick={() => navigate("/dashboard")}>
          <ArrowLeft className="me-2" size={18} />
          Regresar
        </button>
      </div>

      <header className="reasignar-header">
        <h1 className="titulo">
          <ArrowRightLeft size={32} className="me-2" />
          Reasignar Turnos entre Clínicas
        </h1>
        <p className="subtitulo">
          Gestione el flujo de pacientes entre diferentes áreas del hospital
        </p>
      </header>

      {/* MENSAJES */}
      {mensaje.texto && (
        <div className={`alert ${mensaje.tipo}`}>
          {mensaje.tipo === "success" ? (
            <CheckCircle className="me-2" />
          ) : (
            <XCircle className="me-2" />
          )}
          {mensaje.texto}
        </div>
      )}

      {error && (
        <div className="alert error">
          <XCircle className="me-2" />
          {error}
        </div>
      )}

      {/* BOTONES DE ACCIÓN */}
      <div className="acciones-reasignacion">
        <button className="btn-modern btn-purple" onClick={() => navigate("/historial-reasignaciones")}>
          <FileText className="me-2" />
          Ver Historial Completo
        </button>
        <button className="btn-modern btn-blue" onClick={() => navigate("/estadisticas-reasignaciones")}>
          <Building2 className="me-2" />
          Ver Estadísticas
        </button>
        <button className="btn-modern btn-green" onClick={cargarDatos}>
          <RefreshCw className="me-2" />
          Actualizar
        </button>
      </div>

      {/* LISTA DE TURNOS */}
      <div className="glass-card">
        <h4 className="mb-4">
          <Clock className="me-2" />
          Turnos Disponibles para Reasignación ({turnos.length})
        </h4>

        {turnos.length === 0 ? (
          <div className="text-center text-light py-5">
            <AlertTriangle size={48} className="mb-3 opacity-50" />
            <p>No hay turnos disponibles para reasignar en este momento</p>
          </div>
        ) : (
          <div className="turnos-reasignar-grid">
            {turnos.map((turno) => {
              const badgeEstado = obtenerBadgeEstado(turno.estado);
              const badgePrioridad = obtenerBadgePrioridad(turno.prioridad);

              return (
                <div key={turno.id} className="turno-reasignar-card">
                  <div className="turno-header-card">
                    <div className="turno-numero-grande">{turno.numeroTurno}</div>
                    <span className={`badge-estado ${badgeEstado.class}`}>
                      {badgeEstado.icon}
                      <span className="ms-1">{badgeEstado.text}</span>
                    </span>
                  </div>

                  <div className="turno-info">
                    <div className="info-item">
                      <User size={18} className="text-primary" />
                      <div>
                        <small className="text-muted d-block">Paciente</small>
                        <strong>{turno.paciente?.nombre}</strong>
                      </div>
                    </div>

                    <div className="info-item">
                      <Building2 size={18} className="text-success" />
                      <div>
                        <small className="text-muted d-block">Clínica Actual</small>
                        <strong>{turno.clinica?.nombre_clinica}</strong>
                      </div>
                    </div>

                    <div className="info-item">
                      <Clock size={18} className="text-warning" />
                      <div>
                        <small className="text-muted d-block">Registro</small>
                        <strong>
                          {new Date(turno.horaRegistro).toLocaleTimeString("es-GT", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </strong>
                      </div>
                    </div>

                    {turno.prioridad !== "normal" && (
                      <div className="info-item">
                        <AlertTriangle size={18} className="text-danger" />
                        <div>
                          <small className="text-muted d-block">Prioridad</small>
                          <span className={`badge-prioridad ${badgePrioridad.class}`}>
                            {badgePrioridad.text}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {turno.motivo && (
                    <div className="turno-motivo">
                      <small className="text-muted">Motivo:</small>
                      <p className="mb-0">{turno.motivo}</p>
                    </div>
                  )}

                  <div className="turno-acciones">
                    <button
                      className="btn-modern btn-blue btn-sm"
                      onClick={() => abrirModalReasignacion(turno)}
                    >
                      <ArrowRightLeft size={16} className="me-1" />
                      Reasignar
                    </button>
                    <button
                      className="btn-modern btn-gray btn-sm"
                      onClick={() => abrirHistorial(turno.id)}
                    >
                      <Eye size={16} className="me-1" />
                      Historial
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL DE REASIGNACIÓN */}
      {modalAbierto && (
        <div className="modal-overlay" onClick={cerrarModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                <ArrowRightLeft className="me-2" />
                Reasignar Turno
              </h3>
              <button className="btn-close-modal" onClick={cerrarModal}>
                ×
              </button>
            </div>

            <div className="modal-body">
              <div className="info-turno-seleccionado">
                <h5>Información del Turno</h5>
                <div className="info-grid">
                  <div>
                    <strong>Número:</strong> {turnoSeleccionado?.numeroTurno}
                  </div>
                  <div>
                    <strong>Paciente:</strong> {turnoSeleccionado?.paciente?.nombre}
                  </div>
                  <div>
                    <strong>Clínica Actual:</strong> {turnoSeleccionado?.clinica?.nombre_clinica}
                  </div>
                  <div>
                    <strong>Estado:</strong> {turnoSeleccionado?.estado}
                  </div>
                </div>
              </div>

              <form onSubmit={handleReasignar} className="form-reasignacion">
                <div className="form-group">
                  <label>
                    <Building2 size={18} className="me-2" />
                    Clínica de Destino *
                  </label>
                  <select
                    value={formReasignacion.clinicaDestinoId}
                    onChange={(e) => handleChange("clinicaDestinoId", e.target.value)}
                    required
                  >
                    <option value="">-- Seleccione una clínica --</option>
                    {clinicas
                      .filter((c) => c.id !== turnoSeleccionado?.clinicaId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre_clinica} - {c.direccion}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>
                    <FileText size={18} className="me-2" />
                    Motivo de Reasignación * (mínimo 10 caracteres)
                  </label>
                  <textarea
                    rows="4"
                    placeholder="Ej: Paciente requiere atención especializada en otra área..."
                    value={formReasignacion.motivoReasignacion}
                    onChange={(e) => handleChange("motivoReasignacion", e.target.value)}
                    required
                    minLength={10}
                    maxLength={1000}
                  />
                  <small className="form-text">
                    {formReasignacion.motivoReasignacion.length} / 1000 caracteres
                  </small>
                </div>

                <div className="form-group">
                  <label>
                    <FileText size={18} className="me-2" />
                    Observaciones (opcional)
                  </label>
                  <textarea
                    rows="3"
                    placeholder="Información adicional sobre la reasignación..."
                    value={formReasignacion.observaciones}
                    onChange={(e) => handleChange("observaciones", e.target.value)}
                    maxLength={1000}
                  />
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn-modern btn-gray" onClick={cerrarModal}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn-modern btn-green">
                    <CheckCircle className="me-2" />
                    Confirmar Reasignación
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE HISTORIAL */}
      {modalHistorial && (
        <div className="modal-overlay" onClick={() => setModalHistorial(false)}>
          <div className="modal-content modal-historial" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                <FileText className="me-2" />
                Historial de Reasignaciones
              </h3>
              <button className="btn-close-modal" onClick={() => setModalHistorial(false)}>
                ×
              </button>
            </div>

            <div className="modal-body">
              {loadingHistorial ? (
                <div className="text-center py-4">
                  <div className="spinner-border text-primary" role="status"></div>
                  <p className="mt-2">Cargando historial...</p>
                </div>
              ) : historial.length === 0 ? (
                <div className="text-center py-4">
                  <AlertTriangle size={48} className="mb-3 opacity-50" />
                  <p>Este turno no tiene reasignaciones previas</p>
                </div>
              ) : (
                <div className="historial-lista">
                  {historial.map((item, index) => (
                    <div key={item.id} className="historial-item">
                      <div className="historial-badge">{index + 1}</div>
                      <div className="historial-contenido">
                        <div className="historial-header">
                          <div>
                            <strong>{item.clinicaOrigen?.nombre_clinica}</strong>
                            <ArrowRightLeft size={16} className="mx-2" />
                            <strong className="text-success">
                              {item.clinicaDestino?.nombre_clinica}
                            </strong>
                          </div>
                          <small className="text-muted">
                            {new Date(item.fechaReasignacion).toLocaleString("es-GT")}
                          </small>
                        </div>
                        <p className="historial-motivo">
                          <strong>Motivo:</strong> {item.motivoReasignacion}
                        </p>
                        {item.observaciones && (
                          <p className="historial-observaciones">
                            <strong>Observaciones:</strong> {item.observaciones}
                          </p>
                        )}
                        <small className="text-muted">
                          Reasignado por: {item.usuarioReasigno?.nombre}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReasignarTurno;