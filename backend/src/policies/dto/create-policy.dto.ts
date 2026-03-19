import { IsDateString, IsOptional } from 'class-validator';
import { PolicyQuoteDto } from './policy-quote.dto';

export class CreatePolicyDto extends PolicyQuoteDto {
  @IsOptional()
  @IsDateString()
  startDate?: string;
}
