import { Knex } from 'knex';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

export class AuthService {
  constructor(private db: Knex) {}

  async register(email: string, password: string) {
    const existing = await this.db('users').where({ email }).first();
    if (existing) throw new Error('Email already registered');

    const password_hash = await bcrypt.hash(password, 10);
    const [user] = await this.db('users')
      .insert({ email, password_hash })
      .returning(['id', 'email', 'plan', 'created_at']);
    return user;
  }

  async login(email: string, password: string) {
    const user = await this.db('users').where({ email }).first();
    if (!user) throw new Error('Invalid credentials');

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw new Error('Invalid credentials');

    const accessToken = jwt.sign(
      { userId: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRY }
    );
    const refreshToken = jwt.sign(
      { userId: user.id },
      JWT_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRY }
    );

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, plan: user.plan },
    };
  }

  verifyToken(token: string) {
    return jwt.verify(token, JWT_SECRET);
  }
}
