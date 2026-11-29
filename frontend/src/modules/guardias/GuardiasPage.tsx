import React, { useState, useEffect, useMemo } from 'react';
import { 
  Shield, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  DollarSign, 
  Send, 
  FileText, 
  Plus, 
  Mail, 
  Loader2, 
  Check, 
  X,
  UserCheck
} from 'lucide-react';
import { 
  apiFetch, 
  ActividadGuardiaItem, 
  GuardarActividadGuardiaPayload,
  ResumenGuardiasData
} from '../../services/api';

// ==========================================
// INTERFACES LOCALES DEL MÓDULO DE GUARDIAS
// ==========================================

export interface TurnoGuardia {
  id: number;
  usuarioId: number;
  nombreUsuario: string;
  fechaInicioUtc: string;
  fechaFinUtc?: string;
  estado: 'Abierta' | 'CerradaManual' | 'CerradaPorSistema';
  esDiaFestivo: boolean;
  montoPago: number;
}

export interface DesgloseUsuarioPago {
  usuarioId: number;
  nombre: string;
  diasTrabajados: number;
  fechasGuardia: string[];
  totalAPagar: number;
}

export interface ReportePagosResponse {
  fechaInicio: string;
  fechaFin: string;
  granTotal: number;
  desgloseUsuarios: DesgloseUsuarioPago[];
}

