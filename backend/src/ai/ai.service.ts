import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import sharp from 'sharp';
import { DamageSeverity } from './ai-report.entity';

export interface ClaimFileInput {
  storagePath: string;
  mimeType: string;
  originalName: string;
  sizeBytes: number;
}

export interface AnalyzeClaimInput {
  claimId: number;
  description: string;
  accidentLocation: string;
  files: ClaimFileInput[];
}

export interface AnalyzeClaimResult {
  damageType: string;
  severity: DamageSeverity;
  estimatedRepairCost: number;
  confidenceScore: number;
  modelUsed: string;
  rawResultJson: string;
}

interface GroqResponsePayload {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

@Injectable()
export class AIService {
  private readonly logger = new Logger(AIService.name);

  async analyzeDamage(input: AnalyzeClaimInput): Promise<AnalyzeClaimResult> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error('GROQ_API_KEY is missing. Groq analysis cannot run.');
    }

    const model = process.env.GROQ_MODEL;
    if (!model) {
      throw new Error('GROQ_MODEL is missing. Set a Groq vision-capable model.');
    }

    try {
      const endpoint =
        process.env.GROQ_API_URL || 'https://api.groq.com/openai/v1/chat/completions';
      const maxImages = Math.max(1, Number(process.env.GROQ_MAX_IMAGES ?? 6));
      const maxImageBytes = Math.max(
        512_000,
        Number(process.env.GROQ_MAX_IMAGE_BYTES ?? 10_000_000),
      );

      const content: Array<Record<string, unknown>> = [
        {
          type: 'text',
          text: [
            'Analyze vehicle accident evidence and return ONLY strict JSON.',
            'Required keys:',
            'damageType: short part-level damage summary (string)',
            'severity: MINOR | MODERATE | SEVERE',
            'estimatedRepairCost: integer number (INR)',
            'confidenceScore: decimal between 0 and 1',
            'Do not include markdown. Do not include extra keys.',
            `Claim ID: ${input.claimId}`,
            `Location: ${input.accidentLocation}`,
            `Description: ${input.description}`,
          ].join('\n'),
        },
      ];

      const imageFiles = input.files
        .filter((file) => file.mimeType.startsWith('image/'))
        .slice(0, maxImages);

      let attachedImageCount = 0;

      for (const file of imageFiles) {
        if (file.sizeBytes > maxImageBytes) {
          this.logger.warn(
            `Skipping image ${file.originalName}: ${file.sizeBytes} bytes exceeds ${maxImageBytes}`,
          );
          continue;
        }

        const imageUrl = await this.buildGroqImageDataUrl(file, maxImageBytes);
        if (!imageUrl) {
          continue;
        }

        content.push({
          type: 'image_url',
          image_url: {
            url: imageUrl,
          },
        });
        attachedImageCount += 1;
      }

      if (attachedImageCount === 0) {
        throw new Error(
          'No Groq-compatible image could be prepared for analysis. Upload JPG/PNG photos or re-upload unsupported/corrupt images and retry.',
        );
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [
            {
              role: 'system',
              content:
                'You are an expert motor-insurance damage assessor. Return valid JSON only.',
            },
            {
              role: 'user',
              content,
            },
          ],
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Groq API failed (${response.status}): ${body}`);
      }

      const payload = (await response.json()) as GroqResponsePayload;
      const contentText = payload.choices?.[0]?.message?.content?.trim();
      if (!contentText) {
        throw new Error('Groq returned empty response content');
      }

      const parsed = this.extractJson(contentText);
      const damageType = this.requiredString(parsed.damageType, 'damageType');
      const severity = this.requiredSeverity(parsed.severity, 'severity');
      const estimatedRepairCost = this.requiredPositiveNumber(
        parsed.estimatedRepairCost,
        'estimatedRepairCost',
      );

      return {
        damageType,
        severity,
        estimatedRepairCost,
        confidenceScore: Math.max(
          0,
          Math.min(1, this.safeNumber(parsed.confidenceScore, 0.5)),
        ),
        modelUsed: model,
        rawResultJson: JSON.stringify(parsed),
      };
    } catch (error) {
      this.logger.error('Error during Groq analysis', error as Error);
      throw error;
    }
  }

  private extractJson(content: string): Record<string, unknown> {
    try {
      return JSON.parse(content) as Record<string, unknown>;
    } catch {
      const start = content.indexOf('{');
      const end = content.lastIndexOf('}');
      if (start >= 0 && end > start) {
        return JSON.parse(content.slice(start, end + 1)) as Record<string, unknown>;
      }
      throw new Error('No valid JSON found in model output');
    }
  }

  private requiredString(value: unknown, fieldName: string): string {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
    throw new Error(`Groq response missing valid "${fieldName}"`);
  }

  private safeNumber(value: unknown, fallback: number): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string') {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return fallback;
  }

  private requiredPositiveNumber(value: unknown, fieldName: string): number {
    const parsed = this.safeNumber(value, Number.NaN);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.round(parsed);
    }
    throw new Error(`Groq response missing valid positive "${fieldName}"`);
  }

  private requiredSeverity(value: unknown, fieldName: string): DamageSeverity {
    if (value === DamageSeverity.MINOR) return DamageSeverity.MINOR;
    if (value === DamageSeverity.MODERATE) return DamageSeverity.MODERATE;
    if (value === DamageSeverity.SEVERE) return DamageSeverity.SEVERE;
    throw new Error(`Groq response missing valid "${fieldName}"`);
  }

  private async buildGroqImageDataUrl(
    file: ClaimFileInput,
    maxImageBytes: number,
  ): Promise<string | null> {
    try {
      const buffer = await fs.readFile(file.storagePath);
      const maxDimension = Math.max(
        512,
        Number(process.env.GROQ_IMAGE_MAX_DIMENSION ?? 2048),
      );
      const jpegQuality = Math.min(
        95,
        Math.max(40, Number(process.env.GROQ_IMAGE_JPEG_QUALITY ?? 82)),
      );

      const normalized = await sharp(buffer, { animated: false })
        .rotate()
        .resize({
          width: maxDimension,
          height: maxDimension,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .flatten({ background: '#ffffff' })
        .jpeg({
          quality: jpegQuality,
          mozjpeg: true,
        })
        .toBuffer();

      if (normalized.length > maxImageBytes) {
        this.logger.warn(
          `Skipping image ${file.originalName}: normalized JPEG ${normalized.length} bytes exceeds ${maxImageBytes}`,
        );
        return null;
      }

      return `data:image/jpeg;base64,${normalized.toString('base64')}`;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown image normalization error';
      this.logger.warn(
        `Skipping image ${file.originalName}: unable to normalize for Groq (${message})`,
      );
      return null;
    }
  }
}
