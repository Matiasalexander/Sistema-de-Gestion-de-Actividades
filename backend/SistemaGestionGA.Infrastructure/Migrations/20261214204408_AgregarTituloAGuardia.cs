using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SistemaGestionGA.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarTituloAGuardia : Migration
    {
        /// <inheritdoc />
      protected override void Up(MigrationBuilder migrationBuilder)
{
    migrationBuilder.AddColumn<string>(
        name: "Titulo",
        table: "Guardias",
        type: "nvarchar(250)",
        maxLength: 250,
        nullable: false,
        defaultValue: "");
}
        /// <inheritdoc />
    
 
protected override void Down(MigrationBuilder migrationBuilder)
{
    migrationBuilder.DropColumn(
        name: "Titulo",
        table: "Guardias");
}
    }
}
