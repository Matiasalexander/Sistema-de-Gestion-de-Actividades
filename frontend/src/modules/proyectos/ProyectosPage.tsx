import React, { useState } from 'react';
import { useSessionFilter } from '../../auth/useSessionFilter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ListChecks,
  MessageSquare,
  Paperclip,
  Milestone,
  X,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import {
  apiFetch,
  AdjuntoItem,
  ActividadItem,
  CatalogosOperativos,
  ComentarioItem,
  ProyectoItem,
  UnidadItem,
  UsuarioLista,
} from '../../services/api';
import { ProyectosHeader } from './components/ProyectosHeader';
import { ProyectoCard } from './components/ProyectoCard';
import { ProyectosListView } from './components/ProyectosListView';

export const ProyectosPage: React.FC = () => {
  const { usuario, unidadActivaId, tienePermiso } = useAuth();
  const queryClient = useQueryClient();
  const esDesarrollador = usuario?.roles.some(r => ["DESARROLLADOR", "SUPER_ADMIN"].includes(r.toUpperCase())) ?? false;
  const puedeEditarActividad = (a: ActividadItem) => esDesarrollador || (!!usuario && a.creadoPorId === usuario.id && tienePermiso('actividades.editar'));
  const puedeCambiarEstado = (a: ActividadItem) => esDesarrollador || (!!usuario && tienePermiso('actividades.editar') && (a.creadoPorId === usuario.id || a.asignados.some(x => x.usuarioId === usuario.id)));

  // Estados de vista y control
  const [vista, setVista] = useState<'cards' | 'lista'>('cards');
  const [busqueda, setBusqueda] = useState('');
  const [soloMisProyectos, setSoloMisProyectos] = useSessionFilter("proyectos");
  const [modalAbierto, setModalAbierto] = useState(false);
  const [proyectoDetalle, setProyectoDetalle] = useState<ProyectoItem | null>(null);

  const [editando, setEditando] = useState<ProyectoItem | null>(null);
  const [integrantesIds, setIntegrantesIds] = useState<number[]>([]);

  const [nuevaActividad, setNuevaActividad] = useState<{ proyectoId: number; actividadId?: number; titulo: string; descripcion: string; responsableId: number; prioridadId: number; vencimiento: string } | null>(null);

  // Formulario nuevo proyecto
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [unidadId, setUnidadId] = useState<number>(1);
  const [responsableId, setResponsableId] = useState<number>(1);
  const [prioridadId, setPrioridadId] = useState<number>(2);
  const [estadoProyectoId, setEstadoProyectoId] = useState<number>(2);
  const [fechaInicio, setFechaInicio] = useState(new Date().toISOString().slice(0, 10));
  const [fechaFinEstimada, setFechaFinEstimada] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );

  // Fase y Comentario
  const [nuevaFaseNombre, setNuevaFaseNombre] = useState('');
  const [nuevaFaseHito, setNuevaFaseHito] = useState(false);
  const [nuevoComentario, setNuevoComentario] = useState('');

  const { data: proyectos = [], isLoading, isError, error } = useQuery<ProyectoItem[]>({
    queryKey: ['proyectos', unidadActivaId, busqueda],
    queryFn: () => {
      const p = new URLSearchParams();
      if (unidadActivaId) p.set('unidadId', String(unidadActivaId));
      if (busqueda) p.set('busqueda', busqueda);
      const qs = p.toString();
      return apiFetch<ProyectoItem[]>(`/api/proyectos${qs ? `?${qs}` : ''}`);
    },
  });

  const proyectosVisibles = soloMisProyectos
    ? proyectos.filter(p => p.responsableId === usuario?.id || p.creadoPorId === usuario?.id || p.integrantes.some(i => i.usuarioId === usuario?.id))
    : proyectos;

  const puedeVerActividades = tienePermiso('actividades.ver');
  const actividadesQuery = useQuery<ActividadItem[]>({
    queryKey: ['actividades', 'proyecto', proyectoDetalle?.id, usuario?.id],
    queryFn: () => apiFetch<ActividadItem[]>(`/api/actividades?proyectoId=${proyectoDetalle!.id}`),
    enabled: !!proyectoDetalle && puedeVerActividades,
    staleTime: 0,
  });
  const actividades = actividadesQuery.data ?? [];

  const { data: catalogos } = useQuery<CatalogosOperativos>({
    queryKey: ['catalogos'],
    queryFn: () => apiFetch<CatalogosOperativos>('/api/catalogos'),
  });

  const { data: unidades = [] } = useQuery<UnidadItem[]>({
    queryKey: ['unidades'],
    queryFn: () => apiFetch<UnidadItem[]>('/api/unidades'),
  });

  const { data: directorio = [] } = useQuery<UsuarioLista[]>({
    queryKey: ['directorio'],
    queryFn: () => apiFetch<UsuarioLista[]>('/api/usuarios/directorio'),
  });

  const { data: comentarios = [] } = useQuery<ComentarioItem[]>({
    queryKey: ['comentarios-proyecto', proyectoDetalle?.id],
    queryFn: () => apiFetch<ComentarioItem[]>(`/api/proyectos/${proyectoDetalle!.id}/comentarios`),
    enabled: !!proyectoDetalle,
  });

  const { data: adjuntos = [] } = useQuery<AdjuntoItem[]>({
    queryKey: ['adjuntos-proyecto', proyectoDetalle?.id],
    queryFn: () => apiFetch<AdjuntoItem[]>(`/api/proyectos/${proyectoDetalle!.id}/adjuntos`),
    enabled: !!proyectoDetalle,
  });

  const crearProyectoMutation = useMutation({
    mutationFn: () => {
      if (!codigo.trim() || !nombre.trim()) throw new Error('Captura el código y nombre del proyecto.');
      if (!unidades.some(u => u.id === unidadId)) throw new Error('Selecciona una unidad válida.');
      if (!directorio.some(u => u.id === responsableId)) throw new Error('Selecciona un responsable válido.');
      if (!catalogos?.prioridades.some(p => p.id === prioridadId)) throw new Error('Selecciona una prioridad válida.');
      if (!catalogos?.estadosProyecto.some(e => e.id === estadoProyectoId)) throw new Error('Selecciona un estado válido.');
      if (!fechaInicio || !fechaFinEstimada || fechaFinEstimada < fechaInicio) throw new Error('Revisa las fechas del proyecto.');
      return apiFetch<ProyectoItem>(editando ? `/api/proyectos/${editando.id}` : '/api/proyectos', {
        method: editando ? 'PUT' : 'POST',
        body: JSON.stringify({
          codigo,
          nombre,
          descripcion,
          unidadId,
          responsableId,
          prioridadId,
          estadoProyectoId,
          fechaInicio,
          fechaFinEstimada,
          departamentoId: editando?.departamentoId,
          equipoId: editando?.equipoId,
          integrantesIds: [...new Set([...integrantesIds, responsableId])],
        }),
      });
    },
    onSuccess: (actualizado) => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      if (editando) setProyectoDetalle(actualizado);
      setModalAbierto(false);
    },
  });

  const crearActividadProyecto = useMutation({
    mutationFn: async (form: NonNullable<typeof nuevaActividad>) => {
      const proyecto = proyectoDetalle;
      if (!proyecto || proyecto.id !== form.proyectoId || proyecto.archivado || !(esDesarrollador || tienePermiso(form.actividadId ? 'actividades.editar' : 'actividades.crear'))) throw new Error('Proyecto no disponible.');
      const pendiente = catalogos?.estadosActividad.find(e => e.codigo === 'PENDIENTE');
      if ((!form.actividadId && !pendiente) || !form.titulo.trim() || !catalogos?.prioridades.some(p => p.id === form.prioridadId)) throw new Error('Revisa el título, prioridad y catálogo de estados.');
      if (!directorio.some(u => u.id === form.responsableId && u.activo && (u.accesoGlobalUnidades || u.unidades.some(x => x.id === proyecto.unidadId)))) throw new Error('Selecciona un responsable activo con acceso a la unidad.');
      if (form.actividadId) {
        const a = await apiFetch<ActividadItem & { ubicacionId?: number }>(`/api/actividades/${form.actividadId}`);
        if (!puedeEditarActividad(a) || a.proyectoId !== proyecto.id || a.archivada) throw new Error('Actividad no disponible en este proyecto.');
        if (a.fechaInicio && form.vencimiento && form.vencimiento < a.fechaInicio.slice(0, 10)) throw new Error('El vencimiento no puede ser anterior al inicio.');
        const responsablesIds = [...new Set([form.responsableId, ...a.asignados.filter(u => !u.esPrincipal).map(u => u.usuarioId)])];
        return apiFetch<ActividadItem>(`/api/actividades/${a.id}`, {
          method: 'PUT',
          body: JSON.stringify({ proyectoId: a.proyectoId, faseProyectoId: a.faseProyectoId ?? null,
            actividadPadreId: a.actividadPadreId ?? null, unidadId: a.unidadId, ubicacionId: a.ubicacionId ?? null,
            departamentoId: a.departamentoId ?? null, equipoId: a.equipoId ?? null,
            titulo: form.titulo.trim(), descripcion: form.descripcion.trim(), prioridadId: form.prioridadId,
            estadoActividadId: a.estadoActividadId, fechaInicio: a.fechaInicio ?? null, fechaVencimiento: form.vencimiento || null,
            tiempoEstimadoMinutos: a.tiempoEstimadoMinutos, porcentajeAvance: a.porcentajeAvance,
            esRecurrente: a.esRecurrente, patronRecurrencia: a.patronRecurrencia ?? null,
            responsablesIds, responsablePrincipalId: form.responsableId }),
        });
      }
      return apiFetch<ActividadItem>('/api/actividades', {
        method: 'POST',
        body: JSON.stringify({ proyectoId: proyecto.id, faseProyectoId: null, actividadPadreId: null,
          unidadId: proyecto.unidadId, departamentoId: proyecto.departamentoId ?? null, equipoId: proyecto.equipoId ?? null,
          titulo: form.titulo.trim(), descripcion: form.descripcion.trim(), prioridadId: form.prioridadId,
          estadoActividadId: pendiente!.id, fechaInicio: null, fechaVencimiento: form.vencimiento || null,
          tiempoEstimadoMinutos: 0, porcentajeAvance: 0, esRecurrente: false, patronRecurrencia: null,
          responsablesIds: [form.responsableId], responsablePrincipalId: form.responsableId, guardiaId: null, ubicacionId: null }),
      });
    },
    onSuccess: async (_, form) => {
      setNuevaActividad(null);
      await Promise.all(['actividades', 'proyectos', 'dashboard'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
      try {
        const actualizado = await apiFetch<ProyectoItem>(`/api/proyectos/${form.proyectoId}`);
        setProyectoDetalle(actual => actual?.id === actualizado.id ? actualizado : actual);
      } catch { /* La creación ya fue confirmada. */ }
    },
  });

  const cambiarEstadoActividadMutation = useMutation({
    mutationFn: ({ actividadId, proyectoId, estadoId }: { actividadId: number; proyectoId: number; estadoId: number }) =>
      apiFetch<ActividadItem>(`/api/actividades/${actividadId}/estado?desdeProyectoId=${proyectoId}`, {
        method: 'PATCH',
        body: JSON.stringify({ nuevoEstadoActividadId: estadoId, comentario: 'Cambio de estado desde proyecto' }),
      }),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['actividades'] }),
        queryClient.invalidateQueries({ queryKey: ['proyectos'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      try {
        const actualizado = await apiFetch<ProyectoItem>(`/api/proyectos/${variables.proyectoId}`);
        setProyectoDetalle(actual => actual?.id === actualizado.id ? actualizado : actual);
      } catch {
        // La actividad ya se guardó; la lista se actualiza mediante invalidación.
      }
    },
  });

  const crearFaseMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/proyectos/${proyectoDetalle!.id}/fases`, {
        method: 'POST',
        body: JSON.stringify({
          nombre: nuevaFaseNombre,
          orden: (proyectoDetalle?.fases.length || 0) + 1,
          esHito: nuevaFaseHito,
          completada: false,
        }),
      }),
    onSuccess: async () => {
      setNuevaFaseNombre('');
      const actualizado = await apiFetch<ProyectoItem>(`/api/proyectos/${proyectoDetalle!.id}`);
      setProyectoDetalle(actualizado);
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
    },
  });

  const agregarComentarioMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/proyectos/${proyectoDetalle!.id}/comentarios`, {
        method: 'POST',
        body: JSON.stringify({ contenido: nuevoComentario, esInterno: false }),
      }),
    onSuccess: () => {
      setNuevoComentario('');
      queryClient.invalidateQueries({ queryKey: ['comentarios-proyecto', proyectoDetalle?.id] });
    },
  });

  const archivarMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/proyectos/${id}/archivar?archivado=true`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      setProyectoDetalle(null);
    },
  });

  const subirArchivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !proyectoDetalle) return;
    const fd = new FormData();
    fd.append('archivo', e.target.files[0]);
    await apiFetch(`/api/proyectos/${proyectoDetalle.id}/adjuntos`, {
      method: 'POST',
      body: fd,
    });
    queryClient.invalidateQueries({ queryKey: ['adjuntos-proyecto', proyectoDetalle.id] });
  };

  const handleAbrirNuevoProyecto = () => {
    crearProyectoMutation.reset();
    setEditando(null);
    setIntegrantesIds([]);
    setCodigo(`PRJ-GA-${crypto.randomUUID().slice(0, 8).toUpperCase()}`);
    setNombre('');
    setDescripcion('');
    setUnidadId(unidadActivaId || unidades[0]?.id || 0);
    setResponsableId(directorio[0]?.id || 0);
    setPrioridadId(catalogos?.prioridades.find(p => p.id === 2)?.id ?? catalogos?.prioridades[0]?.id ?? 0);
    setEstadoProyectoId(catalogos?.estadosProyecto.find(e => e.id === 2)?.id ?? 0);
    setModalAbierto(true);
  };

  const abrirEdicion = (p: ProyectoItem) => {
    crearProyectoMutation.reset();
    setEditando(p); setCodigo(p.codigo); setNombre(p.nombre); setDescripcion(p.descripcion ?? '');
    setUnidadId(p.unidadId); setResponsableId(p.responsableId); setPrioridadId(p.prioridadId);
    setEstadoProyectoId(p.estadoProyectoId); setFechaInicio(p.fechaInicio); setFechaFinEstimada(p.fechaFinEstimada);
    setIntegrantesIds(p.integrantes.map(i => i.usuarioId)); setModalAbierto(true);
  };

  return (
    <div className="space-y-6">
      {/* Header con switch Cards / Lista */}
      <ProyectosHeader
        vista={vista}
        setVista={setVista}
        busqueda={busqueda}
        setBusqueda={setBusqueda}
        soloMisProyectos={soloMisProyectos}
        setSoloMisProyectos={setSoloMisProyectos}
        puedeCrear={tienePermiso('proyectos.crear')}
        onNuevoProyecto={handleAbrirNuevoProyecto}
      />

      {/* Contenido condicional: Cards vs Lista */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-slate-400">
          Cargando portafolio de proyectos...
        </div>
      ) : isError ? (
        <div role="alert" className="p-4 text-sm text-red-600">{error.message}</div>
      ) : proyectosVisibles.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500">
          {soloMisProyectos ? 'No tienes proyectos propios o compartidos con los filtros actuales.' : 'No hay proyectos para mostrar.'}
        </div>
      ) : vista === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {proyectosVisibles.map((p) => (
            <ProyectoCard
              key={p.id}
              proyecto={p}
              onClick={() => setProyectoDetalle(p)}
            />
          ))}
        </div>
      ) : (
        <ProyectosListView
          proyectos={proyectosVisibles}
          onSeleccionar={(p) => setProyectoDetalle(p)}
        />
      )}

      {/* PANEL LATERAL DETALLE DE PROYECTO */}
      {proyectoDetalle && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex justify-end">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-6 border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs font-bold text-blue-600">{proyectoDetalle.codigo}</span>
                <h2 className="text-lg font-bold mt-0.5">{proyectoDetalle.nombre}</h2>
                <p className="text-xs text-slate-500 mt-1">{proyectoDetalle.descripcion}</p>
              </div>
              <div className="flex items-center gap-2">
                {proyectoDetalle.creadoPorId === usuario?.id && tienePermiso('proyectos.editar') && <button className="px-3 py-2 rounded-xl border text-xs" onClick={() => abrirEdicion(proyectoDetalle)}>Editar / integrantes</button>}
                {(esDesarrollador || (proyectoDetalle.creadoPorId === usuario?.id && tienePermiso('proyectos.eliminar'))) && (
                  <button
                    disabled={archivarMutation.isPending}
                    onClick={() => { if (window.confirm("¿Eliminar lógicamente este proyecto? Se conservará su historial.")) archivarMutation.mutate(proyectoDetalle.id); }}
                    className="px-2.5 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" /> Archivar
                  </button>
                )}
                <button
                  onClick={() => { setNuevaActividad(null); setProyectoDetalle(null); }}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {archivarMutation.isError && <p role="alert" className="text-red-600 text-xs">{archivarMutation.error.message}</p>}
            <section className="space-y-2 text-xs">
              <h3 className="font-bold">Integrantes del proyecto</h3>
              {proyectoDetalle.integrantes.map(i => <div key={i.usuarioId}>{i.nombreCompleto} · {i.rolEnEquipo}</div>)}
            </section>
            {/* Actividades relacionadas */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-blue-600" /> Actividades relacionadas ({proyectoDetalle.totalActividades})
              </h3>
              {puedeVerActividades && tienePermiso('actividades.crear') && !proyectoDetalle.archivado && (
                <button type="button" disabled={!catalogos || crearActividadProyecto.isPending} className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" onClick={() => {
                  crearActividadProyecto.reset();
                  setNuevaActividad({ proyectoId: proyectoDetalle.id, titulo: '', descripcion: '', responsableId: proyectoDetalle.responsableId, prioridadId: proyectoDetalle.prioridadId, vencimiento: '' });
                }}>+ Nueva actividad</button>
              )}
              {nuevaActividad && nuevaActividad.proyectoId === proyectoDetalle.id && (
                <form className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs" onSubmit={e => { e.preventDefault(); if (!crearActividadProyecto.isPending) crearActividadProyecto.mutate(nuevaActividad); }}>
                  <p className="font-semibold">{nuevaActividad.actividadId ? 'Editar actividad' : 'Nueva actividad'} · {proyectoDetalle.nombre}</p>
                  <fieldset disabled={crearActividadProyecto.isPending} className="space-y-3">
                    <label className="block">Título<input required maxLength={250} className="block w-full rounded-lg border bg-transparent p-2" value={nuevaActividad.titulo} onChange={e => setNuevaActividad({...nuevaActividad, titulo: e.target.value})}/></label>
                    <label className="block">Descripción<textarea className="block w-full rounded-lg border bg-transparent p-2" value={nuevaActividad.descripcion} onChange={e => setNuevaActividad({...nuevaActividad, descripcion: e.target.value})}/></label>
                    <label className="block">Responsable<select required className="block w-full rounded-lg border bg-transparent p-2" value={nuevaActividad.responsableId} onChange={e => setNuevaActividad({...nuevaActividad, responsableId: Number(e.target.value)})}>
                      <option value="0">Seleccionar responsable</option>
                      {directorio.filter(u => u.activo && (u.accesoGlobalUnidades || u.unidades.some(x => x.id === proyectoDetalle.unidadId))).map(u => <option key={u.id} value={u.id}>{u.nombreCompleto}</option>)}
                    </select></label>
                    <label className="block">Prioridad<select required className="block w-full rounded-lg border bg-transparent p-2" value={nuevaActividad.prioridadId} onChange={e => setNuevaActividad({...nuevaActividad, prioridadId: Number(e.target.value)})}>
                      {catalogos?.prioridades.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select></label>
                    <label className="block">Fecha de vencimiento<input type="date" className="block w-full rounded-lg border bg-transparent p-2" value={nuevaActividad.vencimiento} onChange={e => setNuevaActividad({...nuevaActividad, vencimiento: e.target.value})}/></label>
                    <p className="text-slate-500">{nuevaActividad.actividadId ? 'Se conserva el estado actual' : 'Estado inicial: Pendiente'} · Unidad: {proyectoDetalle.unidadNombre}</p>
                    <div className="flex gap-2"><button type="submit" className="rounded-lg bg-blue-600 px-3 py-2 text-white">{nuevaActividad.actividadId ? 'Guardar cambios' : 'Guardar actividad'}</button><button type="button" className="rounded-lg border px-3 py-2" onClick={() => setNuevaActividad(null)}>Cancelar</button></div>
                  </fieldset>
                  {crearActividadProyecto.isPending && <p>Guardando...</p>}
                  {crearActividadProyecto.isError && <p role="alert" className="text-red-600">{crearActividadProyecto.error.message}</p>}
                </form>
              )}
              {!puedeVerActividades ? (
                <p className="text-xs text-slate-500">No tienes permiso para consultar actividades.</p>
              ) : actividadesQuery.isLoading ? (
                <p className="text-xs text-slate-500">Cargando actividades...</p>
              ) : actividadesQuery.isError ? (
                <div role="alert" className="text-xs text-red-600">
                  {actividadesQuery.error.message}{' '}
                  <button type="button" className="underline" onClick={() => actividadesQuery.refetch()}>Reintentar</button>
                </div>
              ) : actividades.length === 0 ? (
                <p className="text-xs text-slate-500">No hay actividades relacionadas visibles.</p>
              ) : (
                <div className="space-y-2">
                  {actividades.map(a => (
                    <div key={a.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2 text-xs">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-semibold text-blue-600">{a.codigo}</span>
                        <span className="font-semibold">{a.estadoNombre} · {a.prioridadNombre}</span>
                      </div>
                      <div className="font-semibold text-sm">{a.titulo}</div>
                      {puedeEditarActividad(a) && !proyectoDetalle.archivado && !a.archivada && (
                        <button type="button" disabled={!catalogos || crearActividadProyecto.isPending || cambiarEstadoActividadMutation.isPending} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold text-blue-600 disabled:opacity-50" onClick={() => {
                          crearActividadProyecto.reset();
                          setNuevaActividad({ proyectoId: proyectoDetalle.id, actividadId: a.id, titulo: a.titulo, descripcion: a.descripcion ?? '', responsableId: a.asignados.find(u => u.esPrincipal)?.usuarioId ?? a.asignados[0]?.usuarioId ?? 0, prioridadId: a.prioridadId, vencimiento: a.fechaVencimiento?.slice(0, 10) ?? '' });
                        }}>Editar actividad</button>
                      )}
                      <div className="text-slate-500">Responsables: {a.asignados.map(u => u.nombreCompleto).join(', ') || 'Sin asignar'}</div>
                      <div className="flex flex-wrap justify-between gap-2 text-slate-500">
                        <span>Vencimiento: {a.fechaVencimiento?.slice(0, 10) || 'Sin fecha'}</span>
                        <span>Avance: {a.porcentajeAvance}%</span>
                      </div>
                      <progress className="w-full h-2 accent-blue-600" max={100} value={a.porcentajeAvance} aria-label="Avance de actividad" />
                      {['PENDIENTE', 'EN_REVISION', 'COMPLETADA'].includes(a.estadoCodigo) && (
                        <label className="block space-y-1">
                          <span className="font-semibold">Estado de actividad</span>
                          <select
                            aria-label={`Estado de ${a.titulo}`}
                            value={a.estadoActividadId}
                            disabled={!puedeCambiarEstado(a) || a.estadoCodigo === 'COMPLETADA' || cambiarEstadoActividadMutation.isPending || crearActividadProyecto.isPending || !catalogos}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-60"
                            onChange={event => {
                              const estadoId = Number(event.target.value);
                              const destino = catalogos?.estadosActividad.find(e => e.id === estadoId);
                              if (!destino || estadoId === a.estadoActividadId) return;
                              if (destino.codigo === 'COMPLETADA' && !window.confirm('¿Marcar esta actividad como completada?')) return;
                              cambiarEstadoActividadMutation.mutate({ actividadId: a.id, proyectoId: proyectoDetalle.id, estadoId });
                            }}>
                            <option value={a.estadoActividadId}>{a.estadoNombre}</option>
                            {(catalogos?.estadosActividad ?? []).filter(e =>
                              e.id !== a.estadoActividadId && (
                                (a.estadoCodigo === 'PENDIENTE' && e.codigo === 'EN_REVISION') ||
                                (a.estadoCodigo !== 'COMPLETADA' && e.codigo === 'COMPLETADA' && tienePermiso('actividades.cerrar'))
                              )
                            ).map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                          </select>
                          {cambiarEstadoActividadMutation.isPending && cambiarEstadoActividadMutation.variables?.actividadId === a.id && (
                            <span role="status" className="text-slate-500">Guardando estado...</span>
                          )}
                        </label>
                      )}
                      {cambiarEstadoActividadMutation.isError && cambiarEstadoActividadMutation.variables?.actividadId === a.id && (
                        <p role="alert" className="text-red-600">{cambiarEstadoActividadMutation.error.message}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Fases e Hitos */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Milestone className="w-4 h-4 text-blue-600" /> Fases e Hitos del Proyecto
              </h3>
              <div className="space-y-2">
                {proyectoDetalle.fases.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold">{f.nombre}</span>
                      {f.esHito && (
                        <span className="ml-2 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                          HITO CLAVE
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-blue-600">{f.porcentajeAvance}%</span>
                  </div>
                ))}
              </div>
              {tienePermiso('proyectos.editar') && (
                <div className="flex gap-2 text-xs">
                  <input
                    value={nuevaFaseNombre}
                    onChange={(e) => setNuevaFaseNombre(e.target.value)}
                    placeholder="Nueva fase o entregable..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={nuevaFaseHito}
                      onChange={(e) => setNuevaFaseHito(e.target.checked)}
                    />
                    Hito
                  </label>
                  <button
                    onClick={() => nuevaFaseNombre && crearFaseMutation.mutate()}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-semibold cursor-pointer"
                  >
                    Añadir Fase
                  </button>
                </div>
              )}
            </div>

            {/* Evidencias y Adjuntos */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4 text-blue-600" /> Evidencias y Documentos ({adjuntos.length})
                </h3>
                <label className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">
                  + Adjuntar Evidencia
                  <input type="file" onChange={subirArchivo} className="hidden" />
                </label>
              </div>
              <div className="space-y-1.5">
                {adjuntos.map((a) => (
                  <div
                    key={a.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold">{a.nombreOriginal}</div>
                      <div className="text-[11px] text-slate-400">
                        Subido por {a.subidoPorNombre} · {(a.tamanoBytes / 1024).toFixed(1)} KB
                      </div>
                    </div>
                    <a
                      href={`/api/adjuntos/${a.id}/descargar`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Descargar
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Comentarios */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-blue-600" /> Bitácora de Comentarios ({comentarios.length})
              </h3>
              <div className="space-y-2">
                {comentarios.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{c.autorNombre}</span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(c.fechaCreacionUtc).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{c.contenido}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 text-xs">
                <input
                  value={nuevoComentario}
                  onChange={(e) => setNuevoComentario(e.target.value)}
                  placeholder="Escribir comentario de avance..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
                <button
                  onClick={() => nuevoComentario && agregarComentarioMutation.mutate()}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold cursor-pointer"
                >
                  Comentar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NUEVO PROYECTO */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold">{editando ? 'Editar proyecto e integrantes' : 'Crear Proyecto Corporativo'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Código</label>
                <input
                  value={codigo}
                  disabled={!!editando}
                  onChange={(e) => setCodigo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Unidad de Negocio</label>
                <select
                  value={unidadId}
                  onChange={(e) => setUnidadId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value={0}>Selecciona unidad</option>
                  {unidades.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Nombre del Proyecto</label>
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Descripción y Alcance</label>
              <textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Responsable Líder</label>
                <select
                  value={responsableId}
                  onChange={(e) => setResponsableId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value={0}>Selecciona responsable</option>
                  {directorio.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombreCompleto}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Prioridad</label>
                <select
                  value={prioridadId}
                  onChange={(e) => setPrioridadId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value={0}>Selecciona prioridad</option>
                  {catalogos?.prioridades.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Estado</label>
                <select value={estadoProyectoId} onChange={e => setEstadoProyectoId(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value={0}>Selecciona estado</option>
                  {catalogos?.estadosProyecto.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Fecha Inicio</label>
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Fecha Fin Estimada</label>
                <input
                  type="date"
                  value={fechaFinEstimada}
                  onChange={(e) => setFechaFinEstimada(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold">Integrantes (incorporación directa)</h4>
              <div className="max-h-40 overflow-y-auto space-y-2">
                {directorio.filter(u => u.activo || integrantesIds.includes(u.id)).map(u => <label key={u.id} className="flex gap-2 items-center">
                  <input type="checkbox" checked={u.id === responsableId || integrantesIds.includes(u.id)} disabled={u.id === responsableId} onChange={e => setIntegrantesIds(prev => e.target.checked ? [...prev, u.id] : prev.filter(id => id !== u.id))} />
                  {u.nombreCompleto}
                </label>)}
              </div>
            </div>
            {crearProyectoMutation.isError && (
              <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-red-700">
                {crearProyectoMutation.error.message}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                disabled={crearProyectoMutation.isPending}
                onClick={() => setModalAbierto(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={crearProyectoMutation.isPending}
                onClick={() => crearProyectoMutation.mutate()}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
              >
                {crearProyectoMutation.isPending ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear Proyecto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};