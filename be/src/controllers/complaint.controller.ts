import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { analyzeComplaint } from '../services/ai.service';
import { AuthRequest } from '../middlewares/auth.middleware';
import { supabase } from '../config/supabase';
import { appCache } from '../services/cache.service';

const COMPLAINTS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

// Validasi Zod untuk pembuatan laporan (mendukung metadata wilayah & fallback score Auto-Fill)
const complaintSchema = z.object({
  title: z.string().min(3, "Judul minimal 3 karakter"),
  description: z.string().min(5, "Deskripsi minimal 5 karakter"),
  whatsapp: z.string().optional(),
  latitude: z.string().or(z.number()).optional(),
  longitude: z.string().or(z.number()).optional(),
  rt: z.string().optional(),
  rw: z.string().optional(),
  kelurahan: z.string().optional(),
  kecamatan: z.string().optional(),
  kota: z.string().optional(),
  reporterName: z.string().optional(),
  presetScore: z.string().or(z.number()).optional(),
  presetCategory: z.string().optional(),
  presetReason: z.string().optional(),
});

export const submitComplaint = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const userEmail = req.user?.email || `warga-${userId}@sitara.biz.id`;
    if (!userId) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    const validation = complaintSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({ message: "Input tidak valid", errors: validation.error.issues || validation.error });
      return;
    }

    const {
      title,
      description,
      whatsapp,
      latitude,
      longitude,
      rt,
      rw,
      kelurahan,
      kecamatan,
      kota,
      reporterName,
      presetScore,
      presetCategory,
      presetReason,
    } = validation.data;

    const parsedLat = latitude !== undefined && latitude !== '' ? parseFloat(String(latitude)) : null;
    const parsedLng = longitude !== undefined && longitude !== '' ? parseFloat(String(longitude)) : null;
    const parsedPresetScore = presetScore !== undefined && presetScore !== '' ? Number(presetScore) : undefined;

    // Pastikan baris User pelapor selalu ada di PostgreSQL agar foreign key Complaint tidak pernah gagal
    let dbUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!dbUser && userEmail) {
      dbUser = await prisma.user.findUnique({ where: { email: userEmail } });
    }
    if (!dbUser) {
      dbUser = await prisma.user.create({
        data: {
          id: userId,
          email: userEmail,
          name: reporterName || userEmail.split('@')[0] || 'Warga Terverifikasi',
          role: 'WARGA',
          rt: (rt || '005').padStart(3, '0'),
          rw: (rw || '007').padStart(3, '0'),
          kelurahan: kelurahan || 'Kebon Kelapa',
          kecamatan: kecamatan || 'Bogor Tengah',
          kota: kota || 'KOTA BOGOR',
        },
      });
    }

    let attachmentUrl: string | null = null;
    if (req.file) {
      try {
        const fileName = `${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9.]/g, '')}`;
        const { error } = await supabase.storage
          .from('SIRITA')
          .upload(fileName, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: true,
          });

        if (!error) {
          const { data: publicUrlData } = supabase.storage.from('SIRITA').getPublicUrl(fileName);
          attachmentUrl = publicUrlData.publicUrl;
        }
      } catch (uploadErr) {
        console.warn('Attachment upload skipped:', uploadErr);
      }
    }

    // Analisis AI dengan fallback otomatis (jika token LLM habis, tetap beri skor sesuai isian Auto-Fill / NLP)
    const aiAnalysis = await analyzeComplaint(title, description, {
      score: parsedPresetScore,
      category: presetCategory,
      reason: presetReason,
    });

    // Simpan ke Database PostgreSQL
    const complaint = await prisma.complaint.create({
      data: {
        title,
        description,
        attachment: attachmentUrl,
        category: aiAnalysis.category,
        score: aiAnalysis.score,
        aiReason: aiAnalysis.reason,
        whatsapp: whatsapp || null,
        latitude: Number.isFinite(parsedLat) ? parsedLat : null,
        longitude: Number.isFinite(parsedLng) ? parsedLng : null,
        userId: dbUser.id,
      },
      include: {
        user: { select: { name: true, email: true, rt: true, rw: true } },
      },
    });

    // Invalidate semua cache pengaduan agar Dashboard Pak RT langsung menerima data terbaru dari DB!
    appCache.del(`complaints_my:${userId}`);
    appCache.del(`complaints_my:${dbUser.id}`);
    appCache.delByPrefix('complaints_rt:');

    res.status(201).json({
      message: "Pengaduan berhasil disimpan ke database dan diteruskan ke RT",
      data: complaint,
    });
  } catch (error) {
    console.error('[submitComplaint error]:', error);
    res.status(500).json({ message: "Gagal mengirim pengaduan", error: String(error) });
  }
};

