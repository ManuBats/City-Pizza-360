import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class InsumoRecetaDto {
  @IsInt()
  @IsPositive()
  insumoId!: number;

  @IsNumber()
  @IsPositive()
  cantidad!: number;
}

class ProductoConRecetaDto {
  @ValidateIf((_, valor) => valor !== undefined)
  @IsArray()
  @IsObject({ each: true })
  @ArrayUnique((fila: InsumoRecetaDto | null) => fila?.insumoId, {
    message: 'Cada insumo puede aparecer una sola vez en la receta',
  })
  @ValidateNested({ each: true })
  @Type(() => InsumoRecetaDto)
  receta?: InsumoRecetaDto[];
}

export class CreateProductoDto extends ProductoConRecetaDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  tipo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  categoria?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precioPersonal!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precioMediana!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precioFamiliar!: number;
}

export class UpdateProductoDto extends ProductoConRecetaDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  tipo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  categoria?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precioPersonal?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precioMediana?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precioFamiliar?: number;

  @IsOptional()
  @IsBoolean()
  disponible?: boolean;

  @IsOptional()
  @IsBoolean()
  destacada?: boolean;
}
