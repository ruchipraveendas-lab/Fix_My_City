import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult } from 'express-validator';
import {
  createUser,
  findUserByEmail,
  findUserById,
  hasAnyAdminUser,
  toSafeUser,
} from '../store/repository.ts';
import {
  getEnvAdminConfig,
  requireAuth,
  safeCompareStrings,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';

const router = Router();
let bootstrapLock = false;

function handleValidation(req: Request, res: Response): boolean {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const first = errors.array()[0];
    res.status(400).json({ error: first.msg || 'Invalid request data.' });
    return false;
  }
  return true;
}

// Public setup status so the Admin tab knows whether to show first-run claim form
router.get('/setup-status', async (_req: Request, res: Response) => {
  try {
    const envAdmin = getEnvAdminConfig();
    const dbHasAdmin = await hasAnyAdminUser();
    res.json({
      envConfigured: Boolean(envAdmin),
      adminClaimed: Boolean(envAdmin) || dbHasAdmin,
    });
  } catch {
    res.status(500).json({ error: 'Unable to check portal setup status.' });
  }
});

// One-time admin claim route when ADMIN_EMAIL/ADMIN_PASSWORD are unset and no admin exists yet
router.post(
  '/bootstrap-admin',
  [
    body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Enter your full name.'),
    body('email').isEmail().normalizeEmail().withMessage('Enter a valid email address.'),
    body('password')
      .isString()
      .isLength({ min: 8, max: 128 })
      .withMessage('Admin password must be at least 8 characters.'),
  ],
  async (req: Request, res: Response) => {
    if (!handleValidation(req, res)) return;
    if (bootstrapLock) {
      res.status(409).json({ error: 'Admin setup is currently in progress. Please retry.' });
      return;
    }
    bootstrapLock = true;
    try {
      const envAdmin = getEnvAdminConfig();
      if (envAdmin) {
        res.status(403).json({
          error: 'Administrator credentials are already managed by environment configuration.',
        });
        return;
      }
      if (await hasAnyAdminUser()) {
        res.status(403).json({
          error: 'An administrator account has already been claimed for this installation.',
        });
        return;
      }

      const { name, email, password } = req.body as {
        name: string;
        email: string;
        password: string;
      };
      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({
          error: 'That email is already registered. Use a different email for the admin account.',
        });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await createUser({
        name,
        email,
        passwordHash,
        role: 'admin',
      });
      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });
      res.status(201).json({ token, user: toSafeUser(user) });
    } catch {
      res.status(500).json({ error: 'Failed to create administrator account.' });
    } finally {
      bootstrapLock = false;
    }
  }
);

// Citizen registration
router.post(
  '/register',
  [
    body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Enter a valid email address.'),
    body('password')
      .isString()
      .isLength({ min: 6, max: 128 })
      .withMessage('Password must be at least 6 characters.'),
    body('phone').optional().isString().trim().isLength({ max: 24 }),
  ],
  async (req: Request, res: Response) => {
    if (!handleValidation(req, res)) return;
    try {
      const { name, email, password, phone } = req.body as {
        name: string;
        email: string;
        password: string;
        phone?: string;
      };

      const envAdmin = getEnvAdminConfig();
      if (envAdmin && envAdmin.email === email.trim().toLowerCase()) {
        res.status(409).json({ error: 'This email is reserved. Please use another email address.' });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await createUser({
        name,
        email,
        passwordHash,
        role: 'citizen',
        phone,
      });

      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      res.status(201).json({ token, user: toSafeUser(user) });
    } catch {
      res.status(500).json({ error: 'Unable to register account right now.' });
    }
  }
);

// Citizen & Admin login
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Enter a valid email address.'),
    body('password').isString().isLength({ min: 1 }).withMessage('Password is required.'),
  ],
  async (req: Request, res: Response) => {
    if (!handleValidation(req, res)) return;
    try {
      const { email, password } = req.body as { email: string; password: string };
      const normalizedEmail = email.trim().toLowerCase();

      // Environment-configured admin overrides claimed DB admin accounts
      const envAdmin = getEnvAdminConfig();
      if (envAdmin && safeCompareStrings(normalizedEmail, envAdmin.email)) {
        if (!safeCompareStrings(password, envAdmin.password)) {
          res.status(401).json({ error: 'Invalid email or password.' });
          return;
        }
        const token = signAuthToken({
          sub: 'env-admin',
          email: envAdmin.email,
          name: 'Municipal Administrator',
          role: 'admin',
        });
        res.json({
          token,
          user: {
            id: 'env-admin',
            name: 'Municipal Administrator',
            email: envAdmin.email,
            role: 'admin',
            phone: '',
            createdAt: new Date().toISOString(),
          },
        });
        return;
      }

      const user = await findUserByEmail(normalizedEmail);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const matches = await bcrypt.compare(password, user.passwordHash);
      if (!matches) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      res.json({ token, user: toSafeUser(user) });
    } catch {
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  }
);

// Session profile verification
router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  if (req.user.id === 'env-admin') {
    res.json({
      user: {
        id: 'env-admin',
        name: req.user.name,
        email: req.user.email,
        role: 'admin',
        phone: '',
        createdAt: new Date().toISOString(),
      },
    });
    return;
  }
  const user = await findUserById(req.user.id);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: toSafeUser(user) });
});

export default router;
