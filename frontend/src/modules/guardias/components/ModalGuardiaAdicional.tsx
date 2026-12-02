import React from "react";
import { GuardiaDto } from "../types/guardias.types";

interface ModalGuardiaAdicionalProps {
  abierto: boolean;
  guardiaExistente: GuardiaDto | null;
  motivo: string;
  onMotivoChange: (motivo: string) => void;
  onCancelar: () => void;
  onAutorizar: () => void;
}

const ModalGuardiaAdicional: React.FC<ModalGuardiaAdicionalProps>= ({
    abierto, guardiaExistente, motivo, onMotivoChange, onCancelar, onAutorizar,
}) => {
    if (!abierto || !guardiaExistente) return null;
     return (
    <div className="ga-modal-overlay">
      <div className="ga-modal-card">
        <div className="ga-modal-header">
          <h3>⚠️ Guardia previamente asignada</h3>

          <button
            type="button"
            className="ga-close-btn"
            onClick={onCancelar}
          >
            ✕
          </button>
        </div>

        <div className="ga-modal-body">
          <p>
            El colaborador{" "}
            <strong>
              {guardiaExistente.usuarioNombre ||
                guardiaExistente.usuarioAsignado ||
                "Sin asignar"}
            </strong>{" "}
            ya tiene una guardia registrada para esta fecha.
          </p>

          <div className="ga-detail-grid">
            <div className="ga-detail-item">
              <span className="ga-detail-label">Guardia existente:</span>
              <span className="ga-detail-value">
                {guardiaExistente.titulo}
              </span>
            </div>

            <div className="ga-detail-item">
              <span className="ga-detail-label">Horario:</span>
              <span className="ga-detail-value">
                {guardiaExistente.horaInicio || "08:00"} -{" "}
                {guardiaExistente.horaFin || "16:00"}
              </span>
            </div>

            <div className="ga-detail-item">
              <span className="ga-detail-label">Folio:</span>
              <span className="ga-detail-value">
                {guardiaExistente.folio || `#${guardiaExistente.id}`}
              </span>
            </div>
          </div>

          <div className="ga-form-field">
            <label>Motivo de la guardia adicional *</label>

            <textarea
              rows={4}
              required
              placeholder="Explica por qué es necesario asignar una segunda guardia..."
              value={motivo}
              onChange={(e) => onMotivoChange(e.target.value)}
            />

            <small>
              Debes justificar esta asignación extraordinaria.
            </small>
          </div>
        </div>

        <div className="ga-modal-footer">
          <button
            type="button"
            className="ga-btn-cancel"
            onClick={onCancelar}
          >
            Cancelar
          </button>

          <button
            type="button"
            className="ga-btn-submit"
            disabled={!motivo.trim()}
            onClick={onAutorizar}
          >
            Autorizar guardia adicional
          </button>
        </div>
      </div>
    </div>
  );
};
export default ModalGuardiaAdicional;