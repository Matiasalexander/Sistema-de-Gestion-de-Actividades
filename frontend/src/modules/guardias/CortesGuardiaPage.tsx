
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "../../services/api";
import {
  CorteDetalleModal,
  type GuardiaCorteDetalleDto,
} from "./components/CorteDetalleModal";

// ======================================================
// DTOs
// ======================================================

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

interface GuardiaCorteHistorialDto {
  id: number;
  folio: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  fechaCreacionUtc: string;
  fechaEnvioUtc: string | null;
  totalGuardias: number;
  totalColaboradores: number;
  montoTotal: number;
}

interface CrearGuardiaCorteDto {
  fechaInicio: string;
  fechaFin: string;
  observaciones: string | null;
}

interface GuardiaCorteCreadoDto {
  id: number;
  folio: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  totalGuardias: number;
  totalColaboradores: number;
  montoTotal: number;
  fechaCreacionUtc: string;
}

// ======================================================
// UTILIDADES
// ======================================================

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

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export const CortesGuardiaPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  const [corteSeleccionadoId, setCorteSeleccionadoId] =
    useState<number | null>(null);

  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeErrorCreacion, setMensajeErrorCreacion] =
    useState<string | null>(null);

  // ======================================================
  // VALIDACIÓN DE FECHAS
  // ======================================================

  const fechasValidas =
    fechaInicio !== "" &&
    fechaFin !== "" &&
    fechaInicio <= fechaFin;

  // ======================================================
  // HISTORIAL DE CORTES
  // ======================================================

  const {
    data: historialCortes,
    isLoading: cargandoHistorial,
    isError: errorHistorial,
    error: detalleErrorHistorial,
  } = useQuery<GuardiaCorteHistorialDto[]>({
    queryKey: ["guardias-cortes"],
    queryFn: () =>
      apiFetch<GuardiaCorteHistorialDto[]>("/api/guardias/cortes"),
  });

  // ======================================================
  // DETALLE DE CORTE
  // ======================================================

  const {
    data: detalleCorte,
    isLoading: cargandoDetalle,
    isError: errorDetalle,
    error: errorDetalleCorte,
  } = useQuery<GuardiaCorteDetalleDto>({
    queryKey: ["guardias-corte-detalle", corteSeleccionadoId],
    queryFn: () =>
      apiFetch<GuardiaCorteDetalleDto>(
        `/api/guardias/cortes/${corteSeleccionadoId}`
      ),
    enabled: corteSeleccionadoId !== null,
  });

  // ======================================================
  // VISTA PREVIA
  // ======================================================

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
        `/api/guardias/cortes/preview?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`
      ),
    enabled: false,
    retry: 1,
  });

  const mensajeError =
    error instanceof Error
      ? error.message
      : "No fue posible consultar la vista previa del corte.";

  // ======================================================
  // CREAR CORTE
  // ======================================================

  const crearCorteMutation = useMutation<
    GuardiaCorteCreadoDto,
    Error,
    CrearGuardiaCorteDto
  >({
    mutationFn: (payload) =>
      apiFetch<GuardiaCorteCreadoDto>(
        "/api/guardias/cortes",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      ),

    onSuccess: async (resultado) => {
      setMensajeExito(
        `Corte ${resultado.folio} generado correctamente.`
      );

      setMensajeErrorCreacion(null);

      await queryClient.invalidateQueries({
        queryKey: ["guardias-cortes"],
      });

      await refetch();
    },

    onError: (error) => {
      setMensajeErrorCreacion(error.message);
      setMensajeExito(null);
    },
  });

  // ======================================================
  // CONSULTAR VISTA PREVIA
  // ======================================================

  const consultarVistaPrevia = async () => {
    if (!fechasValidas) return;

    setMensajeExito(null);
    setMensajeErrorCreacion(null);

    await refetch();
  };

  // ======================================================
  // GENERAR CORTE
  // ======================================================

  const generarCorte = () => {
    if (!fechasValidas || !vistaPrevia) return;

    if (vistaPrevia.totalGuardias === 0) {
      setMensajeErrorCreacion(
        "No existen guardias elegibles para generar el corte."
      );
      return;
    }

    setMensajeExito(null);
    setMensajeErrorCreacion(null);

    const payload: CrearGuardiaCorteDto = {
      fechaInicio,
      fechaFin,
      observaciones: null,
    };

    crearCorteMutation.mutate(payload);
  };

  // ======================================================
  // RENDER
  // ======================================================

  return (
    <div className="ga-layout">
      <main className="ga-main">

        {/* ENCABEZADO */}

        <header className="ga-topbar">
          <div className="ga-topbar-title">
            <h1>Cortes de Guardia</h1>
            <p>
              Consulta, genera y administra las solicitudes de pago.
            </p>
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

        {/* GENERAR NUEVO CORTE */}

        <section className="ga-card">
          <div className="ga-card-header">
            <h2>Generar nuevo corte</h2>
          </div>

          <p>
            Selecciona un periodo para consultar las guardias pendientes
            de incluir en un corte.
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
              {isFetching
                ? "Consultando..."
                : "Consultar vista previa"}
            </button>
          </div>
        </section>

        {/* ESTADO DE CONSULTA */}

        {isFetching && (
          <section className="ga-card">
            <p>
              Consultando guardias pendientes del periodo seleccionado...
            </p>
          </section>
        )}

        {isError && (
          <section className="ga-card">
            <h3>Error al consultar el corte</h3>
            <p className="ga-error-message">{mensajeError}</p>
          </section>
        )}

        {/* RESULTADOS DE VISTA PREVIA */}

        {vistaPrevia && !isFetching && (
          <>
            {/* RESUMEN DEL PERIODO */}

            <section className="ga-card">
              <div className="ga-card-header">
                <h2>Resumen del periodo</h2>
              </div>

              <p>
                Periodo del{" "}
                <strong>
                  {formatearFecha(vistaPrevia.fechaInicio)}
                </strong>{" "}
                al{" "}
                <strong>
                  {formatearFecha(vistaPrevia.fechaFin)}
                </strong>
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
                  <strong>
                    {formatearMoneda(vistaPrevia.montoTotal)}
                  </strong>
                </div>
              </div>
            </section>

            {/* DESGLOSE POR COLABORADOR */}

            <section className="ga-card">
              <div className="ga-card-header">
                <h2>Desglose por colaborador</h2>
              </div>

              {vistaPrevia.colaboradores.length === 0 ? (
                <p>
                  No existen guardias pendientes de incluir en un corte
                  durante este periodo.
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
                              <strong>
                                {colaborador.usuarioNombre}
                              </strong>
                            </td>

                            <td>
                              {colaborador.usuarioEmail || "Sin correo"}
                            </td>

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
                                        <td>
                                          {formatearFecha(guardia.fecha)}
                                        </td>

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

            {/* GENERAR CORTE */}

            <section className="ga-card">
              <div className="ga-card-header">
                <h2>Generar corte</h2>
              </div>

              <div className="ga-stats-grid">
                <div className="ga-stat-card">
                  <span>Total de guardias</span>
                  <strong>{vistaPrevia.totalGuardias}</strong>
                </div>

                <div className="ga-stat-card">
                  <span>Importe del corte</span>
                  <strong>
                    {formatearMoneda(vistaPrevia.montoTotal)}
                  </strong>
                </div>
              </div>

              {mensajeErrorCreacion && (
                <p className="ga-error-message">
                  {mensajeErrorCreacion}
                </p>
              )}

              {mensajeExito && (
                <p>{mensajeExito}</p>
              )}

              <div className="ga-topbar-actions">
                <button
                  type="button"
                  className="ga-btn-primary"
                  onClick={generarCorte}
                  disabled={
                    vistaPrevia.totalGuardias === 0 ||
                    crearCorteMutation.isPending
                  }
                >
                  {crearCorteMutation.isPending
                    ? "Generando corte..."
                    : "Generar corte"}
                </button>
              </div>
            </section>
          </>
        )}

        {/* HISTORIAL DE CORTES */}

        <section className="ga-card">
          <div className="ga-card-header">
            <h2>Historial de cortes</h2>
          </div>

          {cargandoHistorial && (
            <p>Consultando historial de cortes...</p>
          )}

          {errorHistorial && (
            <p className="ga-error-message">
              {detalleErrorHistorial instanceof Error
                ? detalleErrorHistorial.message
                : "No fue posible consultar el historial."}
            </p>
          )}

          {!cargandoHistorial &&
            !errorHistorial &&
            (!historialCortes || historialCortes.length === 0) && (
              <p>No existen cortes registrados.</p>
            )}

          {historialCortes && historialCortes.length > 0 && (
            <div className="ga-table-container">
              <table className="ga-table">
                <thead>
                  <tr>
                    <th>Folio</th>
                    <th>Periodo</th>
                    <th>Guardias</th>
                    <th>Colaboradores</th>
                    <th>Monto total</th>
                    <th>Estado</th>
                    <th>Creación</th>
                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {historialCortes.map((corte) => (
                    <tr key={corte.id}>
                      <td>
                        <strong>{corte.folio}</strong>
                      </td>

                      <td>
                        {formatearFecha(corte.fechaInicio)}
                        {" al "}
                        {formatearFecha(corte.fechaFin)}
                      </td>

                      <td>{corte.totalGuardias}</td>

                      <td>{corte.totalColaboradores}</td>

                      <td>
                        <strong>
                          {formatearMoneda(corte.montoTotal)}
                        </strong>
                      </td>

                      <td>
                        <strong>{corte.estado}</strong>
                      </td>

                      <td>
                        {new Date(
                          corte.fechaCreacionUtc
                        ).toLocaleDateString("es-MX")}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="ga-btn-table"
                          onClick={() =>
                            setCorteSeleccionadoId(corte.id)
                          }
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* MODAL DE DETALLE */}

      {corteSeleccionadoId !== null && (
        <CorteDetalleModal
          detalle={detalleCorte}
          cargando={cargandoDetalle}
          error={
            errorDetalle
              ? errorDetalleCorte instanceof Error
                ? errorDetalleCorte.message
                : "No fue posible consultar el detalle del corte."
              : null
          }
          onClose={() => setCorteSeleccionadoId(null)}
        />
      )}
    </div>
  );
};
