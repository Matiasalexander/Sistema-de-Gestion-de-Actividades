import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, CalendarDays, Check, CheckCircle2, Clock, Download,
  Loader2, Plus, RefreshCw, Shield, X,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { apiFetch } from '../../services/api';

// Contratos correspondientes a GuardiasDtos.cs y GuardiasController.cs.
// No reutilizamos ActividadGuardiaItem ni GuardarActividadGuardiaPayload,
// pues sus propiedades corresponden a otra versión de este módulo.
interface GuardiaActividadDto {
  id: number;
  guardiaId: number;
  horaInicio: string;
  horaFin: string;
  duracionMinutos: number;
  tipoActividad: string;
  titulo: string;
  descripcion: string;
  solucion: string | null;
  estado: string;
  ticketRelacionadoId: number | null;
  folioTicket: string | null;
  requiereSeguimientoLunes: boolean;
  detalleSeguimiento: string | null;
  fechaCreacionUtc: string;
}

interface GuardiaDto {
  id: number;
  folio: string;
  usuarioId: number;
  usuarioNombre: string;
  usuarioEmail: string;
  unidadId: number;
  unidadNombre: string;
  departamentoId: number | null;
  departamentoNombre: string | null;
  fecha: string; // DateOnly serializado como YYYY-MM-DD
  diaSemana: string;
  horaInicioTurno: string | null;
  horaFinTurno: string | null;
  estado: string; // Actualmente ABIERTA / CERRADA
  observacionesEntrega: string | null;
  esGuardiaExtraordinaria: boolean;
  totalActividades: number;
  totalMinutos: number;
  tienePendientesLunes: boolean;
  fechaCreacionUtc: string;
  actividades: GuardiaActividadDto[] | null;
}

interface DesglosePago {
  usuarioId: number;
  nombre: string;
  diasTrabajados: number;
  fechasGuardia: string[];
  totalAPagar: number;
}

const TARIFA_REFERENCIA = 750;

