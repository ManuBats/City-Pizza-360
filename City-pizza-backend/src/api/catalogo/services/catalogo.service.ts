import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { serializarPizza } from '../../../utils/serializar';
import { PrismaService } from '../../../config/prisma/prisma.service';
import { StorageService } from '../../../config/storage/storage.service';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import {
  CreateProductoDto,
  InsumoRecetaDto,
  UpdateProductoDto,
} from '../dto/producto.dto';

@Injectable()
export class CatalogoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async findAll() {
    const pizzas = await this.prisma.pizza.findMany({
      orderBy: { nombre: 'asc' },
    });
    return pizzas.map(serializarPizza);
  }

  async receta(id: number) {
    const pizza = await this.prisma.pizza.findUnique({
      where: { id },
      select: {
        insumos: {
          select: { insumoId: true, cantidad: true },
          orderBy: { insumoId: 'asc' },
        },
      },
    });
    if (!pizza) throw new NotFoundException('Producto no encontrado');
    return pizza.insumos;
  }

  private async validarInsumos(
    receta: InsumoRecetaDto[],
    db: Pick<Prisma.TransactionClient, 'insumo'>,
  ) {
    const ids = receta.map(({ insumoId }) => insumoId);
    const existentes = await db.insumo.count({ where: { id: { in: ids } } });
    if (existentes !== ids.length)
      throw new BadRequestException(
        'La receta contiene insumos inexistentes o repetidos',
      );
  }

  async setDisponibilidad(id: number, disponible: boolean) {
    const pizza = await this.prisma.pizza.update({
      where: { id },
      data: { disponible },
    });
    return serializarPizza(pizza);
  }

  /** Admin crea producto (la imagen se sube después por /:id/imagen). */
  async crear(dto: CreateProductoDto) {
    const existe = await this.prisma.pizza.findUnique({
      where: { nombre: dto.nombre.trim() },
    });
    if (existe) throw new BadRequestException('Ese producto ya existe');
    if (dto.receta?.length) await this.validarInsumos(dto.receta, this.prisma);
    const creada = await this.prisma.pizza.create({
      data: {
        nombre: dto.nombre.trim(),
        tipo: dto.tipo?.trim() || 'Pizza',
        categoria: dto.categoria?.trim() || 'Clásicas',
        precio: dto.precioFamiliar,
        precioPersonal: dto.precioPersonal,
        precioMediana: dto.precioMediana,
        precioFamiliar: dto.precioFamiliar,
        ...(dto.receta?.length && {
          insumos: { createMany: { data: dto.receta } },
        }),
      },
    });
    return serializarPizza(creada);
  }

  async actualizar(id: number, dto: UpdateProductoDto) {
    const pizza = await this.prisma.pizza.findUnique({ where: { id } });
    if (!pizza) throw new NotFoundException('Producto no encontrado');
    const data: Prisma.PizzaUpdateInput = {};
    if (dto.nombre) data.nombre = dto.nombre.trim();
    if (dto.tipo) data.tipo = dto.tipo.trim();
    if (dto.categoria) data.categoria = dto.categoria.trim();
    if (dto.precioPersonal !== undefined)
      data.precioPersonal = dto.precioPersonal;
    if (dto.precioMediana !== undefined) data.precioMediana = dto.precioMediana;
    if (dto.precioFamiliar !== undefined) {
      data.precioFamiliar = dto.precioFamiliar;
      data.precio = dto.precioFamiliar;
    }
    if (dto.disponible !== undefined) data.disponible = dto.disponible;
    if (dto.destacada !== undefined) data.destacada = dto.destacada;
    const receta = dto.receta;
    if (receta === undefined)
      return serializarPizza(
        await this.prisma.pizza.update({ where: { id }, data }),
      );

    const actualizada = await this.prisma
      .$transaction(
        async (tx) => {
          if (receta.length) await this.validarInsumos(receta, tx);
          const producto = await tx.pizza.update({
            where: { id },
            data: { ...data, insumos: { deleteMany: {} } },
          });
          if (receta.length)
            await tx.pizzaInsumo.createMany({
              data: receta.map((fila) => ({ ...fila, pizzaId: id })),
            });
          return producto;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        )
          throw new ConflictException(
            'El producto se está editando. Vuelve a intentar.',
          );
        throw error;
      });
    return serializarPizza(actualizada);
  }

  async subirImagen(
    id: number,
    bytes: Buffer,
    contentType: string,
    originalName: string,
  ) {
    const pizza = await this.prisma.pizza.findUnique({ where: { id } });
    if (!pizza) throw new NotFoundException('Producto no encontrado');
    const extension = extname(originalName).toLowerCase();
    const filename = `productos/pizza-${randomUUID()}${extension}`;
    const imagenUrl = await this.storage.subirImagenPublica(
      filename,
      bytes,
      contentType,
    );
    try {
      const conImagen = await this.prisma.pizza.update({
        where: { id },
        data: { imagenUrl },
      });
      if (pizza.imagenUrl !== imagenUrl)
        await this.storage.eliminarImagenPublica(pizza.imagenUrl);
      return serializarPizza(conImagen);
    } catch (error) {
      await this.storage.eliminarImagenPublica(imagenUrl);
      throw error;
    }
  }

  /** Solo admin elimina; con historial de pedidos se bloquea (409). */
  async eliminar(id: number) {
    const pizza = await this.prisma.pizza.findUnique({
      where: { id },
      include: { _count: { select: { detalles: true } } },
    });
    if (!pizza) throw new NotFoundException('Producto no encontrado');
    if (pizza._count.detalles > 0)
      throw new ConflictException(
        'No se puede borrar: tiene pedidos asociados. Márcalo como Agotado.',
      );
    await this.prisma.pizza.delete({ where: { id } });
    return { ok: true };
  }
}
