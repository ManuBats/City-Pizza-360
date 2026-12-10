import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LayoutDashboard,
} from "lucide-react";
import { PedidosService } from "@/services/pedidos.service";
import { CatalogoService } from "@/services/catalogo.service";
import { PromocionesService, type PromocionApi } from "@/services/promociones.service";
import { InventarioService, ReportesService } from "@/services/operacion.service";
import { usePizzas } from "@/hooks/use-pizzas";
import { getErrorMessage } from "@/services/api";
import type { EstadoPedido } from "@/types/pedido";
import type { RecetaFormulario, TabAdmin } from "@/types/admin";
import type { Producto } from "@/lib/pizzas";

function cantidadesValidas(receta: RecetaFormulario) {
  return Object.values(receta).every((valor) => Number.isFinite(Number(valor)) && Number(valor) > 0);
}

function serializarReceta(receta: RecetaFormulario) {
  if (!cantidadesValidas(receta)) throw new Error("Indica una cantidad mayor que cero para cada insumo.");
  return Object.entries(receta).map(([id, cantidad]) => ({
    insumoId: Number(id),
    cantidad: Number(cantidad),
  }));
}

const ETIQUETA: Record<EstadoPedido, string> = {
  Recibido: "Recibido",
  Preparacion: "En cocina",
  Listo: "Listo",
  EnCamino: "En camino",
  Entregado: "Entregado",
};

const SIGUIENTE: Record<EstadoPedido, EstadoPedido | null> = {
  Recibido: "Preparacion",
  Preparacion: "Listo",
  Listo: "EnCamino",
  EnCamino: "Entregado",
  Entregado: null,
};

export function etiquetaEstadoAdmin(e: EstadoPedido): string {
  return ETIQUETA[e];
}

