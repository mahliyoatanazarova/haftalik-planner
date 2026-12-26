import { Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsBoolean, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { Db } from './db';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
class TaskDto {
  @IsString() @IsNotEmpty() @MaxLength(120) title: string;
  @Matches(DAY) date: string;
}
class DoneDto {
  @IsBoolean() done: boolean;
}
class CheckDto extends DoneDto {
  @Matches(DAY) date: string;
}
class HabitDto {
  @IsString() @IsNotEmpty() @MaxLength(60) name: string;
}
type Authed = { user: { id: string } };

// Har bir so'rov userId bo'yicha cheklanadi: birovning ma'lumoti ko'rinmaydi.
@Controller()
@UseGuards(AuthGuard('jwt'))
export class PlannerController {
  constructor(private db: Db) {}

  private async one(sql: string, params: unknown[]) {
    const [row] = await this.db.query(sql, params);
    if (!row) throw new NotFoundException();
    return row;
  }

  @Get('week')
  async week(@Req() { user }: Authed, @Query() q: Record<string, string>) {
    const from = DAY.test(q.from) ? q.from : '0000-00-00';
    const to = DAY.test(q.to) ? q.to : '9999-99-99';
    const [tasks, habits] = await Promise.all([
      this.db.query('SELECT id, title, date, done FROM tasks WHERE user_id=$1 AND date BETWEEN $2 AND $3 ORDER BY created', [user.id, from, to]),
      this.db.query('SELECT id, name, done_dates AS "doneDates" FROM habits WHERE user_id=$1 ORDER BY created', [user.id]),
    ]);
    return { tasks, habits };
  }

  @Post('tasks')
  addTask(@Req() { user }: Authed, @Body() { title, date }: TaskDto) {
    return this.one('INSERT INTO tasks (user_id, title, date) VALUES ($1, $2, $3) RETURNING id, title, date, done', [user.id, title, date]);
  }

  @Patch('tasks/:id')
  toggleTask(@Req() { user }: Authed, @Param('id', ParseUUIDPipe) id: string, @Body() { done }: DoneDto) {
    return this.one('UPDATE tasks SET done=$3 WHERE id=$1 AND user_id=$2 RETURNING id', [id, user.id, done]);
  }

  @Delete('tasks/:id')
  removeTask(@Req() { user }: Authed, @Param('id', ParseUUIDPipe) id: string) {
    return this.one('DELETE FROM tasks WHERE id=$1 AND user_id=$2 RETURNING id', [id, user.id]);
  }

  @Post('habits')
  addHabit(@Req() { user }: Authed, @Body() { name }: HabitDto) {
    return this.one('INSERT INTO habits (user_id, name) VALUES ($1, $2) RETURNING id, name', [user.id, name]);
  }

  @Patch('habits/:id')
  check(@Req() { user }: Authed, @Param('id', ParseUUIDPipe) id: string, @Body() { date, done }: CheckDto) {
    return this.one(
      `UPDATE habits SET done_dates = CASE WHEN $4 THEN array_append(array_remove(done_dates, $3), $3)
       ELSE array_remove(done_dates, $3) END WHERE id=$1 AND user_id=$2 RETURNING id`,
      [id, user.id, date, done],
    );
  }

  @Delete('habits/:id')
  removeHabit(@Req() { user }: Authed, @Param('id', ParseUUIDPipe) id: string) {
    return this.one('DELETE FROM habits WHERE id=$1 AND user_id=$2 RETURNING id', [id, user.id]);
  }
}
