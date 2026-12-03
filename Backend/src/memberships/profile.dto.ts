import { BadRequestException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PlateDto } from '../vehicles/plate.dto';

export function cleanText(value: unknown) {
  if (typeof value !== 'string') return value;
  const parts: string[] = [];
  let start = 0;
  let open = value.indexOf('<', start);
  while (open !== -1) {
    const close = value.indexOf('>', open + 1);
    if (close === -1) break;
    parts.push(value.slice(start, open));
    start = close + 1;
    open = value.indexOf('<', start);
  }
  parts.push(value.slice(start));
  return [...parts.join('')]
    .filter((char) => char.charCodeAt(0) > 31 && char.charCodeAt(0) !== 127)
    .join('')
    .trim();
}

export function assertIdentity(value: {
  dni?: string | null;
  passport?: string | null;
}) {
  if (value.dni && value.passport)
    throw new BadRequestException('Elige DNI o pasaporte, no ambos.');
}

export class ProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z0-9]{5,20}$/)
  passport?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsString() @Matches(/^\d{8}$/) dni?:
    | string
    | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @Matches(/^\d{11}$/) ruc?:
    | string
    | null;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => cleanText(value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  businessName?: string | null;
}

export class ReceiptProfileDto extends PlateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\d{8}$/)
  receiptDni?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\d{11}$/)
  receiptRuc?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => cleanText(value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  receiptBusinessName?: string;
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  saveReceiptProfile?: boolean;
}
