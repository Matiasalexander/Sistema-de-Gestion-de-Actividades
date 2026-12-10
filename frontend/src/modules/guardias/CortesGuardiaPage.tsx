import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, API_BASE_URL, tokenStorage } from "../../services/api";
import {
  CorteDetalleModal,
  type GuardiaCorteDetalleDto,
} from "./components/CorteDetalleModal";

import { createPortal } from "react-dom";
import "../../styles/CortesGuardiaPage.css";
import { EyeIcon, FileText, Mail } from "lucide-react";

// ======================================================
// DTOs
// ======================================================

const ESTADOS_CORTE = {
  PENDIENTE: "PENDIENTE",
  SOLICITADO: "SOLICITADO",
  PAGADO: "PAGADO",
} as const; //solo lectura
type EstadoCorte = (typeof ESTADOS_CORTE)[keyof typeof ESTADOS_CORTE];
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

interface EnviarCorteCorreoResponse {
  mensaje: string;
  id: number;
  folio: string;
  estado: string;
  fechaEnvioUtc: string;
  destinatariosCorreo: string;
}

// INTERFACE DE LOS BOTONES 3 PUNTOS
interface AccionesCorteProps {
  corte: any;
  onVerDetalles: () => void;
  onDescargarPdf: () => void;
  onEnviarCorreo: () => void;
  correoEnviado: boolean;
  enviando: boolean;
}

function AccionesCorteMenu({
  corte,
  onVerDetalles,
  onDescargarPdf,
  onEnviarCorreo,
  correoEnviado,
  enviando,
}: AccionesCorteProps) {
  const [abierto, setAbierto] = useState(false);
  const [posicion, setPosicion] = useState({
    top: 0,
    right: 0,
  });

  const botonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const abrirMenu = () => {
    if (!botonRef.current) return;

    const rect = botonRef.current.getBoundingClientRect();

    setPosicion({
      top: Math.min(rect.bottom + 6, window.innerHeight - 155),
      right: Math.max(8, window.innerWidth - rect.right),
    });

    setAbierto((prev) => !prev);
  };

  useEffect(() => {
    if (!abierto) return;

    const cerrarMenu = (event: MouseEvent) => {
      const target = event.target as Node;

      if (
        !botonRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setAbierto(false);
      }
    };

    const cerrarEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAbierto(false);
      }
    };

    const cerrarPorScroll = () => setAbierto(false);

    document.addEventListener("mousedown", cerrarMenu);
    document.addEventListener("keydown", cerrarEscape);
    window.addEventListener("scroll", cerrarPorScroll, true);

    return () => {
      document.removeEventListener("mousedown", cerrarMenu);
      document.removeEventListener("keydown", cerrarEscape);
      window.removeEventListener("scroll", cerrarPorScroll, true);
    };
  }, [abierto]);

  const ejecutarAccion = (accion: () => void) => {
    setAbierto(false);
    accion();
  };

  return (
    <>
      <button
        ref={botonRef}
        type="button"
        className="ga-btn-menu-acciones"
        onClick={abrirMenu}
        aria-label="Opciones del corte"
        aria-expanded={abierto}
        title="Más opciones"
      >
        <span>⋮</span>
      </button>

      {abierto &&
        createPortal(
          <div
            ref={menuRef}
            className="ga-menu-acciones"
            style={{
              position: "fixed",
              top: posicion.top,
              right: posicion.right,
            }}
          >
            <button type="button" onClick={() => ejecutarAccion(onVerDetalles)}>
              <span className="ga-menu-icon">
                <EyeIcon color="blue" />
              </span>
              Ver detalles
            </button>

            <button
              type="button"
              onClick={() => ejecutarAccion(onDescargarPdf)}
            >
              <span className="ga-menu-icon">
                <FileText color="red" />
              </span>
              Descargar PDF
            </button>

            <div className="ga-menu-divider" />

            <button
              type="button"
              disabled={correoEnviado || enviando}
              onClick={() => ejecutarAccion(onEnviarCorreo)}
            >
              <span className="ga-menu-icon">
                <Mail color="green" />
              </span>

              {correoEnviado
                ? "Correo enviado"
                : enviando
                  ? "Enviando..."
                  : "Enviar por correo"}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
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

//FUNCIÓN DE DESCARGA
const descargarPdfCorte = async (corteId: number) => {
  try {
    const token = tokenStorage.getAccess();

    if (!token) {
      throw new Error("No se encontró la sesión de usuario.");
    }

    const response = await fetch(
      `${API_BASE_URL}/api/guardias/cortes/${corteId}/pdf`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (!response.ok) {
      throw new Error(
        `Error HTTP ${response.status}: No fue posible descargar el PDF.`,
      );
    }

    const blob = await response.blob();

    const url = window.URL.createObjectURL(blob);

    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download = `Corte-${corteId}.pdf`;

    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();

    window.setTimeout(() => {
      window.URL.revokeObjectURL(url);
    }, 1000);
  } catch (error) {
    console.error("Error al descargar PDF:", error);

    alert(
      error instanceof Error
        ? error.message
        : "Error inesperado al descargar el PDF.",
    );
  }
};

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export const CortesGuardiaPage: React.FC = () => {
  const getStatusClass = (estado: string) => {
    const estadoNormalizado = estado.toLowerCase();
    const clases = ["status-pendiente", "status-solicitado", "status-pagado"];
    return (
      clases.find((c) => c.includes(estadoNormalizado)) || "status-default"
    );
  };
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  const [corteSeleccionadoId, setCorteSeleccionadoId] = useState<number | null>(
    null,
  );

  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeErrorCreacion, setMensajeErrorCreacion] = useState<
    string | null
  >(null);

  //MENSAJES DE ENVÍO DE CORREO
  const [mensajeExitoCorreo, setMensajeExitoCorreo] = useState<string | null>(
    null,
  );

  const [mensajeErrorCorreo, setMensajeErrorCorreo] = useState<string | null>(
    null,
  );
  // ======================================================
  // VALIDACIÓN DE FECHAS
  // ======================================================

  const fechasValidas =
    fechaInicio !== "" && fechaFin !== "" && fechaInicio <= fechaFin;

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
    queryFn: () => apiFetch<GuardiaCorteHistorialDto[]>("/api/guardias/cortes"),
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
        `/api/guardias/cortes/${corteSeleccionadoId}`,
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
        `/api/guardias/cortes/preview?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`,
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
      apiFetch<GuardiaCorteCreadoDto>("/api/guardias/cortes", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    onSuccess: async (resultado) => {
      setMensajeExito(`Corte ${resultado.folio} generado correctamente.`);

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
  // ENVIAR CORTE POR CORREO
  // ======================================================

  const enviarCorreoMutation = useMutation<
    EnviarCorteCorreoResponse,
    Error,
    number
  >({
    mutationFn: (corteId) =>
      apiFetch<EnviarCorteCorreoResponse>(
        `/api/guardias/cortes/${corteId}/enviar-correo`,
        {
          method: "POST",
        },
      ),

    onSuccess: async (resultado) => {
      setMensajeExitoCorreo(`${resultado.mensaje} Folio: ${resultado.folio}.`);

      setMensajeErrorCorreo(null);

      await queryClient.invalidateQueries({
        queryKey: ["guardias-cortes"],
      });

      if (corteSeleccionadoId !== null) {
        await queryClient.invalidateQueries({
          queryKey: ["guardias-corte-detalle", corteSeleccionadoId],
        });
      }
    },

    onError: (error) => {
      setMensajeErrorCorreo(error.message);
      setMensajeExitoCorreo(null);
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
        "No existen guardias elegibles para generar el corte.",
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
  // CONFIRMAR Y ENVIAR CORTE POR CORREO
  // ======================================================

  const enviarCortePorCorreo = (corte: GuardiaCorteHistorialDto) => {
    if (corte.fechaEnvioUtc) {
      setMensajeErrorCorreo("Este corte ya fue enviado por correo.");
      return;
    }

    const confirmar = window.confirm(
      `¿Deseas enviar el corte por correo a Recursos Humanos?\n\n` +
        "Se adjuntará el PDF del corte.",
    );

    if (!confirmar) return;

    setMensajeExitoCorreo(null);
    setMensajeErrorCorreo(null);

    enviarCorreoMutation.mutate(corte.id);
  };

  // ======================================================
  // RENDER
  // ======================================================

  return (
    <div className="ga-layout cortes-guardia-page">
      <main className="ga-main cortes-guardia-main">
        {/* ENCABEZADO */}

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

        {/* GENERAR NUEVO CORTE */}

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
              className="ga-btn-pr"
              onClick={consultarVistaPrevia}
              disabled={!fechasValidas || isFetching}
            >
              {isFetching ? "Consultando..." : "Consultar vista previa"}
            </button>
          </div>
        </section>

        {/* ESTADO DE CONSULTA */}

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

        {/* RESULTADOS DE VISTA PREVIA */}

        {vistaPrevia && !isFetching && (
          <>
            {/* RESUMEN DEL PERIODO */}

            {/* DESGLOSE POR COLABORADOR */}

            <section className="ga-card">
              <div className="ga-card-header">
                <h2>Desglose por colaborador</h2>
              </div>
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
              {/* GENERAR CORTE */}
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
                  <strong>{formatearMoneda(vistaPrevia.montoTotal)}</strong>
                </div>
              </div>

              {mensajeErrorCreacion && (
                <p className="ga-error-message">{mensajeErrorCreacion}</p>
              )}

              {mensajeExito && <p>{mensajeExito}</p>}

              <div className="ga-topbar-actions">
                <button
                  type="button"
                  className="ga-btn-pr"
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

          {mensajeExitoCorreo && (
            <p className="ga-success-message">{mensajeExitoCorreo}</p>
          )}

          {mensajeErrorCorreo && (
            <p className="ga-error-message">{mensajeErrorCorreo}</p>
          )}

          {cargandoHistorial && <p>Consultando historial de cortes...</p>}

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
                        {formatearFecha(corte.fechaInicio)}
                        {" al "}
                        {formatearFecha(corte.fechaFin)}
                      </td>

                      <td>{corte.totalGuardias}</td>

                      <td>{corte.totalColaboradores}</td>

                      <td>
                        <strong>{formatearMoneda(corte.montoTotal)}</strong>
                      </td>

                      <td>
                        <strong
                          className={`badge-status ${getStatusClass(corte.estado)}`}
                        >
                          {corte.estado}
                        </strong>
                      </td>

                      <td>
                        {new Date(corte.fechaCreacionUtc).toLocaleDateString(
                          "es-MX",
                        )}
                      </td>

                      <td>
                        <div className="ga-table-actions">
                          <AccionesCorteMenu
                            corte={corte}
                            onVerDetalles={() =>
                              setCorteSeleccionadoId(corte.id)
                            }
                            onDescargarPdf={() => descargarPdfCorte(corte.id)}
                            onEnviarCorreo={() => enviarCortePorCorreo(corte)}
                            correoEnviado={Boolean(corte.fechaEnvioUtc)}
                            enviando={
                              enviarCorreoMutation.isPending &&
                              enviarCorreoMutation.variables === corte.id
                            }
                          />
                        </div>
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
