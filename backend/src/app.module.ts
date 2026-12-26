import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController, JwtStrategy } from './auth';
import { PlannerController } from './planner';
import { Db } from './db';

@Module({
  imports: [JwtModule.register({}), ThrottlerModule.forRoot([{ ttl: 60000, limit: 20 }])],
  controllers: [AuthController, PlannerController],
  providers: [Db, JwtStrategy],
})
export class AppModule {}
