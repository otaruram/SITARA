import React, { useState, useEffect, useRef } from 'react';
import { Plus, X, Paperclip, Loader2, MapPin, Send, RefreshCw, AlertCircle, CheckCircle2, Clock, Trash2, Sparkles, Wand2 } from 'lucide-react';
import { calculateCivicTriage } from '../data/triageHelper';
import { AUTOFILL_PRESETS, ALL_AUTOFILL_PRESETS } from '../data/autofillPresets';
import { getCachedData, setCachedData, invalidateCachedData, fetchWithTimeout, getApiBaseUrl } from '../lib/appCache';

export default function DashboardWarga() {
  const userEmailKey = localStorage.getItem('email') || 'default_warga';
  const myCacheKey = `my_reports_${userEmailKey}`;

  const [showForm, setShowForm] = useState(true);
  const [reports, setReports] = useState(() => {
    const localSubmissions = JSON.parse(localStorage.getItem('sitara_citizen_submissions') || '[]');
    const cached = getCachedData(myCacheKey);
    const serverReports = cached?.data || [];
    const existingIds = new Set(serverReports.map(r => r.id));
    return [...localSubmissions.filter(r => !existingIds.has(r.id)), ...serverReports];
  });
  const [loadingData, setLoadingData] = useState(false);

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [file, setFile] = useState(null);

  const [whatsapp, setWhatsapp] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [locationName, setLocationName] = useState('');
  const [gettingLocation, setGettingLocation] = useState(false);

  // State khusus preset Auto-Fill agar fallback score akurat 100% sesuai pilihan
  const [activePreset, setActivePreset] = useState(null);
  const presetCursorRef = useRef({ all: 0, critical: 0, medium: 0, low: 0 });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchMyComplaints = async (forceOrEvent = false) => {
    const forceRefresh = forceOrEvent === true || Boolean(forceOrEvent && typeof forceOrEvent === 'object' && 'nativeEvent' in forceOrEvent);
    const localSubmissions = JSON.parse(localStorage.getItem('sitara_citizen_submissions') || '[]');
    const cached = getCachedData(myCacheKey);

    if (!forceRefresh && cached && !cached.expired) {
      const existingIds = new Set((cached.data || []).map(r => r.id));
      setReports([...localSubmissions.filter(r => !existingIds.has(r.id)), ...(cached.data || [])]);
    }

    const token = localStorage.getItem('token');
    if (!token) {
      setReports(localSubmissions);
      return;
    }

    if (forceRefresh) setLoadingData(true);
    try {
      const res = await fetchWithTimeout(`${getApiBaseUrl()}/api/complaints/my`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }, 5000);
      if (res.ok) {
        const data = await res.json();
        const serverReports = data.data || [];
        setCachedData(myCacheKey, serverReports, 15 * 60 * 1000);

        // Bersihkan item lokal sementara yang sudah tersimpan di server (berdasarkan judul sama)
        const serverTitles = new Set(serverReports.map(r => (r.title || '').trim().toLowerCase()));
        const remainingLocal = localSubmissions.filter(
          r => !serverReports.some(sr => sr.id === r.id) && !serverTitles.has((r.title || '').trim().toLowerCase())
        );
        if (remainingLocal.length !== localSubmissions.length) {
          localStorage.setItem('sitara_citizen_submissions', JSON.stringify(remainingLocal));
        }

        setReports([...remainingLocal, ...serverReports]);
      }
    } catch {
      // Gunakan cache lokal jika offline
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchMyComplaints(false);
  }, []);

  // Fungsi Tombol Auto-Fill
  const handleAutoFill = (tier = 'all') => {
    setError('');
    setSuccessMsg('');
    const pool = tier === 'all' ? ALL_AUTOFILL_PRESETS : (AUTOFILL_PRESETS[tier] || ALL_AUTOFILL_PRESETS);
    const idx = presetCursorRef.current[tier] % pool.length;
    presetCursorRef.current[tier] = idx + 1;

    const chosen = pool[idx];
    setTitle(chosen.title);
    setDesc(chosen.description);
    setWhatsapp(chosen.whatsapp);
    setLatitude(chosen.latitude);
    setLongitude(chosen.longitude);
    setLocationName(chosen.locationName);
    setActivePreset(chosen);
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      alert("Browser Anda tidak mendukung geolokasi.");
      return;
    }
    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        const geoKey = `geo_${lat.toFixed(3)}_${lng.toFixed(3)}`;
        const cachedGeo = getCachedData(geoKey);
        if (cachedGeo && !cachedGeo.expired) {
          setLocationName(cachedGeo.data);
          setGettingLocation(false);
          return;
        }
        try {
          const res = await fetchWithTimeout(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {}, 4000);
          const data = await res.json();
          const displayName = data.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          setLocationName(displayName);
          setCachedData(geoKey, displayName, 7 * 24 * 60 * 60 * 1000);
        } catch {
          setLocationName(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        }
        setGettingLocation(false);
      },
      (geoErr) => {
        alert("Gagal mendapatkan lokasi: " + geoErr.message);
        setGettingLocation(false);
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title || !desc) return;
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const token = localStorage.getItem('token');
      const userRt = localStorage.getItem('rt') || '005';
      const userRw = localStorage.getItem('rw') || '007';
      const userKel = localStorage.getItem('kelurahan') || 'Kebon Kelapa';
      const userKec = localStorage.getItem('kecamatan') || 'Bogor Tengah';
      const userKota = localStorage.getItem('kota') || 'KOTA BOGOR';
      const userName = localStorage.getItem('name') || 'Warga Terverifikasi';
      const userEmail = localStorage.getItem('email') || 'warga@sitara.biz.id';

      // 1. Tentukan skor AI (gunakan skor preset Auto-Fill jika cocok, atau NLP fallback cerdas)
      const isMatchingPreset =
        activePreset &&
        activePreset.title.trim() === title.trim();
      const computedTriage = isMatchingPreset
        ? { score: activePreset.score, category: activePreset.category, reason: activePreset.aiReason }
        : calculateCivicTriage(title, desc);

      let finalRecord = {
        id: `LAP-WARGA-${Date.now().toString().slice(-6)}`,
        title,
        description: desc,
        score: computedTriage.score,
        category: computedTriage.category,
        aiReason: computedTriage.reason,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
        whatsapp: whatsapp || '0812-8890-1122',
        attachment: null,
        latitude,
        longitude,
        isCitizenReport: true,
        user: {
          name: userName,
          email: userEmail,
          rt: userRt,
          rw: userRw,
          kelurahan: userKel,
        },
      };

      // 2. Kirim & simpan langsung ke PostgreSQL Database melalui API Backend
      let savedToDb = false;
      if (token) {
        try {
          const formData = new FormData();
          formData.append('title', title);
          formData.append('description', desc);
          if (file) formData.append('file', file);
          if (whatsapp) formData.append('whatsapp', whatsapp);
          if (latitude !== null && latitude !== undefined) formData.append('latitude', String(latitude));
          if (longitude !== null && longitude !== undefined) formData.append('longitude', String(longitude));
          formData.append('rt', userRt);
          formData.append('rw', userRw);
          formData.append('kelurahan', userKel);
          formData.append('kecamatan', userKec);
          formData.append('kota', userKota);
          formData.append('reporterName', userName);
          formData.append('presetScore', String(computedTriage.score));
          formData.append('presetCategory', computedTriage.category);
          formData.append('presetReason', computedTriage.reason);

          const res = await fetchWithTimeout(`${getApiBaseUrl()}/api/complaints`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData,
          }, 8000);

          if (res.ok) {
            const data = await res.json();
            if (data?.data?.id) {
              finalRecord = {
                ...finalRecord,
                ...data.data,
                isCitizenReport: true,
                user: data.data.user || finalRecord.user,
              };
              savedToDb = true;
            }
          }
        } catch (dbErr) {
          console.warn('Fallback penyimpanan lokal aktif:', dbErr);
        }
      }

      // 3. Simpan juga ke sinkronisasi lokal & invalidate cache RT agar langsung tampil di Dashboard Pak RT!
      invalidateCachedData('rt_reports_');
      invalidateCachedData('my_reports_');

      if (!savedToDb) {
        const localSubmissions = JSON.parse(localStorage.getItem('sitara_citizen_submissions') || '[]');
        localStorage.setItem('sitara_citizen_submissions', JSON.stringify([finalRecord, ...localSubmissions]));
      } else {
        // Simpan ke cache my_reports terbaru
        const prevServer = getCachedData(myCacheKey)?.data || [];
        setCachedData(myCacheKey, [finalRecord, ...prevServer.filter(r => r.id !== finalRecord.id)], 15 * 60 * 1000);
      }

      setReports(prev => [finalRecord, ...prev.filter(r => r.id !== finalRecord.id)]);

      setTitle('');
      setDesc('');
      setFile(null);
      setWhatsapp('');
      setLatitude(null);
      setLongitude(null);
      setLocationName('');
      setActivePreset(null);
      setSuccessMsg(
        savedToDb
          ? `Laporan berhasil disimpan ke Database (Skor Prioritas AI: ${finalRecord.score}) & langsung masuk ke Dashboard Pak RT!`
          : `Laporan berhasil dicatat (Skor Prioritas AI: ${finalRecord.score}) & diteruskan ke antrean Dashboard Pak RT!`
      );
    } catch (err) {
      setError(err.message || 'Gagal mengirim laporan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm("Yakin ingin membatalkan laporan pengaduan ini?")) return;
    try {
      const localSubmissions = JSON.parse(localStorage.getItem('sitara_citizen_submissions') || '[]');
      const updatedLocal = localSubmissions.filter(r => r.id !== id);
      localStorage.setItem('sitara_citizen_submissions', JSON.stringify(updatedLocal));
      const cached = getCachedData(myCacheKey);
      if (cached?.data) {
        setCachedData(myCacheKey, cached.data.filter(r => r.id !== id), 15 * 60 * 1000);
      }
      invalidateCachedData('rt_reports_');
      setReports(prev => prev.filter(r => r.id !== id));

      const token = localStorage.getItem('token');
      if (token && !String(id).startsWith('LAP-WARGA-')) {
        fetchWithTimeout(`${getApiBaseUrl()}/api/complaints/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        }, 5000).catch(() => {});
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const getStatusBadge = (status) => {
    switch((status || 'PENDING').toUpperCase()) {
      case 'PENDING': 
        return (
          <span className="font-mono-code text-[11px] font-bold text-stone-600 bg-stone-100 border border-stone-300 px-2.5 py-1 rounded inline-flex items-center gap-1">
            ● Antrean Menunggu
          </span>
        );
      case 'DIPROSES': 
        return (
          <span className="font-mono-code text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded inline-flex items-center gap-1">
            <Clock className="w-3 h-3 animate-spin" /> Dalam Tindakan RT
          </span>
        );
      case 'SELESAI': 
        return (
          <span className="font-mono-code text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Tuntas Selesai
          </span>
        );
      default: 
        return null;
    }
  };

  const getScoreBadge = (score) => {
    if (score >= 80) {
      return (
        <span className="font-mono-code font-bold text-xs bg-red-600 text-white px-2 py-0.5 rounded shadow-sm">
          Skor: {score} (Darurat)
        </span>
      );
    }
    if (score >= 40) {
      return (
        <span className="font-mono-code font-bold text-xs bg-amber-600 text-white px-2 py-0.5 rounded shadow-sm">
          Skor: {score} (Menengah)
        </span>
      );
    }
    return (
      <span className="font-mono-code font-bold text-xs bg-stone-200 text-stone-800 px-2 py-0.5 rounded">
        Skor: {score || 0} (Ringan)
      </span>
    );
  };

  return (
    <div className="space-y-8 pb-16">
      
      {/* Header Portal Warga */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 border-b border-hairline pb-6">
        <div className="space-y-1">
          <div className="font-mono-code text-xs text-orange-600 font-bold uppercase tracking-wider">
            Portal Swadaya & Layanan Warga
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl text-[var(--text-primary)] font-normal">
            Laporan Lingkungan Anda
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] font-mono-code">
            Kirimkan aduan fasilitas rusak, gangguan keamanan, atau situasi darurat langsung ke pengurus RT.
          </p>
        </div>

        <button 
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 bg-stone-900 hover:bg-orange-700 text-white font-mono-code text-xs sm:text-sm font-semibold px-5 py-2.5 rounded transition-colors shadow-sm cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4 text-orange-400" />}
          <span>{showForm ? 'Tutup Formulir' : 'Buat Laporan Baru'}</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-4 rounded border-2 border-emerald-300 bg-emerald-50 text-emerald-900 text-xs sm:text-sm font-mono-code flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 font-bold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')} className="text-emerald-700 hover:text-emerald-950 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Formulir Pelaporan (Material Style) */}
      {showForm && (
        <div className="p-6 sm:p-8 rounded border-2 border-hairline bg-[var(--bg-card)] space-y-6 shadow-xl animate-in slide-in-from-top-2 duration-200">
          <div className="border-b border-hairline pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)] font-bold">
                Formulir Laporan Pengaduan Warga
              </h2>
              <p className="text-xs text-[var(--text-muted)] font-mono-code mt-0.5">
                Sistem AI Triage otomatis menilai tingkat urgensi laporan dan menyimpannya ke database wilayah RT.
              </p>
            </div>
            <span className="self-start sm:self-auto font-mono-code text-[11px] bg-orange-50 text-orange-700 border border-orange-200 px-2.5 py-1 rounded font-bold inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-orange-600" />
              <span>AI Triage Aktif</span>
            </span>
          </div>

          {/* Panel Tombol Auto-Fill Cepat */}
          <div className="p-3.5 sm:p-4 rounded-lg border border-orange-300/70 bg-orange-50/40 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="font-mono-code text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 text-orange-600" />
                <span>Isi Cepat Otomatis (Auto-Fill Simulasi Laporan):</span>
              </div>
              {activePreset && (
                <span className="font-mono-code text-[11px] font-bold text-orange-700 bg-white border border-orange-200 px-2 py-0.5 rounded">
                  Preset: {activePreset.label} • Estimasi Skor {activePreset.score}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAutoFill('all')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 hover:bg-orange-700 text-white font-mono-code text-xs font-bold transition-colors shadow-sm cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-orange-400" />
                <span>Auto-Fill Acak</span>
              </button>

              <button
                type="button"
                onClick={() => handleAutoFill('critical')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white font-mono-code text-xs font-bold transition-colors shadow-sm cursor-pointer"
              >
                <span>🔴 Isi Darurat (≥80)</span>
              </button>

              <button
                type="button"
                onClick={() => handleAutoFill('medium')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-mono-code text-xs font-bold transition-colors shadow-sm cursor-pointer"
              >
                <span>🟡 Isi Menengah (40–79)</span>
              </button>

              <button
                type="button"
                onClick={() => handleAutoFill('low')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-mono-code text-xs font-bold transition-colors shadow-sm cursor-pointer"
              >
                <span>🟢 Isi Ringan (&lt;40)</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded text-xs font-mono-code flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            
            {/* Judul */}
            <div className="space-y-1.5">
              <label className="block text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Judul Masalah / Laporan <span className="text-red-500">*</span>
              </label>
              <input 
                type="text" 
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2.5 rounded border border-hairline bg-[var(--bg-surface)] text-[var(--text-primary)] text-base sm:text-sm focus:border-orange-600 focus:bg-[var(--bg-card)] transition-colors font-sans"
                placeholder="Misal: Kabel tiang listrik putus atau lampu jalan padam di gang 2"
                required
              />
            </div>
            
            {/* Kontak & Lokasi */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  Nomor WhatsApp Pelapor <span className="text-stone-400 font-normal">(Untuk konfirmasi RT)</span>
                </label>
                <input 
                  type="tel" 
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full px-4 py-2.5 rounded border border-hairline bg-[var(--bg-surface)] text-[var(--text-primary)] text-base sm:text-sm focus:border-orange-600 focus:bg-[var(--bg-card)] transition-colors font-mono-code"
                  placeholder="081234567890"
                />
              </div>
              
              <div className="space-y-1.5">
                <label className="block text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  Koordinat Lokasi GPS
                </label>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={gettingLocation}
                    className="w-full bg-[var(--bg-surface)] hover:bg-stone-200 text-[var(--text-primary)] px-4 py-2.5 rounded border border-hairline text-xs font-mono-code font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {gettingLocation ? <Loader2 className="w-4 h-4 animate-spin text-orange-600" /> : <MapPin className="w-4 h-4 text-orange-600" />}
                    <span>{gettingLocation ? 'Mendeteksi titik koordinat...' : 'Bagikan Titik Lokasi Saat Ini'}</span>
                  </button>
                  {locationName && (
                    <div className="text-[11px] font-mono-code text-[var(--text-muted)] bg-[var(--bg-surface)] p-2 rounded border border-hairline truncate">
                      📍 {locationName}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Deskripsi */}
            <div className="space-y-1.5">
              <label className="block text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Deskripsi Kronologi Kejadian <span className="text-red-500">*</span>
              </label>
              <textarea 
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                rows={4}
                className="w-full px-4 py-2.5 rounded border border-hairline bg-[var(--bg-surface)] text-[var(--text-primary)] text-base sm:text-sm focus:border-orange-600 focus:bg-[var(--bg-card)] transition-colors font-sans resize-none leading-relaxed"
                placeholder="Jelaskan kondisi secara faktual: waktu terlihat, dampak terhadap warga, potensi bahaya, dsb..."
                required
              />
            </div>

            {/* Lampiran */}
            <div className="space-y-1.5">
              <label className="block text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Lampirkan Bukti Foto Lapangan <span className="text-stone-400 font-normal">(Opsional)</span>
              </label>
              <input 
                type="file" 
                accept="image/*"
                onChange={(e) => {
                  const selectedFile = e.target.files[0];
                  setFile(selectedFile || null);
                  setError('');
                }}
                className="w-full text-xs font-mono-code text-[var(--text-muted)] file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-mono-code file:font-semibold file:bg-stone-900 file:text-stone-100 hover:file:bg-orange-700 cursor-pointer"
              />
            </div>

            {/* Submit Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-hairline">
              <span className="text-[11px] font-mono-code text-[var(--text-muted)]">
                * Disimpan otomatis ke Database & langsung masuk ke Dashboard Pak RT setempat.
              </span>
              <button 
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 bg-stone-900 hover:bg-orange-700 text-white px-7 py-3 rounded font-mono-code text-xs font-bold transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin text-orange-400" /> : <Send className="w-4 h-4 text-orange-400" />}
                <span>{submitting ? 'Menyimpan ke Database...' : 'Kirim Laporan Resmi'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Riwayat Laporan Saya */}
      <div className="rounded border border-hairline bg-[var(--bg-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-serif-display text-xl text-[var(--text-primary)] font-bold">
              Riwayat Pengaduan Terkirim
            </h2>
            <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
              ({reports.length} arsip)
            </span>
          </div>

          <button 
            onClick={fetchMyComplaints} 
            className="inline-flex items-center gap-1.5 text-xs font-mono-code text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Segarkan</span>
          </button>
        </div>
        
        {loadingData ? (
          <div className="p-16 text-center space-y-2 font-mono-code">
            <Loader2 className="w-7 h-7 animate-spin mx-auto text-orange-600" />
            <p className="text-xs text-[var(--text-muted)]">Memuat riwayat pengaduan...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="p-16 text-center space-y-2">
            <p className="font-serif-display text-xl text-[var(--text-primary)]">Belum Ada Pengaduan Tercatat</p>
            <p className="text-xs text-[var(--text-muted)] font-mono-code">
              Lingkungan Anda aman. Gunakan tombol Auto-Fill di atas untuk mencoba simulasi pengiriman laporan.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-hairline">
            {reports.map((report) => (
              <div key={report.id} className="p-6 space-y-3 hover:bg-[var(--bg-surface)] transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {getStatusBadge(report.status)}
                    {getScoreBadge(report.score)}
                  </div>
                  <span className="text-xs font-mono-code text-[var(--text-muted)]">
                    {new Date(report.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB
                  </span>
                </div>

                <div>
                  <h3 className="font-serif-display text-xl text-[var(--text-primary)] font-bold">
                    {report.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 font-sans leading-relaxed">
                    {report.description}
                  </p>
                </div>

                {report.aiReason && (
                  <div className="p-3 rounded border border-orange-500/20 bg-orange-50/30 text-xs font-mono-code text-stone-700">
                    <span className="font-bold text-orange-800">Evaluasi AI: </span>
                    <span>{report.aiReason}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs font-mono-code text-[var(--text-muted)]">
                  <div className="flex items-center gap-4">
                    {report.attachment && (
                      <a 
                        href={report.attachment} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="inline-flex items-center gap-1.5 text-stone-700 hover:underline font-bold"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>Lihat Bukti Foto</span>
                      </a>
                    )}
                  </div>

                  {report.status === 'PENDING' && (
                    <button 
                      onClick={() => handleCancel(report.id)}
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 font-mono-code font-medium hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Batalkan Laporan Ini</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
