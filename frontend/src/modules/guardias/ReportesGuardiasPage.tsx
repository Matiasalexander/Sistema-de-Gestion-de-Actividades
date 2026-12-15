
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import ExcelJS from "exceljs";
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


const exportarExcel = async () => {
  if (hayRangoInvalido || guardiasFiltradas.length === 0) return;

  const libro = new ExcelJS.Workbook();

  libro.creator = "Sistema de Gestión GA";
  libro.subject = "Reporte de guardias";
  libro.title = "Reporte de Guardias GA";
  libro.created = new Date();

  const hoja = libro.addWorksheet("Reporte de guardias", {
    views: [{ state: "frozen", ySplit: 6 }],
  });

  // =====================================================
  // CONFIGURACIÓN GENERAL
  // =====================================================

  hoja.columns = [
    { key: "colaborador", width: 28 },
    { key: "correo", width: 38 },
    { key: "unidad", width: 25 },
    {key: "ubicacion", width: 28},
    { key: "titulo", width: 30 },
    { key: "fecha", width: 17 },
    { key: "estado", width: 20 },
    { key: "estadoPago", width: 20 },
    { key: "monto", width: 20 },
    { key: "tipo", width: 18 },
    { key: "motivo", width: 42 },
  ];

  const ultimaColumna = "K";

  // =====================================================
  // ENCABEZADO CORPORATIVO
  // =====================================================

  hoja.mergeCells(`A1:${ultimaColumna}1`);

  const titulo = hoja.getCell("A1");
  titulo.value = "GRUPO ANDERSON'S";
  titulo.font = {
    name: "Arial",
    size: 18,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  titulo.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF17365D" },
  };
  titulo.alignment = {
    horizontal: "center",
    vertical: "middle",
  };

  hoja.getRow(1).height = 34;

  hoja.mergeCells(`A2:${ultimaColumna}2`);

  const subtitulo = hoja.getCell("A2");
  subtitulo.value = "REPORTE DE GUARDIAS";
  subtitulo.font = {
    name: "Arial",
    size: 13,
    bold: true,
    color: { argb: "FF17365D" },
  };
  subtitulo.alignment = {
    horizontal: "center",
    vertical: "middle",
  };

  hoja.getRow(2).height = 27;

  // =====================================================
  // RESUMEN
  // =====================================================

  const montoTotal = guardiasFiltradas.reduce(
    (total, guardia) =>
      total + Number(guardia.montoPago ?? 0),
    0
  );

  hoja.mergeCells("A4:B4");
  hoja.mergeCells("C4:D4");
  hoja.mergeCells("E4:F4");
  hoja.mergeCells("G4:H4");

  hoja.getCell("A4").value = "TOTAL DE GUARDIAS";
  hoja.getCell("C4").value = guardiasFiltradas.length;
  hoja.getCell("E4").value = "MONTO TOTAL";
  hoja.getCell("G4").value = montoTotal;

  ["A4", "E4"].forEach((celda) => {
    hoja.getCell(celda).font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    hoja.getCell(celda).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF17365D" },
    };
  });

  ["C4", "G4"].forEach((celda) => {
    hoja.getCell(celda).font = {
      bold: true,
      color: { argb: "FF17365D" },
      size: 12,
    };
    hoja.getCell(celda).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFDCE6F1" },
    };
  });

  hoja.getCell("C4").alignment = { horizontal: "center" };
  hoja.getCell("G4").numFmt = '"$"#,##0.00';
  hoja.getCell("G4").alignment = { horizontal: "center" };

  // =====================================================
  // ENCABEZADOS DE LA TABLA
  // =====================================================

  const encabezados = [
    "Colaborador",
    "Correo electrónico",
    "Unidad",
    "Ubicación",
    "Guardia",
    "Fecha de guardia",
    "Estado de guardia",
    "Estado de pago",
    "Monto de pago (MXN)",
    "Tipo de guardia",
    "Motivo de guardia adicional",
  ];

  const filaEncabezados = hoja.getRow(6);
  filaEncabezados.values = encabezados;
  filaEncabezados.height = 32;

  filaEncabezados.eachCell((celda) => {
    celda.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
      name: "Arial",
      size: 10,
    };

    celda.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF17365D" },
    };

    celda.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };

    celda.border = {
      bottom: {
        style: "medium",
        color: { argb: "FF4472C4" },
      },
    };
  });

  // =====================================================
  // REGISTROS
  // =====================================================

  const guardiasOrdenadas = [...guardiasFiltradas].sort(
    (a, b) => {
      const fechaA = a.fecha?.slice(0, 10) || "";
      const fechaB = b.fecha?.slice(0, 10) || "";

      return (
        fechaB.localeCompare(fechaA) ||
        (a.usuarioNombre || "").localeCompare(
          b.usuarioNombre || "",
          "es-MX"
        )
      );
    }
  );

  guardiasOrdenadas.forEach((guardia, indice) => {
    const fechaPartes = guardia.fecha
      ?.slice(0, 10)
      .split("-")
      .map(Number);

    const fechaExcel =
      fechaPartes?.length === 3 &&
      fechaPartes.every(Number.isFinite)
        ? new Date(
            fechaPartes[0],
            fechaPartes[1] - 1,
            fechaPartes[2]
          )
        : null;

    const fila = hoja.addRow({
      colaborador:
        guardia.usuarioNombre ||
        guardia.usuarioAsignado ||
        "",
      correo: guardia.usuarioEmail || "",
      unidad: guardia.unidadNombre || "",
  ubicacion: guardia.ubicacionNombre || "Sin ubicación",

      titulo: guardia.titulo || "",
      fecha: fechaExcel,
      estado: guardia.estado || "",
      estadoPago: guardia.estadoPago || "",
      monto: Number(guardia.montoPago ?? 0),
      tipo: guardia.esGuardiaAdicional
        ? "Adicional"
        : "Principal",
      motivo: guardia.motivoGuardiaAdicional || "",
    });

    fila.height = 23;

    fila.eachCell((celda) => {
      celda.font = {
        name: "Arial",
        size: 10,
        color: { argb: "FF333333" },
      };

      celda.alignment = {
        vertical: "middle",
        wrapText: true,
      };

      celda.border = {
        bottom: {
          style: "thin",
          color: { argb: "FFD9E2F3" },
        },
      };

      if (indice % 2 === 1) {
        celda.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF2F6FA" },
        };
      }
    });

    // Fecha real de Excel.
// Fecha real de Excel.
fila.getCell(6).numFmt = "dd/mm/yyyy";
fila.getCell(6).alignment = { horizontal: "center" };

// Importe numérico con formato monetario.
fila.getCell(9).numFmt = '"$"#,##0.00';
fila.getCell(9).alignment = { horizontal: "right" };
  });

  // =====================================================
  // FILTROS Y CONFIGURACIÓN DE IMPRESIÓN
  // =====================================================

  const ultimaFila = hoja.rowCount;

  hoja.autoFilter = {
    from: "A6",
    to: `K${ultimaFila}`,
  };

  hoja.pageSetup.orientation = "landscape";
  hoja.pageSetup.fitToPage = true;
  hoja.pageSetup.fitToWidth = 1;
  hoja.pageSetup.fitToHeight = 0;
  hoja.pageSetup.paperSize = 9;

  hoja.pageSetup.margins = {
    left: 0.25,
    right: 0.25,
    top: 0.5,
    bottom: 0.5,
    header: 0.2,
    footer: 0.2,
  };

  // =====================================================
  // DESCARGA
  // =====================================================

  const buffer = await libro.xlsx.writeBuffer();

  const archivo = new Blob(
    [buffer],
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }
  );

  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");

  const fechaDescarga = new Date().toLocaleDateString("en-CA");

  enlace.href = url;
  enlace.download = `Reporte_Guardias_GA_${fechaDescarga}.xlsx`;

  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
              onClick={exportarExcel}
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
                    <th>Colaborador</th>
                    <th>Título</th>
                    <th>Unidad</th>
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
                      <td>
                        {guardia.usuarioNombre ||
                          guardia.usuarioAsignado ||
                          "No disponible"}
                      </td>
                   <td>{guardia.titulo || "No disponible"}</td>

<td>{guardia.unidadNombre || "No disponible"}</td>

<td>{guardia.ubicacionNombre || "Sin ubicación"}</td>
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
