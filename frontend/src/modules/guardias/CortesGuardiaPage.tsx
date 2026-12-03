import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../services/api";

interface GuardiaCorteGuardiaPreviewDto {
  guardiaId: number;
  folio: string;
  fecha: string;
  unidadNombre: string;
  esGuardiaAdicional: boolean;
  montoPago: number;
}

interface GuardiaCorteColaboradorPreviewDto {
  usuarioId: number;
  usuarioNombre: string;
  usuarioEmail: string;
  totalGuardias: number;
  montoTotal: number;
  guardias: GuardiaCorteGuardiaPreviewDto[];
}

interface GuardiaCortePreviewDto {
  fechaInicio: string;
  fechaFin: string;
  totalGuardias: number;
  totalColaboradores: number;
  montoTotal: number;
  colaboradores: GuardiaCorteColaboradorPreviewDto[];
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

export const CortesGuardiaPage: React.FC = () => {
  const navigate = useNavigate();

  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  const fechasValidas =
    fechaInicio !== "" && fechaFin !== "" && fechaInicio <= fechaFin;

  const {
    data: vistaPrevia,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery<GuardiaCortePreviewDto>({
    queryKey: ["guardias-corte-preview", fechaInicio, fechaFin],
    queryFn: () =>
      apiFetch<GuardiaCortePreviewDto>(
        `/api/guardias/cortes/preview?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`,
      ),
    enabled: false,
    retry: 1,
  });

  const consultarVistaPrevia = async () => {
    if (!fechasValidas) return;

    await refetch();
  };

  const mensajeError =
    error instanceof Error
      ? error.message
      : "No fue posible consultar la vista previa del corte.";

  return (
    <div className="ga-layout">
      <main className="ga-main">
        <header className="ga-topbar">
          <div className="ga-topbar-title">
            <h1>Cortes de Guardia</h1>
            <p>Consulta, genera y administra las solicitudes de pago.</p>
          </div>

          <div className="ga-topbar-actions">
            <button
              type="button"
              className="ga-btn-cancel"
              onClick={() => navigate("/guardias")}
            >
              ← Volver a guardias
            </button>
          </div>
        </header>

        {/* ========================================= */}
        {/* GENERAR NUEVO CORTE */}
        {/* ========================================= */}

        <section className="ga-card">
          <div className="ga-card-header">
            <h2>Generar nuevo corte</h2>
          </div>

          <p>
            Selecciona un periodo para consultar las guardias pendientes de
            incluir en un corte.
          </p>

          <div className="ga-form-grid">
            <div className="ga-form-group">
              <label htmlFor="fechaInicio">Fecha inicial</label>
              <input
                id="fechaInicio"
                type="date"
                value={fechaInicio}
                max={fechaFin || undefined}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            </div>

            <div className="ga-form-group">
              <label htmlFor="fechaFin">Fecha final</label>
              <input
                id="fechaFin"
                type="date"
                value={fechaFin}
                min={fechaInicio || undefined}
                onChange={(e) => setFechaFin(e.target.value)}
              />
            </div>
          </div>

          {fechaInicio && fechaFin && fechaInicio > fechaFin && (
            <p className="ga-error-message">
              La fecha inicial no puede ser posterior a la fecha final.
            </p>
          )}

          <div className="ga-topbar-actions">
            <button
              type="button"
              className="ga-btn-primary"
              onClick={consultarVistaPrevia}
              disabled={!fechasValidas || isFetching}
            >
              {isFetching ? "Consultando..." : "Consultar vista previa"}
            </button>
          </div>
        </section>

        {/* ========================================= */}
        {/* ESTADO DE CONSULTA */}
        {/* ========================================= */}

        {isFetching && (
          <section className="ga-card">
            <p>Consultando guardias pendientes del periodo seleccionado...</p>
          </section>
        )}

        {isError && (
          <section className="ga-card">
            <h3>Error al consultar el corte</h3>
            <p className="ga-error-message">{mensajeError}</p>
          </section>
        )}

        {/* ========================================= */}
        {/* RESULTADOS DE VISTA PREVIA */}
        {/* ========================================= */}

        {vistaPrevia && !isFetching && (
          <>
            <section className="ga-card">
              <div className="ga-card-header">
                <h2>Resumen del periodo</h2>
              </div>

              <p>
                Periodo del{" "}
                <strong>{formatearFecha(vistaPrevia.fechaInicio)}</strong> al{" "}
                <strong>{formatearFecha(vistaPrevia.fechaFin)}</strong>
              </p>

              <div className="ga-stats-grid">
                <div className="ga-stat-card">
                  <span>Total de guardias</span>
                  <strong>{vistaPrevia.totalGuardias}</strong>
                </div>

                <div className="ga-stat-card">
                  <span>Colaboradores</span>
                  <strong>{vistaPrevia.totalColaboradores}</strong>
                </div>

                <div className="ga-stat-card">
                  <span>Monto total</span>
                  <strong>{formatearMoneda(vistaPrevia.montoTotal)}</strong>
                </div>
              </div>
            </section>

            <section className="ga-card">
              <div className="ga-card-header">
                <h2>Desglose por colaborador</h2>
              </div>

              {vistaPrevia.colaboradores.length === 0 ? (
                <p>
                  No existen guardias pendientes de incluir en un corte durante
                  este periodo.
                </p>
              ) : (
                <div className="ga-table-container">
                  <table className="ga-table">
                    <thead>
                      <tr>
                        <th>Colaborador</th>
                        <th>Correo</th>
                        <th>Guardias</th>
                        <th>Importe</th>
                      </tr>
                    </thead>

                    <tbody>
                      {vistaPrevia.colaboradores.map((colaborador) => (
                        <React.Fragment key={colaborador.usuarioId}>
                          <tr>
                            <td>
                              <strong>{colaborador.usuarioNombre}</strong>
                            </td>

                            <td>{colaborador.usuarioEmail || "Sin correo"}</td>

                            <td>{colaborador.totalGuardias}</td>

                            <td>
                              <strong>
                                {formatearMoneda(colaborador.montoTotal)}
                              </strong>
                            </td>
                          </tr>

                          <tr>
                            <td colSpan={4}>
                              <div className="ga-corte-detalle">
                                <strong>Detalle de guardias</strong>

                                <table className="ga-table ga-table-inner">
                                  <thead>
                                    <tr>
                                      <th>Fecha</th>
                                      <th>Tipo</th>
                                      <th>Importe</th>
                                    </tr>
                                  </thead>

                                  <tbody>
                                    {colaborador.guardias.map((guardia) => (
                                      <tr key={guardia.guardiaId}>
                                        <td>{formatearFecha(guardia.fecha)}</td>

                                        <td>
                                          {guardia.esGuardiaAdicional
                                            ? "Adicional"
                                            : "Ordinaria"}
                                        </td>

                                        <td>
                                          {formatearMoneda(guardia.montoPago)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* ========================================= */}
        {/* HISTORIAL DE CORTES */}
        {/* ========================================= */}

        <section className="ga-card">
          <div className="ga-card-header">
            <h2>Historial de cortes</h2>
          </div>

          <p>Aquí aparecerán los cortes generados y sus estados.</p>
        </section>
      </main>
    </div>
  );
};
