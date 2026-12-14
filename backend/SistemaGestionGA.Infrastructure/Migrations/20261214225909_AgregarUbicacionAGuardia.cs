using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SistemaGestionGA.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarUbicacionAGuardia : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "UbicacionId",
                table: "Guardias",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Guardias_UbicacionId",
                table: "Guardias",
                column: "UbicacionId");

            migrationBuilder.AddForeignKey(
                name: "FK_Guardias_Ubicaciones_UbicacionId",
                table: "Guardias",
                column: "UbicacionId",
                principalTable: "Ubicaciones",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Guardias_Ubicaciones_UbicacionId",
                table: "Guardias");

            migrationBuilder.DropIndex(
                name: "IX_Guardias_UbicacionId",
                table: "Guardias");

            migrationBuilder.DropColumn(
                name: "UbicacionId",
                table: "Guardias");
        }
    }
}
