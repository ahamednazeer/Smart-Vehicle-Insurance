import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Claim } from '../claims/claim.entity';
import { AIReport } from './ai-report.entity';
import { AIJob } from './ai-job.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { FraudModule } from '../fraud/fraud.module';
import { AIService } from './ai.service';
import { AIOrchestratorService } from './ai-orchestrator.service';
import { AIQueueService } from './ai-queue.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Claim, AIReport, AIJob]),
    NotificationsModule,
    FraudModule,
  ],
  providers: [AIService, AIOrchestratorService, AIQueueService],
  exports: [AIService, AIOrchestratorService, AIQueueService],
})
export class AIModule {}
