/**
 * Curated Realistic Auto-Fill Scenarios for Citizen Complaint Form (SITARA)
 * Covers Critical (>=80), Medium (40-79), and Low (<40) priority tiers with exact fallback scores.
 */
export const AUTOFILL_PRESETS = {
  critical: [
    {
      tier: 'critical',
      label: 'Darurat Listrik',
      title: 'Kabel Listrik Tiang Utama Putus & Mengeluarkan Percikan Api di Gang 3',
      description:
        'Kabel jaringan listrik utama di tiang dekat Pos Ronda RT 005 putus tertimpa dahan dan menjuntai rendah sekitar 1,5 meter di atas jalan gang. Saat tertiup angin mengeluarkan percikan api dan bau kabel terbakar, sangat membahayakan anak-anak serta warga yang melintas.',
      whatsapp: '0812-8891-4501',
      latitude: -6.5971,
      longitude: 106.7952,
      locationName: 'Gg. Kelapa 3 (Dekat Pos Ronda), RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 95,
      category: 'Darurat & Infrastruktur',
      aiReason:
        'Ancaman keselamatan jiwa langsung berupa risiko sengatan listrik tegangan tinggi dan potensi kebakaran pemukiman padat.',
    },
    {
      tier: 'critical',
      label: 'Kebocoran Gas',
      title: 'Bau Menyengat Kebocoran Tabung Gas Elpiji di Deretan Warung Blok B',
      description:
        'Tercium bau gas elpiji yang sangat menyengat disertai suara mendesis dari dalam kios warung makan di Blok B No. 4 yang sedang tutup. Warga sekitar sudah mensterilkan radius 15 meter untuk mencegah pemicu api dan membutuhkan tindakan darurat segera.',
      whatsapp: '0813-9022-7714',
      latitude: -6.5968,
      longitude: 106.7948,
      locationName: 'Deretan Kios Blok B No. 4, RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 93,
      category: 'Darurat & Kebencanaan',
      aiReason:
        'Potensi ledakan gas dan kebakaran beruntun pada area kios dan hunian warga padat penduduk.',
    },
    {
      tier: 'critical',
      label: 'Pohon Tumbang',
      title: 'Pohon Trembesi Besar Tumbang Menutup Total Akses Jalan Utama RT',
      description:
        'Akibat hujan deras dan angin kencang sore ini, batang pohon trembesi tua di pintu masuk jalan utama RT 005 roboh melintang menimpa pagar rumah warga dan menutup total jalur kendaraan darurat maupun sepeda motor.',
      whatsapp: '0857-1140-8829',
      latitude: -6.5975,
      longitude: 106.7956,
      locationName: 'Jalan Masuk Utama Gapura RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 90,
      category: 'Darurat & Kebencanaan',
      aiReason:
        'Jalur evakuasi dan akses utama warga lumpuh total disertai kerusakan fisik properti pemukiman.',
    },
  ],
  medium: [
    {
      tier: 'medium',
      label: 'Drainase Mampet',
      title: 'Saluran Selokan Gang 2 Tersumbat Sampah & Air Meluap ke Jalan Paving',
      description:
        'Saluran drainase di sepanjang Gang 2 RT 005 tersumbat tumpukan plastik dan endapan lumpur tebal. Setiap turun hujan sedang, air selokan yang kotor dan berbau langsung meluap menggenangi jalan paving setinggi mata kaki.',
      whatsapp: '0812-7745-3310',
      latitude: -6.5966,
      longitude: 106.7951,
      locationName: 'Jl. Lingkungan Gang 2, RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 66,
      category: 'Kebersihan & Lingkungan',
      aiReason:
        'Gangguan sanitasi lingkungan dan genangan air yang menghambat aktivitas warga serta memicu perkembangbiakan nyamuk.',
    },
    {
      tier: 'medium',
      label: 'Lampu PJU Padam',
      title: 'Empat Titik Lampu Penerangan Jalan Umum (PJU) Gang Belakang Padam Total',
      description:
        'Sudah tiga malam berturut-turut 4 titik lampu penerangan jalan di jalur gang belakang menuju musala padam total. Kondisi jalan sangat gelap saat malam hari sehingga rawan terjatuh bagi lansia dan menimbulkan kerawanan keamanan.',
      whatsapp: '0856-9431-2208',
      latitude: -6.5973,
      longitude: 106.7945,
      locationName: 'Jalur Gang Belakang Musala Al-Ikhlas, RT 005/RW 007, Kebon Kelapa',
      score: 61,
      category: 'Infrastruktur & Lingkungan',
      aiReason:
        'Kerusakan fasilitas penerangan publik yang menurunkan visibilitas dan keamanan lingkungan pada malam hari.',
    },
    {
      tier: 'medium',
      label: 'Jalan Berlubang',
      title: 'Jalan Paving Blok C Amblas & Berlubang Cukup Dalam Membahayakan Pemotor',
      description:
        'Permukaan jalan paving di tikungan Blok C amblas sedalam kurang lebih 15 cm dengan lebar hampir satu meter setelah dilalui truk material. Tadi pagi seorang pengendara motor hampir terjatuh saat berpapasan.',
      whatsapp: '0819-3210-6654',
      latitude: -6.5969,
      longitude: 106.7958,
      locationName: 'Tikungan Blok C No. 11, RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 68,
      category: 'Infrastruktur & Lingkungan',
      aiReason:
        'Kerusakan permukaan jalan lingkungan yang berisiko menyebabkan kecelakaan ringan hingga sedang bagi pengguna jalan.',
    },
  ],
  low: [
    {
      tier: 'low',
      label: 'Surat Pengantar',
      title: 'Permohonan Informasi & Surat Pengantar RT untuk Pembaruan Kartu Keluarga',
      description:
        'Selamat siang Pak RT, saya ingin menanyakan jadwal tanda tangan surat pengantar RT minggu ini sekaligus persyaratan berkas untuk pengurusan pembaruan data Kartu Keluarga (KK) penambahan anggota keluarga baru.',
      whatsapp: '0812-6004-9182',
      latitude: -6.597,
      longitude: 106.795,
      locationName: 'Blok A No. 7, RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 22,
      category: 'Pelayanan & Administrasi',
      aiReason:
        'Layanan administrasi kependudukan rutin yang dapat dijadwalkan pada jam pelayanan sekretariat pengurus RT.',
    },
    {
      tier: 'low',
      label: 'Usulan Kerja Bakti',
      title: 'Usulan Penataan Pot Tanaman Hias & Kerja Bakti Halaman Balai Warga',
      description:
        'Mengusulkan kegiatan gotong royong ringan akhir pekan depan untuk merapikan tanaman hias di sepanjang pagar balai warga RT 005 agar lingkungan terlihat lebih asri dan teduh.',
      whatsapp: '0878-5512-3090',
      latitude: -6.5972,
      longitude: 106.7949,
      locationName: 'Balai Pertemuan Warga RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 26,
      category: 'Pelayanan & Administrasi',
      aiReason:
        'Aspirasi positif penataan estetika lingkungan yang bersifat non-darurat untuk diagendakan bersama warga.',
    },
    {
      tier: 'low',
      label: 'Info Posyandu',
      title: 'Konfirmasi Jadwal Pelayanan Posyandu Balita & Pemeriksaan Tensi Lansia',
      description:
        'Mohon informasi apakah jadwal kegiatan Posyandu Balita dan pengecekan kesehatan lansia bulan ini tetap dilaksanakan pada hari Sabtu minggu kedua di Balai Posyandu RT 005.',
      whatsapp: '0813-4421-8870',
      latitude: -6.5967,
      longitude: 106.7953,
      locationName: 'Balai Posyandu Melati RT 005/RW 007, Kebon Kelapa, Bogor Tengah',
      score: 19,
      category: 'Pelayanan & Administrasi',
      aiReason:
        'Pertanyaan informasi jadwal kegiatan rutin kesehatan masyarakat tingkat RT.',
    },
  ],
};

export const ALL_AUTOFILL_PRESETS = [
  ...AUTOFILL_PRESETS.critical,
  ...AUTOFILL_PRESETS.medium,
  ...AUTOFILL_PRESETS.low,
];