// Dashboard admin real contra el backend.
export function useAdminDashboard() {
  const queryClient = useQueryClient();
  const { productos, loading: cargandoCarta } = usePizzas();
  const [tab, setTab] = useState<TabAdmin>("pedidos");
  const [eliminarTarget, setEliminarTarget] = useState<
    { tipo: "promo" | "producto" | "insumo"; id: number; nombre: string } | null
  >(null);

  // Formularios inline
  const [promoNombre, setPromoNombre] = useState("");
  const [promoDetalle, setPromoDetalle] = useState("");
  const [promoPrecio, setPromoPrecio] = useState(45);
  const [promoOnline, setPromoOnline] = useState(false);
  const [promoImagen, setPromoImagen] = useState<File | null>(null);
  const [promoHoras, setPromoHoras] = useState(0);
  const [prodNombre, setProdNombre] = useState("");
  const [prodTipo, setProdTipo] = useState("Pizza");
  const [prodCategoria, setProdCategoria] = useState("Clásicas");
  const [prodPersonal, setProdPersonal] = useState(18);
  const [prodMediana, setProdMediana] = useState(25);
  const [prodFamiliar, setProdFamiliar] = useState(32);
  const [prodImagen, setProdImagen] = useState<File | null>(null);
  const [prodEditImagen, setProdEditImagen] = useState<File | null>(null);
  const [prodReceta, setProdReceta] = useState<RecetaFormulario>({});
  const [recetaEdit, setRecetaEdit] = useState<RecetaFormulario | null>(null);
  const [edicionProducto, setEdicionProducto] = useState<{
    id: number;
    nombre: string;
    personal: number;
    mediana: number;
    familiar: number;
  } | null>(null);
  const [precioEditPromo, setPrecioEditPromo] = useState<{
    pedidoOnline: boolean;
    id: number;
    nombre: string;
    precioPromo: number;
  } | null>(null);
  const [insNombre, setInsNombre] = useState("");
  const [insStock, setInsStock] = useState(0);
  const [insMinimo, setInsMinimo] = useState(0);
  const [insUnidad, setInsUnidad] = useState("kg");

  const resumenQ = useQuery({
    queryKey: ["reportes-resumen"],
    queryFn: () => ReportesService.resumen(),
  });
  const pedidosQ = useQuery({
    queryKey: ["pedidos"],
    queryFn: () => PedidosService.list(),
    refetchInterval: 10_000,
  });
  const promosQ = useQuery({
    queryKey: ["promos-admin"],
    queryFn: () => PromocionesService.list(),
  });
  const inventarioQ = useQuery({
    queryKey: ["inventario"],
    queryFn: () => InventarioService.list(),
  });
  const recetaQ = useQuery({
    queryKey: ["receta-producto", edicionProducto?.id],
    queryFn: () => CatalogoService.receta(edicionProducto!.id),
    enabled: edicionProducto !== null,
  });
  const recetaProducto = recetaEdit ?? Object.fromEntries(
    (recetaQ.data ?? []).map(({ insumoId, cantidad }) => [insumoId, String(cantidad)]),
  );

  const recargar = (key: string[]) => queryClient.invalidateQueries({ queryKey: key });
  const recargarPromos = () => Promise.all([
    recargar(["promos-admin"]),
    recargar(["promociones-visibles"]),
  ]);

  const imagenPromo = useMutation({
    mutationFn: ({ id, archivo }: { id: number; archivo: File }) => PromocionesService.subirImagen(id, archivo),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      toast.success("Imagen de promoción actualizada.");
    },
    onError: (e) => toast.error(getErrorMessage(e, "No se pudo subir la imagen.")),
  });
  const err = (e: unknown, fb: string) => toast.error(getErrorMessage(e, fb));

  const avanzar = useMutation({
    mutationFn: ({ id, a }: { id: number; a: EstadoPedido }) =>
      PedidosService.cambiarEstado(id, a),
    onSuccess: () => {
      void recargar(["pedidos"]);
      void recargar(["reportes-resumen"]);
    },
    onError: (e) => err(e, "No se pudo avanzar el pedido."),
  });

  const toggleCarta = useMutation({
    mutationFn: ({ id, disponible }: { id: number; disponible: boolean }) =>
      CatalogoService.setDisponibilidad(id, disponible),
    onSuccess: () => {
      void recargar(["pizzas"]);
      toast.success("Disponibilidad actualizada");
    },
    onError: (e) => err(e, "No se pudo actualizar."),
  });

  const toggleDestacada = useMutation({
    mutationFn: ({ id, destacada }: { id: number; destacada: boolean }) =>
      CatalogoService.actualizar(id, { destacada }),
    onSuccess: () => {
      void recargar(["pizzas"]);
      toast.success("Destacadas actualizadas");
    },
    onError: (e) => err(e, "No se pudo actualizar."),
  });

  const guardarProducto = useMutation({
    mutationFn: async () => {
      if (!edicionProducto) throw new Error("Sin producto seleccionado");
      const { id, personal, mediana, familiar } = edicionProducto;
      await CatalogoService.actualizar(id, {
        precioPersonal: personal,
        precioMediana: mediana,
        precioFamiliar: familiar,
        ...(recetaEdit !== null && { receta: serializarReceta(recetaEdit) }),
      });
      return id;
    },
    onSuccess: (id) => {
      setEdicionProducto(null);
      setRecetaEdit(null);
      setProdEditImagen(null);
      toast.success("Producto actualizado");
      void queryClient.invalidateQueries({ queryKey: ["receta-producto", id] });
      void recargar(["pizzas"]);
    },
    onError: (e) => err(e, "No se pudo actualizar el producto."),
  });

  const crearPromo = useMutation({
    mutationFn: async () => {
      if (promoImagen && (promoImagen.size > 2 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(promoImagen.type))) {
        throw new Error("La imagen debe ser JPG, PNG o WebP y pesar hasta 2 MB.");
      }
      const promocion = await PromocionesService.crear({
        nombre: promoNombre.trim(),
        descripcion: promoDetalle.trim() || undefined,
        precioPromo: promoPrecio,
        pedidoOnline: promoOnline,
        tipo: "Permanente",
        vigenciaHoras: promoHoras > 0 ? promoHoras : undefined,
      });
      if (promoImagen) {
        try {
          await PromocionesService.subirImagen(promocion.id, promoImagen);
        } catch {
          return { imagenPendiente: true };
        }
      }
      return { imagenPendiente: false };
    },
    onSuccess: ({ imagenPendiente }) => {
      setPromoNombre("");
      setPromoDetalle("");
      setPromoPrecio(45);
      setPromoHoras(0);
      setPromoOnline(false);
      setPromoImagen(null);
      if (imagenPendiente) toast.warning("Promoción creada. Vuelve a subir la imagen desde su tarjeta.");
      else toast.success("Promoción creada");
      void recargarPromos();
    },
    onError: (e) => err(e, "No se pudo crear la promo."),
  });

  const crearProducto = useMutation({
    mutationFn: async () => {
      const p = await CatalogoService.crear({
        nombre: prodNombre.trim(),
        tipo: prodTipo.trim() || "Pizza",
        categoria: prodCategoria.trim() || "Clásicas",
        precioPersonal: prodPersonal,
        precioMediana: prodMediana,
        precioFamiliar: prodFamiliar,
        receta: serializarReceta(prodReceta),
      });
      if (prodImagen) {
        try {
          await CatalogoService.subirImagen(p.id, prodImagen);
        } catch {
          return { imagenPendiente: true };
        }
      }
      return { imagenPendiente: false };
    },
    onSuccess: ({ imagenPendiente }) => {
      setProdNombre("");
      setProdImagen(null);
      setProdReceta({});
      if (imagenPendiente) toast.warning("Producto creado. Puedes subir la imagen desde su editor.");
      else toast.success("Producto creado");
      void recargar(["pizzas"]);
    },
    onError: (e) => err(e, "No se pudo crear el producto."),
  });

  const crearInsumo = useMutation({
    mutationFn: () =>
      InventarioService.crear({
        nombre: insNombre.trim(),
        stock: insStock,
        stockMinimo: insMinimo,
        unidad: insUnidad.trim() || "kg",
      }),
    onSuccess: () => {
      setInsNombre("");
      setInsStock(0);
      setInsMinimo(0);
      toast.success("Insumo creado");
      void recargar(["inventario"]);
    },
    onError: (e) => err(e, "No se pudo crear el insumo."),
  });

  const eliminar = useMutation({
    mutationFn: async () => {
      if (!eliminarTarget) throw new Error("Sin objetivo");
      if (eliminarTarget.tipo === "promo") return PromocionesService.eliminar(eliminarTarget.id);
      if (eliminarTarget.tipo === "producto") return CatalogoService.eliminar(eliminarTarget.id);
      return InventarioService.eliminar(eliminarTarget.id);
    },
    onSuccess: () => {
      setEliminarTarget(null);
      toast.success("Eliminado");
      void recargarPromos();
      void recargar(["pizzas"]);
      void recargar(["inventario"]);
    },
    onError: (e) => err(e, "No se pudo eliminar (puede tener historial)."),
  });

  const togglePromo = useMutation({
    mutationFn: ({ id, activa }: { id: number; activa: boolean }) =>
      PromocionesService.toggle(id, activa),
    onSuccess: () => void recargarPromos(),
    onError: (e) => err(e, "No se pudo actualizar la promo."),
  });

  const guardarImagenProducto = useMutation({
    mutationFn: async () => {
      if (!edicionProducto || !prodEditImagen)
        throw new Error("Sin producto o imagen seleccionada");
      return CatalogoService.subirImagen(edicionProducto.id, prodEditImagen);
    },
    onSuccess: () => {
      setProdEditImagen(null);
      toast.success("Imagen actualizada");
      void recargar(["pizzas"]);
    },
    onError: (e) => err(e, "No se pudo subir la imagen."),
  });

  const guardarPrecioPromo = useMutation({
    mutationFn: async () => {
      if (!precioEditPromo) throw new Error("Sin promoción seleccionada");
      return PromocionesService.actualizar(precioEditPromo.id, {
        precioPromo: precioEditPromo.precioPromo,
        pedidoOnline: precioEditPromo.pedidoOnline,
      });
    },
    onSuccess: () => {
      setPrecioEditPromo(null);
      toast.success("Precio de promoción actualizado");
      void recargarPromos();
    },
    onError: (e) => err(e, "No se pudo actualizar el precio de la promoción."),
  });

  const ajustar = useMutation({
    mutationFn: ({ id, delta }: { id: number; delta: number }) =>
      InventarioService.ajustar(id, delta),
    onSuccess: () => {
      void recargar(["inventario"]);
      void recargar(["reportes-resumen"]);
    },
    onError: (e) => err(e, "No se pudo ajustar el stock."),
  });

  const resumen = resumenQ.data;
  const pedidos = (pedidosQ.data ?? []).map((p) => ({
    id: p.id,
    codigo: p.codigo,
    cliente: `${p.nombres} ${p.apellidos}${p.celular ? ` · ${p.celular}` : ""}`,
    items: p.detalles.map((d) => `${d.cantidad}× ${d.promocionNombre ?? d.pizza?.nombre}${d.tamano ? ` (${d.tamano})` : ""}`).join(", "),
    total: Number(p.total),
    estado: p.estado,
    etiqueta: etiquetaEstadoAdmin(p.estado),
    siguiente: p.estado === "Recibido" && p.tipoEntrega !== "Mesa" && p.metodoPago === "Yape" && p.estadoPago !== "Verificado"
      ? null
      : p.estado === "Listo" && p.tipoEntrega !== "Delivery" ? "Entregado" as const
      : p.estado === "Listo" && !p.repartidorId ? null : SIGUIENTE[p.estado],
    entrega: p.tipoEntrega,
    hora: new Date(p.creadoEn).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }),
  }));

  const inventario = inventarioQ.data ?? [];
  const alertas = inventario.filter((i) => i.stock <= i.stockMinimo);

  const kpis = [
    { icon: LayoutDashboard, label: "Pedidos hoy", valor: String(resumen?.pedidosHoy ?? "…") },
    { icon: Clock, label: "En curso", valor: String(resumen?.enCurso ?? "…") },
    { icon: CheckCircle2, label: "Ventas hoy", valor: resumen ? `S/${resumen.ventasHoy}` : "…" },
    { icon: AlertTriangle, label: "Alertas stock", valor: String(resumen?.alertasStock ?? alertas.length) },
  ];

  return {
    tab, setTab,
    pedidos, cargandoPedidos: pedidosQ.isLoading,
    errorPedidos: pedidosQ.error ? getErrorMessage(pedidosQ.error, "No se pudieron cargar los pedidos.") : null,
    reintentarPedidos: () => queryClient.invalidateQueries({ queryKey: ["pedidos"] }),
    avanzarPedido: (id: number, a: EstadoPedido) => avanzar.mutate({ id, a }),
    productos, cargandoCarta, toggleDisponible: (id: number, disponible: boolean) =>
      toggleCarta.mutate({ id, disponible }),
    toggleDestacada: (id: number, destacada: boolean) =>
      toggleDestacada.mutate({ id, destacada }),
    crearProducto: () => crearProducto.mutate(), creandoProducto: crearProducto.isPending,
    prodNombre, setProdNombre, prodTipo, setProdTipo, prodCategoria, setProdCategoria,
    prodPersonal, setProdPersonal, prodMediana, setProdMediana, prodFamiliar, setProdFamiliar,
    prodImagen, setProdImagen, prodReceta, setProdReceta,
    prodRecetaValida: cantidadesValidas(prodReceta),
    recetaProducto, setRecetaEdit,
    recetaEditValida: cantidadesValidas(recetaProducto),
    cargandoReceta: recetaQ.isFetching,
    errorReceta: recetaQ.isError,
    edicionProducto,
    abrirEditorProducto: (prod: Producto) => {
      setRecetaEdit(null);
      setProdEditImagen(null);
      setEdicionProducto({
        id: prod.id,
        nombre: prod.nombre,
        personal: prod.precioPersonal,
        mediana: prod.precioMediana,
        familiar: prod.precioFamiliar,
      });
    },
    cerrarEditorProducto: () => {
      setEdicionProducto(null);
      setRecetaEdit(null);
    },
    cambiarPrecio: (campo: "personal" | "mediana" | "familiar", valor: number) =>
      setEdicionProducto((prev) => (prev ? { ...prev, [campo]: valor } : prev)),
    guardarProducto: () => guardarProducto.mutate(),
    guardandoProducto: guardarProducto.isPending,
    prodEditImagen, setProdEditImagen,
    guardarImagenProducto: () => guardarImagenProducto.mutate(),
    guardandoImagenProducto: guardarImagenProducto.isPending,
    precioEditPromo, setPrecioEditPromo,
    abrirEditorPrecioPromo: (promo: PromocionApi) =>
      setPrecioEditPromo({ id: promo.id, nombre: promo.nombre, precioPromo: promo.precioPromo, pedidoOnline: promo.pedidoOnline === true }),
    cerrarEditorPrecioPromo: () => setPrecioEditPromo(null),
    cambiarPrecioPromo: (valor: number) =>
      setPrecioEditPromo((prev) => (prev ? { ...prev, precioPromo: valor } : prev)),
    guardarPrecioPromo: () => guardarPrecioPromo.mutate(),
    guardandoPrecioPromo: guardarPrecioPromo.isPending,
    subirImagenPromo: (id: number, archivo: File) => imagenPromo.mutate({ id, archivo }),
    subiendoImagenPromo: imagenPromo.isPending,
    promos: promosQ.data ?? [],
    togglePromo: (id: number, activa: boolean) => togglePromo.mutate({ id, activa }),
    promoNombre, setPromoNombre, promoDetalle, setPromoDetalle,
    promoPrecio, setPromoPrecio, promoHoras, setPromoHoras,
    promoOnline, setPromoOnline,
    promoImagen, setPromoImagen,
    crearPromo: () => crearPromo.mutate(), creandoPromo: crearPromo.isPending,
    inventario, cargandoInventario: inventarioQ.isLoading, alertas,
    estadoInventario: inventarioQ.isLoading
      ? "Cargando insumos…"
      : inventarioQ.isError ? "No se pudo cargar el inventario." : null,
    ajustar: (id: number, delta: number) => ajustar.mutate({ id, delta }),
    insNombre, setInsNombre, insStock, setInsStock, insMinimo, setInsMinimo,
    insUnidad, setInsUnidad,
    crearInsumo: () => crearInsumo.mutate(), creandoInsumo: crearInsumo.isPending,
    eliminarTarget, setEliminarTarget,
    confirmarEliminar: () => eliminar.mutate(), eliminando: eliminar.isPending,
    kpis,
    siguienteEstado: SIGUIENTE,
  };
}
