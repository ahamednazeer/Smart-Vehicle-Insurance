import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthHardening1761858600000 implements MigrationInterface {
  name = 'AddAuthHardening1761858600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'failed_login_attempts',
      'ALTER TABLE "users" ADD COLUMN "failed_login_attempts" integer NOT NULL DEFAULT (0)',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'lockout_until',
      'ALTER TABLE "users" ADD COLUMN "lockout_until" datetime',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'last_login_at',
      'ALTER TABLE "users" ADD COLUMN "last_login_at" datetime',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'password_changed_at',
      'ALTER TABLE "users" ADD COLUMN "password_changed_at" datetime',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "refresh_tokens" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "user_id" integer NOT NULL,
        "token_hash" varchar NOT NULL,
        "expires_at" datetime NOT NULL,
        "revoked_at" datetime,
        "revoked_reason" text,
        "replaced_by_token_id" integer,
        "created_by_ip" varchar,
        "user_agent" text,
        "last_used_at" datetime,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_refresh_tokens_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "FK_refresh_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_refresh_tokens_replaced_by" FOREIGN KEY ("replaced_by_token_id") REFERENCES "refresh_tokens" ("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_refresh_tokens_user_id"
      ON "refresh_tokens" ("user_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "refresh_tokens"');
    await this.dropColumnIfExists(queryRunner, 'users', 'password_changed_at');
    await this.dropColumnIfExists(queryRunner, 'users', 'last_login_at');
    await this.dropColumnIfExists(queryRunner, 'users', 'lockout_until');
    await this.dropColumnIfExists(queryRunner, 'users', 'failed_login_attempts');
  }

  private async addColumnIfMissing(
    queryRunner: QueryRunner,
    table: string,
    column: string,
    alterSql: string,
  ): Promise<void> {
    const result = (await queryRunner.query(
      `PRAGMA table_info(\"${table}\")`,
    )) as Array<{ name: string }>;

    const hasColumn = result.some((row) => row.name === column);
    if (!hasColumn) {
      await queryRunner.query(alterSql);
    }
  }

  private async dropColumnIfExists(
    queryRunner: QueryRunner,
    table: string,
    column: string,
  ): Promise<void> {
    const result = (await queryRunner.query(
      `PRAGMA table_info(\"${table}\")`,
    )) as Array<{ name: string }>;

    const hasColumn = result.some((row) => row.name === column);
    if (hasColumn) {
      await queryRunner.query(`ALTER TABLE \"${table}\" DROP COLUMN \"${column}\"`);
    }
  }
}