export default function GuardiasPage() {
  const [activeTab, setActiveTab] = useState<'operacion' | 'reportes'>('operacion');

  // Estados de Operación de Guardia
  const [guardiaActiva, setGuardiaActiva] = useState<TurnoGuardia | null>(null);
  const [loadingGuardia, setLoadingGuardia] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [esDiaFestivoCheck, setEsDiaFestivoCheck] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Registro de Actividad durante la Guardia
  const [nuevaActividad, setNuevaActividad] = useState({
    unidadId: 1,
    titulo: '',
    descripcion: '',
    tipoActividad: 'Soporte',
    sistemaAfectado: 'POS / Micros',
    solucion: '',
    horaInicio: '09:00',
    horaFin: '09:30',
    requiereSeguimientoLunes: false,
    detalleSeguimiento: ''
  });
  const [guardandoActividad, setGuardandoActividad] = useState<boolean>(false);
  const [actividadesGuardia, setActividadesGuardia] = useState<ActividadGuardiaItem[]>([]);

  // Estados de Reporte de Nómina ($750 MXN)
  const hoyStr = new Date().toISOString().split('T')[0];
  const inicioMesStr = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
  const [filtroInicio, setFiltroInicio] = useState<string>(inicioMesStr);
  const [filtroFin, setFiltroFin] = useState<string>(hoyStr);
  const [reportePagos, setReportePagos] = useState<ReportePagosResponse | null>(null);
  const [loadingReporte, setLoadingReporte] = useState<boolean>(false);

  // Modal de Confirmación de Envío por Correo
  const [modalEmailOpen, setModalEmailOpen] = useState<boolean>(false);
  const [destinatariosEmail, setDestinatariosEmail] = useState<string>(
    'rh@grupoandersons.com, nominas@grupoandersons.com, direccion.sistemas@grupoandersons.com'
  );
  const [enviandoCorreo, setEnviandoCorreo] = useState<boolean>(false);

  // ==========================================
  // REGLAS DE NEGOCIO (DÍAS PERMITIDOS)
  // ==========================================
  const diaActualIndex = new Date().getDay(); // 0 = Domingo, 6 = Sábado
  const esFinDeSemana = diaActualIndex === 0 || diaActualIndex === 6;
  const puedeAbrirGuardia = esFinDeSemana || esDiaFestivoCheck;

  // Cargar estado inicial
  useEffect(() => {
    cargarGuardiaActiva();
  }, []);

  const cargarGuardiaActiva = async () => {
    setLoadingGuardia(true);
    try {
      const data = await apiFetch<TurnoGuardia>('/api/guardias/activa');
      setGuardiaActiva(data);
      if (data && data.id) {
        cargarActividadesDeLaGuardia(data.id);
      }
    } catch {
      setGuardiaActiva(null);
    } finally {
      setLoadingGuardia(false);
    }
  };

  const cargarActividadesDeLaGuardia = async (guardiaId: number) => {
    try {
      const acts = await apiFetch<ActividadGuardiaItem[]>(`/api/guardias/${guardiaId}/actividades`);
      setActividadesGuardia(acts || []);
    } catch {
      setActividadesGuardia([]);
    }
  };

  const handleAbrirGuardia = async () => {
    if (!puedeAbrirGuardia) {
      setErrorMsg('Solo se permite abrir guardia los sábados y domingos, a menos que marques la casilla de Día festivo.');
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const nueva = await apiFetch<TurnoGuardia>('/api/guardias/abrir', {
        method: 'POST',
        body: JSON.stringify({ esDiaFestivo: esDiaFestivoCheck })
      });
      setGuardiaActiva(nueva);
      setSuccessMsg('¡Turno de guardia aperturado con éxito!');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al abrir la guardia');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCerrarGuardia = async () => {
    if (!guardiaActiva) return;
    if (!window.confirm('¿Estás seguro de cerrar tu turno de guardia?')) return;

    setActionLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await apiFetch<TurnoGuardia>(`/api/guardias/cerrar/${guardiaActiva.id}`, {
        method: 'POST'
      });
      setGuardiaActiva(null);
      setActividadesGuardia([]);
      setSuccessMsg('Turno de guardia cerrado exitosamente.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al cerrar la guardia');
    } finally {
      setActionLoading(false);
    }
  };

  const handleGuardarActividad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardiaActiva) return;

    setGuardandoActividad(true);
    setErrorMsg(null);

    try {
      const payload: GuardarActividadGuardiaPayload = {
        unidadId: nuevaActividad.unidadId,
        fecha: hoyStr,
        horaInicio: nuevaActividad.horaInicio,
        horaFin: nuevaActividad.horaFin,
        tipoActividad: nuevaActividad.tipoActividad,
        sistemaAfectado: nuevaActividad.sistemaAfectado,
        titulo: nuevaActividad.titulo,
        descripcion: nuevaActividad.descripcion,
        solucion: nuevaActividad.solucion,
        estado: 'Completada',
        requiereSeguimientoLunes: nuevaActividad.requiereSeguimientoLunes,
        detalleSeguimiento: nuevaActividad.detalleSeguimiento,
        esGuardiaExtraordinaria: guardiaActiva.esDiaFestivo
      };

      await apiFetch(`/api/guardias/${guardiaActiva.id}/actividades`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setSuccessMsg('Actividad de guardia registrada y marcada como resuelta.');
      setNuevaActividad({
        ...nuevaActividad,
        titulo: '',
        descripcion: '',
        solucion: '',
        detalleSeguimiento: '',
        requiereSeguimientoLunes: false
      });
      cargarActividadesDeLaGuardia(guardiaActiva.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo registrar la actividad');
    } finally {
      setGuardandoActividad(false);
    }
  };

  const handleConsultarReporte = async () => {
    setLoadingReporte(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<ReportePagosResponse>(
        `/api/guardias/reporte-pagos?inicio=${filtroInicio}&fin=${filtroFin}`
      );
      setReportePagos(data);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al generar el reporte de pagos');
    } finally {
      setLoadingReporte(false);
    }
  };

  const handleEnviarReporteCorreo = async () => {
    if (!reportePagos) return;
    setEnviandoCorreo(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/guardias/reporte-pagos/notificar', {
        method: 'POST',
        body: JSON.stringify({
          fechaInicio: filtroInicio,
          fechaFin: filtroFin,
          destinatarios: destinatariosEmail.split(',').map(e => e.trim()),
          reporte: reportePagos
        })
      });
      setSuccessMsg('Reporte de pagos enviado por correo a RH y Finanzas exitosamente.');
      setModalEmailOpen(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Fallo al enviar correo con el reporte');
    } finally {
      setEnviandoCorreo(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      
      {/* HEADER PRINCIPAL */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Módulo de Guardias de Sistemas</h1>
              <p className="text-xs text-slate-400">Control operativo de fin de semana, días festivos y nómina de dispersión ($750 MXN)</p>
            </div>
          </div>
        </div>

        {/* SELECTOR DE PESTAÑAS */}
        <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('operacion')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'operacion' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Turno de Guardia
          </button>
          <button
            onClick={() => {
              setActiveTab('reportes');
              if (!reportePagos) handleConsultarReporte();
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'reportes' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Reporte de Pagos ($750)
          </button>
        </div>
      </div>

      {/* ALERTAS GENERALES */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-emerald-300 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PESTAÑA 1: OPERACIÓN EN VIVO */}
      {activeTab === 'operacion' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* PANEL DE ESTADO / APERTURA */}
          <div className="lg:col-span-1 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Estado de Guardia</span>
                {guardiaActiva ? (
                  <span className="flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                    Guardia Abierta
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-800 text-slate-400">
                    Sin turno activo
                  </span>
                )}
              </div>

              {loadingGuardia ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-500 mb-2" />
                  <span className="text-xs">Consultando turno...</span>
                </div>
              ) : guardiaActiva ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Responsable:</span>
                      <span className="font-bold text-white">{guardiaActiva.nombreUsuario}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Inicio de Turno:</span>
                      <span className="text-slate-200">{new Date(guardiaActiva.fechaInicioUtc).toLocaleTimeString()}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Tipo de Jornada:</span>
                      <span className="font-semibold text-blue-400">
                        {guardiaActiva.esDiaFestivo ? 'Día festivo' : 'Fin de semana'}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Cierre automático:</span>
                      <span className="text-amber-400 font-mono">02:00 AM (Hangfire)</span>
                    </div>
                  </div>

                  <button
                    onClick={handleCerrarGuardia}
                    disabled={actionLoading}
                    className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-all shadow-lg shadow-rose-600/20 active:scale-95 flex items-center justify-center gap-2"
                  >
                    {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                    Cerrar Guardia Manualmente
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {!esFinDeSemana && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-300 leading-relaxed">
                        Hoy es día hábil. Solo puedes aperturar guardia si se trata de un <strong>Día festivo oficial</strong>.
                      </p>
                    </div>
                  )}

                  {/* CHECKBOX DE DÍA FESTIVO */}
                  <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer select-none transition-all">
                    <input
                      type="checkbox"
                      checked={esDiaFestivoCheck}
                      onChange={(e) => setEsDiaFestivoCheck(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-blue-500/30"
                    />
                    <div>
                      <span className="text-xs font-bold text-white block">Es Día Festivo Oficial</span>
                      <span className="text-[11px] text-slate-400">Habilita la guardia entre semana y clasifica las actividades como "Día festivo".</span>
                    </div>
                  </label>

                  <button
                    onClick={handleAbrirGuardia}
                    disabled={actionLoading || !puedeAbrirGuardia}
                    className={`w-full py-3.5 px-4 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 ${
                      puedeAbrirGuardia 
                        ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20 active:scale-95' 
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                    }`}
                  >
                    {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                    Aperturar Guardia de Sistemas
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 text-[11px] text-slate-500 flex justify-between">
              <span>Tarifa oficial:</span>
              <span className="text-slate-300 font-semibold">$750.00 MXN / Día</span>
            </div>
          </div>

          {/* FORMULARIO DE ACTIVIDADES DE GUARDIA */}
          <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-400" />
              Captura de Actividad de Guardia
            </h2>

            {guardiaActiva ? (
              <form onSubmit={handleGuardarActividad} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Título de la Incidencia</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Error en sincronización de comandas"
                      value={nuevaActividad.titulo}
                      onChange={(e) => setNuevaActividad({ ...nuevaActividad, titulo: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Sistema Afectado</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Micros POS / SQL Server / Terminal Banamex"
                      value={nuevaActividad.sistemaAfectado}
                      onChange={(e) => setNuevaActividad({ ...nuevaActividad, sistemaAfectado: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Descripción del Problema</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Detalla lo reportado por la sucursal..."
                    value={nuevaActividad.descripcion}
                    onChange={(e) => setNuevaActividad({ ...nuevaActividad, descripcion: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:border-blue-500 outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Solución Aplicada (Resuelta)</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Describe los pasos con los que se solucionó el incidente..."
                    value={nuevaActividad.solucion}
                    onChange={(e) => setNuevaActividad({ ...nuevaActividad, solucion: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:border-blue-500 outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Hora Inicio</label>
                    <input
                      type="time"
                      value={nuevaActividad.horaInicio}
                      onChange={(e) => setNuevaActividad({ ...nuevaActividad, horaInicio: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Hora Fin</label>
                    <input
                      type="time"
                      value={nuevaActividad.horaFin}
                      onChange={(e) => setNuevaActividad({ ...nuevaActividad, horaFin: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={nuevaActividad.requiereSeguimientoLunes}
                        onChange={(e) => setNuevaActividad({ ...nuevaActividad, requiereSeguimientoLunes: e.target.checked })}
                        className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-blue-600"
                      />
                      <span className="text-xs text-slate-300">Requiere seguimiento el lunes</span>
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={guardandoActividad}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                >
                  {guardandoActividad ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  Registrar Actividad Resuelta en Guardia
                </button>
              </form>
            ) : (
              <div className="py-16 text-center border border-dashed border-slate-800 rounded-xl">
                <Shield className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <h3 className="text-sm font-semibold text-slate-300">Debes abrir turno para registrar actividades</h3>
                <p className="text-xs text-slate-500 mt-1">Una vez abierta la guardia, todas las actividades se registrarán directamente en el portafolio como resueltas.</p>
              </div>
            )}
          </div>

        </div>
      )}

      {/* PESTAÑA 2: REPORTE DE PAGOS ($750 MXN) */}
      {activeTab === 'reportes' && (
        <div className="space-y-6">
          
          {/* BARRA DE FILTROS */}
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Fecha Inicio</label>
                <input
                  type="date"
                  value={filtroInicio}
                  onChange={(e) => setFiltroInicio(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Fecha Fin</label>
                <input
                  type="date"
                  value={filtroFin}
                  onChange={(e) => setFiltroFin(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <button
                onClick={handleConsultarReporte}
                disabled={loadingReporte}
                className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition-all flex items-center gap-2"
              >
                {loadingReporte ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4 text-blue-400" />}
                Filtrar Corte
              </button>
            </div>

            <button
              onClick={() => setModalEmailOpen(true)}
              disabled={!reportePagos || reportePagos.granTotal === 0}
              className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-lg shadow-emerald-600/20 flex items-center gap-2 disabled:opacity-50"
            >
              <Mail className="w-4 h-4" />
              Enviar Reporte a RH / Finanzas
            </button>
          </div>

          {/* TABLA DE NÓMINA DE GUARDIAS */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-white">Desglose de Pago por Colaborador ($750 / Turno)</h3>
                <p className="text-xs text-slate-400 mt-0.5">Cálculo de turnos concluidos en el periodo seleccionado.</p>
              </div>
              {reportePagos && (
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Total a Dispersar</span>
                  <span className="text-lg font-extrabold text-emerald-400 font-mono">
                    ${reportePagos.granTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                  </span>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase font-semibold text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Colaborador</th>
                    <th className="py-3 px-4 text-center">Días Trabajados</th>
                    <th className="py-3 px-4">Fechas de Guardias</th>
                    <th className="py-3 px-4 text-right">Monto Unitario</th>
                    <th className="py-3 px-4 text-right">Total a Pagar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-200">
                  {loadingReporte ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        <Loader2 className="w-6 h-6 animate-spin text-blue-500 mx-auto mb-2" />
                        Calculando nómina...
                      </td>
                    </tr>
                  ) : reportePagos && reportePagos.desgloseUsuarios.length > 0 ? (
                    reportePagos.desgloseUsuarios.map((u) => (
                      <tr key={u.usuarioId} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4 font-bold text-white flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-blue-400" />
                          {u.nombre}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-blue-300">
                          {u.diasTrabajados} días
                        </td>
                        <td className="py-3 px-4 text-slate-400">
                          {u.fechasGuardia.join(', ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-400">
                          $750.00
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-400 font-mono">
                          ${u.totalAPagar.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No hay guardias registradas en el rango de fechas seleccionado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN DE ENVÍO DE CORREO */}
      {modalEmailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Confirmar Envío de Reporte</h3>
                <p className="text-xs text-slate-400">Esta acción notificará formalmente a las áreas de Recursos Humanos y Finanzas.</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Periodo de Nómina:</span>
                <span className="text-white font-semibold">{filtroInicio} al {filtroFin}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Monto Total a Dispersar:</span>
                <span className="text-emerald-400 font-bold font-mono">
                  ${reportePagos?.granTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Destinatarios (Separados por coma)</label>
              <textarea
                rows={2}
                value={destinatariosEmail}
                onChange={(e) => setDestinatariosEmail(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:border-blue-500 outline-none"
              />
            </div>

            <div className="flex gap-3 justify-end pt-2">
              <button
                onClick={() => setModalEmailOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                onClick={handleEnviarReporteCorreo}
                disabled={enviandoCorreo}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all flex items-center gap-2 shadow-lg shadow-emerald-600/20"
              >
                {enviandoCorreo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Confirmar y Enviar Reporte
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
