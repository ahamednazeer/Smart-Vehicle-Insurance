import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AIJob, AIJobStatus } from './ai-job.entity';
import { AIOrchestratorService } from './ai-orchestrator.service';

@Injectable()
export class AIQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AIQueueService.name);
  private timer?: NodeJS.Timeout;
  private isProcessing = false;

  constructor(
    @InjectRepository(AIJob)
    private readonly aiJobsRepository: Repository<AIJob>,
    private readonly aiOrchestratorService: AIOrchestratorService,
  ) {}

  onModuleInit() {
    const pollMs = Number(process.env.AI_QUEUE_POLL_MS ?? 4000);
    this.timer = setInterval(() => {
      void this.processNextJob();
    }, pollMs);
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async enqueueClaimAnalysis(claimId: number): Promise<AIJob> {
    let job = await this.aiJobsRepository.findOne({ where: { claimId } });

    if (job && [AIJobStatus.QUEUED, AIJobStatus.PROCESSING].includes(job.status)) {
      return job;
    }

    if (!job) {
      job = this.aiJobsRepository.create({
        claimId,
        status: AIJobStatus.QUEUED,
        attempts: 0,
        maxAttempts: 3,
        runAt: new Date(),
        lockedAt: null,
        finishedAt: null,
        lastError: null,
      });
    } else {
      job.status = AIJobStatus.QUEUED;
      job.attempts = 0;
      job.runAt = new Date();
      job.finishedAt = null;
      job.lockedAt = null;
      job.lastError = null;
    }

    return this.aiJobsRepository.save(job);
  }

  async getJobForClaim(claimId: number): Promise<AIJob | null> {
    return this.aiJobsRepository.findOne({ where: { claimId } });
  }

  private async processNextJob(): Promise<void> {
    if (this.isProcessing) {
      return;
    }

    this.isProcessing = true;

    try {
      const nowIso = new Date().toISOString();
      const job = await this.aiJobsRepository
        .createQueryBuilder('job')
        .where('job.status = :status', { status: AIJobStatus.QUEUED })
        .andWhere('job.runAt <= :nowIso', { nowIso })
        .orderBy('job.createdAt', 'ASC')
        .getOne();

      if (!job) {
        return;
      }

      job.status = AIJobStatus.PROCESSING;
      job.attempts += 1;
      job.lockedAt = new Date();
      await this.aiJobsRepository.save(job);

      try {
        await this.aiOrchestratorService.analyzeClaim(job.claimId);

        job.status = AIJobStatus.COMPLETED;
        job.finishedAt = new Date();
        job.lastError = null;
        await this.aiJobsRepository.save(job);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unknown AI processing error';

        if (!this.isRetryableError(message) || job.attempts >= job.maxAttempts) {
          job.status = AIJobStatus.FAILED;
          job.lastError = message;
          job.finishedAt = new Date();
          await this.aiJobsRepository.save(job);
          await this.aiOrchestratorService.markClaimAnalysisFailed(job.claimId, message);
        } else {
          job.status = AIJobStatus.QUEUED;
          job.lastError = message;
          job.runAt = new Date(Date.now() + this.getRetryDelay(job.attempts));
          await this.aiJobsRepository.save(job);
        }
      }
    } catch (error) {
      this.logger.error('AI queue polling error', error as Error);
    } finally {
      this.isProcessing = false;
    }
  }

  private getRetryDelay(attempt: number): number {
    const baseDelayMs = Number(process.env.AI_QUEUE_RETRY_MS ?? 15000);
    return Math.min(120000, baseDelayMs * attempt);
  }

  private isRetryableError(message: string): boolean {
    const normalized = message.toLowerCase();

    if (normalized.includes('groq api failed (400)')) {
      return false;
    }

    return ![
      'invalid image data',
      'no groq-compatible image could be prepared',
      'upload evidence files before ai analysis',
      'claim is not in analyzable state',
      'claim not found',
    ].some((marker) => normalized.includes(marker));
  }
}
