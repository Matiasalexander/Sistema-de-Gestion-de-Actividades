import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { apiFetch, UsuarioLista, type UnidadItem } from "../../services/api";
import ModalNuevaActividad from "../../modules/guardias/components/ModalNuevaActividad";
import "../../styles/GuardiasPage.css";
//.
import {
  GuardiaDto,
  CreateGuardiaDto,
  DetalleGuardiaDto,
} from "../guardias/types/guardias.types";
import ModalGuardiaAdicional from "./components/ModalGuardiaAdicional";
import {
  Shield,
  SquarePlus,
  CircleDollarSign,
  FileSpreadsheet,
  CalendarDaysIcon,
  Check,
  Clock,
  Briefcase,
} from "lucide-react";

//import Modal Confirmar Pago
import ModalConfirmarPago from "./components/ModalConfirmarPago";

//DTOS

const ESTADOS_ACTIVIDAD = {
  PENDIENTE: "PENDIENTE",
  COMPLETADA: "COMPLETADA",
} as const;
type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[keyof typeof ESTADOS_ACTIVIDAD];
const ESTILO_ESTADO_ACTIVIDAD: Record<string, string> = {
  [ESTADOS_ACTIVIDAD.PENDIENTE]: "ga-estado-pendiente",
  [ESTADOS_ACTIVIDAD.COMPLETADA]: "ga-estado-completada",
};
const getEstadoActividadClass = (estado?:string):string=>{
  if (!estado) return "ga-estado-default";
  return ESTILO_ESTADO_ACTIVIDAD[estado.toUpperCase()]??"ga-estado-default";
}

//ESTADOS CORTE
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
  ubicacionId?: number | null;
  ubicacionNombre?: string | null;
}

interface UbicacionItem {
  id: number;
  unidadId: number;
  unidadNombre: string;
  nombre: string;
  direccion?: string | null;
  activa: boolean;
}
const formatearFechaLocal = (fecha: Date): string => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
};

