import { Link } from "@tanstack/react-router";
import { Bike, ChefHat, Check, Package, Pencil, Plus, Tag, Trash2, Upload, Users, X } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ReportesPanel } from "@/components/admin/ReportesPanel";
import { EditorReceta } from "@/components/admin/EditorReceta";
import { Campo } from "@/components/ui/Campo";
import { DeleteConfirmDialog } from "@/components/ui/DeleteConfirmDialog";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { RequireRole } from "@/components/worker/worker-auth";
import { etiquetaEstadoAdmin, useAdminDashboard } from "@/hooks/use-admin-dashboard";
import { CATEGORIAS, LOCAL, soles } from "@/lib/pizzas";
import { PedidoOnlinePromocion } from "@/components/promociones/ProductoPromocion";
import { urlPublica } from "@/lib/imagenes";
import type { TabAdmin } from "@/types/admin";

export default function AdminPage() {
  return (
    <RequireRole roles={["admin"]}>
      <AdminDashboard />
    </RequireRole>
  );
}

function AdminDashboard() {
  const {
    tab, setTab,
    pedidos, cargandoPedidos, errorPedidos, reintentarPedidos, avanzarPedido,
    productos,
    crearProducto, creandoProducto,
    prodNombre, setProdNombre, prodTipo, setProdTipo, prodCategoria, setProdCategoria,
    prodPersonal, setProdPersonal, prodMediana, setProdMediana, prodFamiliar, setProdFamiliar,
    prodImagen, setProdImagen,
    prodReceta, setProdReceta, prodRecetaValida,
    recetaProducto, setRecetaEdit, recetaEditValida, cargandoReceta, errorReceta,
    prodEditImagen, setProdEditImagen,
    edicionProducto, abrirEditorProducto, cerrarEditorProducto, cambiarPrecio,
    guardarProducto, guardandoProducto,
    guardarImagenProducto, guardandoImagenProducto,
    precioEditPromo, setPrecioEditPromo,
    abrirEditorPrecioPromo, cerrarEditorPrecioPromo, cambiarPrecioPromo,
    guardarPrecioPromo, guardandoPrecioPromo,
    promos, togglePromo,
    promoNombre, setPromoNombre, promoDetalle, setPromoDetalle,
    promoOnline, setPromoOnline,
    promoImagen, setPromoImagen,
    promoPrecio, setPromoPrecio, promoHoras, setPromoHoras, subirImagenPromo, subiendoImagenPromo,
    crearPromo, creandoPromo,
    inventario, alertas, estadoInventario,
    ajustar,
    insNombre, setInsNombre, insStock, setInsStock, insMinimo, setInsMinimo,
    insUnidad, setInsUnidad, crearInsumo, creandoInsumo,
    eliminarTarget, setEliminarTarget, confirmarEliminar, eliminando,
    kpis,
  } = useAdminDashboard();

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold">Panel Admin</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              City Pizza Center · San Vicente de Cañete
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-secondary px-4 py-1.5 text-sm font-bold text-brand-black">
              {LOCAL.horario}
            </span>
            <Link
              to="/admin/usuarios"
              className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-black px-4 text-sm text-white transition-colors hover:bg-brand-black/90"
            >
              <Users className="h-4 w-4" /> Usuarios
            </Link>
          </div>
        </div>

        {/* KPIs */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className="card-soft p-4">
              <k.icon className="h-5 w-5 text-primary" />
              <p className="mt-2 text-2xl font-extrabold">{k.valor}</p>
              <p className="text-xs text-muted-foreground">{k.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="mt-6 flex gap-1 overflow-x-auto rounded-2xl bg-muted p-1">
          {(
            [
              ["pedidos", "Pedidos en vivo"],
              ["reportes", "Reportes"],
              ["catalogo", "Catálogo y Promos"],
              ["inventario", `Inventario${alertas.length ? ` (${alertas.length})` : ""}`],
            ] as [TabAdmin, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                tab === key ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "pedidos" && (
          <section className="mt-6 space-y-3">
            {errorPedidos && pedidos.length === 0 && (
              <ErrorBanner mensaje={errorPedidos} onReintentar={() => void reintentarPedidos()} />
            )}
            {cargandoPedidos && pedidos.length === 0 && !errorPedidos && (
              <p className="py-8 text-center text-sm text-muted-foreground">Cargando pedidos…</p>
            )}
            {pedidos.map((p) => (
              <article key={p.id} className="card-soft flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-extrabold">{p.codigo}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        p.estado === "Entregado"
                          ? "bg-muted text-muted-foreground"
                          : p.estado === "EnCamino"
                            ? "bg-secondary text-brand-black"
                            : "bg-primary/10 text-primary"
                      }`}
                    >
                      {p.etiqueta}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      {p.entrega === "Delivery" ? <Bike className="h-3.5 w-3.5" /> : <Package className="h-3.5 w-3.5" />}
                      {p.entrega} · {p.hora}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold">{p.cliente}</p>
                  <p className="text-sm text-muted-foreground">{p.items}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-extrabold text-primary">{soles(p.total)}</span>
                  {p.siguiente && (
                    <button
                      onClick={() => avanzarPedido(p.id, p.siguiente!)}
                      className="btn-tactile flex items-center gap-2 bg-primary px-5 text-sm text-white transition-colors hover:bg-primary/90"
                    >
                      <ChefHat className="h-4 w-4" />
                      {etiquetaEstadoAdmin(p.siguiente!)}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}

        {tab === "reportes" && <ReportesPanel />}

        {tab === "catalogo" && (
          <section className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Productos */}
            <div className="card-soft p-5">
              <h2 className="font-bold">Productos</h2>
              <div className="mt-4 space-y-2 rounded-2xl border border-border p-3">
                <div className="grid grid-cols-2 gap-2">
                  <Campo titulo="Nombre del producto" className="col-span-2">
                    <input
                      value={prodNombre}
                      onChange={(e) => setProdNombre(e.target.value)}
                      placeholder="Ej. Carnívora"
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </Campo>
                  <Campo titulo="Tipo">
                    <input
                      value={prodTipo}
                      onChange={(e) => setProdTipo(e.target.value)}
                      placeholder="Pizza / Bebida"
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </Campo>
                  <Campo titulo="Categoría">
                    <select
                      value={prodCategoria}
                      onChange={(e) => setProdCategoria(e.target.value)}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      {Array.from(new Set([...CATEGORIAS, ...productos.map((producto) => producto.categoria)])).map((categoria) => (
                        <option key={categoria} value={categoria}>{categoria}</option>
                      ))}
                    </select>
                  </Campo>
                  <Campo titulo="Precio personal (S/)">
                    <input
                      type="number" min={0.01} step={0.01} value={prodPersonal}
                      onChange={(e) => setProdPersonal(Number(e.target.value))}
                      placeholder="18"
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </Campo>
                  <Campo titulo="Precio mediana (S/)">
                    <input
                      type="number" min={0.01} step={0.01} value={prodMediana}
                      onChange={(e) => setProdMediana(Number(e.target.value))}
                      placeholder="25"
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </Campo>
                  <Campo titulo="Precio familiar (S/)">
                    <input
                      type="number" min={0.01} step={0.01} value={prodFamiliar}
                      onChange={(e) => setProdFamiliar(Number(e.target.value))}
                      placeholder="32"
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </Campo>
                  <Campo titulo="Imagen del producto (opcional)" className="col-span-2">
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-input px-3 py-2 text-sm">
                      <Upload className="h-4 w-4 text-muted-foreground" />
                      {prodImagen ? prodImagen.name : "Subir imagen"}
                      <input
                        type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                        onChange={(e) => setProdImagen(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </Campo>
                </div>
                <EditorReceta
                  receta={prodReceta}
                  inventario={inventario}
                  cambiar={setProdReceta}
                  estado={estadoInventario}
                  deshabilitado={creandoProducto}
                />
                <button
                  onClick={crearProducto}
                  disabled={creandoProducto || !prodRecetaValida}
                  className="btn-tactile mt-2 flex w-full items-center justify-center gap-1.5 bg-primary text-sm text-white disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" /> Crear producto
                </button>
              </div>
              <ul className="mt-4 space-y-2">
                {productos.map((prod) => (
                  <li
                    key={prod.id}
                    className="rounded-2xl border border-border p-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={urlPublica(prod.imagen) ?? undefined}
                        alt={prod.nombre}
                        className="w-16 h-16 rounded-lg object-cover bg-muted"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{prod.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {prod.categoria} · Pers {soles(prod.precioPersonal)} · Med {soles(prod.precioMediana)} · Fam {soles(prod.precioFamiliar)}
                        </p>
                      </div>
                      <button
                        onClick={() => abrirEditorProducto(prod)}
                        disabled={guardandoProducto || guardandoImagenProducto}
                        className="grid h-9 w-9 place-items-center rounded-full text-primary hover:bg-primary/10 disabled:opacity-60"
                        aria-label={`Editar producto ${prod.nombre}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setEliminarTarget({ tipo: "producto", id: prod.id, nombre: prod.nombre })}
                        className="grid h-9 w-9 place-items-center rounded-full text-primary"
                        aria-label="Eliminar producto"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {edicionProducto && edicionProducto.id === prod.id && (
                      <div className="mt-3 rounded-xl bg-muted/60 p-3">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Editar {prod.nombre}
                        </p>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          <Campo titulo="Personal (S/)">
                            <input
                              type="number" min={0.01} step={0.01} value={edicionProducto.personal}
                              onChange={(e) => cambiarPrecio("personal", Number(e.target.value))}
                              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                            />
                          </Campo>
                          <Campo titulo="Mediana (S/)">
                            <input
                              type="number" min={0.01} step={0.01} value={edicionProducto.mediana}
                              onChange={(e) => cambiarPrecio("mediana", Number(e.target.value))}
                              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                            />
                          </Campo>
                          <Campo titulo="Familiar (S/)">
                            <input
                              type="number" min={0.01} step={0.01} value={edicionProducto.familiar}
                              onChange={(e) => cambiarPrecio("familiar", Number(e.target.value))}
                              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                            />
                          </Campo>
                          <Campo titulo="Cambiar imagen" className="col-span-3">
                            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-input px-3 py-2 text-sm">
                              <Upload className="h-4 w-4 text-muted-foreground" />
                              {prodEditImagen?.name ?? "Seleccionar imagen"}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) =>
                                  setProdEditImagen(e.target.files?.[0] ?? null)
                                }
                              />
                            </label>
                          </Campo>
                        </div>
                        <EditorReceta
                          receta={recetaProducto}
                          inventario={inventario}
                          cambiar={setRecetaEdit}
                          estado={errorReceta ? "No se pudo cargar la receta." : cargandoReceta ? "Cargando receta…" : estadoInventario}
                          deshabilitado={guardandoProducto || cargandoReceta || errorReceta}
                        />
                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                          <button
                            onClick={() => {
                              setProdEditImagen(null);
                              cerrarEditorProducto();
                            }}
                            disabled={guardandoProducto || guardandoImagenProducto}
                            className="inline-flex min-h-9 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:opacity-60"
                          >
                            <X className="h-4 w-4" /> Cancelar
                          </button>
                          <button
                            onClick={guardarProducto}
                            disabled={
                              guardandoProducto ||
                              guardandoImagenProducto ||
                              !recetaEditValida ||
                              !preciosValidos(edicionProducto)
                            }
                            className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
                          >
                            <Check className="h-4 w-4" />
                            {guardandoProducto ? "Guardando…" : "Guardar cambios"}
                          </button>
                          {prodEditImagen && (
                            <button
                              onClick={guardarImagenProducto}
                              disabled={guardandoImagenProducto}
                              className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-secondary px-4 text-sm font-semibold text-brand-black hover:bg-secondary/80 disabled:opacity-60"
                            >
                              <Upload className="h-4 w-4" />
                              {guardandoImagenProducto
                                ? "Subiendo…"
                                : "Subir imagen"}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Promos */}
            <div className="card-soft h-fit p-5">
              <h2 className="font-bold">Promociones permanentes</h2>
              <div className="mt-4 space-y-2 rounded-2xl border border-border p-3">
                <Campo titulo="Título de la promo">
                  <input
                    value={promoNombre}
                    onChange={(e) => setPromoNombre(e.target.value)}
                    placeholder="Ej. 2×1 Martes"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </Campo>
                <Campo titulo="Detalle">
                  <input
                    value={promoDetalle}
                    onChange={(e) => setPromoDetalle(e.target.value)}
                    placeholder="Ej. 2 familiares clásicas por S/58"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </Campo>
                <PedidoOnlinePromocion checked={promoOnline} onChange={setPromoOnline} />
                <div className="grid grid-cols-2 gap-2">
                  <Campo titulo="Precio promo (S/)">
                    <input
                      type="number" min={0.01} step={0.01} value={promoPrecio}
                      onChange={(e) => setPromoPrecio(Number(e.target.value))}
                      placeholder="45"
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </Campo>
                  <Campo titulo="Vigencia en horas (0 = siempre)">
                    <input
                      type="number" min={0} value={promoHoras}
                      onChange={(e) => setPromoHoras(Number(e.target.value))}
                      placeholder="0"
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </Campo>
                </div>
                <Campo titulo="Imagen de la promoción (opcional)">
                  <input
                    key={promoImagen ? "seleccionada" : "vacia"}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={creandoPromo}
                    onChange={(e) => setPromoImagen(e.target.files?.[0] ?? null)}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                  />
                  {promoImagen && <span className="text-xs text-muted-foreground">{promoImagen.name} · <button type="button" onClick={() => setPromoImagen(null)}>Quitar</button></span>}
                </Campo>
                <button
                  onClick={crearPromo}
                  disabled={creandoPromo}
                  className="btn-tactile flex w-full items-center justify-center gap-1.5 bg-primary text-sm text-white disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" /> Nueva promo
                </button>
              </div>
              <ul className="mt-4 space-y-2">
                {promos.map((promo) => {
                  const editando = precioEditPromo?.id === promo.id;
                  return (
                    <li
                      key={promo.id}
                      className={`rounded-2xl border border-border p-3 ${
                        editando ? "bg-muted/50" : ""
                      }`}
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-3">
                          <Tag className="h-5 w-5 shrink-0 text-primary" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">
                              {promo.nombre} · {soles(Number(promo.precioPromo))}
                            </p>
                            {promo.descripcion && (
                              <p className="text-xs text-muted-foreground">
                                {promo.descripcion}
                              </p>
                            )}
                          </div>
                          {!editando && (
                            <>
                              <button
                                onClick={() =>
                                  togglePromo(promo.id, !promo.activa)
                                }
                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                  promo.activa
                                    ? "bg-secondary text-brand-black"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {promo.activa ? "Activa" : "Pausada"}
                              </button>
                              <button
                                onClick={() =>
                                  setEliminarTarget({
                                    tipo: "promo",
                                    id: promo.id,
                                    nombre: promo.nombre,
                                  })
                                }
                                className="grid h-9 w-9 place-items-center rounded-full text-primary"
                                aria-label="Eliminar promo"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => abrirEditorPrecioPromo(promo)}
                                className="grid h-9 w-9 place-items-center rounded-full text-secondary hover:bg-secondary/10"
                                aria-label="Editar promoción"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                        <label className="flex flex-wrap items-center gap-2 text-sm">
                          Imagen de la promoción
                          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={subiendoImagenPromo}
                            onChange={(e) => {
                              const archivo = e.target.files?.[0];
                              if (archivo) subirImagenPromo(promo.id, archivo);
                              e.target.value = "";
                            }} />
                        </label>
                        {editando && precioEditPromo && (
                          <PedidoOnlinePromocion checked={precioEditPromo.pedidoOnline}
                            onChange={(pedidoOnline) => setPrecioEditPromo((prev) => prev && { ...prev, pedidoOnline })} />
                        )}
                        {editando && (
                          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                            <Campo
                              titulo={`Nuevo precio para ${promo.nombre}`}
                              className="flex-1"
                            >
                              <input
                                type="number"
                                min={0.01}
                                step={0.01}
                                value={precioEditPromo?.precioPromo ?? 0}
                                onChange={(e) =>
                                  cambiarPrecioPromo(Number(e.target.value))
                                }
                                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                              />
                            </Campo>
                            <div className="flex items-end gap-2">
                              <button
                                onClick={cerrarEditorPrecioPromo}
                                disabled={guardandoPrecioPromo}
                                className="inline-flex min-h-9 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:opacity-60"
                              >
                                <X className="h-4 w-4" /> Cancelar
                              </button>
                              <button
                                onClick={guardarPrecioPromo}
                                disabled={guardandoPrecioPromo}
                                className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
                              >
                                <Check className="h-4 w-4" />
                                {guardandoPrecioPromo
                                  ? "Guardando…"
                                  : "Guardar cambios"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}

        {tab === "inventario" && (
          <section className="mt-6 space-y-4">
            {alertas.length > 0 && (
              <div className="flex items-start gap-3 rounded-2xl border-2 border-primary bg-primary/5 p-4">
                <div>
                  <p className="font-bold text-primary">
                    {alertas.length === 1 ? "1 insumo bajo de stock" : `${alertas.length} insumos bajos de stock`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {alertas.map((a) => a.nombre).join(", ")} — repón antes del pico de la noche.
                  </p>
                </div>
              </div>
            )}
            <div className="card-soft p-5">
              <h2 className="font-bold">Nuevo insumo</h2>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Campo titulo="Nombre del insumo" className="col-span-2">
                  <input
                    value={insNombre}
                    onChange={(e) => setInsNombre(e.target.value)}
                    placeholder="Ej. Queso mozzarella"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </Campo>
                <Campo titulo="Stock inicial">
                  <input
                    type="number" min={0} value={insStock}
                    onChange={(e) => setInsStock(Number(e.target.value))}
                    placeholder="0"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </Campo>
                <Campo titulo="Stock mínimo">
                  <input
                    type="number" min={0} value={insMinimo}
                    onChange={(e) => setInsMinimo(Number(e.target.value))}
                    placeholder="0"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </Campo>
                <Campo titulo="Unidad">
                  <input
                    value={insUnidad}
                    onChange={(e) => setInsUnidad(e.target.value)}
                    placeholder="kg"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </Campo>
              </div>
              <button
                onClick={crearInsumo}
                disabled={creandoInsumo}
                className="btn-tactile mt-2 flex items-center gap-1.5 bg-primary px-4 text-sm text-white disabled:opacity-60"
              >
                <Plus className="h-4 w-4" /> Crear insumo
              </button>
            </div>
            <div className="card-soft overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Insumo</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Mínimo</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {inventario.map((ins) => {
                    const bajo = ins.stock <= ins.stockMinimo;
                    return (
                      <tr key={ins.id} className="border-b border-border last:border-0">
                        <td className="px-4 py-3 font-semibold">{ins.nombre}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-2">
                            <button
                              onClick={() => ajustar(ins.id, -1)}
                              className="grid h-7 w-7 place-items-center rounded-full bg-muted text-base font-bold"
                              aria-label="Restar stock"
                            >
                              −
                            </button>
                            <span className="w-14 text-center font-bold">
                              {ins.stock} {ins.unidad}
                            </span>
                            <button
                              onClick={() => ajustar(ins.id, 1)}
                              className="grid h-7 w-7 place-items-center rounded-full bg-muted text-base font-bold"
                              aria-label="Sumar stock"
                            >
                              +
                            </button>
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {ins.stockMinimo} {ins.unidad}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              bajo ? "bg-primary/10 text-primary" : "bg-secondary text-brand-black"
                            }`}
                          >
                            {bajo ? "Bajo" : "OK"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setEliminarTarget({ tipo: "insumo", id: ins.id, nombre: ins.nombre })}
                            className="grid h-8 w-8 place-items-center rounded-full text-primary"
                            aria-label="Eliminar insumo"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <DeleteConfirmDialog
        open={eliminarTarget !== null}
        entityLabel={
          eliminarTarget?.tipo === "promo"
            ? "promoción"
            : eliminarTarget?.tipo === "producto"
              ? "producto"
              : "insumo"
        }
        itemName={eliminarTarget?.nombre}
        submitting={eliminando}
        onClose={() => setEliminarTarget(null)}
        onConfirm={confirmarEliminar}
      />
    </div>
  );
}

function preciosValidos(p: {
  personal: number;
  mediana: number;
  familiar: number;
}): boolean {
  return [p.personal, p.mediana, p.familiar].every(
    (n) => Number.isInteger(n) && n > 0,
  );
}
