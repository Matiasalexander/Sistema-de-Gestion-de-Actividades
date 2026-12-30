
import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Kanban,
  GanttChart,
  Calendar as CalendarIcon,
  UserCheck,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import {
  ActividadItem,
  apiFetch,
  CatalogosOperativos,
  DashboardEjecutivo,
} from '../../services/api';
import { StatusBadge } from '../../components/StatusBadge';
import '../../styles/TablerosPage.css';

export const TablerosPage: React.FC = () => {
  const { unidadActivaId, usuario } = useAuth();
  const queryClient = useQueryClient();

  const [vista, setVista] = useState<
    'kanban' | 'gantt' | 'calendario' | 'mias' | 'carga'
  >('kanban');

  const [actividadArrastradaId, setActividadArrastradaId] =
    useState<number | null>(null);

  const [errorTransicion, setErrorTransicion] =
    useState<string | null>(null);

  // Referencias para sincronizar las barras de desplazamiento.
  const kanbanTopRef = useRef<HTMLDivElement>(null);
  const kanbanTopContentRef = useRef<HTMLDivElement>(null);
  const kanbanScrollRef = useRef<HTMLDivElement>(null);

  // =====================================================
  // CONSULTAS
  // =====================================================

  const { data: actividades = [] } = useQuery<ActividadItem[]>({
    queryKey: ['actividades', unidadActivaId],
    queryFn: () =>
      apiFetch<ActividadItem[]>(
        `/api/actividades${unidadActivaId ? `?unidadId=${unidadActivaId}` : ''}`
      ),
  });

  const { data: catalogos } = useQuery<CatalogosOperativos>({
    queryKey: ['catalogos'],
    queryFn: () => apiFetch<CatalogosOperativos>('/api/catalogos'),
  });

  const { data: dashboard } = useQuery<DashboardEjecutivo>({
    queryKey: ['dashboard', unidadActivaId],
    queryFn: () =>
      apiFetch<DashboardEjecutivo>(
        `/api/dashboard${unidadActivaId ? `?unidadId=${unidadActivaId}` : ''}`
      ),
    enabled: vista === 'carga',
  });

  // =====================================================
  // MUTACIÓN: MOVER TARJETA KANBAN
  // =====================================================

  const moverTarjetaMutation = useMutation({
    mutationFn: ({
      id,
      nuevoEstadoId,
    }: {
      id: number;
      nuevoEstadoId: number;
    }) =>
      apiFetch(`/api/actividades/${id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({
          nuevoEstadoActividadId: nuevoEstadoId,
          comentario: 'Movida en Tablero Kanban interactivo',
        }),
      }),

    onSuccess: () => {
      setErrorTransicion(null);
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },

    onError: (err: any) => setErrorTransicion(err.message),
  });

  const handleDrop = (estadoDestinoId: number) => {
    if (actividadArrastradaId !== null) {
      moverTarjetaMutation.mutate({
        id: actividadArrastradaId,
        nuevoEstadoId: estadoDestinoId,
      });

      setActividadArrastradaId(null);
    }
  };

  // =====================================================
  // MIS ACTIVIDADES
  // =====================================================

  const misActividades = actividades.filter((a) =>
    a.asignados.some((asig) => asig.usuarioId === usuario?.id)
  );

  // =====================================================
  // SINCRONIZACIÓN DE SCROLL KANBAN
  // =====================================================

  useEffect(() => {
    if (vista !== 'kanban') return;

    const board = kanbanScrollRef.current?.querySelector<HTMLDivElement>(
      '.kanban-board'
    );

    const topContent = kanbanTopContentRef.current;
    const topScroll = kanbanTopRef.current;
    const bottomScroll = kanbanScrollRef.current;

    if (!board || !topContent || !topScroll || !bottomScroll) {
      return;
    }

    const actualizarAncho = () => {
      // La barra superior debe tener el mismo ancho desplazable
      // que el tablero inferior.
      topContent.style.width = `${board.scrollWidth}px`;

      // Mantener la posición actual después de actualizar el ancho.
      if (
        Math.abs(topScroll.scrollLeft - bottomScroll.scrollLeft) > 1
      ) {
        topScroll.scrollLeft = bottomScroll.scrollLeft;
      }
    };

    actualizarAncho();

    const observer = new ResizeObserver(actualizarAncho);
    observer.observe(board);

    return () => observer.disconnect();
  }, [vista, catalogos, actividades]);

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="tableros-page">

      {/* ENCABEZADO */}
      <header className="tableros-header">
        <div className="tableros-heading">
          <h1>Tableros y Vistas de Trabajo</h1>
          <p>
            Visualización multimodo: Kanban con Drag & Drop, Cronograma Gantt,
            Calendario, Mis Actividades y Carga.
          </p>
        </div>

        <nav className="tableros-nav">
          {[
            { id: 'kanban', label: 'Kanban', icon: Kanban },
            { id: 'gantt', label: 'Cronograma Gantt', icon: GanttChart },
            { id: 'calendario', label: 'Calendario', icon: CalendarIcon },
            { id: 'mias', label: 'Mis Actividades', icon: UserCheck },
            { id: 'carga', label: 'Carga de Trabajo', icon: BarChart3 },
          ].map((v) => {
            const Icon = v.icon;

            return (
              <button
                key={v.id}
                onClick={() => setVista(v.id as any)}
                className={`tableros-nav-button ${
                  vista === v.id ? 'active' : ''
                }`}
              >
                <Icon className="tableros-nav-icon" />
                {v.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* ERROR DE TRANSICIÓN */}
      {errorTransicion && (
        <div className="tableros-error" role="alert">
          <span className="tableros-error-message">
            <AlertTriangle />
            {errorTransicion}
          </span>

          <button
            onClick={() => setErrorTransicion(null)}
            className="tableros-error-close"
          >
            ✕
          </button>
        </div>
      )}

      {/* =================================================
          KANBAN
      ================================================= */}

      {vista === 'kanban' && (
        <section className="kanban-container">

          {/* BARRA DE DESPLAZAMIENTO SUPERIOR */}
          <div
            ref={kanbanTopRef}
            className="kanban-scroll-top"
            onScroll={(e) => {
              const posicion = e.currentTarget.scrollLeft;
              const tablero = kanbanScrollRef.current;

              if (
                tablero &&
                Math.abs(tablero.scrollLeft - posicion) > 1
              ) {
                tablero.scrollLeft = posicion;
              }
            }}
            aria-label="Desplazamiento horizontal del tablero Kanban"
          >
            <div
              ref={kanbanTopContentRef}
              className="kanban-scroll-top-content"
            />
          </div>

          {/* TABLERO KANBAN */}
          <div
            ref={kanbanScrollRef}
            className="kanban-wrapper"
            onScroll={(e) => {
              const posicion = e.currentTarget.scrollLeft;
              const barraSuperior = kanbanTopRef.current;

              if (
                barraSuperior &&
                Math.abs(barraSuperior.scrollLeft - posicion) > 1
              ) {
                barraSuperior.scrollLeft = posicion;
              }
            }}
          >
            <div className="kanban-board">
              {catalogos?.estadosActividad.map((col) => {
                const tarjetas = actividades.filter(
                  (a) => a.estadoActividadId === col.id
                );

                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(col.id)}
                    className="kanban-column"
                  >
                    <div className="kanban-column-header">
                      <div className="kanban-column-title">
                        <span
                          className="kanban-color-dot"
                          style={{ backgroundColor: col.colorHex }}
                        />
                        <span>{col.nombre}</span>
                      </div>

                      <span className="kanban-count">
                        {tarjetas.length}
                      </span>
                    </div>

                    <div className="kanban-cards">
                      {tarjetas.map((t) => (
                        <article
                          key={t.id}
                          draggable
                          onDragStart={() =>
                            setActividadArrastradaId(t.id)
                          }
                          className="kanban-card"
                        >
                          <div className="kanban-card-top">
                            <span className="kanban-code">
                              {t.codigo}
                            </span>

                            <StatusBadge
                              label={t.prioridadNombre}
                              colorHex={t.prioridadColor}
                            />
                          </div>

                          <h3 className="kanban-card-title">
                            {t.titulo}
                          </h3>

                          <p className="kanban-card-project">
                            {t.proyectoNombre || t.unidadNombre}
                          </p>

                          <div className="kanban-card-footer">
                            <span>
                              {t.fechaVencimiento || 'Sin fecha'}
                            </span>

                            <span className="kanban-progress">
                              {t.porcentajeAvance}%
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* =================================================
          GANTT
      ================================================= */}

      {vista === 'gantt' && (
        <section className="tableros-panel gantt-panel">
          <div className="gantt-header">
            <h2>
              Cronograma Visual de Actividades y Dependencias (Gantt)
            </h2>
            <span>Duración, estado, avance y predecesoras</span>
          </div>

          <div className="gantt-list">
            {actividades.map((a) => (
              <article key={a.id} className="gantt-row">
                <div className="gantt-description">
                  <div>
                    <span className="gantt-code">{a.codigo}</span>
                    <span className="gantt-title">{a.titulo}</span>
                  </div>

                  <p>
                    {a.proyectoNombre || 'Independiente'} ·
                    {' '}{a.fechaInicio || 'N/A'} →
                    {' '}{a.fechaVencimiento || 'N/A'}
                  </p>
                </div>

                <div className="gantt-progress-track">
                  <div
                    className="gantt-progress-fill"
                    style={{
                      width: `${Math.max(
                        12,
                        Math.min(100, a.porcentajeAvance)
                      )}%`,
                      backgroundColor: a.estadoColor,
                    }}
                  />

                  <span>
                    {a.estadoNombre} ({a.porcentajeAvance}%)
                  </span>
                </div>

                <div className="gantt-dependencies">
                  {a.dependencias.length > 0 ? (
                    <span className="dependency-badge">
                      Depende de:{' '}
                      {a.dependencias
                        .map((d) => d.predecesoraCodigo)
                        .join(', ')}
                    </span>
                  ) : (
                    <span>Sin predecesora</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* =================================================
          CALENDARIO
      ================================================= */}

      {vista === 'calendario' && (
        <section className="activity-grid">
          {actividades
            .slice()
            .sort((x, y) =>
              (x.fechaVencimiento || '9999').localeCompare(
                y.fechaVencimiento || '9999'
              )
            )
            .map((a) => (
              <article key={a.id} className="activity-card">
                <div className="activity-card-header">
                  <span className="activity-date">
                    📅 Vence: {a.fechaVencimiento || 'Sin fecha'}
                  </span>

                  <StatusBadge
                    label={a.estadoNombre}
                    colorHex={a.estadoColor}
                  />
                </div>

                <h3>{a.titulo}</h3>
                <p>{a.proyectoNombre || a.unidadNombre}</p>
              </article>
            ))}
        </section>
      )}

      {/* =================================================
          MIS ACTIVIDADES
      ================================================= */}

      {vista === 'mias' && (
        <section className="my-activities-grid">
          {[
            {
              titulo: '🔥 Vencidas o Urgentes',
              items: misActividades.filter(
                (a) => a.estaVencida || a.prioridadCodigo === 'CRITICA'
              ),
            },
            {
              titulo: '⚡ En Ejecución / Próximas',
              items: misActividades.filter(
                (a) =>
                  !a.estaVencida &&
                  a.estadoCodigo !== 'COMPLETADA'
              ),
            },
            {
              titulo: '✅ Completadas por mí',
              items: misActividades.filter(
                (a) => a.estadoCodigo === 'COMPLETADA'
              ),
            },
          ].map((bloque) => (
            <article
              key={bloque.titulo}
              className="my-activities-panel"
            >
              <h3>
                {bloque.titulo} ({bloque.items.length})
              </h3>

              <div className="my-activities-list">
                {bloque.items.map((a) => (
                  <div key={a.id} className="my-activity-card">
                    <div className="my-activity-top">
                      <span>{a.codigo}</span>
                      <span>{a.porcentajeAvance}%</span>
                    </div>

                    <h4>{a.titulo}</h4>
                    <p>Vence: {a.fechaVencimiento || '-'}</p>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </section>
      )}

      {/* =================================================
          CARGA DE TRABAJO
      ================================================= */}

      {vista === 'carga' && dashboard && (
        <section className="workload-grid">
          {dashboard.productividadResponsables.map((r) => {
            const ocupacionPct = Math.min(
              100,
              Math.round((r.minutosEstimados / 2400) * 100)
            );

            return (
              <article
                key={r.usuarioId}
                className="workload-card"
              >
                <div className="workload-header">
                  <div>
                    <h3>{r.nombreCompleto}</h3>
                    <p>{r.cargo} · {r.unidadNombre}</p>
                  </div>

                  <span className="workload-badge">
                    {r.actividadesActivas} activas ·{' '}
                    {r.ticketsAsignados} tickets
                  </span>
                </div>

                <div className="workload-details">
                  <div className="workload-labels">
                    <span>
                      Carga horaria asignada (
                      {(r.minutosEstimados / 60).toFixed(1)}h est /
                      {' '}{(r.minutosTrabajados / 60).toFixed(1)}h reg)
                    </span>

                    <strong>
                      {ocupacionPct}% cap. semanal
                    </strong>
                  </div>

                  <div className="workload-track">
                    <div
                      className={`workload-fill ${
                        ocupacionPct > 85 ? 'high' : ''
                      }`}
                      style={{ width: `${ocupacionPct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
