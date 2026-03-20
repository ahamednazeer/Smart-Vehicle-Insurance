import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  ValidateIf,
} from 'class-validator';

export class CreateClaimDto {
  @ValidateIf((dto: CreateClaimDto) => !dto.registrationNumber)
  @IsInt()
  @IsPositive()
  vehicleId?: number;

  @ValidateIf((dto: CreateClaimDto) => !dto.registrationNumber)
  @IsInt()
  @IsPositive()
  policyId?: number;

  @ValidateIf((dto: CreateClaimDto) => !dto.vehicleId || !dto.policyId)
  @IsNotEmpty()
  @IsString()
  registrationNumber?: string;

  @IsDateString()
  accidentAt: string;

  @IsNotEmpty()
  @IsString()
  accidentLocation: string;

  @IsNotEmpty()
  @IsString()
  description: string;
}
