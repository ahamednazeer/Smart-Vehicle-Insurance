import { IsDateString, IsInt, IsNotEmpty, IsPositive, IsString } from 'class-validator';

export class CreateClaimDto {
  @IsInt()
  @IsPositive()
  vehicleId: number;

  @IsInt()
  @IsPositive()
  policyId: number;

  @IsDateString()
  accidentAt: string;

  @IsNotEmpty()
  @IsString()
  accidentLocation: string;

  @IsNotEmpty()
  @IsString()
  description: string;
}
