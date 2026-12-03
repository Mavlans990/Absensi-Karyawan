/**
 * Klien REST API & Utilitas Sesi untuk Aplikasi Absensi Karyawan (Gaya Neo-Brutalism Retro)
 * Seluruh pemanggilan API menggunakan path relatif (/api & /uploads) menuju Backend REST API (port 4000).
 */
(function () {
  const TOKEN_KEY = 'absensi_admin_jwt_token';
  const ADMIN_INFO_KEY = 'absensi_admin_profile';

  const BULAN_PENDEK = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  const BULAN_PANJANG = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const HARI_INDO = [
    'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'
  ];

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function getAdmin() {
    try {
      const raw = localStorage.getItem(ADMIN_INFO_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setSession(token, admin) {
    localStorage.setItem(TOKEN_KEY, token);
    if (admin) {
      localStorage.setItem(ADMIN_INFO_KEY, JSON.stringify(admin));
    }
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_INFO_KEY);
  }

  async function request(endpoint, { method = 'GET', body = null, auth = false, redirectOn401 = true } = {}) {
    const headers = {
      Accept: 'application/json'
    };

    if (body !== null) {
      headers['Content-Type'] = 'application/json';
    }

    if (auth) {
      const token = getToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const response = await fetch(`/api${endpoint}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined
    });

    let payload = {};
    try {
      payload = await response.json();
    } catch (_) {
      payload = {};
    }

    if (response.status === 401 && auth && redirectOn401) {
      clearSession();
      window.location.href = '/admin/login';
      const err = new Error(payload.message || 'Sesi telah berakhir. Silakan login kembali.');
      err.status = 401;
      throw err;
    }

    if (!response.ok) {
      const err = new Error(payload.message || `Permintaan gagal (HTTP ${response.status}).`);
      err.status = response.status;
      err.payload = payload;
      throw err;
    }

    return payload;
  }

  function requireAdminAuth() {
    const token = getToken();
    if (!token) {
      window.location.replace('/admin/login');
      return false;
    }
    return true;
  }

  function formatTanggalPendek(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
    const [y, m, d] = dateStr.split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${BULAN_PENDEK[m - 1]} ${y}`;
  }

  function formatTanggalLengkap(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
    const [y, m, d] = dateStr.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, d));
    const hari = HARI_INDO[utcDate.getUTCDay()];
    return `${hari}, ${d} ${BULAN_PANJANG[m - 1]} ${y}`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(fullName) {
    const parts = String(fullName || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return 'KR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function renderStatusBadge(status, opts = {}) {
    const normalized = String(status || '').trim();
    const detailed = Boolean(opts.detailed);
    if (normalized === 'Hadir') {
      return `<span class="neo-pill bg-[#00995E] text-white"><span class="h-2 w-2 rounded-full bg-white border border-[#111111]"></span>${detailed ? 'Hadir (Tepat Waktu)' : 'TEPAT WAKTU'}</span>`;
    }
    if (normalized === 'Terlambat') {
      return `<span class="neo-pill bg-[#FD5A46] text-white"><span class="h-2 w-2 rounded-full bg-[#FFC567] border border-[#111111]"></span>TERLAMBAT</span>`;
    }
    if (normalized === 'Izin') {
      return `<span class="neo-pill bg-[#058CD7] text-white"><span class="h-2 w-2 rounded-full bg-white border border-[#111111]"></span>IZIN</span>`;
    }
    if (normalized === 'Sakit') {
      return `<span class="neo-pill bg-[#FB7DA8] text-[#111111]"><span class="h-2 w-2 rounded-full bg-white border border-[#111111]"></span>SAKIT</span>`;
    }
    return `<span class="neo-pill bg-[#FFF8EC] text-[#111111]">${escapeHtml(normalized || '-')}</span>`;
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('stitch-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'stitch-toast-container';
      container.className = 'fixed bottom-24 left-1/2 -translate-x-1/2 z-[120] flex w-full max-w-md flex-col gap-2.5 px-4';
      document.body.appendChild(container);
    }

    const styles = {
      success: 'bg-[#00995E] text-white',
      error: 'bg-[#FD5A46] text-white',
      warning: 'bg-[#FFC567] text-[#111111]',
      info: 'bg-[#058CD7] text-white'
    };

    const toast = document.createElement('div');
    toast.className = `flex items-center justify-between gap-3 rounded-2xl border-[3px] border-[#111111] px-4 py-3.5 text-sm font-extrabold shadow-neo transition-all duration-200 ${styles[type] || styles.info}`;
    toast.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-white text-[#111111] text-xs font-black">
          ${type === 'error' ? '!' : '&check;'}
        </span>
        <span class="leading-snug">${escapeHtml(message)}</span>
      </div>
      <button type="button" class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#111111] bg-black/15 hover:bg-black/25 font-black leading-none" aria-label="Tutup">&times;</button>
    `;

    toast.querySelector('button').addEventListener('click', () => toast.remove());
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 220);
    }, 4000);
  }

  window.AbsensiAPI = {
    request,
    getToken,
    getAdmin,
    setSession,
    clearSession,
    requireAdminAuth,
    formatTanggalPendek,
    formatTanggalLengkap,
    escapeHtml,
    getInitials,
    renderStatusBadge,
    showToast
  };
})();