export const getMyComplaints = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const userEmail = req.user?.email;
    const cacheKey = `complaints_my:${userId}`;
    const cached = appCache.get<any[]>(cacheKey);
    if (cached) {
      res.json({ data: cached, cached: true });
      return;
    }

    const complaints = await prisma.complaint.findMany({
      where: userEmail
        ? { OR: [{ userId }, { user: { email: userEmail } }] }
        : { userId },
      include: {
        user: { select: { name: true, email: true, rt: true, rw: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    appCache.set(cacheKey, complaints, COMPLAINTS_CACHE_TTL_MS);
    res.json({ data: complaints, cached: false });
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil riwayat pengaduan Anda", error });
  }
};

export const getComplaints = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const queryRt = typeof req.query.rt === 'string' ? req.query.rt : '';
    const queryRw = typeof req.query.rw === 'string' ? req.query.rw : '';

    const rtProfileKey = `rt_user:${userId}`;
    let rtUser = appCache.get<any>(rtProfileKey);
    if (!rtUser) {
      rtUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!rtUser && req.user?.email) {
        rtUser = await prisma.user.findUnique({ where: { email: req.user.email } });
      }
      if (rtUser) appCache.set(rtProfileKey, rtUser, 30 * 60 * 1000);
    }

    const effectiveRt = queryRt || rtUser?.rt || '005';
    const effectiveRw = queryRw || rtUser?.rw || '';
    const rtNorm = effectiveRt.replace(/^0+/, '') || '5';
    const rtPadded = rtNorm.padStart(3, '0');
    const rtCacheKey = `complaints_rt:${rtPadded}:${effectiveRw}`;

    const cachedComplaints = appCache.get<any[]>(rtCacheKey);
    if (cachedComplaints) {
      res.json({ data: cachedComplaints, cached: true });
      return;
    }

    // Sertakan laporan wilayah RT ini DAN laporan warga terbaru (72 jam terakhir) agar lintas akun demo tetap masuk ke Dashboard Pak RT
    const recentCutoff = new Date(Date.now() - 72 * 60 * 60 * 1000);

    const complaints = await prisma.complaint.findMany({
      where: {
        OR: [
          {
            user: {
              rt: { in: [effectiveRt, rtNorm, rtPadded] },
            },
          },
          {
            createdAt: { gte: recentCutoff },
          },
        ],
      },
      include: {
        user: { select: { name: true, email: true, rt: true, rw: true } },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    appCache.set(rtCacheKey, complaints, COMPLAINTS_CACHE_TTL_MS);
    res.json({ data: complaints, cached: false });
  } catch (error) {
    console.error('[getComplaints error]:', error);
    res.status(500).json({ message: "Gagal mengambil data pengaduan", error });
  }
};

export const updateComplaintStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body; // PENDING, DIPROSES, SELESAI
    
    if (!status || !['PENDING', 'DIPROSES', 'SELESAI'].includes(status)) {
      res.status(400).json({ message: "Status tidak valid" });
      return;
    }

    const complaint = await prisma.complaint.update({
      where: { id: String(id) },
      data: { status },
    });

    appCache.del(`complaints_my:${complaint.userId}`);
    appCache.delByPrefix('complaints_rt:');

    res.json({ message: "Status pengaduan berhasil diperbarui", data: complaint });
  } catch (error) {
    res.status(500).json({ message: "Gagal memperbarui status", error });
  }
};

export const deleteComplaint = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    const complaint = await prisma.complaint.findUnique({
      where: { id: String(id) },
    });

    if (!complaint) {
      res.status(404).json({ message: "Laporan tidak ditemukan" });
      return;
    }

    if (complaint.status !== 'PENDING') {
      res.status(400).json({ message: "Hanya laporan PENDING yang bisa dibatalkan" });
      return;
    }

    await prisma.complaint.delete({
      where: { id: String(id) },
    });

    appCache.del(`complaints_my:${userId}`);
    appCache.del(`complaints_my:${complaint.userId}`);
    appCache.delByPrefix('complaints_rt:');

    res.json({ message: "Laporan berhasil dibatalkan" });
  } catch (error) {
    res.status(500).json({ message: "Gagal membatalkan laporan", error });
  }
};
