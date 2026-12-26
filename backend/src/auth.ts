import { Body, ConflictException, Controller, Injectable, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PassportStrategy } from '@nestjs/passport';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { compare, hash } from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { Db } from './db';

class Credentials {
  @IsEmail() email: string;
  @IsString() @MinLength(8) @MaxLength(72) password: string;
}
class RefreshDto {
  @IsString() refreshToken: string;
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const HABITS = ['Erta turish (6:30)', '2 litr suv ichish', 'Sovuq dush', 'Sport zal', '10 bet kitob o‘qish', 'Byudjetni yuritish', 'Ingliz tili 15 min', 'Cho‘zilish', 'Meditatsiya', 'Zararli odatsiz'];

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: process.env.JWT_SECRET! });
  }
  validate(payload: { sub: string }) {
    return { id: payload.sub };
  }
}

@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private db: Db, private jwt: JwtService) {}

  private async tokens(sub: string) {
    const accessToken = this.jwt.sign({ sub }, { secret: process.env.JWT_SECRET, expiresIn: '15m' });
    const refreshToken = this.jwt.sign({ sub, jti: randomUUID() }, { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d' });
    await this.db.query('UPDATE users SET refresh_hash=$2 WHERE id=$1', [sub, sha(refreshToken)]);
    return { accessToken, refreshToken };
  }

  @Post('register')
  async register(@Body() { email, password }: Credentials) {
    email = email.toLowerCase();
    const [user] = await this.db.query(
      'INSERT INTO users (email, password) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id',
      [email, await hash(password, 12)],
    );
    if (!user) throw new ConflictException('Bu email band');
    for (const name of HABITS) await this.db.query('INSERT INTO habits (user_id, name) VALUES ($1, $2)', [user.id, name]);
    return this.tokens(user.id);
  }

  @Post('login')
  async login(@Body() { email, password }: Credentials) {
    const [user] = await this.db.query('SELECT id, password FROM users WHERE email=$1', [email.toLowerCase()]);
    if (!user || !(await compare(password, user.password))) throw new UnauthorizedException('Email yoki parol xato');
    return this.tokens(user.id);
  }

  @Post('refresh')
  async refresh(@Body() { refreshToken }: RefreshDto) {
    try {
      const { sub } = this.jwt.verify(refreshToken, { secret: process.env.JWT_REFRESH_SECRET });
      const [user] = await this.db.query('SELECT refresh_hash FROM users WHERE id=$1', [sub]);
      if (user?.refresh_hash !== sha(refreshToken)) throw new Error();
      return this.tokens(sub);
    } catch {
      throw new UnauthorizedException('Qaytadan kiring');
    }
  }
}
