import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins';

// Local test fixture only. Never deploy or bind to CRM.
export function makeTestAuth(db, secret, deliver) {
  if (typeof deliver !== 'function') throw new Error('Test delivery callback required');
  return betterAuth({
    database: db,
    secret,
    baseURL: 'http://localhost:8787',
    emailAndPassword: { enabled: false },
    plugins: [emailOTP({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 3,
      disableSignUp: true,
      async sendVerificationOTP({email, otp, type}) {
        if (email !== 'vip-test@example.invalid' || type !== 'sign-in') return;
        await deliver({email, otp, type});
      }
    })]
  });
}
