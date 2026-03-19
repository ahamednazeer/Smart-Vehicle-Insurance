import { IsObject, IsOptional, IsString } from 'class-validator';

export class UpdatePolicyRatingConfigDto {
  @IsOptional()
  @IsString()
  market?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}
