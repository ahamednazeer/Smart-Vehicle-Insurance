import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum StaffClaimDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class ClaimDecisionDto {
  @IsEnum(StaffClaimDecision)
  decision: StaffClaimDecision;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
