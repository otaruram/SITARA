import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { supabase } from '../config/supabase';
import { prisma } from '../prisma';
import { appCache } from '../services/cache.service';

export interface AuthRequest extends Request {
  user?: { id: string; role: string; email: string };
}

const AUTH_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    res.status(401).json({ message: "Akses ditolak. Token tidak ditemukan." });
    return;
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const cacheKey = `auth_token:${tokenHash}`;

  // 1. Check in-memory auth cache first to avoid hitting Supabase Auth & DB on every call
  const cachedUser = appCache.get<{ id: string; role: string; email: string }>(cacheKey);
  if (cachedUser) {
    req.user = cachedUser;
    next();
    return;
  }

  try {
    // 2. Verify JWT with Supabase only on cache miss
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      res.status(401).json({ message: "Token tidak valid." });
      return;
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: data.user.id }
    });

    const resolvedUser = dbUser
      ? { id: dbUser.id, role: dbUser.role, email: dbUser.email }
      : { id: data.user.id, role: 'NEW_USER', email: data.user.email || '' };

    req.user = resolvedUser;

    // Cache verified user (shorter TTL for NEW_USER until profile completion)
    appCache.set(cacheKey, resolvedUser, dbUser ? AUTH_CACHE_TTL_MS : 60 * 1000);
    next();
  } catch (error) {
    res.status(401).json({ message: "Token tidak valid." });
  }
};

export const requireRole = (role: 'WARGA' | 'RT') => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (req.user?.role !== role) {
      res.status(403).json({ message: "Anda tidak memiliki izin untuk akses ini." });
      return;
    }
    next();
  };
};
