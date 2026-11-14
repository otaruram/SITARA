import OpenAI from 'openai';
import { ENV } from '../config/env';
import { createClient } from 'redis';
import crypto from 'crypto';

const sumopodAI = new OpenAI({
  apiKey: ENV.SUMOPOD_API_KEY,
  baseURL: "https://ai.sumopod.com",
});

// Inisialisasi Redis Client
const redisClient = createClient({
  url: 'redis://localhost:6379' // Secara default mengarah ke localhost
});

redisClient.on('error', (err) => console.log('Redis Client tidak aktif atau gagal koneksi:', err.message));

// Konek ke Redis secara non-blocking
redisClient.connect().catch(() => console.log('Bypass Redis: Berjalan tanpa Cache.'));

interface AIAnalysisResult {
  category: string;
  score: number;
  reason: string;
}

// Heuristic fallback in case remote LLM is down or rate-limited
const calculateHeuristicScore = (title: string, description: string): AIAnalysisResult => {
  const text = (title + ' ' + description).toLowerCase();

  const dangerKeywords = [
    'kebakaran', 'api', 'percikan', 'listrik', 'kabel putus', 'kabel menjuntai', 'tiang miring',
    'tiang roboh', 'pohon tumbang', 'ambruk', 'jembatan patah', 'longsor', 'tsunami', 'banjir bandang',
    'tangki meledak', 'gas bocor', 'racun', 'dbd', 'darah', 'pingsan', 'kritis', 'maling',
    'pembobolan', 'rampok', 'begal', 'senjata', 'tawuran', 'senpi', 'sajam', 'narkoba', 'terbakar',
    'nyawa', 'tenggelam', 'sekarat', 'tersengat'
  ];

  const mediumKeywords = [
    'jalan berlubang', 'aspal rusak', 'saluran', 'got', 'selokan', 'mampet', 'tersumbat',
    'sampah', 'bau', 'limbah', 'bangkai', 'lampu mati', 'pju', 'gelap', 'pohon rimbun',
    'dahan', 'knalpot', 'brong', 'balap liar', 'parkir liar', 'menutup jalan', 'anjing galak',
    'pipa bocor', 'air keruh', 'pdam mati', 'genangan', 'pos ronda rusak', 'gapura', 'retak',
    'hewan liar', 'ular', 'musang', 'kebisingan', 'proyek', 'debu'
  ];

  const lowKeywords = [
    'surat pengantar', 'ktp', 'kk', 'kartu keluarga', 'domisili', 'pengantar nikah',
    'skck', 'iuran', 'sampah bulanan', 'arisan', 'kerja bakti', 'gotong royong',
    'rapat', 'pengumuman', 'bazar', 'kupon', 'bansos', 'posyandu', 'balita', 'lansia',
    'cat pagar', 'tanaman', 'pot', 'kucing', 'burung', 'usulan', 'saran', 'formulir',
    'jadwal ronda', 'lapangan', 'tenis meja', 'bulutangkis', 'senam', 'stiker'
  ];

  const dangerCount = dangerKeywords.filter(k => text.includes(k)).length;
  const mediumCount = mediumKeywords.filter(k => text.includes(k)).length;
  const lowCount = lowKeywords.filter(k => text.includes(k)).length;

  if (dangerCount > 0) {
    return {
      category: 'Darurat & Keamanan',
      score: Math.min(98, 84 + (dangerCount * 3)),
      reason: 'Terdeteksi indikasi bahaya keselamatan jiwa, ancaman infrastruktur kritis, atau potensi risiko kedaruratan lingkungan.'
    };
  }

  if (mediumCount > 0) {
    return {
      category: 'Infrastruktur & Lingkungan',
      score: Math.min(78, 48 + (mediumCount * 5)),
      reason: 'Gangguan fasilitas umum atau kebersihan lingkungan yang memerlukan penanganan berkala pengurus wilayah.'
    };
  }

  if (lowCount > 0) {
    return {
      category: 'Pelayanan & Administrasi',
      score: Math.max(12, 30 - (lowCount * 3)),
      reason: 'Aspirasi warga, permohonan surat pengantar, atau usulan kegiatan sosial kemasyarakatan.'
    };
  }

  return {
    category: 'Ketertiban Umum',
    score: 52,
    reason: 'Laporan warga tercatat dalam sistem antrean wilayah dan siap diverifikasi oleh pengurus RT.'
  };
};

export const analyzeComplaint = async (title: string, description: string): Promise<AIAnalysisResult> => {
  const prompt = `Analisis keluhan berikut:\nJudul: ${title}\nDeskripsi: ${description}\n\nTentukan:\n1. Kategori (misal: Infrastruktur, Darurat, Lingkungan)\n2. Skor prioritas (1-100)\n3. Alasan singkat\n\nBalas HANYA dengan format JSON: {"category": "...", "score": ..., "reason": "..."}`;
  
  // Buat Cache Key (Hash dari Judul & Deskripsi) agar tidak perlu menyimpan string panjang di key
  const hash = crypto.createHash('sha256').update((title + "|" + description).toLowerCase()).digest('hex');
  const cacheKey = `ai_complaint:${hash}`;

  try {
    // 1. Cek Redis Cache Terlebih Dahulu
    if (redisClient.isReady) {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        console.log("⚡ [Cache HIT] Mengambil skor dari Redis!");
        return JSON.parse(cached) as AIAnalysisResult;
      }
    }

    console.log("🧠 [Cache MISS] Menghubungi LLM...");
    // 2. Jika tidak ada di cache, panggil LLM
    const response = await sumopodAI.chat.completions.create({
      model: "gpt-4.1-nano",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    });

    const content = response.choices[0].message?.content || '{}';
    const result = JSON.parse(content) as AIAnalysisResult;

    // 3. Simpan Hasil ke Redis selama 30 hari (2592000 detik)
    if (redisClient.isReady) {
      await redisClient.setEx(cacheKey, 2592000, JSON.stringify(result));
    }

    return result;
  } catch (error) {
    console.error("Error pada AI atau Redis:", error);
    // Smart civic heuristic fallback if remote AI service fails
    return calculateHeuristicScore(title, description);
  }
};
