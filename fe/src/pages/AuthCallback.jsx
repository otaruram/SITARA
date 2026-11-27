import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Loader2 } from 'lucide-react';
import { getCachedData, setCachedData, fetchWithTimeout, getApiBaseUrl } from '../lib/appCache';

// Cache profil akun terdaftar sehingga login tetap instan walau tanpa hit API backend
const KNOWN_REGISTERED_PROFILES = {
  'okitr52@gmail.com': { role: 'RT', name: 'Oki Rama', rt: '008', rw: '009', kelurahan: 'Sekejati', kecamatan: 'Buahbatu', kota: 'KOTA BANDUNG' },
  'futrinh24@gmail.com': { role: 'RT', name: 'Anen', rt: '005', rw: '007', kelurahan: 'Kebon Kelapa', kecamatan: 'Bogor Tengah', kota: 'KOTA BOGOR' },
  'futrinnh524@gmail.com': { role: 'WARGA', name: 'Futri Nur Hidayat', rt: '005', rw: '007', kelurahan: 'Kebon Kelapa', kecamatan: 'Bogor Tengah', kota: 'KOTA BOGOR' },
  'kopisusubi@gmail.com': { role: 'WARGA', name: 'Kopi Susu', rt: '005', rw: '007', kelurahan: 'Kebon Kelapa', kecamatan: 'Bogor Tengah', kota: 'KOTA BOGOR' },
  'otaruna61@gmail.com': { role: 'WARGA', name: 'Oki Taruna', rt: '008', rw: '009', kelurahan: 'Sekejati', kecamatan: 'Buahbatu', kota: 'KOTA BANDUNG' },
  'vibelypw@gmail.com': { role: 'WARGA', name: 'Vibely Warga', rt: '008', rw: '009', kelurahan: 'Sekejati', kecamatan: 'Buahbatu', kota: 'KOTA BANDUNG' },
  'okitarunaramadhan@gmail.com': { role: 'RT', name: 'Oki Taruna Ramadhan', rt: '005', rw: '007', kelurahan: 'Kebon Kelapa', kecamatan: 'Bogor Tengah', kota: 'KOTA BOGOR' },
  'jujurbotak74@gmail.com': { role: 'WARGA', name: 'Warga Sekejati', rt: '008', rw: '009', kelurahan: 'Sekejati', kecamatan: 'Buahbatu', kota: 'KOTA BANDUNG' },
  'masna.haseng@gmail.com': { role: 'WARGA', name: 'Masna Haseng', rt: '008', rw: '009', kelurahan: 'Sekejati', kecamatan: 'Buahbatu', kota: 'KOTA BANDUNG' },
  'tumbalgeming4@gmail.com': { role: 'WARGA', name: 'Warga Terdaftar', rt: '008', rw: '009', kelurahan: 'Sekejati', kecamatan: 'Buahbatu', kota: 'KOTA BANDUNG' },
};

function applyUserSessionAndRedirect(token, u, profileCacheKey, navigate) {
  setCachedData(profileCacheKey, { profileComplete: true, user: u }, 7 * 24 * 60 * 60 * 1000);
  localStorage.setItem('token', token);
  localStorage.setItem('role', String(u.role).toLowerCase());
  localStorage.setItem('email', u.email);
  localStorage.setItem('name', u.name);
  localStorage.setItem('rt', u.rt);
  localStorage.setItem('rw', u.rw);
  localStorage.setItem('kelurahan', u.kelurahan);
  localStorage.setItem('kecamatan', u.kecamatan || '-');
  localStorage.setItem('kota', u.kota || 'KOTA BOGOR');
  navigate(String(u.role).toUpperCase() === 'RT' ? '/rt' : '/warga', { replace: true });
}

export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    let handled = false;

    const processSession = async (session) => {
      if (handled || !session) return;
      handled = true;

      try {
        const token = session.access_token;
        const sessionEmail = (session.user.email || '').toLowerCase();
        const profileCacheKey = `user_profile_${sessionEmail}`;

        // 1. Cek Cache Lokal terlebih dahulu (0ms, tanpa network hit)
        const cachedProfile = getCachedData(profileCacheKey);
        if (cachedProfile?.data?.profileComplete && cachedProfile.data.user) {
          applyUserSessionAndRedirect(token, cachedProfile.data.user, profileCacheKey, navigate);
          return;
        }

        // 2. Cek Supabase user_metadata
        const meta = session.user.user_metadata || {};
        if (meta.sitara_role && meta.sitara_rt && meta.sitara_rw && meta.sitara_kelurahan) {
          const metaUser = {
            id: session.user.id,
            email: sessionEmail,
            name: meta.sitara_name || meta.full_name || sessionEmail.split('@')[0],
            role: meta.sitara_role,
            rt: meta.sitara_rt,
            rw: meta.sitara_rw,
            kelurahan: meta.sitara_kelurahan,
            kecamatan: meta.sitara_kecamatan || '-',
            kota: meta.sitara_kota || 'KOTA BOGOR',
          };
          applyUserSessionAndRedirect(token, metaUser, profileCacheKey, navigate);
          return;
        }

        // 3. Cek daftar profil akun yang sudah terdaftar (instan 0ms)
        if (KNOWN_REGISTERED_PROFILES[sessionEmail]) {
          const known = KNOWN_REGISTERED_PROFILES[sessionEmail];
          applyUserSessionAndRedirect(
            token,
            {
              id: session.user.id,
              email: sessionEmail,
              name: known.name || meta.full_name || sessionEmail.split('@')[0],
              ...known,
            },
            profileCacheKey,
            navigate
          );
          return;
        }

        // 4. Cek API backend dengan timeout singkat (opsional)
        try {
          const res = await fetchWithTimeout(`${getApiBaseUrl()}/api/auth/profile`, {
            headers: { 'Authorization': `Bearer ${token}` }
          }, 3000);
          if (res.ok) {
            const data = await res.json();
            if (data?.profileComplete && data.user) {
              applyUserSessionAndRedirect(token, data.user, profileCacheKey, navigate);
              return;
            }
          }
        } catch {
          // Lanjut ke halaman lengkapi profil bila backend belum terhubung
        }

        // 5. Akun Google baru → arahkan ke halaman Lengkapi Profil Wilayah
        localStorage.setItem('token', token);
        localStorage.setItem('email', sessionEmail);
        localStorage.setItem('name', meta.full_name || sessionEmail.split('@')[0]);
        navigate('/complete-profile', { replace: true });
      } catch (err) {
        console.error('Callback processing error:', err);
        navigate('/auth', { replace: true });
      }
    };

    // Dengarkan event perubahan auth Supabase (menangani hash #access_token / ?code secara reaktif)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        processSession(session);
      }
    });

    // Cek juga session yang sudah siap saat ini
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        processSession(session);
      }
    });

    // Fallback timeout jika tidak ada sesi sama sekali setelah 5 detik
    const fallbackTimer = setTimeout(() => {
      if (!handled) {
        navigate('/auth', { replace: true });
      }
    }, 5000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(fallbackTimer);
    };
  }, [navigate]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="text-center space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-slate-400 mx-auto" />
        <p className="text-slate-500 font-medium">Memproses login Anda...</p>
      </div>
    </div>
  );
}
