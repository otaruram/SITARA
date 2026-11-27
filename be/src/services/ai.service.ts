import crypto from 'crypto';
import { appCache } from './cache.service';

export interface AIAnalysisResult {
  category: string;
  score: number;
  reason: string;
}

/**
 * Deterministic Local Civic NLP Triage Engine
 * Scores complaints offline in <1ms without hitting external LLM APIs.
 */
const calculateLocalCivicTriage = (title: string, description: string): AIAnalysisResult => {
  const text = `${title} ${description}`.toLowerCase();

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
    const isSecurity = ['maling', 'pembobolan', 'rampok', 'begal', 'senjata', 'tawuran', 'sajam', 'narkoba'].some(k => text.includes(k));
    const isHealth = ['dbd', 'darah', 'pingsan', 'racun', 'sekarat'].some(k => text.includes(k));
    return {
      category: isSecurity ? 'Keamanan & Ketertiban' : isHealth ? 'Kesehatan & Lingkungan' : 'Darurat & Infrastruktur',
      score: Math.min(98, 84 + (dangerCount * 3)),
      reason: 'Terdeteksi indikasi bahaya keselamatan jiwa, ancaman infrastruktur kritis, atau potensi risiko kedaruratan lingkungan.'
    };
  }

  if (mediumCount > 0) {
    const isCleanliness = ['sampah', 'bau', 'limbah', 'bangkai', 'selokan', 'got', 'mampet'].some(k => text.includes(k));
    return {
      category: isCleanliness ? 'Kebersihan & Lingkungan' : 'Infrastruktur & Lingkungan',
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

/**
 * Cache-First Triage Analyzer
 * Uses Memory + Persistent Disk Cache and local deterministic NLP engine
 * so external LLM APIs are NEVER hit repeatedly.
 */
export const analyzeComplaint = async (title: string, description: string): Promise<AIAnalysisResult> => {
  const normalizedInput = `${title.trim().toLowerCase()}|${description.trim().toLowerCase()}`;
  const hash = crypto.createHash('sha256').update(normalizedInput).digest('hex');

  // 1. Instant Cache Lookup (Memory + Persistent Disk)
  const cached = appCache.getAICache<AIAnalysisResult>(hash);
  if (cached) {
    return cached;
  }

  // 2. Compute via Local Deterministic Civic NLP (Zero external LLM API calls)
  const result = calculateLocalCivicTriage(title, description);

  // 3. Persist permanently in cache
  appCache.setAICache(hash, result);
  return result;
};
