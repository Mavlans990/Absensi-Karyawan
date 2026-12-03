/**
 * Logika Halaman Pemantauan Absensi Admin (Gaya Neo-Brutalism Retro)
 * Mengikuti screen_tabel_absensi.png & screen_pratinjau_tanda_tangan.png tanpa menyentuh Backend.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const {
    request,
    requireAdminAuth,
    getAdmin,
    clearSession,
    formatTanggalPendek,
    formatTanggalLengkap,
    escapeHtml,
    getInitials,
    renderStatusBadge,
    showToast
  } = window.AbsensiAPI;

  if (!requireAdminAuth()) return;

  // Highlight menu bawah Riwayat vs Status Tim sesuai query parameter visual
  const urlParams = new URLSearchParams(window.location.search);
  const navRiwayat = document.getElementById('bottom-nav-riwayat');
  const navTim = document.getElementById('bottom-nav-tim');
  if (urlParams.get('view') === 'tim' && navRiwayat && navTim) {
    navRiwayat.className =
      'flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold text-[#111111]/75 hover:text-[#111111] transition';
    navTim.className =
      'flex flex-col items-center justify-center gap-0.5 rounded-xl border-[2.5px] border-[#111111] bg-[#FFC567] py-1.5 text-[11px] font-extrabold uppercase text-[#111111] shadow-neo-sm';
  }

  let allEmployees = [];
  let attendanceRows = [];
  let serverToday = '';
  let currentSigRow = null;
  let activeSigTab = 'MASUK';

  // Profil & Logout
  const adminNameEl = document.getElementById('admin-display-name');
  const btnLogout = document.getElementById('btn-admin-logout');
  const btnRefreshLive = document.getElementById('btn-refresh-live');

  // KPI
  const kpiTotalEl = document.getElementById('kpi-total');
  const kpiEmpCountEl = document.getElementById('kpi-emp-count');
  const kpiHadirEl = document.getElementById('kpi-hadir');
  const kpiHadirPctEl = document.getElementById('kpi-hadir-pct');
  const kpiTerlambatEl = document.getElementById('kpi-terlambat');
  const kpiLeaveEl = document.getElementById('kpi-leave');
  const serverInfoEl = document.getElementById('server-date-badge');

  // Filter
  const filterDateInput = document.getElementById('filter-date');
  const btnQuickToday = document.getElementById('btn-quick-today');
  const btnQuickYesterday = document.getElementById('btn-quick-yesterday');
  const btnQuickAllDates = document.getElementById('btn-quick-all-dates');
  const filterEmployeeSelect = document.getElementById('filter-employee');
  const filterSearchInput = document.getElementById('filter-search');
  const filterStatusInput = document.getElementById('filter-status');
  const statusPillsBar = document.getElementById('status-pills-bar');
  const btnResetFilters = document.getElementById('btn-reset-filters');
  const btnExportCsv = document.getElementById('btn-export-csv');

  // List Container
  const listContainerEl = document.getElementById('attendance-table-body');
  const tableSubtitleEl = document.getElementById('table-result-info');

  // Modal Pratinjau Tanda Tangan
  const sigModal = document.getElementById('signature-preview-modal');
  const sigModalInitialsEl = document.getElementById('sig-modal-initials');
  const sigModalNameEl = document.getElementById('sig-modal-employee-name');
  const sigModalCodeEl = document.getElementById('sig-modal-employee-code');
  const sigModalMetaEl = document.getElementById('sig-modal-meta');
  const sigModalStatusBoxEl = document.getElementById('sig-modal-status');
  const sigActiveTypeEl = document.getElementById('sig-active-type-label');
  const sigActiveTimeEl = document.getElementById('sig-active-time-label');
  const btnSigTabMasuk = document.getElementById('btn-sig-tab-masuk');
  const btnSigTabPulang = document.getElementById('btn-sig-tab-pulang');
  const sigPreviewBox = document.getElementById('sig-canvas-preview-box');
  const sigFilePathText = document.getElementById('sig-file-path-text');
  const btnDownloadSigPng = document.getElementById('btn-download-sig-png');
  const btnCloseSigModal = document.getElementById('btn-close-sig-modal');
  const btnDoneSigModal = document.getElementById('btn-done-sig-modal');

  // Modal Input Izin / Sakit
  const btnOpenLeaveModal = document.getElementById('btn-open-leave-modal');
  const leaveModal = document.getElementById('leave-status-modal');
  const leaveForm = document.getElementById('leave-status-form');
  const leaveEmployeeSelect = document.getElementById('leave-employee-id');
  const leaveDateInput = document.getElementById('leave-date');
  const leaveStatusSelect = document.getElementById('leave-status-value');
  const leaveErrorEl = document.getElementById('leave-form-error');
  const btnCloseLeaveModal = document.getElementById('btn-close-leave-modal');
  const btnCancelLeaveModal = document.getElementById('btn-cancel-leave-modal');
  const btnSubmitLeave = document.getElementById('btn-submit-leave');

  const adminProfile = getAdmin();
  if (adminProfile && adminNameEl) {
    adminNameEl.textContent = adminProfile.username ? `ADMIN: ${adminProfile.username}` : 'ADMIN';
  }

  btnLogout.addEventListener('click', () => {
    clearSession();
    window.location.href = '/admin/login';
  });

  function getYesterdayDateStr(todayStr) {
    if (!todayStr) return '';
    const [y, m, d] = todayStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d - 1));
    return dt.toISOString().slice(0, 10);
  }

  function updateQuickPillsUI() {
    const val = filterDateInput.value;
    const yesterday = getYesterdayDateStr(serverToday);
    const activeCls =
      'rounded-full border-[2.5px] border-[#111111] bg-[#552CB7] px-3.5 py-1 text-xs font-extrabold text-white shadow-neo-sm transition';
    const idleCls =
      'rounded-full border-[2.5px] border-[#111111] bg-white px-3.5 py-1 text-xs font-extrabold text-[#111111] shadow-neo-sm transition';

    btnQuickToday.className = val && val === serverToday ? activeCls : idleCls;
    btnQuickYesterday.className = val && val === yesterday ? activeCls : idleCls;
    btnQuickAllDates.className = !val ? activeCls : idleCls;

    const currentStatus = filterStatusInput.value || 'Semua';
    statusPillsBar.querySelectorAll('.status-pill-btn').forEach((btn) => {
      if (btn.dataset.status === currentStatus) {
        btn.className =
          'status-pill-btn shrink-0 rounded-full border-[2.5px] border-[#111111] bg-[#FFC567] px-3.5 py-1 text-xs font-extrabold uppercase text-[#111111] shadow-neo-sm';
      } else {
        btn.className =
          'status-pill-btn shrink-0 rounded-full border-[2.5px] border-[#111111] bg-white px-3.5 py-1 text-xs font-extrabold uppercase text-[#111111]';
      }
    });
  }

  // Ambil daftar karyawan dari server dan isi dropdown filter
  async function loadEmployeesDropdown() {
    try {
      const res = await request('/admin/employees', { auth: true });
      allEmployees = Array.isArray(res.data) ? res.data : [];
      kpiEmpCountEl.textContent = `/ ${allEmployees.length} staf`;

      filterEmployeeSelect.innerHTML = [
        '<option value="">Semua Karyawan</option>',
        ...allEmployees.map(
          (emp) =>
            `<option value="${emp.id}">${escapeHtml(emp.employee_code)} — ${escapeHtml(emp.full_name)}</option>`
        )
      ].join('');

      const activeEmployees = allEmployees.filter((e) => Number(e.is_active) === 1);
      leaveEmployeeSelect.innerHTML = [
        '<option value="">Pilih karyawan aktif...</option>',
        ...activeEmployees.map(
          (emp) =>
            `<option value="${emp.id}">${escapeHtml(emp.employee_code)} — ${escapeHtml(emp.full_name)}</option>`
        )
      ].join('');
    } catch (error) {
      showToast(error.message || 'Gagal memuat daftar karyawan.', 'error');
    }
  }

  async function loadAttendances() {
    listContainerEl.innerHTML = `
      <div class="neo-card p-8 text-center text-sm font-extrabold text-[#111111]/70">
        Memuat data riwayat kehadiran dari server...
      </div>
    `;

    try {
      const params = new URLSearchParams();
      if (filterDateInput.value) params.set('date', filterDateInput.value);
      if (filterEmployeeSelect.value) params.set('employee_id', filterEmployeeSelect.value);
      if (filterStatusInput.value && filterStatusInput.value !== 'Semua') {
        params.set('status', filterStatusInput.value);
      }
      if (filterSearchInput.value.trim()) {
        params.set('search', filterSearchInput.value.trim());
      }

      const queryStr = params.toString() ? `?${params.toString()}` : '';
      const res = await request(`/admin/attendances${queryStr}`, { auth: true });

      if (res.server_date) {
        serverToday = res.server_date;
        serverInfoEl.textContent = `Server WIB Aktif • ${formatTanggalPendek(res.server_date)}`;
        if (!leaveDateInput.value) {
          leaveDateInput.value = res.server_date;
        }
      }

      updateQuickPillsUI();

      attendanceRows = Array.isArray(res.data) ? res.data : [];
      const summary = res.summary || {
        total: attendanceRows.length,
        hadir: 0,
        terlambat: 0,
        izin: 0,
        sakit: 0
      };

      kpiTotalEl.textContent = summary.total;
      kpiHadirEl.textContent = summary.hadir;
      kpiTerlambatEl.textContent = summary.terlambat;
      kpiLeaveEl.textContent = (summary.izin || 0) + (summary.sakit || 0);

      const pct = summary.total > 0 ? Math.round((summary.hadir / summary.total) * 1000) / 10 : 0;
      // kpiHadirPctEl.textContent = `${pct}%`;

      tableSubtitleEl.textContent = `${attendanceRows.length} Baris`;
      renderAttendanceCards();
    } catch (error) {
      listContainerEl.innerHTML = `
        <div class="rounded-2xl border-[3px] border-[#111111] bg-[#FD5A46] p-6 text-center text-sm font-extrabold text-white shadow-neo">
          ${escapeHtml(error.message || 'Gagal memuat data absensi.')}
        </div>
      `;
    }
  }

  function getAvatarColorClass(status) {
    if (status === 'Hadir') return 'bg-[#00995E] text-white';
    if (status === 'Terlambat') return 'bg-[#FFC567] text-[#111111]';
    if (status === 'Izin') return 'bg-[#058CD7] text-white';
    if (status === 'Sakit') return 'bg-[#FB7DA8] text-[#111111]';
    return 'bg-[#552CB7] text-white';
  }

  function renderAttendanceCards() {
    if (attendanceRows.length === 0) {
      listContainerEl.innerHTML = `
        <div class="neo-card p-8 text-center">
          <p class="text-base font-extrabold uppercase text-[#111111]">TIDAK ADA DATA ABSENSI</p>
          <p class="mt-1 text-xs font-semibold text-[#111111]/70">
            Belum ada catatan kehadiran yang sesuai dengan filter tanggal, karyawan, atau status aktif.
          </p>
        </div>
      `;
      return;
    }

    listContainerEl.innerHTML = attendanceRows
      .map((row, idx) => {
        const isLeave = row.status === 'Izin' || row.status === 'Sakit';
        const isLate = row.status === 'Terlambat';
        const hasAnySignature = Boolean(row.signature_masuk || row.signature_pulang);
        const initials = getInitials(row.full_name);
        const avatarCls = getAvatarColorClass(row.status);

        const timeBoxHtml = isLeave
          ? `
            <div class="rounded-xl border-2 border-[#111111] bg-[#FFF8EC] p-3 flex items-center justify-between gap-2">
              <span class="text-xs font-extrabold text-[#111111]">Keterangan Ketidakhadiran Harian</span>
              <span class="rounded-full border-2 border-[#111111] ${row.status === 'Izin' ? 'bg-[#00995E] text-white' : 'bg-[#552CB7] text-white'} px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                Tercatat Admin
              </span>
            </div>
          `
          : `
            <div class="rounded-xl border-2 border-[#111111] bg-[#FFF8EC] p-3 grid grid-cols-2 gap-3">
              <div>
                <span class="block text-[10px] font-extrabold uppercase ${isLate ? 'text-[#FD5A46]' : 'text-[#111111]/65'}">
                  ${isLate ? 'JAM MASUK (TELAT)' : 'JAM MASUK'}
                </span>
                <span class="mt-0.5 block text-sm font-extrabold ${isLate ? 'text-[#FD5A46]' : 'text-[#111111]'}">
                  ${row.jam_masuk ? `${escapeHtml(row.jam_masuk)} WIB` : '&mdash;'}
                </span>
              </div>
              <div>
                <span class="block text-[10px] font-extrabold uppercase text-[#111111]/65">JAM PULANG</span>
                <span class="mt-0.5 block text-sm font-extrabold ${row.jam_pulang ? 'text-[#111111]' : 'text-[#111111]/50'}">
                  ${row.jam_pulang ? `${escapeHtml(row.jam_pulang)} WIB` : 'Belum Checkout'}
                </span>
              </div>
            </div>
          `;

        const actionBtnHtml = hasAnySignature
          ? `
            <button
              type="button"
              data-row-index="${idx}"
              class="btn-preview-signature neo-btn-sm bg-[#FFC567] px-3.5 py-1.5 text-[11px] uppercase text-[#111111]"
            >
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                 <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                 <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
               </svg>LIHAT TTD
            </button>
          `
          : `
            <span class="rounded-lg border-2 border-[#111111] bg-[#FFF8EC] px-3 py-1 text-[11px] font-bold text-[#111111]/65">
              Tanpa Presensi
            </span>
          `;

        return `
          <article class="neo-card-purple p-4 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#111111] ${avatarCls} text-xs font-extrabold">
                  ${escapeHtml(initials)}
                </div>
                <div class="min-w-0">
                  <h4 class="truncate text-base font-extrabold text-[#111111]">${escapeHtml(row.full_name)}</h4>
                  <p class="text-xs font-bold text-[#111111]/70">
                    ${escapeHtml(row.employee_code)} &bull; ${escapeHtml(formatTanggalPendek(row.attendance_date))}
                  </p>
                </div>
              </div>
              <div class="shrink-0">
                ${renderStatusBadge(row.status)}
              </div>
            </div>

            ${timeBoxHtml}

            <div class="flex items-center justify-between gap-2 pt-0.5">
              <span class="text-xs font-bold text-[#111111]/70 truncate">
                &#128197; ${escapeHtml(formatTanggalLengkap(row.attendance_date))}
              </span>
              ${actionBtnHtml}
            </div>
          </article>
        `;
      })
      .join('');
  }

  // =========================================================================
  // Modal Verifikasi Tanda Tangan Digital
  // =========================================================================
  function renderActiveSignatureTab() {
    if (!currentSigRow) return;

    const activeCls =
      'rounded-xl border-[2.5px] border-[#111111] bg-[#FFC567] py-2 text-xs font-extrabold uppercase text-[#111111] shadow-neo-sm';
    const idleCls =
      'rounded-xl border-[2.5px] border-[#111111] bg-white py-2 text-xs font-extrabold uppercase text-[#111111]';

    btnSigTabMasuk.className = activeSigTab === 'MASUK' ? activeCls : idleCls;
    btnSigTabPulang.className = activeSigTab === 'PULANG' ? activeCls : idleCls;

    const isMasuk = activeSigTab === 'MASUK';
    const sigPath = isMasuk ? currentSigRow.signature_masuk : currentSigRow.signature_pulang;
    const jam = isMasuk ? currentSigRow.jam_masuk : currentSigRow.jam_pulang;

    sigActiveTypeEl.textContent = isMasuk ? 'Masuk' : 'Pulang';
    sigActiveTimeEl.textContent = jam ? `${jam} WIB` : 'Belum tercatat';

    if (sigPath) {
      sigPreviewBox.innerHTML = `
        <img
          src="${escapeHtml(sigPath)}"
          alt="Tanda tangan ${isMasuk ? 'Masuk' : 'Pulang'} ${escapeHtml(currentSigRow.full_name)}"
          class="max-h-36 w-auto mx-auto object-contain"
        />
      `;
      // sigFilePathText.textContent = sigPath;
      btnDownloadSigPng.href = sigPath;
      btnDownloadSigPng.setAttribute('download', sigPath.split('/').pop() || 'tanda-tangan.png');
      btnDownloadSigPng.classList.remove('pointer-events-none', 'opacity-50');
    } else {
      sigPreviewBox.innerHTML = `
        <p class="py-8 text-center text-xs font-bold text-[#111111]/55">
          Belum ada berkas tanda tangan ${isMasuk ? 'Masuk' : 'Pulang'} untuk tanggal ini.
        </p>
      `;
      // sigFilePathText.textContent = 'Belum tersedia';
      btnDownloadSigPng.href = '#';
      btnDownloadSigPng.classList.add('pointer-events-none', 'opacity-50');
    }
  }

  function openSignatureModal(row) {
    currentSigRow = row;
    activeSigTab = row.signature_masuk ? 'MASUK' : 'PULANG';

    sigModalInitialsEl.textContent = getInitials(row.full_name);
    sigModalNameEl.textContent = row.full_name;
    sigModalCodeEl.textContent = row.employee_code;
    sigModalMetaEl.textContent = formatTanggalPendek(row.attendance_date);

    let statusBg = 'bg-[#00995E] text-white';
    let statusText = row.status === 'Hadir' ? 'Tepat Waktu' : row.status;
    if (row.status === 'Terlambat') statusBg = 'bg-[#FD5A46] text-white';
    else if (row.status === 'Izin') statusBg = 'bg-[#058CD7] text-white';
    else if (row.status === 'Sakit') statusBg = 'bg-[#FB7DA8] text-[#111111]';

    sigModalStatusBoxEl.className = `rounded-xl border-2 border-[#111111] ${statusBg} p-2.5 flex flex-col justify-center`;
    sigModalStatusBoxEl.innerHTML = `
      <span class="block text-[10px] font-extrabold uppercase opacity-90">STATUS</span>
      <span class="text-xs font-extrabold">${escapeHtml(statusText)}</span>
    `;

    renderActiveSignatureTab();
    sigModal.classList.remove('hidden');
  }

  btnSigTabMasuk.addEventListener('click', () => {
    activeSigTab = 'MASUK';
    renderActiveSignatureTab();
  });

  btnSigTabPulang.addEventListener('click', () => {
    activeSigTab = 'PULANG';
    renderActiveSignatureTab();
  });

  listContainerEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-preview-signature');
    if (!btn) return;
    const idx = Number(btn.dataset.rowIndex);
    const row = attendanceRows[idx];
    if (row) openSignatureModal(row);
  });

  function closeSigModal() {
    sigModal.classList.add('hidden');
  }

  btnCloseSigModal.addEventListener('click', closeSigModal);
  btnDoneSigModal.addEventListener('click', closeSigModal);
  sigModal.addEventListener('click', (e) => {
    if (e.target === sigModal) closeSigModal();
  });

  // =========================================================================
  // Ekspor CSV (Sisi Klien, tanpa menyentuh Backend)
  // =========================================================================
  btnExportCsv.addEventListener('click', () => {
    if (attendanceRows.length === 0) {
      showToast('Tidak ada data absensi untuk diekspor ke CSV.', 'warning');
      return;
    }

    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Tanggal', 'Kode Karyawan', 'Nama Lengkap', 'Jam Masuk', 'Jam Pulang', 'Status'];
    const lines = [
      headers.map(csvEscape).join(','),
      ...attendanceRows.map((r) =>
        [
          r.attendance_date,
          r.employee_code,
          r.full_name,
          r.jam_masuk || '-',
          r.jam_pulang || '-',
          r.status
        ]
          .map(csvEscape)
          .join(',')
      )
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rekap-absensi-${filterDateInput.value || 'semua'}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Berkas CSV rekap kehadiran berhasil diunduh!', 'success');
  });

  // =========================================================================
  // Event Filter & Sinkronisasi
  // =========================================================================
  filterDateInput.addEventListener('change', loadAttendances);
  filterEmployeeSelect.addEventListener('change', loadAttendances);

  let searchDebounce = null;
  filterSearchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(loadAttendances, 220);
  });

  statusPillsBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.status-pill-btn');
    if (!btn) return;
    filterStatusInput.value = btn.dataset.status || 'Semua';
    loadAttendances();
  });

  btnQuickToday.addEventListener('click', () => {
    if (serverToday) {
      filterDateInput.value = serverToday;
      loadAttendances();
    }
  });

  btnQuickYesterday.addEventListener('click', () => {
    const y = getYesterdayDateStr(serverToday);
    if (y) {
      filterDateInput.value = y;
      loadAttendances();
    }
  });

  btnQuickAllDates.addEventListener('click', () => {
    filterDateInput.value = '';
    loadAttendances();
  });

  btnResetFilters.addEventListener('click', () => {
    filterDateInput.value = '';
    filterEmployeeSelect.value = '';
    filterSearchInput.value = '';
    filterStatusInput.value = 'Semua';
    loadAttendances();
  });

  btnRefreshLive.addEventListener('click', async () => {
    await loadAttendances();
    showToast('Data kehadiran berhasil disinkronkan!', 'info');
  });

  // =========================================================================
  // Modal Catat Izin / Sakit
  // =========================================================================
  function closeLeaveModal() {
    leaveModal.classList.add('hidden');
    leaveErrorEl.classList.add('hidden');
    leaveErrorEl.textContent = '';
  }

  btnOpenLeaveModal.addEventListener('click', () => {
    leaveErrorEl.classList.add('hidden');
    if (serverToday && !leaveDateInput.value) {
      leaveDateInput.value = serverToday;
    }
    leaveModal.classList.remove('hidden');
  });

  btnCloseLeaveModal.addEventListener('click', closeLeaveModal);
  btnCancelLeaveModal.addEventListener('click', closeLeaveModal);
  leaveModal.addEventListener('click', (e) => {
    if (e.target === leaveModal) closeLeaveModal();
  });

  leaveForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    leaveErrorEl.classList.add('hidden');

    const empId = Number(leaveEmployeeSelect.value);
    const dateVal = leaveDateInput.value;
    const statusVal = leaveStatusSelect.value;

    if (!empId || !dateVal || !statusVal) {
      leaveErrorEl.textContent = 'Karyawan, tanggal, dan status wajib dipilih.';
      leaveErrorEl.classList.remove('hidden');
      return;
    }

    btnSubmitLeave.disabled = true;
    btnSubmitLeave.textContent = 'Menyimpan...';

    try {
      const res = await request('/admin/attendances/leave', {
        method: 'POST',
        auth: true,
        body: {
          employee_id: empId,
          attendance_date: dateVal,
          status: statusVal
        }
      });
      showToast(res.message || 'Status berhasil dicatat.', 'success');
      closeLeaveModal();
      leaveEmployeeSelect.value = '';
      await loadAttendances();
    } catch (error) {
      leaveErrorEl.textContent = error.message || 'Gagal menyimpan catatan Izin/Sakit.';
      leaveErrorEl.classList.remove('hidden');
    } finally {
      btnSubmitLeave.disabled = false;
      btnSubmitLeave.textContent = 'Simpan Status';
    }
  });

  await loadEmployeesDropdown();
  await loadAttendances();
});
