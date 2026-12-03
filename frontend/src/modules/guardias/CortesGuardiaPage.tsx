
import React from "react";
import { useNavigate } from "react-router-dom";

export const CortesGuardiaPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="ga-layout">
      <main className="ga-main">
        <header className="ga-topbar">
          <div className="ga-topbar-title">
            <h1>Cortes de Guardia</h1>
            <p>Consulta, genera y administra las solicitudes de pago.</p>
          </div>

          <div className="ga-topbar-actions">
            <button
              type="button"
              className="ga-btn-cancel"
              onClick={() => navigate("/guardias")}
            >
              ← Volver a guardias
            </button>
          </div>
        </header>

        <section className="ga-card">
          <div className="ga-card-header">
            <h2>Generar nuevo corte</h2>
          </div>

          <p>
            Selecciona un periodo para consultar las guardias pendientes
            de incluir en un corte.
          </p>

          {/* Aquí construiremos el selector de fechas y la vista previa. */}
        </section>

        <section className="ga-card">
          <div className="ga-card-header">
            <h2>Historial de cortes</h2>
          </div>

          <p>Aquí aparecerán los cortes generados y sus estados.</p>
        </section>
      </main>
    </div>
  );
};