export const GuardiasPage: React.FC = () => {
  const [modalNuevaActividadAbierto, setModalNuevaActividadAbierto] =
  useState(false);
  const getStatusClass = (estado: string) => {
    const estadoNormalizado = estado.toLowerCase();
    const clases = ["status-pendiente", "status-solicitado", "status-pagado"];
    return (
      clases.find((c) => c.includes(estadoNormalizado)) || "status-default"
    );
  };
  //hooks
  const navigate = useNavigate();
  //componente para obtener unidades
  const { data: unidades = [], isLoading: cargandoUnidades } = useQuery<
    UnidadItem[]
  >({
    queryKey: ["unidades"],
    queryFn: () => apiFetch<UnidadItem[]>("/api/unidades"),
    
  });
  
  //ESTADO PARA LA NUEVA ACTIVIDAD DENTO DEL MODAL DE DETALLE
  const [nuevaActividadTexto, setNuevaActividadTexto] = useState("");
  //VINCULAR ACTIVIDAD A LA GUARDIA ABIERTA
  const agregarActividadMutation = useMutation({
    mutationFn: async ({
      guardiaId,
      titulo,
    }: {
      guardiaId: number;
      titulo: string;
    }) => {
      return apiFetch(`/api/guardias/${guardiaId}/actividades`, {
        method: "POST",
        body: JSON.stringify({
          titulo,
          horaRegistro: new Date().toLocaleTimeString("es-ES", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          completada: true,
          guardiaId,
        }),
      });
    },
    onSuccess: async () => {
      setNuevaActividadTexto("");
      // Refrescamos el detalle de la guardia actual
      if (guardiaDetalle) {
        const actualizado = await apiFetch<DetalleGuardiaDto>(
          `/api/guardias/${guardiaDetalle.id}`,
        );
        setGuardiaDetalle(actualizado);
      }
      queryClient.invalidateQueries({ queryKey: ["guardias"] });
    },
  });
  //OBTENER UNIDAD
  const { usuario, unidadActivaId, tienePermiso } = useAuth();
  const queryClient = useQueryClient();

  //consulta los usuarios para obtener los IDS reales
  const { data: directorio = [] } = useQuery<UsuarioLista[]>({
    queryKey: ["directorio"],
    queryFn: () => apiFetch<UsuarioLista[]>("/api/usuarios/directorio"),
  });
  //estados de la actividad

  //ESTADOS DE LA GUARDIA AUTORIZADA
  const [guardiaAdicionalAutorizada, setGuardiaAdicionalAutorizada] =
    useState(false);

  //modales de autorización de guardia adicional
  const [modalGuardiaAdicional, setModalGuardiaAdicional] = useState(false);
  const [motivoGuardiaAdicional, setMotivoGuardiaAdicional] = useState("");

  //MODAL DE CONFIRMACIÓN DE PAGO
  const [guardiaPagoSeleccionada, setGuardiaPagoSeleccionada] =
    useState<GuardiaDto | null>(null);

  const [modalConfirmarPago, setModalConfirmarPago] = useState(false);

  // Estados de vista y control
  const [vistaActiva, setVistaActiva] = useState<
    "calendario" | "todas" | "mis-guardias"
  >("calendario");
  const [busqueda, setBusqueda] = useState<string>("");
  const [fechaSeleccionada, setFechaSeleccionada] = useState<Date>(new Date());
  const [mesActual, setMesActual] = useState<Date>(new Date());

  // Estados de modales
  const [modalCrearAbierto, setModalCrearAbierto] = useState<boolean>(false);
  const [guardiaDetalle, setGuardiaDetalle] =
    useState<DetalleGuardiaDto | null>(null);

  // Formulario nueva guardia
  const [nuevoForm, setNuevoForm] = useState<{
    titulo: string;
    unidadId: number;
    ubicacionId: number | null;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    usuarioId: number;

    observaciones: string;
    esDiaFestivo: boolean;
    motivoDiaFestivo: string;
  }>({
    titulo: "",
    unidadId: unidadActivaId || 0,
    ubicacionId: null,
    fecha: new Date().toISOString().slice(0, 10),
    horaInicio: "08:00",
    horaFin: "16:00",
    usuarioId: usuario?.id || 0,
    observaciones: "",
    esDiaFestivo: false,
    motivoDiaFestivo: "",
  });

  // Consulta de ubicaciones (debe ir después de nuevoForm)
  const {
    data: ubicaciones = [],
    isLoading: cargandoUbicaciones,
  } = useQuery<UbicacionItem[]>({
    queryKey: ["ubicaciones", nuevoForm.unidadId],
    queryFn: () =>
      apiFetch<UbicacionItem[]>(
        `/api/unidades/${nuevoForm.unidadId}/ubicaciones`,
      ),
    enabled: modalCrearAbierto && nuevoForm.unidadId > 0,
  });

  useEffect(() => {
    if (!usuario?.id) return;

    setNuevoForm((prev) => ({
      ...prev,
      usuarioId: usuario.id,
    }));
  }, [usuario?.id]);

  const esDiaLaboral = useMemo(() => {
    if (!nuevoForm.fecha) return false;
    const fecha = new Date(`${nuevoForm.fecha}T00:00:00`);
    const diaSemana = fecha.getDay();
    return diaSemana !== 0 && diaSemana !== 6;
  }, [nuevoForm.fecha]);

  // Query React Query con apiFetch (gestiona automáticamente el token JWT)
  const {
    data: guardias = [],
    isLoading: cargando,
    error,
  } = useQuery<GuardiaDto[]>({
    queryKey: ["guardias", vistaActiva],
    queryFn: () => {
      const endpoint =
        vistaActiva === "mis-guardias"
          ? "/api/guardias/mis-guardias"
          : "/api/guardias";
      return apiFetch<GuardiaDto[]>(endpoint);
    },
  });

  //Detectar si hay un colaborador haciendo guardia
  const guardiaExistenteDelUsuario = useMemo(() => {
    const fechaSeleccionada = nuevoForm.fecha;

    if (!fechaSeleccionada) return null;

    return (
      guardias.find((guardia) => {
        const fechaGuardia = guardia.fecha?.slice(0, 10);

        return (
          fechaGuardia === fechaSeleccionada &&
          guardia.esGuardiaAdicional !== true
        );
      }) ?? null
    );
  }, [guardias, nuevoForm.fecha]);

  // Mutación para creación de guardia (POST /api/guardias)
  const crearGuardiaMutation = useMutation({
    mutationFn: (form: typeof nuevoForm) => {
      const payload: CreateGuardiaDto = {
        titulo: form.titulo.trim(),
        unidadId: Number(form.unidadId),
        ubicacionId: form.ubicacionId,
        fecha: form.fecha,
        esDiaFestivo: form.esDiaFestivo,
        motivoDiaFestivo: form.esDiaFestivo
          ? form.motivoDiaFestivo.trim()
          : null,
        esGuardiaAdicional: guardiaAdicionalAutorizada,
        motivoGuardiaAdicional: guardiaAdicionalAutorizada
          ? motivoGuardiaAdicional.trim()
          : null,
      };

      console.log("PAYLOAD GUARDIA:", payload);
      return apiFetch<GuardiaDto>("/api/guardias", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["guardias"] });
      setModalCrearAbierto(false);
      setNuevoForm({
        titulo: "",
        unidadId: unidadActivaId || 0,
        ubicacionId: null,
        fecha: new Date().toISOString().slice(0, 10),
        horaInicio: "08:00",
        horaFin: "16:00",
        usuarioId: directorio[0]?.id || 1,
        observaciones: "",
        esDiaFestivo: false,
        motivoDiaFestivo: "",
      });
    },

    onError: (err: any) => {
      console.error("Detalle del error 400:", err);
      alert(err.message || "Error al guardar la guardia");
    },
  });
  //MUTATION PARA MODAL DE CONFIRMACIÓN.
  const confirmarPagoMutation = useMutation({
    mutationFn: (guardiaId: number) =>
      apiFetch(`/api/guardias/${guardiaId}/confirmar-pago`, {
        method: "POST",
      }),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["guardias"],
      });

      setModalConfirmarPago(false);
      setGuardiaPagoSeleccionada(null);
    },

    onError: (err: any) => {
      alert(err.message || "No se pudo confirmar la recepción del pago.");
    },
  });

  // GET /api/guardias/{id}
  const handleVerDetalle = async (id: number) => {
    try {
      const detalle = await apiFetch<DetalleGuardiaDto>(`/api/guardias/${id}`);
      setGuardiaDetalle(detalle);
    } catch (err: any) {
      alert(err.message || "No se pudo obtener el detalle de la guardia");
    }
  };

  const handleAbrirConfirmacionPago = (guardia: GuardiaDto) => {
    setGuardiaPagoSeleccionada(guardia);
    setModalConfirmarPago(true);
  };

  const handleCerrarConfirmacionPago = () => {
    if (confirmarPagoMutation.isPending) return;

    setModalConfirmarPago(false);
    setGuardiaPagoSeleccionada(null);
  };

  const handleSubmitCrear = (e: React.FormEvent) => {
    e.preventDefault();

    // Regla de negocio: lunes a viernes requieren día festivo
    if (esDiaLaboral && !nuevoForm.esDiaFestivo) {
      alert("Las guardias de lunes a viernes requieren marcar Día festivo.");
      return;
    }

    // Todo día festivo requiere una justificación
    if (nuevoForm.esDiaFestivo && !nuevoForm.motivoDiaFestivo.trim()) {
      alert("Debes proporcionar el motivo del día festivo.");
      return;
    }

    // Validar guardia existente y autorización
    if (guardiaExistenteDelUsuario && !guardiaAdicionalAutorizada) {
      setMotivoGuardiaAdicional("");
      setModalGuardiaAdicional(true);
      return;
    }

    // Validar que exista una justificación para la guardia adicional
    if (
      guardiaExistenteDelUsuario &&
      guardiaAdicionalAutorizada &&
      !motivoGuardiaAdicional.trim()
    ) {
      alert("Debes proporcionar el motivo de la guardia adicional.");
      setModalGuardiaAdicional(true);
      return;
    }

    crearGuardiaMutation.mutate(nuevoForm);
  };

  // Filtrado de guardias para el día seleccionado en el calendario
  const guardiasDelDia = useMemo(() => {
    const fechaFiltroStr = formatearFechaLocal(fechaSeleccionada);

    return guardias.filter((g) => g.fecha?.slice(0, 10) === fechaFiltroStr);
  }, [guardias, fechaSeleccionada]);

  // Filtrado por buscador (incluye ubicación)
  const guardiasFiltradas = useMemo(() => {
    if (!busqueda.trim()) return guardias;

    const query = busqueda.toLowerCase();

    return guardias.filter(
      (g) =>
        g.titulo.toLowerCase().includes(query) ||
        g.unidadNombre.toLowerCase().includes(query) ||
        (g.ubicacionNombre &&
          g.ubicacionNombre.toLowerCase().includes(query)) ||
        (g.usuarioAsignado &&
          g.usuarioAsignado.toLowerCase().includes(query)),
    );
  }, [guardias, busqueda]);

  // Cuadrícula mensual
  const generarDiasCalendario = () => {
    const anio = mesActual.getFullYear();
    const mes = mesActual.getMonth();
    const primerDiaSemana = new Date(anio, mes, 1).getDay();
    const diaInicio = primerDiaSemana === 0 ? 6 : primerDiaSemana - 1;
    const totalDiasMes = new Date(anio, mes + 1, 0).getDate();
    const totalDiasMesAnterior = new Date(anio, mes, 0).getDate();

    const celdas = [];
    for (let i = diaInicio - 1; i >= 0; i--) {
      celdas.push({
        dia: totalDiasMesAnterior - i,
        mesOffset: -1,
        actual: false,
      });
    }
    for (let i = 1; i <= totalDiasMes; i++) {
      celdas.push({ dia: i, mesOffset: 0, actual: true });
    }
    const restantes =
      35 - celdas.length > 0 ? 35 - celdas.length : 42 - celdas.length;
    for (let i = 1; i <= restantes; i++) {
      celdas.push({ dia: i, mesOffset: 1, actual: false });
    }
    return celdas;
  };

  const cambiarMes = (offset: number) => {
    setMesActual(
      new Date(mesActual.getFullYear(), mesActual.getMonth() + offset, 1),
    );
  };
  //verificar guardia existente
  const verificarGuardiaExistente = (usuarioId: number, fecha: string) => {
    const existente = guardias.find((guardia) => {
      const idUsuario = Number(guardia.usuarioId ?? guardia.idUsuario);

      return idUsuario === usuarioId && guardia.fecha.slice(0, 10) === fecha;
    });

    if (existente) {
      setMotivoGuardiaAdicional("");
      setModalGuardiaAdicional(true);
    } else {
      setModalGuardiaAdicional(false);
    }
  };

  return (
    <div className="ga-layout">
      {/* Contenedor Principal */}
      <main className="ga-main">
        {/* Barra Superior */}
        <header className="ga-topbar">
          <div className="ga-topbar-title">
            <h1>Panel de Control de Guardias</h1>
            <p>Vista general de actividades y asignaciones</p>
          </div>

          <div className="ga-topbar-actions">
            <div className="ga-search">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="Buscar guardias, ubicaciones, personal..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="ga-btn-primary"
              onClick={() => setModalCrearAbierto(true)}
            >
              <span>+ Nueva Guardia</span>
            </button>
          </div>
        </header>

        {/* Vista: Calendario y Dashboard */}
        {vistaActiva === "calendario" ? (
          <div className="ga-dashboard-content">
            {/* Columna Izquierda: Calendario & KPIs */}
            <div className="ga-col-left">
              <div className="ga-card ga-calendar-card">
                <div className="ga-card-header">
                  <h2>Calendario</h2>
                  <div className="ga-calendar-controls">
                    <div className="ga-btn-group">
                      <button type="button" onClick={() => cambiarMes(-1)}>
                        &lt;
                      </button>
                      <button
                        type="button"
                        onClick={() => setMesActual(new Date())}
                      >
                        Hoy
                      </button>
                      <button type="button" onClick={() => cambiarMes(1)}>
                        &gt;
                      </button>
                    </div>
                    <span className="ga-current-month">
                      {mesActual.toLocaleString("es-ES", {
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                    <div className="ga-view-toggles">
                      <button type="button" className="active">
                        Mes
                      </button>
                      <button type="button">Semana</button>
                      <button type="button">Día</button>
                    </div>
                  </div>
                </div>

                <div className="ga-calendar-weekdays">
                  <div>Lun</div>
                  <div>Mar</div>
                  <div>Mié</div>
                  <div>Jue</div>
                  <div>Vie</div>
                  <div>Sáb</div>
                  <div className="ga-weekday-sun">Dom</div>
                </div>

                <div className="ga-calendar-grid">
                  {generarDiasCalendario().map((item, idx) => {
                    // Construir la fecha real de la celda,
                    // incluyendo los días de meses anteriores y siguientes.
                    const fechaCelda = new Date(
                      mesActual.getFullYear(),
                      mesActual.getMonth() + item.mesOffset,
                      item.dia,
                    );

                    const diaDateStr = formatearFechaLocal(fechaCelda);

                    // Obtener todas las guardias correspondientes a ese día.
                    const guardiasDeLaCelda = guardias.filter(
                      (g) => g.fecha?.slice(0, 10) === diaDateStr,
                    );

                    const tieneGuardia = guardiasDeLaCelda.length > 0;
                    const esHoy =
                      item.actual &&
                      item.dia === fechaSeleccionada.getDate() &&
                      mesActual.getMonth() === fechaSeleccionada.getMonth();

                    return (
                      <div
                        key={idx}
                        className={`ga-calendar-cell ${!item.actual ? "ga-cell-muted" : ""} ${esHoy ? "ga-cell-active" : ""}`}
                        onClick={() => {
                          if (item.actual) {
                            setFechaSeleccionada(
                              new Date(
                                mesActual.getFullYear(),
                                mesActual.getMonth(),
                                item.dia,
                              ),
                            );
                          }
                        }}
                      >
                        <span>{item.dia}</span>
                        {tieneGuardia && (
                          <div className="ga-calendar-guardias">
                            {guardiasDeLaCelda.slice(0, 2).map((guardia) => (
                              <span
                                key={guardia.id}
                                className={`ga-calendar-guardia ${
                                  guardia.esGuardiaAdicional
                                    ? "ga-calendar-guardia-adicional"
                                    : "ga-calendar-guardia-principal"
                                }`}
                                title={
                                  guardia.esGuardiaAdicional
                                    ? `${guardia.usuarioNombre} - Guardia adicional`
                                    : `${guardia.usuarioNombre} - Guardia principal`
                                }
                              >
                                {guardia.usuarioNombre || "Sin nombre"}
                              </span>
                            ))}

                            {guardiasDeLaCelda.length > 2 && (
                              <span className="ga-calendar-mas">
                                +{guardiasDeLaCelda.length - 2} más
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Fila de 4 Indicadores (KPIs) */}
              <div className="ga-kpi-row">
                <div className="ga-kpi-card">
                  <div className="ga-kpi-header">
                    <span>Guardias del mes</span>
                    <div className="ga-kpi-icon ga-kpi-blue">
                      <CalendarDaysIcon />
                    </div>
                  </div>
                  <div className="ga-kpi-value">{guardias.length}</div>
                </div>

                <div className="ga-kpi-card">
                  <div className="ga-kpi-header">
                    <span>Guardias activas</span>
                    <div className="ga-kpi-icon ga-kpi-purple">
                      <Shield />
                    </div>
                  </div>
                  <div className="ga-kpi-value">
                    {guardias.filter((g) => g.estado === "Activa").length}
                  </div>
                </div>

                <div className="ga-kpi-card">
                  <div className="ga-kpi-header">
                    <span>Pendientes de corte</span>
                    <div className="ga-kpi-icon ga-kpi-teal">
                      <Check />
                    </div>
                  </div>
                  <div className="ga-kpi-value">
                    {
                      guardias.filter(
                        (g) => g.estado === "Pendiente" || !g.idCorte,
                      ).length
                    }
                  </div>
                </div>

                <div className="ga-kpi-card">
                  <div className="ga-kpi-header">
                    <span>Horas estimadas</span>
                    <div className="ga-kpi-icon ga-kpi-purple">
                      <Clock />
                    </div>
                  </div>
                  <div className="ga-kpi-value">96h</div>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Guardias de Hoy & Acciones Rápidas */}
            <div className="ga-col-right">
              <div className="ga-card ga-today-card">
                <div className="ga-card-header">
                  <div>
                    <h2>Guardias de hoy</h2>
                    <span className="ga-date-sub">
                      {fechaSeleccionada.toLocaleDateString("es-ES", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <div className="ga-appointments-list">
                  {guardiasDelDia.length === 0 ? (
                    <div className="ga-empty-state">
                      No hay guardias programadas para este día.
                    </div>
                  ) : (
                    guardiasDelDia.map((g) => (
                      <div
                        key={g.id}
                        className={`ga-appointment-item ga-border-${g.estado}`}
                        onClick={() => handleVerDetalle(g.id)}
                      >
                        <div className="ga-app-time">{g.fecha}</div>
                        <div className="ga-app-content">
                          <div className="ga-app-title">{g.titulo}</div>
                          <div className="ga-app-location">
                            {g.unidadNombre}
                            {g.ubicacionNombre && ` · ${g.ubicacionNombre}`}
                          </div>
                          <span className={`ga-app-pill ga-pill-${g.estado}`}>
                            {g.usuarioNombre ||
                              g.usuarioAsignado ||
                              "Sin asignar"}
                          </span>
                        </div>
                        <div className="ga-app-avatar">
                          {g.usuarioAsignado
                            ? g.usuarioAsignado.charAt(0)
                            : "A"}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  className="ga-see-all-link"
                  onClick={() => setVistaActiva("todas")}
                >
                  Ver todas las guardias &gt;
                </button>
              </div>

              {/* Acciones Rápidas */}
              <div className="ga-card ga-quick-card">
                <div className="ga-card-header">
                  <h2>Acciones rápidas</h2>
                </div>
                <div className="ga-quick-grid">
                  <button
                    type="button"
                    className="ga-quick-btn"
                    onClick={() => setVistaActiva("mis-guardias")}
                  >
                    <div className="ga-quick-icon">
                      <Shield color="blue" />
                    </div>
                    <span>Mis guardias</span>
                  </button>
                <button
  type="button"
  className="ga-quick-btn"
  onClick={() => setModalNuevaActividadAbierto(true)}
>
  <div className="ga-quick-icon">
    <SquarePlus color="blue" />
  </div>
  <span>Nueva actividad</span>
</button>
 <button
                    type="button"
                    className="ga-quick-btn"
                    onClick={() => navigate("/guardias/cortes")}
                  >
                    <div className="ga-quick-icon">
                      <CircleDollarSign color="green" />
                    </div>
                    <span>Ver cortes</span>
                  </button>
                 
                 <button
                 type="button"
                 className="ga-quick-btn"
                 onClick={()=>navigate("/guardias/reportes")}
                 >
                  <div className="ga-quick-icon">
                    <FileSpreadsheet color="green"/>
                  </div>
                  Reportes
                 </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Vista de Listado Tabular */
          <div className="ga-card ga-full-list-card">
            <div className="ga-card-header">
              <div className="ga-topbar-actions">
                <button
                  type="button"
                  className="ga-btn-cancel"
                  onClick={() => {
                    setVistaActiva("calendario");
                    setBusqueda(""); // opcional: limpia el filtro de búsqueda
                  }}
                >
                  ← Volver a guardias
                </button>
              </div>
              <h2>
                {vistaActiva === "mis-guardias"
                  ? "Mis Guardias Asignadas"
                  : "Listado General de Guardias"}
              </h2>

              <span className="ga-date-sub">
                {guardiasFiltradas.length} registros cargados
              </span>
            </div>

            {cargando ? (
              <p className="ga-loading-text">Cargando datos desde la API...</p>
            ) : error ? (
              <p className="ga-error-text">
                No se pudieron cargar las guardias.
              </p>
            ) : guardiasFiltradas.length === 0 ? (
              <div className="ga-empty-state">
                No se encontraron guardias registradas.
              </div>
            ) : (
              <div className="ga-table-wrapper">
                <table className="ga-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Horario</th>
                      <th>Personal Asignado</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guardiasFiltradas.map((g) => (
                      <tr key={g.id}>
                        <td>{g.fecha}</td>
                        <td>
                          {g.horaInicio || "08:00"} - {g.horaFin || "16:00"}
                        </td>
                        <td>
                          {g.usuarioNombre ||
                            g.usuarioAsignado ||
                            "Sin asignar"}
                        </td>
                        <td>
                           <strong
                          className={`badge-status ${getStatusClass(g.estadoPago)}`}
                        >
                            {g.estadoPago}
                          </strong>
                        </td>
                        <td>
                          <div className="ga-table-actions">
                            <button
                              type="button"
                              className="ga-btn-table"
                              onClick={() => handleVerDetalle(g.id)}
                            >
                              Ver Detalle
                            </button>

                            {vistaActiva === "mis-guardias" &&
                              g.estadoPago === "SOLICITADO" && (
                                <button
                                  type="button"
                                  className="ga-btn-confirmar-pago"
                                  onClick={() => handleAbrirConfirmacionPago(g)}
                                >
                                  Confirmar pago
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal Crear Nueva Guardia (POST /api/guardias) */}
      {modalCrearAbierto && (
        <div className="ga-modal-overlay">
          <div className="ga-modal-card">
            <div className="ga-modal-header">
              <h3>Registrar Nueva Guardia</h3>
              <button
                type="button"
                className="ga-close-btn"
                onClick={() => setModalCrearAbierto(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmitCrear} className="ga-modal-form">
              <div className="ga-form-field">
                <label>Título de la guardia</label>
                <input
                  required
                  placeholder="Ej. Guardia Nocturna Almacén"
                  value={nuevoForm.titulo}
                  onChange={(e) =>
                    setNuevoForm({ ...nuevoForm, titulo: e.target.value })
                  }
                />
              </div>

              <div className="ga-form-field">
                <label>Unidad de negocio</label>

                <select
                  required
                  value={nuevoForm.unidadId}
                  disabled={cargandoUnidades}
                  onChange={(e) =>
                    setNuevoForm({
                      ...nuevoForm,
                      unidadId: Number(e.target.value),
                      ubicacionId: null,
                    })
                  }
                >
                  <option value={0}>
                    {cargandoUnidades
                      ? "Cargando unidades..."
                      : "Selecciona una unidad"}
                  </option>

                  {unidades
                    .filter((unidad) => unidad.activa)
                    .map((unidad) => (
                      <option key={unidad.id} value={unidad.id}>
                        {unidad.nombre}
                      </option>
                    ))}
                </select>
              </div>

              <div className="ga-form-field">
                <label>Ubicación</label>

                <select
                  value={nuevoForm.ubicacionId ?? ""}
                  onChange={(e) =>
                    setNuevoForm({
                      ...nuevoForm,
                      ubicacionId: e.target.value
                        ? Number(e.target.value)
                        : null,
                    })
                  }
                  disabled={
                    cargandoUbicaciones ||
                    ubicaciones.filter((u) => u.activa).length === 0
                  }
                >
                  <option value="">
                    {cargandoUbicaciones
                      ? "Cargando ubicaciones..."
                      : ubicaciones.filter((u) => u.activa).length === 0
                        ? "Sin ubicaciones activas"
                        : "Seleccionar ubicación"}
                  </option>

                  {ubicaciones
                    .filter((ubicacion) => ubicacion.activa)
                    .map((ubicacion) => (
                      <option key={ubicacion.id} value={ubicacion.id}>
                        {ubicacion.nombre}
                      </option>
                    ))}
                </select>

                {!cargandoUbicaciones &&
                  ubicaciones.filter((u) => u.activa).length === 0 && (
                    <small>
                      Esta unidad todavía no tiene ubicaciones activas
                      registradas.
                    </small>
                  )}
              </div>

              <div className="ga-form-row">
                <div className="ga-form-field">
                  <label>Fecha</label>
                  <input
                    type="date"
                    required
                    value={nuevoForm.fecha}
                    onChange={(e) => {
                      const fecha = e.target.value;

                      setNuevoForm({
                        ...nuevoForm,
                        fecha,
                      });

                      verificarGuardiaExistente(nuevoForm.usuarioId, fecha);
                    }}
                  />
                </div>
                <div className="ga-form-field">
                  <label>Hora Inicio</label>
                  <input
                    type="time"
                    value={nuevoForm.horaInicio}
                    onChange={(e) =>
                      setNuevoForm({ ...nuevoForm, horaInicio: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Configuración de día festivo */}
              <div className="ga-form-field">
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={nuevoForm.esDiaFestivo}
                    onChange={(e) =>
                      setNuevoForm({
                        ...nuevoForm,
                        esDiaFestivo: e.target.checked,
                        motivoDiaFestivo: e.target.checked
                          ? nuevoForm.motivoDiaFestivo
                          : "",
                      })
                    }
                  />

                  <span>
                    Indicar si la guardia corresponde a un día festivo
                  </span>
                </label>
                {/*
  {esDiaLaboral && !nuevoForm.esDiaFestivo && (
    <div className="badge-df">
    <small>
      Las guardias de lunes a viernes requieren marcarse como día festivo.
    </small>
    </div>
  )}
*/}
                {nuevoForm.esDiaFestivo && (
                  <div className="ga-form-field">
                    <label>Motivo del día festivo *</label>

                    <textarea
                      required
                      rows={3}
                      placeholder="Describe el motivo del día festivo..."
                      value={nuevoForm.motivoDiaFestivo}
                      onChange={(e) =>
                        setNuevoForm({
                          ...nuevoForm,
                          motivoDiaFestivo: e.target.value,
                        })
                      }
                    />

                    <small>
                      Es obligatorio justificar el registro de la guardia en día
                      festivo.
                    </small>
                  </div>
                )}
              </div>
              <div className="ga-form-row">
                <div className="ga-form-field">
                  <label>Hora Fin</label>
                  <input
                    type="time"
                    value={nuevoForm.horaFin}
                    onChange={(e) =>
                      setNuevoForm({ ...nuevoForm, horaFin: e.target.value })
                    }
                  />
                </div>
                <div className="ga-form-field">
                  <label>Colaborador asignado: </label>
                  <select value={usuario?.id ?? ""} disabled>
                    {usuario && (
                      <option value={usuario.id}>
                        {usuario.nombreCompleto}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div className="ga-form-field">
                <label>Observaciones (opcional)</label>
                <input
                  placeholder="Instrucciones o detalles adicionales"
                  value={nuevoForm.observaciones}
                  onChange={(e) =>
                    setNuevoForm({
                      ...nuevoForm,
                      observaciones: e.target.value,
                    })
                  }
                />
              </div>

              <div className="ga-modal-footer">
                <button
                  type="button"
                  className="ga-btn-cancel"
                  onClick={() => setModalCrearAbierto(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="ga-btn-guardar"
                  disabled={crearGuardiaMutation.isPending}
                >
                  {crearGuardiaMutation.isPending
                    ? "Guardando..."
                    : "Guardar Guardia"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ModalGuardiaAdicional
        abierto={modalGuardiaAdicional}
        guardiaExistente={guardiaExistenteDelUsuario}
        motivo={motivoGuardiaAdicional}
        onMotivoChange={setMotivoGuardiaAdicional}
        onCancelar={() => {
          setModalGuardiaAdicional(false);
          setMotivoGuardiaAdicional("");
          setGuardiaAdicionalAutorizada(false);
          setModalCrearAbierto(false);
        }}
        onAutorizar={() => {
          if (!motivoGuardiaAdicional.trim()) return;

          setGuardiaAdicionalAutorizada(true);
          setModalGuardiaAdicional(false);
        }}
      />
      {/* Modal Detalle de Guardia (GET /api/guardias/{id}) */}
      {guardiaDetalle && (
        <div className="ga-modal-overlay">
          <div className="ga-modal-card ga-modal-card-lg">
            <div className="ga-modal-header">
              <div>
                <h3>Detalle de Guardia #{guardiaDetalle.id}</h3>
                <span className="ga-date-sub"></span>
              </div>
              <button
                type="button"
                className="ga-close-btn"
                onClick={() => setGuardiaDetalle(null)}
              >
                ✕
              </button>
            </div>

            <div className="ga-modal-body">
              {/* Info General del Turno */}
              <div className="ga-detail-grid">
                <div className="ga-detail-item">
                  <span className="ga-detail-label">Título:</span>
                  <span className="ga-detail-value">
                    {guardiaDetalle.titulo}
                  </span>
                </div>

                <div className="ga-detail-item">
                  <span className="ga-detail-label">Unidad:</span>
                  <span className="ga-detail-value">
                    {guardiaDetalle.unidadNombre}
                  </span>
                </div>

                <div className="ga-detail-item">
                  <span className="ga-detail-label">Ubicación:</span>
                  <span className="ga-detail-value">
                    {guardiaDetalle.ubicacionNombre || "Sin ubicación registrada"}
                  </span>
                </div>

                <div className="ga-detail-item">
                  <span className="ga-detail-label">Fecha:</span>
                  <span className="ga-detail-value">
                    {guardiaDetalle.fecha}
                  </span>
                </div>
                <div className="ga-detail-item">
                  <span className="ga-detail-label">Horario:</span>
                  <span className="ga-detail-value">
                    {guardiaDetalle.horaInicio} - {guardiaDetalle.horaFin}
                  </span>
                </div>
                <div className="ga-detail-item">
                  <span className="ga-detail-label">Responsable:</span>
                  <span className="ga-detail-value">
                    {guardiaDetalle.usuarioNombre ||
                      guardiaDetalle.usuarioAsignado ||
                      "Sin asignar"}
                  </span>
                </div>
              </div>

              {/* Sección: Bitácora de Actividades en esta Guardia */}
              {/* ================================================== */}
              {/* ACTIVIDADES GENERALES VINCULADAS A LA GUARDIA      */}
              {/* ================================================== */}

              <div className="ga-activities-section">
                <div className="ga-activities-header">
                  <div className="ga-kpi-icon ga-kpi-blue">
                    <Briefcase />
                  </div>
                  <span className="ga-activities-title">
                    Actividades realizadas (
                    {guardiaDetalle.actividadesGenerales?.length || 0})
                  </span>
                </div>

                <div className="ga-activities-list">
                  {!guardiaDetalle.actividadesGenerales ||
                  guardiaDetalle.actividadesGenerales.length === 0 ? (
                    <p className="ga-empty-activities">
                      No hay actividades generales vinculadas a esta guardia.
                    </p>
                  ) : (
                    guardiaDetalle.actividadesGenerales.map((act) => (
  <div key={act.id} className="ga-activity-item">
    <div className="ga-activity-info">
      <div className="ga-activity-top-row">
  <span className="ga-activity-title">
    {act.codigo} — {act.titulo}
  </span>
  <span
    className={`ga-activity-estado ${getEstadoActividadClass(act.estadoActividad)}`}
  >
    Estado: {act.estadoActividad}
  </span>
</div>

      {act.descripcion && (
        <span className="ga-activity-meta">
          {act.descripcion}
        </span>
      )}

      <span className="ga-activity-meta">
        Prioridad: {act.prioridad}
      </span>

      <span className="ga-activity-meta">
        Jornada: {act.tipoJornada}
      </span>

      {act.fechaVencimiento && (
        <span className="ga-activity-meta">
          Vencimiento: {act.fechaVencimiento}
        </span>
      )}
    </div>
  </div>
)))}
                </div>
              </div>
            </div>

            <div className="ga-modal-footer">
              <button
                type="button"
                className="ga-btn-cancel"
                onClick={() => setGuardiaDetalle(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
      <ModalConfirmarPago
        abierto={modalConfirmarPago && guardiaPagoSeleccionada !== null}
        folio={guardiaPagoSeleccionada?.folio ?? ""}
        fecha={guardiaPagoSeleccionada?.fecha ?? ""}
        monto={guardiaPagoSeleccionada?.montoPago ?? 0}
        procesando={confirmarPagoMutation.isPending}
        onCancelar={handleCerrarConfirmacionPago}
        onConfirmar={() => {
          if (guardiaPagoSeleccionada) {
            confirmarPagoMutation.mutate(guardiaPagoSeleccionada.id);
          }
        }}
      />
      <ModalNuevaActividad
  abierto={modalNuevaActividadAbierto}
  onCerrar={() => setModalNuevaActividadAbierto(false)}
/>
    </div>
    
  );
};
