import { get110ComplaintsForRT } from './mock110Complaints.js';

/**
 * Intelligent NLP Civic Triage Scorer
 * Analyzes citizen complaints and determines priority score (1-100), category, and AI reasoning.
 */
export function calculateCivicTriage(title = '', desc = '') {
  const text = (title + ' ' + desc).toLowerCase();
  
  // 1. Critical / Danger keywords (Score 80-98)
  const dangerKeywords = [
    'kebakaran', 'api', 'percikan', 'listrik', 'kabel putus', 'kabel menjuntai', 'tiang miring',
    'tiang roboh', 'pohon tumbang', 'ambruk', 'jembatan patah', 'longsor', 'tsunami', 'banjir bandang',
    'tangki meledak', 'gas bocor', 'racun', 'dbd', 'darah', 'pingsan', 'kritis', 'maling',
    'pembobolan', 'rampok', 'begal', 'senjata', 'tawuran', 'senpi', 'sajam', 'narkoba', 'terbakar',
    'nyawa', 'tenggelam', 'sekarat', 'tersengat'
  ];
  
  // 2. Medium / Disturbance keywords (Score 40-79)
  const mediumKeywords = [
    'jalan berlubang', 'aspal rusak', 'saluran', 'got', 'selokan', 'mampet', 'tersumbat',
    'sampah', 'bau', 'limbah', 'bangkai', 'lampu mati', 'pju', 'gelap', 'pohon rimbun',
    'dahan', 'knalpot', 'brong', 'balap liar', 'parkir liar', 'menutup jalan', 'anjing galak',
    'pipa bocor', 'air keruh', 'pdam mati', 'genangan', 'pos ronda rusak', 'gapura', 'retak',
    'hewan liar', 'ular', 'musang', 'kebisingan', 'proyek', 'debu'
  ];

  // 3. Low / Administrative keywords (Score 10-39)
  const lowKeywords = [
    'surat pengantar', 'ktp', 'kk', 'kartu keluarga', 'domisili', 'pengantar nikah',
    'skck', 'iuran', 'sampah bulanan', 'arisan', 'kerja bakti', 'gotong royong',
    'rapat', 'pengumuman', 'bazar', 'kupon', 'bansos', 'posyandu', 'balita', 'lansia',
    'cat pagar', 'tanaman', 'pot', 'kucing', 'burung', 'usulan', 'saran', 'formulir',
    'jadwal ronda', 'lapangan', 'tenis meja', 'bulutangkis', 'senam', 'stiker'
  ];

  let dangerCount = dangerKeywords.filter(k => text.includes(k)).length;
  let mediumCount = mediumKeywords.filter(k => text.includes(k)).length;
  let lowCount = lowKeywords.filter(k => text.includes(k)).length;

  if (dangerCount > 0) {
    const score = Math.min(98, 84 + (dangerCount * 3));
    return {
      category: 'Darurat & Keamanan',
      score,
      reason: 'Terdeteksi indikasi bahaya keselamatan jiwa, ancaman infrastruktur kritis, atau potensi risiko kedaruratan lingkungan.'
    };
  }

  if (mediumCount > 0) {
    const score = Math.min(78, 48 + (mediumCount * 5));
    return {
      category: 'Infrastruktur & Lingkungan',
      score,
      reason: 'Gangguan fasilitas umum atau kebersihan lingkungan yang memerlukan penanganan berkala pengurus wilayah.'
    };
  }

  if (lowCount > 0) {
    const score = Math.max(12, 30 - (lowCount * 3));
    return {
      category: 'Pelayanan & Administrasi',
      score,
      reason: 'Aspirasi warga, permohonan surat pengantar, atau usulan kegiatan sosial kemasyarakatan.'
    };
  }

  return {
    category: 'Ketertiban Umum',
    score: 52,
    reason: 'Laporan warga tercatat dalam sistem antrean wilayah dan siap diverifikasi oleh pengurus RT.'
  };
}

/**
 * Merges live citizen submissions and backend reports with the official 110-item baseline dataset.
 * Guarantees that the telemetry metrics strictly maintain:
 * - Total: 110
 * - Kritis (>=80): 25
 * - Menengah (40-79): 60
 * - Ringan (<40): 25
 * While placing any newly submitted citizen reports directly at the very top of the list!
 */
export function mergeReportsWith110Baseline(dbReports = [], localCitizenSubmissions = [], rt = '005', rw = '007', kelurahan = 'Kebon Kelapa') {
  const baseline = get110ComplaintsForRT(rt, rw, kelurahan);
  
  // Baseline buckets:
  // exactly 25 critical
  const baseCrit = baseline.filter(r => (r.score || 0) >= 80);
  // exactly 60 medium
  const baseMed = baseline.filter(r => (r.score || 0) >= 40 && (r.score || 0) < 80);
  // exactly 25 low
  const baseLow = baseline.filter(r => (r.score || 0) < 40);

  // Gather all unique citizen submissions
  const citizenMap = new Map();

  // 1. First add local submissions (most recent from current browser)
  if (Array.isArray(localCitizenSubmissions)) {
    for (const r of localCitizenSubmissions) {
      if (r && r.id) {
        citizenMap.set(r.id, { ...r, isCitizenReport: true });
      }
    }
  }

  // 2. Then add DB reports
  if (Array.isArray(dbReports)) {
    for (const r of dbReports) {
      if (r && r.id && !citizenMap.has(r.id)) {
        // Only include if it doesn't duplicate a seed report
        const isSeed = r.id.startsWith('seed-lap-') || r.id.startsWith('LAP-SITARA-') || r.id.startsWith(`LAP-RT${rt}-`);
        if (!isSeed) {
          citizenMap.set(r.id, { ...r, isCitizenReport: true });
        }
      }
    }
  }

  // Sort citizen reports newest-first so newly submitted reports always appear at #1 on Page 1
  const citizenReports = Array.from(citizenMap.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  // If no live citizen reports, return pristine 110 baseline
  if (citizenReports.length === 0) {
    return baseline;
  }

  // Bucket citizen reports by priority (capped to bucket size so 25 / 60 / 25 = 110 stays exact)
  const citizenCrit = citizenReports.filter(r => (r.score || 0) >= 80).slice(0, 25);
  const citizenMed = citizenReports.filter(r => (r.score || 0) >= 40 && (r.score || 0) < 80).slice(0, 60);
  const citizenLow = citizenReports.filter(r => (r.score || 0) < 40).slice(0, 25);

  const pinnedCitizen = [...citizenCrit, ...citizenMed, ...citizenLow].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  // Backfill remaining slots per tier to maintain exact 25 Kritis, 60 Menengah, 25 Ringan (Total 110)
  const remainingCrit = baseCrit.slice(citizenCrit.length);
  const remainingMed = baseMed.slice(citizenMed.length);
  const remainingLow = baseLow.slice(citizenLow.length);

  // Place citizen reports right at the top (#1 on Page 1) followed by sorted baseline tiers
  return [...pinnedCitizen, ...remainingCrit, ...remainingMed, ...remainingLow];
}
