import { Trash2 } from "lucide-react";
import { Campo } from "@/components/ui/Campo";
import type { InsumoApi } from "@/services/operacion.service";
import type { RecetaFormulario } from "@/types/admin";

const control = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";

export function EditorReceta({ receta, inventario, cambiar, estado, deshabilitado }: {
  receta: RecetaFormulario;
  inventario: InsumoApi[];
  cambiar: (receta: RecetaFormulario) => void;
  estado: string | null;
  deshabilitado: boolean;
}) {
  const disponibles = inventario.filter(({ id }) => !(id in receta));

  return (
    <fieldset disabled={deshabilitado} className="mt-3 space-y-2 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-semibold">Receta e insumos</legend>
      <p className="text-xs text-muted-foreground">
        Cantidad por pizza, en la unidad del inventario. Se usa la misma receta para todos los tamaños.
      </p>
      {estado && <p role="status" className="text-xs text-muted-foreground">{estado}</p>}
      {!estado && Object.keys(receta).length === 0 && (
        <p className="text-xs text-muted-foreground">Sin receta, la venta no descuenta insumos.</p>
      )}
      {Object.entries(receta).map(([id, cantidad]) => {
        const insumo = inventario.find((item) => item.id === Number(id));
        const nombre = insumo?.nombre ?? `Insumo #${id}`;
        return (
          <div key={id} className="flex items-end gap-2">
            <Campo titulo={`${nombre}${insumo ? ` (${insumo.unidad})` : ""}`} className="min-w-0 flex-1">
              <input
                type="number"
                step="any"
                min={0}
                value={cantidad}
                placeholder="Cantidad por pizza"
                onChange={(e) => cambiar({ ...receta, [id]: e.target.value })}
                className={control}
              />
            </Campo>
            <button
              type="button"
              aria-label={`Quitar ${nombre} de la receta`}
              onClick={() => {
                const siguiente = { ...receta };
                delete siguiente[Number(id)];
                cambiar(siguiente);
              }}
              className="grid h-9 w-9 place-items-center rounded-xl text-primary hover:bg-primary/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      })}
      <select
        aria-label="Agregar insumo a la receta"
        value=""
        disabled={disponibles.length === 0}
        className={control}
        onChange={(e) => cambiar({ ...receta, [Number(e.target.value)]: "" })}
      >
        <option value="" disabled>
          {disponibles.length ? "Agregar insumo" : "No hay insumos para agregar"}
        </option>
        {disponibles.map(({ id, nombre, unidad }) => (
          <option key={id} value={id}>{nombre} ({unidad})</option>
        ))}
      </select>
    </fieldset>
  );
}
