import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { EmailService, PasswordResetEmailPayload } from '../../lib/email.js';
import { AuthService, FORGOT_PASSWORD_GENERIC_MESSAGE } from './auth.service.js';
import { InMemoryAuthRepository } from './in-memory-auth.repository.js';

describe('CivicSignal Citizen Authentication API', () => {
  let repo: InMemoryAuthRepository;
  let sentEmails: PasswordResetEmailPayload[];
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repo = new InMemoryAuthRepository();
    sentEmails = [];
    const mockEmailService: EmailService = {
      async sendPasswordResetEmail(payload) {
        sentEmails.push(payload);
      },
    };
    const authService = new AuthService(repo, mockEmailService);
    app = createApp({ authService });
  });

  async function getCsrfAgent() {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;
    return { agent, csrfToken };
  }

  const validRegistration = {
    fullName: 'Asha Citizen',
    email: 'asha.demo@example.com',
    mobileNumber: '+91 98765 43210',
    password: 'StrongPassword!1',
    confirmPassword: 'StrongPassword!1',
    acceptPrivacyPolicy: true,
  };

  it('rejects state-changing requests without a valid CSRF token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(validRegistration)
      .expect(403);

    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('registers a citizen, hashes password, sets HttpOnly cookie, and returns safe user DTO', async () => {
    const { agent, csrfToken } = await getCsrfAgent();

    const res = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send(validRegistration)
      .expect(201);

    expect(res.body.data.user.email).toBe('asha.demo@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.password).toBeUndefined();

    // Verify stored password is a bcrypt hash, never plaintext
    const storedUser = repo.users[0];
    expect(storedUser.passwordHash).not.toBe(validRegistration.password);
    expect(storedUser.passwordHash.startsWith('$2')).toBe(true);

    // Verify HttpOnly session cookie is set
    const cookies = res.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies.find((c) => c.startsWith('cs_session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');

    // Verify /me succeeds with the session cookie
    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    expect(meRes.body.data.user.displayName).toBe('Asha Citizen');
    expect(meRes.body.data.user.passwordHash).toBeUndefined();
  });

  it('validates registration fields (weak password, mismatch, missing privacy consent)', async () => {
    const { agent, csrfToken } = await getCsrfAgent();

    const res = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName: 'A',
        email: 'not-an-email',
        mobileNumber: '123',
        password: 'weak',
        confirmPassword: 'different',
        acceptPrivacyPolicy: false,
      })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects duplicate email registration', async () => {
    const { agent, csrfToken } = await getCsrfAgent();

    await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send(validRegistration)
      .expect(201);

    const dupRes = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send(validRegistration)
      .expect(409);

    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_IN_USE');
  });

  it('supports login, wrong credentials rejection, rememberMe, and logout revocation', async () => {
    const { agent, csrfToken } = await getCsrfAgent();

    await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send(validRegistration)
      .expect(201);

    await agent
      .post('/api/v1/auth/logout')
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    // /me fails after logout
    await agent.get('/api/v1/auth/me').expect(401);

    // Wrong password returns generic invalid credentials message
    const badLogin = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: validRegistration.email, password: 'WrongPassword!1' })
      .expect(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    // Correct login with rememberMe sets persistent Expires attribute
    const goodLogin = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({
        email: validRegistration.email,
        password: validRegistration.password,
        rememberMe: true,
      })
      .expect(200);

    const cookies = goodLogin.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies.find((c) => c.startsWith('cs_session='));
    expect(sessionCookie).toContain('Expires=');

    await agent.get('/api/v1/auth/me').expect(200);
  });

  it('handles expired sessions gracefully', async () => {
    const { agent, csrfToken } = await getCsrfAgent();

    await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send(validRegistration)
      .expect(201);

    // Force session expiration
    repo.sessions[0].expiresAt = new Date(Date.now() - 1000);

    const meRes = await agent.get('/api/v1/auth/me').expect(401);
    expect(meRes.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('returns identical generic password-reset message for known and unknown emails and resets password cleanly', async () => {
    const { agent, csrfToken } = await getCsrfAgent();

    await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send(validRegistration)
      .expect(201);

    // Unknown email
    const unknownRes = await agent
      .post('/api/v1/auth/forgot-password')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'nobody@example.com' })
      .expect(200);

    // Known email
    const knownRes = await agent
      .post('/api/v1/auth/forgot-password')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: validRegistration.email })
      .expect(200);

    expect(unknownRes.body.data.message).toBe(FORGOT_PASSWORD_GENERIC_MESSAGE);
    expect(knownRes.body.data.message).toBe(FORGOT_PASSWORD_GENERIC_MESSAGE);
    expect(sentEmails).toHaveLength(1);

    const resetUrl = new URL(sentEmails[0].resetUrl);
    const token = resetUrl.searchParams.get('token') as string;
    expect(token.length).toBeGreaterThan(20);

    // Reset password succeeds and revokes old session
    await agent
      .post('/api/v1/auth/reset-password')
      .set('X-CSRF-Token', csrfToken)
      .send({
        token,
        password: 'NewStrongPassword!2',
        confirmPassword: 'NewStrongPassword!2',
      })
      .expect(200);

    // Old session should be invalidated
    await agent.get('/api/v1/auth/me').expect(401);

    // Reusing token fails
    await agent
      .post('/api/v1/auth/reset-password')
      .set('X-CSRF-Token', csrfToken)
      .send({
        token,
        password: 'AnotherPassword!3',
        confirmPassword: 'AnotherPassword!3',
      })
      .expect(400);

    // Login with old password fails, new password succeeds
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: validRegistration.email, password: validRegistration.password })
      .expect(401);

    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: validRegistration.email, password: 'NewStrongPassword!2' })
      .expect(200);
  });
});
