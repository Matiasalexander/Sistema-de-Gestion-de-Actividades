
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuth } from '../../../auth/AuthContext';

import {
  ActividadItem,
  apiFetch,
  CatalogosOperativos,
  ProyectoItem,
  UnidadItem,
  UsuarioLista,
} from '../../../services/api';

import { GuardiaDto } from '../../guardias/types/guardias.types';

interface UbicacionItem {
  id: number;
  UnidadId: number;
  unidadNombre: string;
  nombre: string;
  direccion?: string | null;
  activa: boolean;
}

interface ModalNuevaActividadProps {
  abierto: boolean;
  onCerrar: () => void;
}

const ModalNuevaActividad: React.FC<ModalNuevaActividadProps> = ({
  abierto,
  onCerrar,
}) => {
  const { unidadActivaId, usuario } = useAuth();

  const queryClient = useQueryClient();

  const estabaAbierto = useRef(false);

  // ==========================================
  // FORMULARIO
  // ==========================================

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');

  const [proyectoId, setProyectoId] = useState<number | undefined>();

  const [unidadId, setUnidadId] = useState<number>(
    unidadActivaId || 1
  );

  const [ubicacionId, setUbicacionId] = useState<number | ''>('');

  const [prioridadId, setPrioridadId] = useState(2);

  const [estadoActividadId, setEstadoActividadId] = useState(1);

  const [fechaInicio, setFechaInicio] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [fechaVencimiento, setFechaVencimiento] = useState(
    new Date(Date.now() + 7 * 86400000)
      .toISOString()
      .slice(0, 10)
  );

  const [tiempoEstimadoMinutos, setTiempoEstimadoMinutos] =
    useState(120);

  const [responsablesIds, setResponsablesIds] = useState<number[]>([]);

  const [esRecurrente, setEsRecurrente] = useState(false);

  const [patronRecurrencia, setPatronRecurrencia] =
    useState('SEMANAL');

  const [errorNegocio, setErrorNegocio] = useState<string | null>(null);

  // ==========================================
  // CONSULTA DE GUARDIAS
  // ==========================================

  const { data: misGuardias = [] } = useQuery<GuardiaDto[]>({
    queryKey: ['guardias', 'mis-guardias'],
    queryFn: () =>
      apiFetch<GuardiaDto[]>('/api/guardias/mis-guardias'),
    enabled: abierto,
  });

  // ==========================================
  // DETECTAR GUARDIA ASOCIADA
  // ==========================================

  const normalizarFecha = (fechaISO?: string) =>
    fechaISO ? fechaISO.slice(0, 10) : '';

  const guardiaAsociada = useMemo(() => {
    const fechaDeLaActividad = normalizarFecha(fechaInicio);

    return misGuardias.find((g) => {
      const coincideFecha =
        normalizarFecha(g.fecha) === fechaDeLaActividad;

      return coincideFecha && g.estado === 'Activa';
    });
  }, [misGuardias, fechaInicio]);

  // ==========================================
  // CATÁLOGOS OPERATIVOS
  // ==========================================

  const { data: catalogos } = useQuery<CatalogosOperativos>({
    queryKey: ['catalogos'],
    queryFn: () =>
      apiFetch<CatalogosOperativos>('/api/catalogos'),
    enabled: abierto,
  });

  // ==========================================
  // PROYECTOS
  // ==========================================

  const { data: proyectos = [] } = useQuery<ProyectoItem[]>({
    queryKey: ['proyectos', unidadActivaId],
    queryFn: () =>
      apiFetch<ProyectoItem[]>(
        `/api/proyectos${
          unidadActivaId
            ? `?unidadId=${unidadActivaId}`
            : ''
        }`
      ),
    enabled: abierto,
  });

  // ==========================================
  // UNIDADES
  // ==========================================

  const { data: unidades = [] } = useQuery<UnidadItem[]>({
    queryKey: ['unidades'],
    queryFn: () =>
      apiFetch<UnidadItem[]>('/api/unidades'),
    enabled: abierto,
  });

  // ==========================================
  // UBICACIONES
  // ==========================================

  const {
    data: ubicaciones = [],
    isLoading: cargandoUbicaciones,
  } = useQuery<UbicacionItem[]>({
    queryKey: ['ubicaciones', unidadId],
    queryFn: () =>
      apiFetch<UbicacionItem[]>(
        `/api/unidades/${unidadId}/ubicaciones`
      ),
    enabled: abierto && unidadId > 0,
  });

  // ==========================================
  // DIRECTORIO DE USUARIOS
  // ==========================================

  const { data: directorio = [] } = useQuery<UsuarioLista[]>({
    queryKey: ['directorio'],
    queryFn: () =>
      apiFetch<UsuarioLista[]>('/api/usuarios/directorio'),
    enabled: abierto,
  });

  // ==========================================
  // REINICIAR FORMULARIO AL ABRIR
  // ==========================================

  useEffect(() => {
    if (abierto && !estabaAbierto.current) {
      setTitulo('');
      setDescripcion('');

      setUnidadId(unidadActivaId || 1);

      setUbicacionId('');
      setProyectoId(undefined);

      setResponsablesIds(
        usuario ? [usuario.id] : []
      );

      setPrioridadId(2);
      setEstadoActividadId(1);

      setFechaInicio(
        new Date().toISOString().slice(0, 10)
      );

      setFechaVencimiento(
        new Date(Date.now() + 7 * 86400000)
          .toISOString()
          .slice(0, 10)
      );

      setTiempoEstimadoMinutos(120);

      setEsRecurrente(false);
      setPatronRecurrencia('SEMANAL');

      setErrorNegocio(null);
    }

    estabaAbierto.current = abierto;
  }, [abierto, unidadActivaId, usuario?.id]);

  // ==========================================
  // CREAR ACTIVIDAD
  // ==========================================

  const crearActividadMutation = useMutation({
    mutationFn: () =>
      apiFetch<ActividadItem>('/api/actividades', {
        method: 'POST',

        body: JSON.stringify({
          proyectoId: proyectoId || null,

          faseProyectoId: null,
          actividadPadreId: null,

          unidadId,

          departamentoId: null,
          equipoId: null,

          titulo,
          descripcion,

          prioridadId,
          estadoActividadId,

          fechaInicio,
          fechaVencimiento,

          tiempoEstimadoMinutos,

          porcentajeAvance: 0,

          esRecurrente,

          patronRecurrencia: esRecurrente
            ? patronRecurrencia
            : null,

          responsablesIds:
            responsablesIds.length > 0
              ? responsablesIds
              : [usuario?.id || 1],

          responsablePrincipalId:
            responsablesIds[0] || usuario?.id || 1,

          guardiaId: guardiaAsociada
            ? guardiaAsociada.id
            : null,

          ubicacionId:
            ubicacionId === ''
              ? null
              : ubicacionId,
        }),
      }),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['actividades'],
      });

      queryClient.invalidateQueries({
        queryKey: ['proyectos'],
      });

      queryClient.invalidateQueries({
        queryKey: ['dashboard'],
      });

      queryClient.invalidateQueries({
        queryKey: ['guardias'],
      });

      setErrorNegocio(null);

      onCerrar();
    },

    onError: (err: Error) => {
      setErrorNegocio(err.message);
    },
  });

  // ==========================================
  // VALIDACIONES
  // ==========================================

  const fechasInvalidas =
    !fechaInicio ||
    !fechaVencimiento ||
    fechaVencimiento < fechaInicio;

  const formularioInvalido =
    crearActividadMutation.isPending ||
    !titulo.trim() ||
    fechasInvalidas ||
    tiempoEstimadoMinutos <= 0 ||
    (responsablesIds.length === 0 && !usuario?.id);

  // ==========================================
  // RENDERIZADO
  // ==========================================

  if (!abierto) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4">

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">

        <h3 className="text-base font-bold">
          Registrar Nueva Actividad
        </h3>

        {/* ERROR */}

        {errorNegocio && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300">
            {errorNegocio}
          </div>
        )}

        {/* TÍTULO */}

        <div>
          <label className="block font-semibold mb-1">
            Título de la Actividad
          </label>

          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            placeholder="Escribe el título de la actividad"
          />
        </div>

        {/* DESCRIPCIÓN */}

        <div>
          <label className="block font-semibold mb-1">
            Descripción Técnica
          </label>

          <textarea
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            placeholder="Describe las actividades a realizar..."
          />
        </div>

        {/* COLABORADOR */}

        <div>
          <label className="block font-semibold mb-1">
            Colaborador
          </label>

          <select
            value={responsablesIds[0] ?? usuario?.id ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value);

              setResponsablesIds(
                id ? [id] : []
              );
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            {usuario &&
              !directorio.some(
                (u) => u.id === usuario.id
              ) && (
                <option value={usuario.id}>
                  {usuario.nombreCompleto}
                </option>
              )}

            {directorio
              .filter((u) => u.activo)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombreCompleto}
                </option>
              ))}
          </select>
        </div>

        {/* UNIDAD Y UBICACIÓN */}

        <div className="grid grid-cols-2 gap-3">

          <div>
            <label className="block font-semibold mb-1">
              Unidad de Negocio
            </label>

            <select
              value={unidadId}
              onChange={(e) => {
                setUnidadId(Number(e.target.value));
                setUbicacionId('');
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">
              Ubicación
            </label>

            <select
              value={ubicacionId}
              onChange={(e) =>
                setUbicacionId(
                  e.target.value
                    ? Number(e.target.value)
                    : ''
                )
              }
              disabled={
                cargandoUbicaciones ||
                ubicaciones.filter((u) => u.activa).length === 0
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-50"
            >
              <option value="">
                {cargandoUbicaciones
                  ? 'Cargando ubicaciones...'
                  : ubicaciones.filter((u) => u.activa).length === 0
                    ? 'Sin ubicaciones activas'
                    : 'Seleccionar ubicación'}
              </option>

              {ubicaciones
                .filter((ubicacion) => ubicacion.activa)
                .map((ubicacion) => (
                  <option
                    key={ubicacion.id}
                    value={ubicacion.id}
                  >
                    {ubicacion.nombre}
                  </option>
                ))}
            </select>

            {ubicaciones.filter((u) => u.activa).length === 0 &&
              !cargandoUbicaciones && (
                <p className="text-[10px] text-amber-600 mt-1">
                  Esta unidad todavía no tiene ubicaciones
                  activas registradas.
                </p>
              )}
          </div>

          {/* PROYECTO */}

          <div>
            <label className="block font-semibold mb-1">
              Proyecto Asociado (Opcional)
            </label>

            <select
              value={proyectoId ?? ''}
              onChange={(e) =>
                setProyectoId(
                  e.target.value
                    ? Number(e.target.value)
                    : undefined
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="">
                Actividad Independiente
              </option>

              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} · {p.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* PRIORIDAD */}

          <div>
            <label className="block font-semibold mb-1">
              Prioridad
            </label>

            <select
              value={prioridadId}
              onChange={(e) =>
                setPrioridadId(Number(e.target.value))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {catalogos?.prioridades.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* TIEMPO ESTIMADO */}

          <div>
            <label className="block font-semibold mb-1">
              Tiempo Estimado (Min)
            </label>

            <input
              type="number"
              min="1"
              value={tiempoEstimadoMinutos}
              onChange={(e) =>
                setTiempoEstimadoMinutos(
                  Number(e.target.value)
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          {/* FECHA INICIO */}

          <div>
            <label className="block font-semibold mb-1">
              Fecha Inicio
            </label>

            <input
              type="date"
              value={fechaInicio}
              onChange={(e) =>
                setFechaInicio(e.target.value)
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          {/* FECHA VENCIMIENTO */}

          <div>


            {fechasInvalidas && fechaInicio && fechaVencimiento && (
              <p className="text-[10px] text-red-500 mt-1">
                La fecha de vencimiento no puede ser anterior
                a la fecha de inicio.
              </p>
            )}
          </div>

        </div>

        {/* RECURRENCIA */}

        <div>
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={esRecurrente}
              onChange={(e) =>
                setEsRecurrente(e.target.checked)
              }
            />

            <span>Actividad Recurrente</span>
          </label>

          {esRecurrente && (
            <select
              value={patronRecurrencia}
              onChange={(e) =>
                setPatronRecurrencia(e.target.value)
              }
              className="mt-2 w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="DIARIA">Diaria</option>
              <option value="SEMANAL">Semanal</option>
              <option value="MENSUAL">Mensual</option>
            </select>
          )}
        </div>

        {/* AVISO DE GUARDIA */}

        {guardiaAsociada && (
          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-700 dark:text-blue-300">
            <strong>Aviso:</strong> Esta actividad quedará
            vinculada a una guardia registrada para la fecha
            seleccionada.
          </div>
        )}

        {/* BOTONES */}

        <div className="flex justify-end gap-2 pt-3">

          <button
            type="button"
            onClick={onCerrar}
            disabled={crearActividadMutation.isPending}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorNegocio(null);
              crearActividadMutation.mutate();
            }}
            disabled={formularioInvalido}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold disabled:opacity-50"
          >
            {crearActividadMutation.isPending
              ? 'Guardando...'
              : 'Guardar Actividad'}
          </button>

        </div>

      </div>
    </div>
  );
};

export default ModalNuevaActividad;