function fechaLocal(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function horaLocal(d = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'No se pudo completar la operación.';
}

function formatoMonto(monto: number): string {
  return monto.toLocaleString('es-MX', {
    style: 'currency', currency: 'MXN', minimumFractionDigits: 2,
  });
}

export default function GuardiasPage() {
  const { usuario, unidadActivaId } = useAuth();
  const [pestana, setPestana] = useState<'operacion' | 'reportes'>('operacion');
  const [guardiaActiva, setGuardiaActiva] = useState<GuardiaDto | null>(null);
  const [actividades, setActividades] = useState<GuardiaActividadDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [extraordinaria, setExtraordinaria] = useState(false);
  const [observacionesCierre, setObservacionesCierre] = useState('');
  const [filtroInicio, setFiltroInicio] = useState(() => `${fechaLocal().slice(0, 7)}-01`);
  const [filtroFin, setFiltroFin] = useState(() => fechaLocal());
  const [consultandoReporte, setConsultandoReporte] = useState(false);
  const [guardiasReporte, setGuardiasReporte] = useState<GuardiaDto[] | null>(null);
  const [nuevaActividad, setNuevaActividad] = useState({
    titulo: '',
    descripcion: '',
    solucion: '',
    tipoActividad: 'Soporte',
    horaInicio: horaLocal(),
    horaFin: horaLocal(),
    requiereSeguimientoLunes: false,
    detalleSeguimiento: '',
  });

  const hoy = fechaLocal();
  const esFinDeSemana = [0, 6].includes(new Date().getDay());
  const puedeAbrir = esFinDeSemana || extraordinaria;

  const cargar = useCallback(async () => {
    if (!usuario) return;
    setCargando(true);
    setError(null);
    try {
      // El controlador implementa GET /api/guardias, NO /api/guardias/activa.
      const listado = await apiFetch<GuardiaDto[]>('/api/guardias');
      const abierta = listado
        .filter(g => g.usuarioId === usuario.id && g.estado.toUpperCase() === 'ABIERTA')
        .sort((a, b) => b.id - a.id)[0] ?? null;
      setGuardiaActiva(abierta);

      if (abierta) {
        // GET /api/guardias/{id} sí devuelve la colección de actividades.
        const detalle = await apiFetch<GuardiaDto>(`/api/guardias/${abierta.id}`);
        setActividades(detalle.actividades ?? []);
      } else {
        setActividades([]);
      }
    } catch (e) {
      // No convertir un error HTTP en "no hay guardia".
      setError(`No se pudo consultar Guardias: ${mensajeError(e)}`);
      setGuardiaActiva(null);
      setActividades([]);
    } finally {
      setCargando(false);
    }
  }, [usuario]);

  useEffect(() => { void cargar(); }, [cargar]);

  const abrirGuardia = async () => {
    if (!usuario || guardiaActiva || !puedeAbrir) return;
    const unidadId = unidadActivaId ?? usuario.unidades.find(u => u.esPrincipal)?.id ?? usuario.unidades[0]?.id;
    if (!unidadId) {
      setError('Selecciona una unidad válida antes de abrir una guardia.');
      return;
    }
    setGuardando(true);
    setError(null);
    setExito(null);
    try {
      await apiFetch<GuardiaDto>('/api/guardias', {
        method: 'POST',
        body: JSON.stringify({
          unidadId,
          fecha: hoy,
          horaInicioTurno: horaLocal(),
          horaFinTurno: null,
          observacionesEntrega: null,
          esGuardiaExtraordinaria: extraordinaria,
        }),
      });
      await cargar();
      setExito('Guardia abierta correctamente.');
    } catch (e) {
      setError(`No se pudo abrir la guardia: ${mensajeError(e)}`);
    } finally {
      setGuardando(false);
    }
  };

  const cerrarGuardia = async () => {
    if (!guardiaActiva || !window.confirm('¿Confirmas el cierre de esta guardia?')) return;
    setGuardando(true);
    setError(null);
    setExito(null);
    try {
      await apiFetch<GuardiaDto>(`/api/guardias/${guardiaActiva.id}/cerrar`, {
        method: 'PUT',
        body: JSON.stringify({
          horaFinTurno: horaLocal(),
          observacionesEntrega: observacionesCierre.trim() || null,
        }),
      });
      setObservacionesCierre('');
      setGuardiasReporte(null);
      await cargar();
      setExito('Guardia cerrada correctamente.');
    } catch (e) {
      setError(`No se pudo cerrar la guardia: ${mensajeError(e)}`);
    } finally {
      setGuardando(false);
    }
  };

  const agregarActividad = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!guardiaActiva) return;
    if (nuevaActividad.horaFin < nuevaActividad.horaInicio) {
      setError('La hora de fin no puede ser anterior a la hora de inicio.');
      return;
    }
    if (nuevaActividad.requiereSeguimientoLunes && !nuevaActividad.detalleSeguimiento.trim()) {
      setError('Especifica el detalle del seguimiento pendiente.');
      return;
    }
    setGuardando(true);
    setError(null);
    setExito(null);
    try {
      // GuardarGuardiaActividadDto no contiene unidadId, fecha,
      // sistemaAfectado ni esGuardiaExtraordinaria.
      await apiFetch<GuardiaActividadDto>(`/api/guardias/${guardiaActiva.id}/actividades`, {
        method: 'POST',
        body: JSON.stringify({
          horaInicio: nuevaActividad.horaInicio,
          horaFin: nuevaActividad.horaFin,
          tipoActividad: nuevaActividad.tipoActividad.trim(),
          titulo: nuevaActividad.titulo.trim(),
          descripcion: nuevaActividad.descripcion.trim(),
          solucion: nuevaActividad.solucion.trim() || null,
          estado: 'COMPLETADA',
          ticketRelacionadoId: null,
          folioTicketExterno: null,
          requiereSeguimientoLunes: nuevaActividad.requiereSeguimientoLunes,
          detalleSeguimiento: nuevaActividad.detalleSeguimiento.trim() || null,
        }),
      });
      const detalle = await apiFetch<GuardiaDto>(`/api/guardias/${guardiaActiva.id}`);
      setActividades(detalle.actividades ?? []);
      setNuevaActividad(prev => ({
        ...prev, titulo: '', descripcion: '', solucion: '',
        requiereSeguimientoLunes: false, detalleSeguimiento: '',
        horaInicio: horaLocal(), horaFin: horaLocal(),
      }));
      setExito('Actividad registrada en la guardia.');
    } catch (e) {
      setError(`No se pudo guardar la actividad: ${mensajeError(e)}`);
    } finally {
      setGuardando(false);
    }
  };

  const consultarReporte = async () => {
    if (!filtroInicio || !filtroFin || filtroInicio > filtroFin) {
      setError('El rango de fechas es inválido.');
      return;
    }
    setConsultandoReporte(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ fechaInicio: filtroInicio, fechaFin: filtroFin });
      const lista = await apiFetch<GuardiaDto[]>(`/api/guardias?${qs.toString()}`);
      setGuardiasReporte(lista);
    } catch (e) {
      setGuardiasReporte(null);
      setError(`No se pudo consultar el reporte: ${mensajeError(e)}`);
    } finally {
      setConsultandoReporte(false);
    }
  };

  const desglose = useMemo<DesglosePago[]>(() => {
    const grupos = new Map<number, DesglosePago>();
    for (const g of guardiasReporte ?? []) {
      if (g.estado.toUpperCase() !== 'CERRADA') continue;
      const actual = grupos.get(g.usuarioId) ?? {
        usuarioId: g.usuarioId,
        nombre: g.usuarioNombre,
        diasTrabajados: 0,
        fechasGuardia: [],
        totalAPagar: 0,
      };
      actual.diasTrabajados += 1;
      actual.fechasGuardia.push(g.fecha);
      actual.totalAPagar += TARIFA_REFERENCIA;
      grupos.set(g.usuarioId, actual);
    }
    return [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [guardiasReporte]);

  const totalReporte = desglose.reduce((sum, fila) => sum + fila.totalAPagar, 0);

  const exportarCsv = () => {
    if (!guardiasReporte) return;
    const filas = [
      ['Colaborador', 'Turnos cerrados', 'Fechas', 'Tarifa referencial MXN', 'Total estimado MXN'],
      ...desglose.map(fila => [
        fila.nombre, String(fila.diasTrabajados), fila.fechasGuardia.join(' | '),
        String(TARIFA_REFERENCIA), String(fila.totalAPagar),
      ]),
    ];
    const csv = '\uFEFF' + filas.map(fila => fila.map(valor => `"${valor.replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const archivo = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(archivo);
    const a = document.createElement('a');
    a.href = url;
    a.download = `guardias_estimado_${filtroInicio}_${filtroFin}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex gap-3 items-center">
          <div className="w-11 h-11 rounded-xl bg-blue-600/20 flex items-center justify-center text-blue-400"><Shield /></div>
          <div>
            <h1 className="text-xl font-bold">Guardias de Sistemas</h1>
            <p className="text-xs text-slate-400">Turnos, incidencias y consulta de pagos estimados</p>
          </div>
        </div>
        <div className="flex gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button onClick={() => setPestana('operacion')} className={`rounded-lg px-4 py-2 text-xs ${pestana === 'operacion' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>Operación</button>
          <button onClick={() => setPestana('reportes')} className={`rounded-lg px-4 py-2 text-xs ${pestana === 'reportes' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>Reporte de pagos</button>
        </div>
      </div>

      {error && <div role="alert" className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-sm flex justify-between gap-3"><span className="flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />{error}</span><button aria-label="Cerrar error" onClick={() => setError(null)}><X className="w-4 h-4" /></button></div>}
      {exito && <div role="status" className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-sm flex justify-between gap-3"><span className="flex gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{exito}</span><button aria-label="Cerrar aviso" onClick={() => setExito(null)}><X className="w-4 h-4" /></button></div>}

      {pestana === 'operacion' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
            <div className="flex justify-between items-center gap-2">
              <h2 className="text-sm font-bold">Estado de guardia</h2>
              <button onClick={() => void cargar()} disabled={cargando || guardando} title="Actualizar" className="text-slate-400 hover:text-white"><RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} /></button>
            </div>
            {cargando ? <p className="text-sm text-slate-400 flex gap-2 items-center"><Loader2 className="animate-spin w-4" /> Consultando guardias...</p>
              : guardiaActiva ? (
                <div className="space-y-4">
                  <span className="inline-flex text-xs rounded-full px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Guardia ABIERTA</span>
                  <div className="text-xs text-slate-300 space-y-2 bg-slate-950/70 rounded-xl p-4">
                    <div><span className="text-slate-500">Folio:</span> {guardiaActiva.folio}</div>
                    <div><span className="text-slate-500">Responsable:</span> {guardiaActiva.usuarioNombre}</div>
                    <div><span className="text-slate-500">Fecha:</span> {guardiaActiva.fecha}</div>
                    <div><span className="text-slate-500">Unidad:</span> {guardiaActiva.unidadNombre}</div>
                    <div><span className="text-slate-500">Inicio:</span> {guardiaActiva.horaInicioTurno ?? 'Sin dato'}</div>
                    <div><span className="text-slate-500">Tipo:</span> {guardiaActiva.esGuardiaExtraordinaria ? 'Extraordinaria' : 'Fin de semana'}</div>
                  </div>
                  <label className="block text-xs text-slate-400">Observaciones de cierre
                    <textarea value={observacionesCierre} onChange={e => setObservacionesCierre(e.target.value)} rows={2} className="mt-2 w-full rounded-xl bg-slate-950 border border-slate-800 text-white p-3 outline-none" placeholder="Opcional" />
                  </label>
                  <button disabled={guardando} onClick={() => void cerrarGuardia()} className="w-full rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold text-xs py-3 flex items-center justify-center gap-2"><Clock className="w-4 h-4" /> Cerrar guardia</button>
                </div>
              ) : (
                <div className="space-y-4">
                  {!esFinDeSemana && <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 p-3 rounded-xl">Hoy es día hábil. Solo puedes abrir una guardia extraordinaria.</p>}
                  <label className="flex gap-2 text-xs items-center bg-slate-950 p-3 rounded-xl border border-slate-800"><input type="checkbox" checked={extraordinaria} onChange={e => setExtraordinaria(e.target.checked)} /> Guardia extraordinaria / día festivo</label>
                  <button disabled={guardando || cargando || !!error || !puedeAbrir} onClick={() => void abrirGuardia()} className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs py-3 flex justify-center items-center gap-2"><Shield className="w-4 h-4" /> Abrir guardia</button>
                </div>
              )}
            <p className="text-[11px] text-slate-500 border-t border-slate-800 pt-4">Tarifa de referencia para reportes: {formatoMonto(TARIFA_REFERENCIA)} por turno cerrado. Los pagos requieren validación de Nómina.</p>
          </section>

          <section className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
            <h2 className="text-sm font-bold flex items-center gap-2"><Plus className="w-4 h-4 text-blue-400" /> Registrar actividad de guardia</h2>
            {!guardiaActiva ? (
              <p className="text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl py-12 text-center">Abre una guardia para registrar actividades.</p>
            ) : (
              <form onSubmit={agregarActividad} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="text-xs text-slate-400">Título de la incidencia<input required maxLength={250} value={nuevaActividad.titulo} onChange={e => setNuevaActividad(p => ({ ...p, titulo: e.target.value }))} className="mt-1 block w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white" /></label>
                  <label className="text-xs text-slate-400">Tipo de actividad<input required maxLength={60} value={nuevaActividad.tipoActividad} onChange={e => setNuevaActividad(p => ({ ...p, tipoActividad: e.target.value }))} className="mt-1 block w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white" /></label>
                </div>
                <label className="block text-xs text-slate-400">Descripción<textarea required rows={2} value={nuevaActividad.descripcion} onChange={e => setNuevaActividad(p => ({ ...p, descripcion: e.target.value }))} className="mt-1 block w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white" /></label>
                <label className="block text-xs text-slate-400">Solución aplicada<textarea rows={2} value={nuevaActividad.solucion} onChange={e => setNuevaActividad(p => ({ ...p, solucion: e.target.value }))} className="mt-1 block w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white" /></label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="text-xs text-slate-400">Hora inicio<input type="time" required value={nuevaActividad.horaInicio} onChange={e => setNuevaActividad(p => ({ ...p, horaInicio: e.target.value }))} className="mt-1 block w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white" /></label>
                  <label className="text-xs text-slate-400">Hora fin<input type="time" required value={nuevaActividad.horaFin} onChange={e => setNuevaActividad(p => ({ ...p, horaFin: e.target.value }))} className="mt-1 block w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white" /></label>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={nuevaActividad.requiereSeguimientoLunes} onChange={e => setNuevaActividad(p => ({ ...p, requiereSeguimientoLunes: e.target.checked }))} /> Requiere seguimiento el lunes</label>
                {nuevaActividad.requiereSeguimientoLunes && <label className="block text-xs text-slate-400">Detalle del seguimiento<textarea required value={nuevaActividad.detalleSeguimiento} onChange={e => setNuevaActividad(p => ({ ...p, detalleSeguimiento: e.target.value }))} className="mt-1 block w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-white" /></label>}
                <button disabled={guardando} type="submit" className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-bold text-xs text-white flex justify-center items-center gap-2">{guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Guardar actividad</button>
              </form>
            )}
            {guardiaActiva && <div className="border-t border-slate-800 pt-4 space-y-3">
              <h3 className="text-sm font-semibold">Actividades registradas ({actividades.length})</h3>
              {actividades.length === 0 ? <p className="text-xs text-slate-500">Todavía no hay actividades registradas.</p> : actividades.map(a => <div key={a.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs space-y-1"><div className="font-semibold text-white">{a.titulo}</div><div className="text-slate-400">{a.horaInicio} – {a.horaFin} · {a.tipoActividad} · {a.estado}</div><div className="text-slate-300">{a.descripcion}</div>{a.solucion && <div className="text-emerald-400">Solución: {a.solucion}</div>}{a.requiereSeguimientoLunes && <div className="text-amber-400">Seguimiento lunes: {a.detalleSeguimiento || 'Pendiente'}</div>}</div>)}
            </div>}
          </section>
        </div>
      ) : (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
          <h2 className="text-sm font-bold flex gap-2 items-center"><CalendarDays className="w-4 h-4 text-blue-400" /> Reporte consultivo de pagos</h2>
          <p className="text-xs text-amber-300">Estimación basada en {formatoMonto(TARIFA_REFERENCIA)} por guardia cerrada. No constituye una autorización ni una dispersión de Nómina. La API actual no cuenta con endpoint de envío por correo.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-slate-400">Desde<input type="date" value={filtroInicio} onChange={e => { setFiltroInicio(e.target.value); setGuardiasReporte(null); }} className="mt-1 block rounded-xl bg-slate-950 border border-slate-800 p-2 text-white" /></label>
            <label className="text-xs text-slate-400">Hasta<input type="date" value={filtroFin} onChange={e => { setFiltroFin(e.target.value); setGuardiasReporte(null); }} className="mt-1 block rounded-xl bg-slate-950 border border-slate-800 p-2 text-white" /></label>
            <button onClick={() => void consultarReporte()} disabled={consultandoReporte} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold disabled:opacity-50 flex items-center gap-2">{consultandoReporte ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarDays className="w-4 h-4" />} Consultar</button>
            <button onClick={exportarCsv} disabled={!guardiasReporte} className="rounded-xl bg-slate-700 px-4 py-2 text-xs font-semibold disabled:opacity-50 flex items-center gap-2"><Download className="w-4 h-4" /> Exportar CSV</button>
          </div>
          {guardiasReporte && <div className="text-sm font-semibold text-emerald-400">Total estimado: {formatoMonto(totalReporte)}</div>}
          <div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead className="bg-slate-950 text-slate-400"><tr><th className="p-3">Colaborador</th><th className="p-3">Turnos cerrados</th><th className="p-3">Fechas</th><th className="p-3 text-right">Total estimado</th></tr></thead><tbody className="divide-y divide-slate-800">{desglose.map(f => <tr key={f.usuarioId}><td className="p-3">{f.nombre}</td><td className="p-3">{f.diasTrabajados}</td><td className="p-3">{f.fechasGuardia.join(', ')}</td><td className="p-3 text-right font-semibold text-emerald-400">{formatoMonto(f.totalAPagar)}</td></tr>)}{guardiasReporte && desglose.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No hay guardias cerradas en ese periodo.</td></tr>}{!guardiasReporte && <tr><td colSpan={4} className="p-6 text-center text-slate-500">Selecciona un rango y consulta el reporte.</td></tr>}</tbody></table></div>
        </section>
      )}
    </div>
  );
}
