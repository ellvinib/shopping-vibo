import { AuthService } from '../../src/services/authService';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'change-me-in-production';

// Create a proper mock for knex chainable API (following existing pattern)
function createMockDb(returnData: any = []) {
  const chain: any = {};
  const methods = [
    'where',
    'first',
    'insert',
    'returning',
  ];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  chain.then = (resolve: any) => resolve(returnData);

  const mockDb = jest.fn().mockReturnValue(chain) as any;
  return { mockDb, chain };
}

describe('AuthService', () => {
  describe('register', () => {
    it('should create a new user and return user without password hash', async () => {
      const newUser = { id: 'u1', email: 'test@example.com', plan: 'free', created_at: '2024-01-01' };

      // We need two db calls: first where().first() to check existing, then insert().returning()
      const chain: any = {};
      const methods = ['where', 'first', 'insert', 'returning'];
      methods.forEach((m) => {
        chain[m] = jest.fn().mockReturnValue(chain);
      });

      // First call (check existing): where().first() resolves to undefined (no existing user)
      let callCount = 0;
      const mockDb = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          // First call: check existing user
          const existingChain: any = {};
          existingChain.where = jest.fn().mockReturnValue(existingChain);
          existingChain.first = jest.fn().mockReturnValue({
            then: (resolve: any) => resolve(undefined),
          });
          return existingChain;
        }
        // Second call: insert new user
        const insertChain: any = {};
        insertChain.insert = jest.fn().mockReturnValue(insertChain);
        insertChain.returning = jest.fn().mockReturnValue({
          then: (resolve: any) => resolve([newUser]),
        });
        return insertChain;
      }) as any;

      const service = new AuthService(mockDb);
      const result = await service.register('test@example.com', 'password123');

      expect(result).toEqual(newUser);
      expect(result).not.toHaveProperty('password_hash');
      expect(mockDb).toHaveBeenCalledWith('users');
    });

    it('should throw error if email already registered', async () => {
      const existingUser = { id: 'u1', email: 'test@example.com', password_hash: 'hash' };
      const chain: any = {};
      chain.where = jest.fn().mockReturnValue(chain);
      chain.first = jest.fn().mockReturnValue({
        then: (resolve: any) => resolve(existingUser),
      });
      const mockDb = jest.fn().mockReturnValue(chain) as any;

      const service = new AuthService(mockDb);

      await expect(service.register('test@example.com', 'password123'))
        .rejects.toThrow('Email already registered');
    });

    it('should hash the password before storing', async () => {
      const newUser = { id: 'u1', email: 'test@example.com', plan: 'free', created_at: '2024-01-01' };
      let capturedInsert: any = null;

      let callCount = 0;
      const mockDb = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          const existingChain: any = {};
          existingChain.where = jest.fn().mockReturnValue(existingChain);
          existingChain.first = jest.fn().mockReturnValue({
            then: (resolve: any) => resolve(undefined),
          });
          return existingChain;
        }
        const insertChain: any = {};
        insertChain.insert = jest.fn().mockImplementation((data: any) => {
          capturedInsert = data;
          return insertChain;
        });
        insertChain.returning = jest.fn().mockReturnValue({
          then: (resolve: any) => resolve([newUser]),
        });
        return insertChain;
      }) as any;

      const service = new AuthService(mockDb);
      await service.register('test@example.com', 'password123');

      expect(capturedInsert).toBeDefined();
      expect(capturedInsert.email).toBe('test@example.com');
      expect(capturedInsert.password_hash).toBeDefined();
      expect(capturedInsert.password_hash).not.toBe('password123');
      // Verify it's a valid bcrypt hash
      const isValid = await bcrypt.compare('password123', capturedInsert.password_hash);
      expect(isValid).toBe(true);
    });
  });

  describe('login', () => {
    it('should return access token, refresh token, and user on valid credentials', async () => {
      const passwordHash = await bcrypt.hash('password123', 10);
      const dbUser = { id: 'u1', email: 'test@example.com', password_hash: passwordHash, plan: 'free' };

      const chain: any = {};
      chain.where = jest.fn().mockReturnValue(chain);
      chain.first = jest.fn().mockReturnValue({
        then: (resolve: any) => resolve(dbUser),
      });
      const mockDb = jest.fn().mockReturnValue(chain) as any;

      const service = new AuthService(mockDb);
      const result = await service.login('test@example.com', 'password123');

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user).toEqual({ id: 'u1', email: 'test@example.com', plan: 'free' });

      // Verify tokens are valid JWTs
      const accessDecoded = jwt.verify(result.accessToken, JWT_SECRET) as any;
      expect(accessDecoded.userId).toBe('u1');
      expect(accessDecoded.email).toBe('test@example.com');

      const refreshDecoded = jwt.verify(result.refreshToken, JWT_SECRET) as any;
      expect(refreshDecoded.userId).toBe('u1');
    });

    it('should throw error when user not found', async () => {
      const chain: any = {};
      chain.where = jest.fn().mockReturnValue(chain);
      chain.first = jest.fn().mockReturnValue({
        then: (resolve: any) => resolve(undefined),
      });
      const mockDb = jest.fn().mockReturnValue(chain) as any;

      const service = new AuthService(mockDb);

      await expect(service.login('nonexistent@example.com', 'password'))
        .rejects.toThrow('Invalid credentials');
    });

    it('should throw error when password is wrong', async () => {
      const passwordHash = await bcrypt.hash('correctpassword', 10);
      const dbUser = { id: 'u1', email: 'test@example.com', password_hash: passwordHash, plan: 'free' };

      const chain: any = {};
      chain.where = jest.fn().mockReturnValue(chain);
      chain.first = jest.fn().mockReturnValue({
        then: (resolve: any) => resolve(dbUser),
      });
      const mockDb = jest.fn().mockReturnValue(chain) as any;

      const service = new AuthService(mockDb);

      await expect(service.login('test@example.com', 'wrongpassword'))
        .rejects.toThrow('Invalid credentials');
    });
  });

  describe('verifyToken', () => {
    it('should return decoded payload for valid token', () => {
      const { mockDb } = createMockDb();
      const service = new AuthService(mockDb);

      const token = jwt.sign({ userId: 'u1', email: 'test@example.com' }, JWT_SECRET, { expiresIn: '15m' });
      const decoded = service.verifyToken(token) as any;

      expect(decoded.userId).toBe('u1');
      expect(decoded.email).toBe('test@example.com');
    });

    it('should throw error for invalid token', () => {
      const { mockDb } = createMockDb();
      const service = new AuthService(mockDb);

      expect(() => service.verifyToken('invalid-token')).toThrow();
    });

    it('should throw error for expired token', () => {
      const { mockDb } = createMockDb();
      const service = new AuthService(mockDb);

      const token = jwt.sign({ userId: 'u1' }, JWT_SECRET, { expiresIn: '0s' });

      // Small delay to ensure token is expired
      expect(() => service.verifyToken(token)).toThrow();
    });
  });
});
