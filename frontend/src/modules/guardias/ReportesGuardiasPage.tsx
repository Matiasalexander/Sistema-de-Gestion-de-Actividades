
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  FileSpreadsheet,
  CalendarDays,
  Filter,
  RefreshCw,
} from "lucide-react";

import { apiFetch } from "../../services/api";
import type { GuardiaDto } from "./types/guardias.types";

import "../../styles/ReportesGuardiasPage.css";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const obtenerFechaLocal = (fecha: string) => {
  const [anio, mes, dia] = fecha.slice(0, 10).split("-").map(Number);

  if (!anio || !mes || !dia) return "Fecha no disponible";

  return new Date(anio, mes - 1, dia).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const formatoMoneda = (monto: number) =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(monto ?? 0);

export const ReportesGuardiasPage: React.FC = () => {
  const navigate = useNavigate();

  const fechaActual = new Date();

  const [fechaInicial, setFechaInicial] = useState("");
  const [fechaFinal, setFechaFinal] = useState("");
  const [mesSeleccionado, setMesSeleccionado] = useState("");
  const [anioSeleccionado, setAnioSeleccionado] = useState("");

  const {
    data: guardias = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<GuardiaDto[]>({
    queryKey: ["guardias-reporte"],
    queryFn: () => apiFetch<GuardiaDto[]>("/api/guardias"),
  });

  const aniosDisponibles = useMemo(() => {
    const anios = guardias
      .map((guardia) => Number(guardia.fecha?.slice(0, 4)))
      .filter((anio) => Number.isInteger(anio) && anio > 0);

    return [...new Set([fechaActual.getFullYear(), ...anios])].sort(
      (a, b) => b - a
    );
  }, [guardias]);

  const guardiasFiltradas = useMemo(() => {
    return guardias.filter((guardia) => {
      const fecha = guardia.fecha?.slice(0, 10);

      if (!fecha) return false;

      if (fechaInicial && fecha < fechaInicial) return false;
      if (fechaFinal && fecha > fechaFinal) return false;

      const [anio, mes] = fecha.split("-");

      if (mesSeleccionado && Number(mes) !== Number(mesSeleccionado)) {
        return false;
      }

      if (anioSeleccionado && Number(anio) !== Number(anioSeleccionado)) {
        return false;
      }

      return true;
    });
  }, [
    guardias,
    fechaInicial,
    fechaFinal,
    mesSeleccionado,
    anioSeleccionado,
  ]);

  const limpiarFiltros = () => {
    setFechaInicial("");
    setFechaFinal("");
    setMesSeleccionado("");
    setAnioSeleccionado("");
  };

  const protegerValorCSV = (valor: unknown): string=> {
    let texto = String(valor ?? "");
      if (/^[\s]*[=+\-@]/.test(texto)) {
    texto = `'${texto}`;
  }
   return `"${texto.replace(/"/g, '""')}"`;
  };

const exportarCSV = () => {
  if (hayRangoInvalido || guardiasFiltradas.length === 0) return;

  const encabezados = [
    "Folio",
    "Colaborador",
    "Correo electrónico",
    "Unidad",
    "Departamento",
    "Título",
    "Ubicación",
    "Fecha",
    "Estado",
    "Estado de pago",
    "Monto de pago",
    "Tipo de guardia",
    "Motivo de guardia adicional",
  ];

  const filas = guardiasFiltradas.map((guardia) => {
   const registro = guardia as GuardiaDto & {
  unidadNombre?: string;
  departamentoNombre?: string;
  titulo?: string;
  unidadNegocio?: string;
  unidadNegocioNombre?: string;
};

    return [
      registro.folio || `GUA-${registro.id}`,
      registro.usuarioNombre || registro.usuarioAsignado || "",
      registro.usuarioEmail || "",
      registro.unidadNombre || "",
      registro.departamentoNombre || "",
 registro.titulo || "",
registro.unidadNegocioNombre || registro.unidadNegocio || "",
      registro.fecha?.slice(0, 10) || "",
      registro.estado || "",
      registro.estadoPago || "",
      Number(registro.montoPago ?? 0).toFixed(2),
      registro.esGuardiaAdicional ? "Adicional" : "Principal",
      registro.motivoGuardiaAdicional || "",
    ];
  });


const contenido = [
  encabezados.map(protegerValorCSV).join(";"),
  ...filas.map((fila) => fila.map(protegerValorCSV).join(";")),
].join("\r\n");

const archivo = new Blob(
  ["\uFEFFsep=;\r\n", contenido],
  { type: "text/csv;charset=utf-8;" }
);


  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");

  const fechaDescarga = new Date().toISOString().slice(0, 10);

  enlace.href = url;
  enlace.download = `Reporte_Guardias_${fechaDescarga}.csv`;

  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);

  URL.revokeObjectURL(url);
};

  const hayRangoInvalido =
    Boolean(fechaInicial && fechaFinal && fechaInicial > fechaFinal);

  return (
    <div className="reporte-guardias-page">
      <main className="reporte-guardias-main">
        <header className="reporte-guardias-header">
          <div className="reporte-guardias-heading">
            <div className="reporte-guardias-icon">
              <FileSpreadsheet size={25} />
            </div>

            <div>
              <h1>Reporte de guardias</h1>
              <p>
                Consulta y filtra el historial de guardias registradas.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="ga-btn-cancel"
            onClick={() => navigate("/guardias")}
          >
        
            ← Volver a guardias
          </button>
        </header>

        <section className="reporte-guardias-card">
          <div className="reporte-card-heading">
            <div>
              <h2>
                <Filter size={19} />
                Filtros de búsqueda
              </h2>
              <p>
                Puedes combinar el rango de fechas con el mes y el año.
              </p>
            </div>

            <button
              type="button"
              className="ga-btn-limpiar"
              onClick={limpiarFiltros}
            >
              <RefreshCw size={12} />
              Limpiar filtros
            </button>
          </div>

          <div className="reporte-filtros-grid">
            <div className="reporte-filtro">
              <label htmlFor="reporte-fecha-inicial">Fecha inicial</label>
              <input
                id="reporte-fecha-inicial"
                type="date"
                value={fechaInicial}
                max={fechaFinal || undefined}
                onChange={(e) => setFechaInicial(e.target.value)}
              />
            </div>

            <div className="reporte-filtro">
              <label htmlFor="reporte-fecha-final">Fecha final</label>
              <input
                id="reporte-fecha-final"
                type="date"
                value={fechaFinal}
                min={fechaInicial || undefined}
                onChange={(e) => setFechaFinal(e.target.value)}
              />
            </div>

            <div className="reporte-filtro">
              <label htmlFor="reporte-mes">Mes</label>
              <select
                id="reporte-mes"
                value={mesSeleccionado}
                onChange={(e) => setMesSeleccionado(e.target.value)}
              >
                <option value="">Todos los meses</option>
                {MESES.map((mes, index) => (
                  <option key={index} value={index + 1}>
                    {mes}
                  </option>
                ))}
              </select>
            </div>

            <div className="reporte-filtro">
              <label htmlFor="reporte-anio">Año</label>
              <select
                id="reporte-anio"
                value={anioSeleccionado}
                onChange={(e) => setAnioSeleccionado(e.target.value)}
              >
                <option value="">Todos los años</option>
                {aniosDisponibles.map((anio) => (
                  <option key={anio} value={anio}>
                    {anio}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hayRangoInvalido && (
            <p className="reporte-error-filtro">
              La fecha inicial no puede ser posterior a la fecha final.
            </p>
          )}
        </section>

        <section className="reporte-guardias-card">
          <div className="reporte-card-heading">
            <div>
              <h2>
                <CalendarDays size={19} />
                Guardias registradas
              </h2>
              <p>
                {guardiasFiltradas.length} resultado(s) encontrados.
              </p>
            </div>

            <button
              type="button"
              className="reporte-btn-exportar"
              onClick={exportarCSV}
              disabled={
                isLoading || isError || isFetching || hayRangoInvalido  || guardiasFiltradas.length === 0
              }
              title="Decargar reporte en formato CSV"
            >
              <FileSpreadsheet size={17} />
              Exportar CSV
            </button>
          </div>

          {isLoading ? (
            <div className="reporte-tabla-vacia">
              <RefreshCw size={30} />
              <strong>Cargando guardias...</strong>
              <span>Consultando información del sistema.</span>
            </div>
          ) : isError ? (
            <div className="reporte-estado-error">
              <strong>No fue posible consultar las guardias.</strong>
              <span>
                {error instanceof Error
                  ? error.message
                  : "Ocurrió un error al conectar con el servidor."}
              </span>
              <button type="button" onClick={() => refetch()}>
                Reintentar
              </button>
            </div>
          ) : hayRangoInvalido ? (
            <div className="reporte-tabla-vacia">
              <strong>Rango de fechas inválido</strong>
              <span>Corrige las fechas para consultar los resultados.</span>
            </div>
          ) : guardiasFiltradas.length === 0 ? (
            <div className="reporte-tabla-vacia">
              <FileSpreadsheet size={34} />
              <strong>No se encontraron guardias</strong>
              <span>
                No existen registros que coincidan con los filtros
                seleccionados.
              </span>
            </div>
          ) : (
            <div className="reporte-tabla-contenedor">
              <table className="reporte-tabla">
                <thead>
                  <tr>
                    <th>Folio</th>
                    <th>Colaborador</th>
                    <th>Título</th>
                    <th>Ubicación</th>
                    <th>Fecha</th>
                    <th>Estado de pago</th>
                    <th>Monto</th>
                    <th>Tipo</th>
                  </tr>
                </thead>

                <tbody>
                  {guardiasFiltradas.map((guardia) => (
                    <tr key={guardia.id}>
                      <td>{guardia.folio || `GUA-${guardia.id}`}</td>
                      <td>
                        {guardia.usuarioNombre ||
                          guardia.usuarioAsignado ||
                          "No disponible"}
                      </td>
                   <td>{guardia.titulo || "No disponible"}</td>
<td>
  {(guardia as GuardiaDto & {
    unidadNegocioNombre?: string;
    unidadNegocio?: string;
  }).unidadNegocioNombre ||
    (guardia as GuardiaDto & {
      unidadNegocio?: string;
    }).unidadNegocio ||
    "No disponible"}
</td>
                      <td>{obtenerFechaLocal(guardia.fecha)}</td>
                      <td>{guardia.estadoPago || "No disponible"}</td>
                      <td>{formatoMoneda(guardia.montoPago)}</td>
                      <td>
                        {guardia.esGuardiaAdicional
                          ? "Adicional"
                          : "Principal"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && !isError && (
            <div className="reporte-pie-tabla">
              {isFetching
                ? "Actualizando información..."
                : `Mostrando ${guardiasFiltradas.length} de ${guardias.length} guardias.`}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
