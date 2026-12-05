import React from "react";

interface ModalConfirmarPagoProps {
  abierto: boolean;
  folio: string;
  fecha: string;
  monto: number;
  procesando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}
import { BadgeCheck } from "lucide-react";
import "../../../styles/ModalConfirmarPago.css";

const formatearMoneda = (monto: number): string =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(monto);

const ModalConfirmarPago: React.FC<ModalConfirmarPagoProps> = ({
  abierto,
  folio,
  fecha,
  monto,
  procesando,
  onCancelar,
  onConfirmar,
}) => {
  if (!abierto) return null;

  return (
    <div className="ga-modal-overlay">
      <div className="ga-modal-card ga-modal-confirmar-pago">
        <div className="ga-modal-header">
          <h3>Confirmar recepción de pago</h3>

          <button
            type="button"
            className="ga-close-btn"
            disabled={procesando}
            onClick={onCancelar}
          >
            ✕
          </button>
        </div>

        <div className="ga-modal-body">
          <div className="ga-confirmacion-icono"><BadgeCheck/></div>

          <h4>¿Confirmas que recibiste tu pago?</h4>

          <p>
            Estás por confirmar que recibiste el pago correspondiente
            a la siguiente guardia:
          </p>

          <div className="ga-confirmacion-resumen">

            <div>
              <span>Fecha de guardia: </span>
              <strong>{fecha.slice(0, 10)}</strong>
            </div>

            <div>
              <span>Importe recibido: </span>
              <strong>{formatearMoneda(monto)}</strong>
            </div>
          </div>

          <p className="ga-confirmacion-advertencia">
            Esta acción es irreversible, confirma si ya recibiste el pago correspondiente
          </p>
        </div>

        <div className="ga-modal-footer">
          <button
            type="button"
            className="ga-btn-cancel"
            disabled={procesando}
            onClick={onCancelar}
          >
            Cancelar
          </button>

          <button
            type="button"
            className="ga-btn-submit"
            disabled={procesando}
            onClick={onConfirmar}
          >
            {procesando ? "Confirmando..." : "Sí, recibí mi pago"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModalConfirmarPago;