import OpenAI from 'openai';
import crypto from 'crypto';
import { ENV } from '../config/env';
import { appCache } from './cache.service';

export interface AIAnalysisResult {
  category: string;
  score: number;
  reason: string;
}

export interface PresetTriageHint {
  score?: number;
  category?: string;
  reason?: string;
}

/**
 * Deterministic Local Civic NLP Triage Fallback
 * Tetap memberikan skor akurat & realistis meskipun kuota/token LLM habis atau tidak merespons.
 */
export const calculateLocalCivicTriage = (title: string, description: string): AIAnalysisResult => {
  const text = `${title} ${description}`.toLowerCase();

  const dangerKeywords = [
    'kebakaran', 'api', 'percikan', 'listrik', 'kabel putus', 'kabel menjuntai', 'tiang miring',
    'tiang roboh', 'pohon tumbang', 'ambruk', 'jembatan patah', 'longsor', 'tsunami', 'banjir bandang',
    'tangki meledak', 'gas bocor', 'tabung gas', 'racun', 'dbd', 'darah', 'pingsan', 'kritis', 'maling',
    'pembobolan', 'rampok', 'begal', 'senjata', 'tawuran', 'senpi', 'sajam', 'narkoba', 'terbakar',
    'nyawa', 'tenggelam', 'sekarat', 'tersengat'
  ];

  const mediumKeywords = [
    'jalan berlubang', 'aspal rusak', 'amblas', 'saluran', 'got', 'selokan', 'drainase', 'mampet', 'tersumbat',
    'sampah', 'bau', 'limbah', 'bangkai', 'lampu mati', 'pju', 'padam', 'gelap', 'pohon rimbun',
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
    const isSecurity = ['maling', 'pembobolan', 'rampok', 'begal', 'senjata', 'tawuran', 'sajam', 'narkoba'].some(k => text.includes(k));
    const isHealth = ['dbd', 'darah', 'pingsan', 'racun', 'sekarat'].some(k => text.includes(k));
    return {
      category: isSecurity ? 'Keamanan & Ketertiban' : isHealth ? 'Kesehatan & Lingkungan' : 'Darurat & Infrastruktur',
      score: Math.min(98, 86 + (dangerCount * 3)),
      reason: 'Ancaman keselamatan jiwa langsung atau kerusakan infrastruktur kritis yang wajib ditindaklanjuti segera oleh pengurus RT.'
    };
  }

  if (mediumCount > 0) {
    const isCleanliness = ['sampah', 'bau', 'limbah', 'bangkai', 'selokan', 'got', 'drainase', 'mampet'].some(k => text.includes(k));
    return {
      category: isCleanliness ? 'Kebersihan & Lingkungan' : 'Infrastruktur & Lingkungan',
      score: Math.min(78, 52 + (mediumCount * 5)),
      reason: 'Gangguan fasilitas umum atau sanitasi lingkungan yang berdampak pada kenyamanan mobilitas warga sekitar.'
    };
  }

  if (lowCount > 0) {
    return {
      category: 'Pelayanan & Administrasi',
      score: Math.max(14, 30 - (lowCount * 3)),
      reason: 'Permohonan administrasi warga, informasi layanan lingkungan, atau usulan kegiatan kemasyarakatan rutin.'
    };
  }

  return {
    category: 'Ketertiban Umum',
    score: 54,
    reason: 'Laporan warga telah dievaluasi otomatis dan masuk ke antrean tindak lanjut pengurus RT setempat.'
  };
};

/**
 * Triage Analyzer dengan Cache + Silent LLM Fallback:
 * 1. Cek Cache (0ms)
 * 2. Jika ada SUMOPOD_API_KEY, coba panggil LLM dengan batas waktu singkat (2.5s).
 * 3. Jika token/kuota LLM habis atau gagal, hiraukan error secara senyap dan gunakan skor preset Auto-Fill / NLP Fallback!
 */
export const analyzeComplaint = async (
  title: string,
  description: string,
  presetHint?: PresetTriageHint
): Promise<AIAnalysisResult> => {
  const normalizedInput = `${title.trim().toLowerCase()}|${description.trim().toLowerCase()}`;
  const hash = crypto.createHash('sha256').update(normalizedInput).digest('hex');

  // 1. Cek Cache terlebih dahulu
  const cached = appCache.getAICache<AIAnalysisResult>(hash);
  if (cached) {
    return cached;
  }

  // Siapkan fallback akurat (prioritaskan hint dari isian Auto-Fill jika tersedia, lalu NLP lokal)
  const fallbackResult: AIAnalysisResult =
    presetHint && typeof presetHint.score === 'number' && presetHint.score > 0
      ? {
          score: presetHint.score,
          category: presetHint.category || calculateLocalCivicTriage(title, description).category,
          reason: presetHint.reason || calculateLocalCivicTriage(title, description).reason,
        }
      : calculateLocalCivicTriage(title, description);

  // 2. Jika API Key tersedia dan tidak ada preset pasti, coba LLM secara opsional; jika token habis langsung pakai fallback tanpa error
  if (ENV.SUMOPOD_API_KEY && (!presetHint || !presetHint.score)) {
    try {
      const client = new OpenAI({
        apiKey: ENV.SUMOPOD_API_KEY,
        baseURL: 'https://ai.sumopod.com',
        timeout: 2500,
        maxRetries: 0,
      });

      const prompt = `Analisis keluhan warga berikut:\nJudul: ${title}\nDeskripsi: ${description}\n\nBalas HANYA JSON valid: {"category": "...", "score": 1-100, "reason": "..."}`;
      const response = await client.chat.completions.create({
        model: 'gpt-4.1-nano',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      });

      const content = response.choices[0]?.message?.content || '';
      const parsed = JSON.parse(content) as AIAnalysisResult;
      if (parsed && typeof parsed.score === 'number' && parsed.category && parsed.reason) {
        appCache.setAICache(hash, parsed);
        return parsed;
      }
    } catch {
      // Hiraukan jika token LLM habis / rate-limited / offline, langsung gunakan fallbackResult
    }
  }

  // 3. Simpan fallback ke cache dan kembalikan
  appCache.setAICache(hash, fallbackResult);
  return fallbackResult;
};
