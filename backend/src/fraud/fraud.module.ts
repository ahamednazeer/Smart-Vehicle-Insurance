import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Claim } from '../claims/claim.entity';
import { FraudAssessment } from './fraud-assessment.entity';
import { FraudService } from './fraud.service';

@Module({
  imports: [TypeOrmModule.forFeature([Claim, FraudAssessment])],
  providers: [FraudService],
  exports: [FraudService],
})
export class FraudModule {}
