import React, { useState, useEffect, useCallback, useMemo } from 'react';
import '../../styles/GuardiasPage.css';
import { GuardiaDto, CreateGuardiaDto, DetalleGuardiaDto, EstadoGuardia } from '../guardias/types/guardias.types';
import { guardiasService } from '../guardias/services/guardiasService';

export const GuardiasPage: React.FC = () => {
  // Estados de datos sincronizados con DTOs
  const [guardias, setGuardias] = useState<GuardiaDto[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState<string>('');

  // Estados de vistas y filtros
  const [vistaActiva, setVistaActiva] = useState<'calendario' | 'todas' | 'mis-guardias'>('calendario');
  const [fechaSeleccionada, setFechaSeleccionada] = useState<Date>(new Date());
  const [mesActual, setMesActual] = useState<Date>(new Date());

  // Modales
  const [guardiaDetalle, setGuardiaDetalle] = useState<DetalleGuardiaDto | null>(null);
  const [modalCrearAbierto, setModalCrearAbierto] = useState<boolean>(false);
  const [nuevoForm, setNuevoForm] = useState<CreateGuardiaDto>({
    titulo: '',
    ubicacion: '',
    fecha: new Date().toISOString().split('T')[0],
    horaInicio: '08:00',
    horaFin: '16:00',
    usuarioAsignado: 'Angel Och',
    observaciones: '',
  });

  // Carga de guardias según la pestaña seleccionada
  const cargarDatos = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      const data = vistaActiva === 'mis-guardias'
        ? await guardiasService.getMisGuardias()
        : await guardiasService.getTodas();
      setGuardias(data);
    } catch (err: any) {
      setError(err.message || 'Error al conectar con la API de guardias');
    } finally {
      setCargando(false);
    }
  }, [vistaActiva]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // GET /api/guardias/{id}
  const handleVerDetalle = async (id: number) => {
    try {
      const detalle = await guardiasService.getPorId(id);
      setGuardiaDetalle(detalle);
    } catch (err: any) {
      alert(err.message || 'No se pudo obtener el detalle de la guardia');
    }
  };

  // POST /api/guardias
  const handleSubmitCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await guardiasService.crear(nuevoForm);
      setModalCrearAbierto(false);
      setNuevoForm({
        titulo: '',
        ubicacion: '',
        fecha: new Date().toISOString().split('T')[0],
        horaInicio: '08:00',
        horaFin: '16:00',
        usuarioAsignado: 'Angel Och',
        observaciones: '',
      });
      cargarDatos();
    } catch (err: any) {
      alert(err.message || 'Error al guardar la guardia');
    }
  };

  // Guardias programadas para el día actualmente seleccionado en el calendario
  const guardiasDelDia = useMemo(() => {
    const fechaFiltroStr = fechaSeleccionada.toISOString().split('T')[0];
    return guardias.filter(g => g.fecha === fechaFiltroStr);
  }, [guardias, fechaSeleccionada]);

  // Filtrado por buscador
  const guardiasFiltradas = useMemo(() => {
    if (!busqueda.trim()) return guardias;
    const query = busqueda.toLowerCase();
    return guardias.filter(g =>
      g.titulo.toLowerCase().includes(query) ||
      g.ubicacion.toLowerCase().includes(query) ||
      (g.usuarioAsignado && g.usuarioAsignado.toLowerCase().includes(query))
    );
  }, [guardias, busqueda]);

  // Cuadrícula del calendario mensual
  const generarDiasCalendario = () => {
    const anio = mesActual.getFullYear();
    const mes = mesActual.getMonth();
    const primerDiaSemana = new Date(anio, mes, 1).getDay();
    const diaInicio = primerDiaSemana === 0 ? 6 : primerDiaSemana - 1; // Lunes = 0
    const totalDiasMes = new Date(anio, mes + 1, 0).getDate();
    const totalDiasMesAnterior = new Date(anio, mes, 0).getDate();

    const celdas = [];

    // Mes anterior
    for (let i = diaInicio - 1; i >= 0; i--) {
      celdas.push({ dia: totalDiasMesAnterior - i, mesOffset: -1, actual: false });
    }
    // Mes en curso
    for (let i = 1; i <= totalDiasMes; i++) {
      celdas.push({ dia: i, mesOffset: 0, actual: true });
    }
    // Mes siguiente
    const restantes = 35 - celdas.length > 0 ? 35 - celdas.length : 42 - celdas.length;
    for (let i = 1; i <= restantes; i++) {
      celdas.push({ dia: i, mesOffset: 1, actual: false });
    }

    return celdas;
  };

  const cambiarMes = (offset: number) => {
    setMesActual(new Date(mesActual.getFullYear(), mesActual.getMonth() + offset, 1));
  };

  return (
    <div className="gp-layout">

      {/* Contenedor Principal */}
      <main className="gp-main">
        {/* Encabezado Principal */}
        <header className="gp-topbar">
          <div className="gp-topbar-title">
            <h1>Panel de Gestión de Guardias</h1>
            <p>¡Bienvenido de nuevo, Angel Och! 👋</p>
          </div>

          <div className="gp-topbar-actions">
            <div className="gp-search">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Buscar guardias, sectores, asignados..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            <button className="gp-icon-btn" aria-label="Notificaciones">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span className="gp-badge-dot">2</span>
            </button>

            <button className="gp-btn-primary" onClick={() => setModalCrearAbierto(true)}>
              <span>+ Nueva Guardia</span>
              <span className="gp-btn-arrow">▾</span>
            </button>
          </div>
        </header>

        {/* Vista: Calendario y Dashboard Principal */}
        {vistaActiva === 'calendario' ? (
          <div className="gp-dashboard-content">
            {/* Columna Izquierda: Calendario & KPIs */}
            <div className="gp-col-left">
              <div className="gp-card gp-calendar-card">
                <div className="gp-card-header">
                  <h2>Calendario</h2>
                  <div className="gp-calendar-controls">
                    <div className="gp-btn-group">
                      <button onClick={() => cambiarMes(-1)}>&lt;</button>
                      <button onClick={() => setMesActual(new Date())}>Hoy</button>
                      <button onClick={() => cambiarMes(1)}>&gt;</button>
                    </div>
                    <span className="gp-current-month">
                      {mesActual.toLocaleString('es-ES', { month: 'long', year: 'numeric' })}
                    </span>
                    <div className="gp-view-toggles">
                      <button className="active">Mes</button>
                      <button>Semana</button>
                      <button>Día</button>
                    </div>
                  </div>
                </div>

                <div className="gp-calendar-weekdays">
                  <div>Lun</div>
                  <div>Mar</div>
                  <div>Mié</div>
                  <div>Jue</div>
                  <div>Vie</div>
                  <div>Sáb</div>
                  <div className="gp-weekday-sun">Dom</div>
                </div>

                <div className="gp-calendar-grid">
                  {generarDiasCalendario().map((item, idx) => {
                    const diaDateStr = `${mesActual.getFullYear()}-${String(mesActual.getMonth() + 1).padStart(2, '0')}-${String(item.dia).padStart(2, '0')}`;
                    const tieneGuardia = guardias.some(g => g.fecha === diaDateStr);
                    const esHoy = item.actual && item.dia === fechaSeleccionada.getDate() && mesActual.getMonth() === fechaSeleccionada.getMonth();

                    return (
                      <div
                        key={idx}
                        className={`gp-calendar-cell ${!item.actual ? 'gp-cell-muted' : ''} ${esHoy ? 'gp-cell-active' : ''}`}
                        onClick={() => {
                          if (item.actual) {
                            setFechaSeleccionada(new Date(mesActual.getFullYear(), mesActual.getMonth(), item.dia));
                          }
                        }}
                      >
                        <span>{item.dia}</span>
                        {tieneGuardia && <span className="gp-event-indicator" />}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4 KPIs Inferiores */}
              <div className="gp-kpi-row">
                <div className="gp-kpi-card">
                  <div className="gp-kpi-header">
                    <span>Guardias del mes</span>
                    <div className="gp-kpi-icon gp-kpi-blue">📅</div>
                  </div>
                  <div className="gp-kpi-value">{guardias.length}</div>
                  <div className="gp-kpi-trend gp-trend-up">↑ 12% vs. mes anterior</div>
                </div>

                <div className="gp-kpi-card">
                  <div className="gp-kpi-header">
                    <span>Guardias activas</span>
                    <div className="gp-kpi-icon gp-kpi-purple">🛡️</div>
                  </div>
                  <div className="gp-kpi-value">
                    {guardias.filter(g => g.estado === 'Activa').length}
                  </div>
                  <div className="gp-kpi-trend gp-trend-up">↑ 8% vs. mes anterior</div>
                </div>

                <div className="gp-kpi-card">
                  <div className="gp-kpi-header">
                    <span>Pendientes de corte</span>
                    <div className="gp-kpi-icon gp-kpi-teal">✓</div>
                  </div>
                  <div className="gp-kpi-value">
                    {guardias.filter(g => g.estado === 'Pendiente' || !g.idCorte).length}
                  </div>
                  <div className="gp-kpi-trend gp-trend-down">↓ 15% vs. mes anterior</div>
                </div>

                <div className="gp-kpi-card">
                  <div className="gp-kpi-header">
                    <span>Horas estimadas</span>
                    <div className="gp-kpi-icon gp-kpi-purple">⏰</div>
                  </div>
                  <div className="gp-kpi-value">96h</div>
                  <div className="gp-kpi-trend gp-trend-up">↑ 8% vs. mes anterior</div>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Guardias de Hoy & Acciones Rápidas */}
            <div className="gp-col-right">
              <div className="gp-card gp-today-card">
                <div className="gp-card-header">
                  <div>
                    <h2>Guardias de hoy</h2>
                    <span className="gp-date-sub">
                      {fechaSeleccionada.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                </div>

                <div className="gp-appointments-list">
                  {guardiasDelDia.length === 0 ? (
                    <div className="gp-empty-state">
                      No hay guardias programadas para este día.
                    </div>
                  ) : (
                    guardiasDelDia.map(g => (
                      <div
                        key={g.id}
                        className={`gp-appointment-item gp-border-${g.estado}`}
                        onClick={() => handleVerDetalle(g.id)}
                      >
                        <div className="gp-app-time">{g.horaInicio || '08:00'}</div>
                        <div className="gp-app-content">
                          <div className="gp-app-title">{g.titulo}</div>
                          <div className="gp-app-location">{g.ubicacion}</div>
                          <span className={`gp-app-pill gp-pill-${g.estado}`}>
                            {g.usuarioAsignado || 'Sin asignar'}
                          </span>
                        </div>
                        <div className="gp-app-avatar">
                          {g.usuarioAsignado ? g.usuarioAsignado.charAt(0) : 'A'}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <button className="gp-see-all-link" onClick={() => setVistaActiva('todas')}>
                  Ver todas las guardias &gt;
                </button>
              </div>

              {/* Acciones Rápidas */}
              <div className="gp-card gp-quick-card">
                <div className="gp-card-header">
                  <h2>Acciones rápidas</h2>
                </div>
                <div className="gp-quick-grid">
                  <button className="gp-quick-btn" onClick={() => setModalCrearAbierto(true)}>
                    <div className="gp-quick-icon">👤+</div>
                    <span>Asignar</span>
                  </button>
                  <button className="gp-quick-btn" onClick={() => setModalCrearAbierto(true)}>
                    <div className="gp-quick-icon">📅+</div>
                    <span>Nueva guardia</span>
                  </button>
                  <button className="gp-quick-btn">
                    <div className="gp-quick-icon">✓</div>
                    <span>Ver cortes</span>
                  </button>
                  <button className="gp-quick-btn">
                    <div className="gp-quick-icon">📄</div>
                    <span>Reporte</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Vista de Listado Tabular Completo */
          <div className="gp-card gp-full-list-card">
            <div className="gp-card-header">
              <h2>{vistaActiva === 'mis-guardias' ? 'Mis Guardias Asignadas' : 'Listado General de Guardias'}</h2>
              <span className="gp-date-sub">{guardiasFiltradas.length} registros cargados</span>
            </div>

            {cargando ? (
              <p className="gp-loading-text">Cargando datos desde la API...</p>
            ) : error ? (
              <p className="gp-error-text">{error}</p>
            ) : guardiasFiltradas.length === 0 ? (
              <div className="gp-empty-state">No se encontraron guardias registradas.</div>
            ) : (
              <div className="gp-table-wrapper">
                <table className="gp-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Título</th>
                      <th>Ubicación / Sector</th>
                      <th>Fecha</th>
                      <th>Horario</th>
                      <th>Personal Asignado</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guardiasFiltradas.map(g => (
                      <tr key={g.id}>
                        <td>#{g.id}</td>
                        <td className="gp-cell-bold">{g.titulo}</td>
                        <td>{g.ubicacion}</td>
                        <td>{g.fecha}</td>
                        <td>{g.horaInicio || '08:00'} - {g.horaFin || '16:00'}</td>
                        <td>{g.usuarioAsignado || 'Sin asignar'}</td>
                        <td>
                          <span className={`gp-app-pill gp-pill-${g.estado}`}>{g.estado}</span>
                        </td>
                        <td>
                          <button className="gp-btn-table" onClick={() => handleVerDetalle(g.id)}>
                            Ver Detalle
                          </button>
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
        <div className="gp-modal-overlay">
          <div className="gp-modal-card">
            <div className="gp-modal-header">
              <h3>Registrar Nueva Guardia</h3>
              <button className="gp-close-btn" onClick={() => setModalCrearAbierto(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmitCrear} className="gp-modal-form">
              <div className="gp-form-field">
                <label>Título de la guardia</label>
                <input
                  required
                  placeholder="Ej. Guardia Nocturna Almacén"
                  value={nuevoForm.titulo}
                  onChange={e => setNuevoForm({ ...nuevoForm, titulo: e.target.value })}
                />
              </div>

              <div className="gp-form-field">
                <label>Ubicación / Sector</label>
                <input
                  required
                  placeholder="Ej. Torre Central A - Planta Baja"
                  value={nuevoForm.ubicacion}
                  onChange={e => setNuevoForm({ ...nuevoForm, ubicacion: e.target.value })}
                />
              </div>

              <div className="gp-form-row">
                <div className="gp-form-field">
                  <label>Fecha</label>
                  <input
                    type="date"
                    required
                    value={nuevoForm.fecha}
                    onChange={e => setNuevoForm({ ...nuevoForm, fecha: e.target.value })}
                  />
                </div>
                <div className="gp-form-field">
                  <label>Hora Inicio</label>
                  <input
                    type="time"
                    value={nuevoForm.horaInicio}
                    onChange={e => setNuevoForm({ ...nuevoForm, horaInicio: e.target.value })}
                  />
                </div>
              </div>

              <div className="gp-form-row">
                <div className="gp-form-field">
                  <label>Hora Fin</label>
                  <input
                    type="time"
                    value={nuevoForm.horaFin}
                    onChange={e => setNuevoForm({ ...nuevoForm, horaFin: e.target.value })}
                  />
                </div>
                <div className="gp-form-field">
                  <label>Usuario Asignado</label>
                  <select
                    value={nuevoForm.usuarioAsignado}
                    onChange={e => setNuevoForm({ ...nuevoForm, usuarioAsignado: e.target.value })}
                  >
                    <option value="Angel Och">Angel Och (Tú)</option>
                    <option value="Matias Alexander">Matias Alexander</option>
                    <option value="Carlos Ruiz">Carlos Ruiz</option>
                    <option value="María Santos">María Santos</option>
                  </select>
                </div>
              </div>

              <div className="gp-form-field">
                <label>Observaciones (opcional)</label>
                <input
                  placeholder="Notas adicionales o instrucciones del turno"
                  value={nuevoForm.observaciones}
                  onChange={e => setNuevoForm({ ...nuevoForm, observaciones: e.target.value })}
                />
              </div>

              <div className="gp-modal-footer">
                <button type="button" className="gp-btn-cancel" onClick={() => setModalCrearAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="gp-btn-submit">
                  Guardar Guardia
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detalle de Guardia (GET /api/guardias/{id}) */}
      {guardiaDetalle && (
        <div className="gp-modal-overlay">
          <div className="gp-modal-card">
            <div className="gp-modal-header">
              <h3>Detalle de Guardia #{guardiaDetalle.id}</h3>
              <button className="gp-close-btn" onClick={() => setGuardiaDetalle(null)}>✕</button>
            </div>
            <div className="gp-modal-body">
              <div className="gp-detail-item">
                <span className="gp-detail-label">Título:</span>
                <span className="gp-detail-value">{guardiaDetalle.titulo}</span>
              </div>
              <div className="gp-detail-item">
                <span className="gp-detail-label">Ubicación:</span>
                <span className="gp-detail-value">{guardiaDetalle.ubicacion}</span>
              </div>
              <div className="gp-detail-item">
                <span className="gp-detail-label">Fecha:</span>
                <span className="gp-detail-value">{guardiaDetalle.fecha}</span>
              </div>
              <div className="gp-detail-item">
                <span className="gp-detail-label">Horario:</span>
                <span className="gp-detail-value">
                  {guardiaDetalle.horaInicio || '08:00'} - {guardiaDetalle.horaFin || '16:00'}
                </span>
              </div>
              <div className="gp-detail-item">
                <span className="gp-detail-label">Personal Asignado:</span>
                <span className="gp-detail-value">{guardiaDetalle.usuarioAsignado || 'Sin asignar'}</span>
              </div>
              <div className="gp-detail-item">
                <span className="gp-detail-label">Estado:</span>
                <span className={`gp-app-pill gp-pill-${guardiaDetalle.estado}`}>{guardiaDetalle.estado}</span>
              </div>
              {guardiaDetalle.observaciones && (
                <div className="gp-detail-item">
                  <span className="gp-detail-label">Observaciones:</span>
                  <span className="gp-detail-value">{guardiaDetalle.observaciones}</span>
                </div>
              )}
            </div>
            <div className="gp-modal-footer">
              <button className="gp-btn-submit" onClick={() => setGuardiaDetalle(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
