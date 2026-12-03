
import React from "react";
import "../../../styles/CorteDetalleModal.css";

interface GuardiaCorteGuardiaDetalleDto {
  guardiaId: number;
  folio: string;
  fecha: string;
  unidadNombre: string;
  esGuardiaAdicional: boolean;
  montoSolicitado: number;
  estadoPago: string;
  pagoConfirmado: boolean;
  fechaConfirmacionUtc: string | null;
}

interface GuardiaCorteColaboradorDetalleDto {
  usuarioId: number;
  usuarioNombre: string;
  usuarioEmail: string;
  totalGuardias: number;
  montoTotal: number;
  guardias: GuardiaCorteGuardiaDetalleDto[];
}

export interface GuardiaCorteDetalleDto {
  id: number;
  folio: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  fechaCreacionUtc: string;
  fechaEnvioUtc: string | null;
  destinatariosCorreo: string | null;
  observaciones: string | null;
  generadoPorUsuarioNombre: string;
  totalGuardias: number;
  totalColaboradores: number;
  montoTotal: number;
  colaboradores: GuardiaCorteColaboradorDetalleDto[];
}

interface CorteDetalleModalProps {
  detalle: GuardiaCorteDetalleDto | undefined;
  cargando: boolean;
  error: string | null;
  onClose: () => void;
}

const formatearMoneda = (monto: number): string => {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(monto);
};

const formatearFecha = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split("-").map(Number);

  return new Date(anio, mes - 1, dia).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

export const CorteDetalleModal: React.FC<CorteDetalleModalProps> = ({
  detalle,
  cargando,
  error,
  onClose,
}) => {
  return (
    <div className="ga-modal-overlay" onClick={onClose}>
      <div
        className="ga-modal-card ga-modal-card-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ga-modal-header">
          <h2>Detalle del corte</h2>

          <button
            type="button"
            className="ga-close-btn"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="ga-modal-body">
          {cargando && (
            <p>Consultando información del corte...</p>
          )}

          {error && (
            <p className="ga-error-message">{error}</p>
          )}

          {!cargando && !error && detalle && (
            <>
              <section>
                <h3>Información general</h3>

                <div className="ga-detail-grid">
                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Folio</span>
                    <span className="ga-detail-value">
                      {detalle.folio}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Estado</span>
                    <span className="ga-detail-value">
                      {detalle.estado}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Periodo</span>
                    <span className="ga-detail-value">
                      {formatearFecha(detalle.fechaInicio)}
                      {" al "}
                      {formatearFecha(detalle.fechaFin)}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Generado por</span>
                    <span className="ga-detail-value">
                      {detalle.generadoPorUsuarioNombre}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Creación</span>
                    <span className="ga-detail-value">
                      {new Date(
                        detalle.fechaCreacionUtc
                      ).toLocaleString("es-MX")}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Envío</span>
                    <span className="ga-detail-value">
                      {detalle.fechaEnvioUtc
                        ? new Date(
                            detalle.fechaEnvioUtc
                          ).toLocaleString("es-MX")
                        : "No enviado"}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Guardias</span>
                    <span className="ga-detail-value">
                      {detalle.totalGuardias}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Colaboradores</span>
                    <span className="ga-detail-value">
                      {detalle.totalColaboradores}
                    </span>
                  </div>

                  <div className="ga-detail-item">
                    <span className="ga-detail-label">Monto total</span>
                    <span className="ga-detail-value">
                      {formatearMoneda(detalle.montoTotal)}
                    </span>
                  </div>
                </div>

                {detalle.observaciones && (
                  <p>
                    <strong>Observaciones:</strong>{" "}
                    {detalle.observaciones}
                  </p>
                )}
              </section>

              <section>
                <h3>Desglose por colaborador</h3>

                {detalle.colaboradores.map((colaborador) => (
                  <div
                    key={colaborador.usuarioId}
                    className="ga-card"
                  >
                    <div className="ga-card-header">
                      <h3>{colaborador.usuarioNombre}</h3>
                    </div>

                    <p>
                      {colaborador.usuarioEmail || "Sin correo"}
                    </p>

                    <p>
                      <strong>Guardias:</strong>{" "}
                      {colaborador.totalGuardias}
                      {" | "}
                      <strong>Total:</strong>{" "}
                      {formatearMoneda(colaborador.montoTotal)}
                    </p>

                    <div className="ga-table-container">
                      <table className="ga-table">
                        <thead>
                          <tr>
                            <th>Folio</th>
                            <th>Fecha</th>
                            <th>Unidad</th>
                            <th>Tipo</th>
                            <th>Importe</th>
                            <th>Estado de pago</th>
                            <th>Confirmación</th>
                          </tr>
                        </thead>

                        <tbody>
                          {colaborador.guardias.map((guardia) => (
                            <tr key={guardia.guardiaId}>
                              <td>{guardia.folio}</td>

                              <td>
                                {formatearFecha(guardia.fecha)}
                              </td>

                              <td>{guardia.unidadNombre}</td>

                              <td>
                                {guardia.esGuardiaAdicional
                                  ? "Adicional"
                                  : "Ordinaria"}
                              </td>

                              <td>
                                {formatearMoneda(
                                  guardia.montoSolicitado
                                )}
                              </td>

                              <td>{guardia.estadoPago}</td>

                              <td>
                                {guardia.pagoConfirmado
                                  ? "Confirmado"
                                  : "Pendiente"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </section>
            </>
          )}
        </div>

        <div className="ga-modal-footer">
          <button
            type="button"
            className="ga-btn-cancel"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
