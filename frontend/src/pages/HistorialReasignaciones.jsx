import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  FileText,
  Building2,
  User,
  Calendar,
  Filter,
  RefreshCw,
  ArrowRightLeft,
  Download,
} from "lucide-react";
import "../styles/ReasignarTurno.css";

const HistorialReasignaciones = () => {
  const { usuario, token } = useAuth();
  const navigate = useNavigate();

  const [reasignaciones, setReasignaciones] = useState([]);
  const [clinicas, setClinicas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtros, setFiltros] = useState({
    clinicaId: "",
    fecha: new Date().toISOString().split("T")[0],
    usuarioId: "",
  });

  const API_URL = import.meta.env.VITE_API_URL;

  useEffect(() => {
    if (!["admin", "enfermero", "medico"].includes(usuario?.rol?.toLowerCase())) {
      navigate("/dashboard");
    }
  }, [usuario, navigate]);

  useEffect(() => {
    cargarClinicas();
  }, []);

  useEffect(() => {
    cargarReasignaciones();
  }, [filtros]);

  const cargarClinicas = async () => {
    try {
      const res = await fetch(`${API_URL}/api/clinicas`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setClinicas(data.clinicas || []);
    } catch (err) {
      console.error(err);
    }
  };

  const cargarReasignaciones = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filtros.clinicaId) params.append("clinicaId", filtros.clinicaId);
      if (filtros.fecha) params.append("fecha", filtros.fecha);
      if (filtros.usuarioId) params.append("usuarioId", filtros.usuarioId);

      const res = await fetch(`${API_URL}/api/reasignaciones?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      setReasignaciones(data.reasignaciones || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFiltroChange = (field, value) => {
    setFiltros((prev) => ({ ...prev, [field]: value }));
  };

  const limpiarFiltros = () => {
    setFiltros({
      clinicaId: "",
      fecha: new Date().toISOString().split("T")[0],
      usuarioId: "",
    });
  };

  const exportarCSV = () => {
    const headers = [
      "Fecha",
      "Turno",
      "Paciente",
      "Clínica Origen",
      "Clínica Destino",
      "Motivo",
      "Usuario",
    ];

    const rows = reasignaciones.map((r) => [
      new Date(r.fechaReasignacion).toLocaleString("es-GT"),
      r.turno?.numeroTurno || "N/A",
      r.turno?.paciente?.nombre || "N/A",
      r.clinicaOrigen?.nombre_clinica || "N/A",
      r.clinicaDestino?.nombre_clinica || "N/A",
      `"${r.motivoReasignacion}"`,
      r.usuarioReasigno?.nombre || "N/A",
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `historial_reasignaciones_${filtros.fecha}.csv`;
    link.click();
  };

  if (loading) {
    return (
      <div className="no-access-container">
        <div className="spinner-border text-light" role="status"></div>
        <p className="mt-3">Cargando historial...</p>
      </div>
    );
  }

  return (
    <div className="reasignar-turno-page">
      <div className="header-top">
        <button className="btn-modern btn-back" onClick={() => navigate("/dashboard")}>
          <ArrowLeft className="me-2" size={18} />
          Regresar
        </button>
      </div>

      <header className="reasignar-header">
        <h1 className="titulo">
          <FileText size={32} className="me-2" />
          Historial Completo de Reasignaciones
        </h1>
        <p className="subtitulo">
          Consulte el registro detallado de todas las reasignaciones realizadas
        </p>
      </header>

      {/* FILTROS */}
      <div className="glass-card mb-4">
        <h4 className="mb-3">
          <Filter className="me-2" />
          Filtros de Búsqueda
        </h4>

        <div className="filtros-grid">
          <div className="form-group">
            <label>
              <Building2 size={18} className="me-2" />
              Clínica
            </label>
            <select
              value={filtros.clinicaId}
              onChange={(e) => handleFiltroChange("clinicaId", e.target.value)}
            >
              <option value="">Todas las clínicas</option>
              {clinicas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre_clinica}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>
              <Calendar size={18} className="me-2" />
              Fecha
            </label>
            <input
              type="date"
              value={filtros.fecha}
              onChange={(e) => handleFiltroChange("fecha", e.target.value)}
            />
          </div>

          <div className="form-group">
            <button className="btn-modern btn-gray w-100 mt-4" onClick={limpiarFiltros}>
              <RefreshCw size={18} className="me-2" />
              Limpiar Filtros
            </button>
          </div>

          <div className="form-group">
            <button className="btn-modern btn-green w-100 mt-4" onClick={exportarCSV}>
              <Download size={18} className="me-2" />
              Exportar CSV
            </button>
          </div>
        </div>
      </div>

      {/* LISTA DE REASIGNACIONES */}
      <div className="glass-card">
        <h4 className="mb-4">
          Resultados: {reasignaciones.length} reasignaciones encontradas
        </h4>

        {reasignaciones.length === 0 ? (
          <div className="text-center text-light py-5">
            <FileText size={48} className="mb-3 opacity-50" />
            <p>No se encontraron reasignaciones con los filtros aplicados</p>
          </div>
        ) : (
          <div className="historial-lista">
            {reasignaciones.map((r) => (
              <div key={r.id} className="historial-item">
                <div className="historial-badge">
                  <ArrowRightLeft size={20} />
                </div>

                <div className="historial-contenido">
                  <div className="historial-header">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge bg-primary">{r.turno?.numeroTurno}</span>
                      <span className="text-muted">|</span>
                      <strong>{r.turno?.paciente?.nombre}</strong>
                      <span className="text-muted">|</span>
                      <small className="text-muted">
                        {new Date(r.fechaReasignacion).toLocaleString("es-GT")}
                      </small>
                    </div>
                  </div>

                  <div className="ruta-reasignacion mb-2">
                    <span className="clinica-origen">{r.clinicaOrigen?.nombre_clinica}</span>
                    <ArrowRightLeft size={18} className="mx-2" />
                    <span className="clinica-destino">{r.clinicaDestino?.nombre_clinica}</span>
                  </div>

                  <p className="historial-motivo">
                    <strong>Motivo:</strong> {r.motivoReasignacion}
                  </p>

                  {r.observaciones && (
                    <p className="historial-observaciones">
                      <strong>Observaciones:</strong> {r.observaciones}
                    </p>
                  )}

                  <div className="historial-footer">
                    <small className="text-muted d-flex align-items-center gap-1">
                      <User size={14} />
                      Reasignado por: {r.usuarioReasigno?.nombre}
                    </small>
                    <small className="text-muted">
                      Estado anterior: <span className="badge bg-secondary">{r.estadoTurnoAnterior}</span>
                    </small>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default HistorialReasignaciones;