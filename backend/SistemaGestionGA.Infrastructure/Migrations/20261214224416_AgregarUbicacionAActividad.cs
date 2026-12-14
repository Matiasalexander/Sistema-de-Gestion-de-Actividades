using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SistemaGestionGA.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarUbicacionAActividad : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "UbicacionId",
                table: "Actividades",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Actividades_UbicacionId",
                table: "Actividades",
                column: "UbicacionId");

            migrationBuilder.AddForeignKey(
                name: "FK_Actividades_Ubicaciones_UbicacionId",
                table: "Actividades",
                column: "UbicacionId",
                principalTable: "Ubicaciones",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Actividades_Ubicaciones_UbicacionId",
                table: "Actividades");

            migrationBuilder.DropIndex(
                name: "IX_Actividades_UbicacionId",
                table: "Actividades");

            migrationBuilder.DropColumn(
                name: "UbicacionId",
                table: "Actividades");
        }
    }
}
