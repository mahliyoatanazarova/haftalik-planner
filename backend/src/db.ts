import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool } from 'pg';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL,
  password text NOT NULL, refresh_hash text);
CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL, date text NOT NULL, done boolean NOT NULL DEFAULT false, created timestamptz DEFAULT clock_timestamp());
CREATE INDEX IF NOT EXISTS tasks_user_date ON tasks (user_id, date);
CREATE TABLE IF NOT EXISTS habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name text NOT NULL, done_dates text[] NOT NULL DEFAULT '{}', created timestamptz DEFAULT clock_timestamp());
`;

@Injectable()
export class Db implements OnModuleInit, OnModuleDestroy {
  private pool = new Pool({ connectionString: process.env.DATABASE_URL });

  // Jadvallar server ishga tushganda avtomatik yaratiladi.
  async onModuleInit() {
    await this.pool.query(SCHEMA);
  }
  async onModuleDestroy() {
    await this.pool.end();
  }
  // Qiymatlar doim $1, $2 orqali beriladi (SQL injection'dan himoya).
  async query<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pool.query(sql, params)).rows as T[];
  }
}
