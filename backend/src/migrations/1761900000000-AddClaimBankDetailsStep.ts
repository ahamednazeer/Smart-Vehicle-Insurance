import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddClaimBankDetailsStep1761900000000 implements MigrationInterface {
  name = 'AddClaimBankDetailsStep1761900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'bank_account_holder',
      'ALTER TABLE "claims" ADD COLUMN "bank_account_holder" varchar',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'bank_name',
      'ALTER TABLE "claims" ADD COLUMN "bank_name" varchar',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'bank_ifsc_code',
      'ALTER TABLE "claims" ADD COLUMN "bank_ifsc_code" varchar',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'bank_account_number',
      'ALTER TABLE "claims" ADD COLUMN "bank_account_number" varchar',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'bank_account_number_masked',
      'ALTER TABLE "claims" ADD COLUMN "bank_account_number_masked" varchar',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'bank_details_submitted_at',
      'ALTER TABLE "claims" ADD COLUMN "bank_details_submitted_at" datetime',
    );

    await queryRunner.query(
      `UPDATE "claims"
       SET "status" = 'BANK_DETAILS_PENDING'
       WHERE "status" = 'APPROVED'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "claims"
       SET "status" = 'APPROVED'
       WHERE "status" IN ('BANK_DETAILS_PENDING', 'BANK_DETAILS_SUBMITTED')`,
    );
  }

  private async addColumnIfMissing(
    queryRunner: QueryRunner,
    table: string,
    column: string,
    alterSql: string,
  ): Promise<void> {
    const result = (await queryRunner.query(
      `PRAGMA table_info("${table}")`,
    )) as Array<{ name: string }>;

    const hasColumn = result.some((row) => row.name === column);
    if (!hasColumn) {
      await queryRunner.query(alterSql);
    }
  }
}
