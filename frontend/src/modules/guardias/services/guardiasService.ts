import { GuardiaDto, CreateGuardiaDto, DetalleGuardiaDto } from '../types/guardias.types';

const BASE_URL = '/api/guardias';

export const guardiasService = {
  // GET /api/guardias
  getTodas: async (): Promise<GuardiaDto[]> => {
    const res = await fetch(BASE_URL);
    if (!res.ok) throw new Error('Error al obtener todas las guardias');
    return res.json();
  },

  // GET /api/guardias/mis-guardias
  getMisGuardias: async (): Promise<GuardiaDto[]> => {
    const res = await fetch(`${BASE_URL}/mis-guardias`);
    if (!res.ok) throw new Error('Error al obtener mis guardias asignadas');
    return res.json();
  },

  // GET /api/guardias/{id}
  getPorId: async (id: number): Promise<DetalleGuardiaDto> => {
    const res = await fetch(`${BASE_URL}/${id}`);
    if (!res.ok) throw new Error(`Error al consultar el detalle de la guardia #${id}`);
    return res.json();
  },

  // POST /api/guardias
  crear: async (datos: CreateGuardiaDto): Promise<GuardiaDto> => {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });
    if (!res.ok) throw new Error('Error al registrar la guardia en el servidor');
    return res.json();
  },
};
