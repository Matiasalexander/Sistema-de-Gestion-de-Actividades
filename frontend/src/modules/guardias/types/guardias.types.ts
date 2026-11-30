export type EstadoGuardia = 'Activa' | 'Pendiente' | 'Completada' | 'Cancelada';
export interface GuardiaDto {
    id: number;
    titulo: string;
    ubicacion: string;
    fecha: string;
    horaInicio?:string;
    horaFin?:string;
    idUsuario?:number | string;
    usuarioAsignado?:string;
    estado: EstadoGuardia;
    observaciones?:string;
    montoEstimado?:number;
    idCorte?:number | null;
}
export interface CreateGuardiaDto {
    titulo: string;
    ubicacion: string;
    fecha: string;
    horaInicio?:string;
    horaFin?:string;
    idUsuario?:number | string;
    usuarioAsignado?:string;
    observaciones?:string;
}
export interface DetalleGuardiaDto extends GuardiaDto {
  fechaCreacion?: string;
  creadoPor?: string;
  historialEstado?: Array<{
    estado: EstadoGuardia;
    fechaCambio: string;
    usuario: string;
  }>;
}

export interface MetricasGuardias {
  totalMes: number;
  activas: number;
  pendientes: number;
  horasTotales: number;
}
