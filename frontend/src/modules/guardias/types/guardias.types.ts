export type EstadoGuardia = 'Activa' | 'Pendiente' | 'Completada' | 'Cancelada';
export interface GuardiaDto {
    id: number;
    titulo: string;
    ubicacion: string;
    fecha: string;
    horaInicio?:string;
    horaFin?:string;
    idUsuario?:number | string;
    usuarioId?:number | string;
    usuarioAsignado?:string;
        usuarioNombre?:string;
    usuarioEmail?:string;
    estado: EstadoGuardia;
    estadoPago: string;
    observaciones?:string;
    montoEstimado?:number;
    idCorte?:number | null;
    folio?:string;
    esGuardiaAdicional?: boolean;
motivoGuardiaAdicional?: string | null;
montoPago: number;
}
export interface CreateGuardiaDto {
    titulo: string;
    unidadId: number;
    ubicacion: string;
    fecha: string;
    horaInicio?: string;
    horaFin?: string;
    usuarioId: number;
    observaciones?: string;
    //guardias en día festivo
   esDiaFestivo: boolean;
motivoDiaFestivo?: string | null;
    // Guardia adicional que recibirá detalle Guardia
    esGuardiaAdicional?: boolean;
    motivoGuardiaAdicional?: string | null;
}
export interface DetalleGuardiaDto extends GuardiaDto {
  fechaCreacion?: string;
  creadoPor?: string;

  // Bitácora tradicional
  actividades: ActividadGuardiaDto[];

  // Actividades generales vinculadas por GuardiaId
  actividadesGenerales?: ActividadGeneralGuardiaDto[];
}
export interface MetricasGuardias {
  totalMes: number;
  activas: number;
  pendientes: number;
  horasTotales: number;
}
//PARA LIGAR LAS ACTIVIDADES GUARDIA
export interface ActividadGuardiaDto {
    id: number;
    titulo: string;
    descripcion: string;
    horaRegistro: string;
    completada: boolean;
    categoria?: string;
}
//INTERFAZ DE ACTIVIDADES GENERALES
export interface ActividadGeneralGuardiaDto {
  id: number;
  codigo: string;
  titulo: string;
  descripcion?: string | null;
  fechaInicio?: string | null;
  fechaVencimiento?: string | null;
  estadoActividad: string;
  prioridad: string;
  porcentajeAvance: number;
  esDeGuardia: boolean;
  tipoJornada: string;
}