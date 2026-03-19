import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  Max,
  Min,
} from 'class-validator';
import { PolicyAddOn, PolicyRegistrationZone } from '../policy.entity';

export class PolicyQuoteDto {
  @IsInt()
  @IsPositive()
  vehicleId: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(50000)
  @Max(10000000)
  idv?: number;

  @IsOptional()
  @IsEnum(PolicyRegistrationZone)
  registrationZone?: PolicyRegistrationZone;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(50)
  noClaimBonusPercent?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsEnum(PolicyAddOn, { each: true })
  addOns?: PolicyAddOn[];

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000)
  deductible?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  policyTenureYears?: number;

  @IsOptional()
  @IsInt()
  @Min(18)
  @Max(80)
  driverAge?: number;
}
