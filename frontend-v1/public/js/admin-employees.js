/**
 * Logika Halaman Manajemen Data Master Karyawan (Gaya Neo-Brutalism Retro)
 * Mengikuti screen_manajemen_data_karyawan.png, screen_modal_tambah.png, &
 * screen_konfirmasi_hapus_karyawan.png tanpa menyentuh Backend.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const {
    request,
    requireAdminAuth,
    getAdmin,
    clearSession,
    formatTanggalPendek,
    escapeHtml,
    getInitials,
    showToast
  } = window.AbsensiAPI;

  if (!requireAdminAuth()) return;

  let employees = [];
  let statusFilter = 'all'; // 'all' | 'active' | 'inactive'
  let editingEmployeeId = null;
  let deletingEmployee = null;

  // Profil & Logout
  const adminNameEl = document.getElementById('admin-display-name');
  const btnLogout = document.getElementById('btn-admin-logout');

  // Statistik & Filter
  const statTotalEl = document.getElementById('emp-stat-total');
  const statActiveEl = document.getElementById('emp-stat-active');
  const statActivePctEl = document.getElementById('emp-stat-active-pct');
  const statInactiveEl = document.getElementById('emp-stat-inactive');
  const pillCountAllEl = document.getElementById('pill-count-all');
  const pillCountActiveEl = document.getElementById('pill-count-active');
  const pillCountInactiveEl = document.getElementById('pill-count-inactive');
  const filterPillsBar = document.getElementById('emp-filter-pills');
  const showingBadgeEl = document.getElementById('emp-showing-badge');
  const searchInput = document.getElementById('emp-search-input');
  const btnAddEmployee = document.getElementById('btn-add-employee');
  const listContainerEl = document.getElementById('employees-table-body');

  // Modal Tambah / Edit
  const formModal = document.getElementById('employee-form-modal');
  const modalModeBadge = document.getElementById('emp-modal-mode-badge');
  const formModalTitle = document.getElementById('employee-modal-title');
  const employeeForm = document.getElementById('employee-crud-form');
  const codeInput = document.getElementById('emp-code-input');
  const nameInput = document.getElementById('emp-name-input');
  const statusHiddenInput = document.getElementById('emp-status-select');
  const statusDescEl = document.getElementById('emp-status-desc');
  const btnToggleActive = document.getElementById('btn-toggle-emp-active');
  const toggleKnobEl = document.getElementById('emp-toggle-knob');
  const formErrorEl = document.getElementById('emp-form-error');
  const btnCloseFormModal = document.getElementById('btn-close-emp-modal');
  const btnCancelFormModal = document.getElementById('btn-cancel-emp-modal');
  const btnSaveEmployee = document.getElementById('btn-save-employee');

  // Modal Konfirmasi Hapus
  const deleteModal = document.getElementById('delete-confirm-modal');
  const deleteTargetInitialsEl = document.getElementById('delete-target-initials');
  const deleteTargetNameEl = document.getElementById('delete-target-name');
  const deleteTargetCodeEl = document.getElementById('delete-target-code');
  const btnCancelDelete = document.getElementById('btn-cancel-delete');
  const btnConfirmDelete = document.getElementById('btn-confirm-delete');

  const adminProfile = getAdmin();
  if (adminProfile && adminNameEl) {
    adminNameEl.textContent = `JWT Valid: Sesi ${adminProfile.nama_lengkap || adminProfile.username || 'Admin'}`;
  }

  btnLogout.addEventListener('click', () => {
    clearSession();
    window.location.href = '/admin/login';
  });

  function setToggleState(isActive) {
    statusHiddenInput.value = isActive ? '1' : '0';
    btnToggleActive.setAttribute('aria-checked', isActive ? 'true' : 'false');
    if (isActive) {
      btnToggleActive.className =
        'relative flex h-8 w-14 shrink-0 items-center rounded-full border-[2.5px] border-[#111111] bg-[#00995E] p-1 transition-colors';
      toggleKnobEl.className =
        'h-5 w-5 translate-x-6 rounded-full border-2 border-[#111111] bg-white transition-transform';
      statusDescEl.className = 'mt-0.5 block text-[11px] font-bold text-[#00995E]';
      statusDescEl.textContent = 'Akun Aktif (Dapat melakukan absensi harian)';
    } else {
      btnToggleActive.className =
        'relative flex h-8 w-14 shrink-0 items-center rounded-full border-[2.5px] border-[#111111] bg-[#E5E7EB] p-1 transition-colors';
      toggleKnobEl.className =
        'h-5 w-5 translate-x-0 rounded-full border-2 border-[#111111] bg-white transition-transform';
      statusDescEl.className = 'mt-0.5 block text-[11px] font-bold text-[#FD5A46]';
      statusDescEl.textContent = 'Akun Nonaktif (Disembunyikan dari form absensi)';
    }
  }

  btnToggleActive.addEventListener('click', () => {
    const currentlyActive = statusHiddenInput.value === '1';
    setToggleState(!currentlyActive);
  });

  function updateFilterPillsUI() {
    filterPillsBar.querySelectorAll('.emp-filter-btn').forEach((btn) => {
      if (btn.dataset.filter === statusFilter) {
        btn.className =
          'emp-filter-btn rounded-full border-[2.5px] border-[#111111] bg-[#058CD7] px-3.5 py-1 text-xs font-extrabold text-white shadow-neo-sm';
      } else {
        btn.className =
          'emp-filter-btn rounded-full border-[2.5px] border-[#111111] bg-white px-3.5 py-1 text-xs font-extrabold text-[#111111] shadow-neo-sm';
      }
    });
  }

  async function loadEmployees() {
    try {
      const q = searchInput.value.trim();
      const queryStr = q ? `?search=${encodeURIComponent(q)}` : '';
      const res = await request(`/admin/employees${queryStr}`, { auth: true });
      employees = Array.isArray(res.data) ? res.data : [];

      const activeCount = employees.filter((e) => Number(e.is_active) === 1).length;
      const inactiveCount = employees.length - activeCount;
      const pct = employees.length > 0 ? Math.round((activeCount / employees.length) * 100) : 0;

      statTotalEl.textContent = employees.length;
      statActiveEl.textContent = activeCount;
      if (statActivePctEl) statActivePctEl.textContent = `${pct}%`;
      statInactiveEl.textContent = inactiveCount;

      pillCountAllEl.textContent = employees.length;
      pillCountActiveEl.textContent = activeCount;
      pillCountInactiveEl.textContent = inactiveCount;

      updateFilterPillsUI();
      renderEmployeeCards();
    } catch (error) {
      listContainerEl.innerHTML = `
        <div class="rounded-2xl border-[3px] border-[#111111] bg-[#FD5A46] p-6 text-center text-sm font-extrabold text-white shadow-neo">
          ${escapeHtml(error.message || 'Gagal memuat daftar karyawan.')}
        </div>
      `;
    }
  }

  function renderEmployeeCards() {
    const filtered = employees.filter((emp) => {
      if (statusFilter === 'active') return Number(emp.is_active) === 1;
      if (statusFilter === 'inactive') return Number(emp.is_active) !== 1;
      return true;
    });

    showingBadgeEl.textContent = `${filtered.length} dari ${employees.length}`;

    if (filtered.length === 0) {
      listContainerEl.innerHTML = `
        <div class="neo-card p-8 text-center">
          <p class="text-base font-extrabold uppercase text-[#111111]">TIDAK ADA DATA KARYAWAN</p>
          <p class="mt-1 text-xs font-semibold text-[#111111]/70">
            Klik tombol <strong>+ TAMBAH KARYAWAN BARU</strong> di atas untuk mendaftarkan staf baru.
          </p>
        </div>
      `;
      return;
    }

    const avatarPalette = [
      'bg-[#058CD7] text-white',
      'bg-[#FB7DA8] text-[#111111]',
      'bg-[#FFC567] text-[#111111]',
      'bg-[#552CB7] text-white'
    ];

    listContainerEl.innerHTML = filtered
      .map((emp, idx) => {
        const isActive = Number(emp.is_active) === 1;
        const initials = getInitials(emp.full_name);
        const avatarCls = isActive ? avatarPalette[idx % avatarPalette.length] : 'bg-[#111111] text-white';

        const statusBadge = isActive
          ? `<span class="neo-pill bg-[#00995E] text-white">AKTIF</span>`
          : `<span class="neo-pill bg-[#FB7DA8] text-[#111111]">NONAKTIF</span>`;

        const joinedDate = emp.created_at ? String(emp.created_at).slice(0, 10) : '';
        const bottomMeta = isActive
          ? `<span class="text-xs font-semibold text-[#111111]/70">Terdaftar: ${escapeHtml(formatTanggalPendek(joinedDate))}</span>`
          : `<span class="text-xs font-extrabold text-[#FD5A46]">Status dinonaktifkan</span>`;

        return `
          <article class="neo-card-purple p-4 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#111111] ${avatarCls} text-xs font-extrabold">
                  ${escapeHtml(initials)}
                </div>
                <div class="min-w-0">
                  <div class="mt-1 flex flex-wrap items-center gap-2">
                    <h4 class="truncate text-base font-extrabold text-[#111111]">${escapeHtml(emp.full_name)}</h4>
                    <span class="rounded-md border-2 border-[#111111] bg-[#FFF8EC] px-2.5 py-0.5 text-xs font-extrabold text-[#111111]">
                      ${escapeHtml(emp.employee_code)}
                    </span>
                    <span class="text-xs font-semibold text-[#111111]/65 hidden">Staf Perusahaan</span>
                  </div>
                </div>
              </div>
              <div class="shrink-0">${statusBadge}</div>
            </div>

            <div class="flex items-center justify-between gap-2 border-t-2 border-[#111111]/10 pt-2.5">
              ${bottomMeta}
              <div class="inline-flex items-center gap-2">
                <button
                  type="button"
                  data-action="edit"
                  data-id="${emp.id}"
                  class="neo-btn-sm rounded-full bg-[#FFC567] px-4 py-1 text-xs text-[#111111]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  data-action="delete"
                  data-id="${emp.id}"
                  class="neo-btn-sm rounded-full bg-[#FD5A46] px-4 py-1 text-xs text-white"
                >
                  Hapus
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function suggestNextCode() {
    let maxNum = 0;
    for (const emp of employees) {
      const m = String(emp.employee_code).match(/^KRY-(\d+)$/i);
      if (m) {
        const n = Number(m[1]);
        if (n > maxNum) maxNum = n;
      }
    }
    return `KRY-${String(maxNum + 1).padStart(3, '0')}`;
  }

  function openAddModal() {
    editingEmployeeId = null;
    modalModeBadge.textContent = 'Form Mode: Tambah Data';
    formModalTitle.innerHTML = 'TAMBAH KARYAWAN<br />BARU';
    codeInput.value = suggestNextCode();
    nameInput.value = '';
    setToggleState(true);
    formErrorEl.classList.add('hidden');
    formErrorEl.textContent = '';
    formModal.classList.remove('hidden');
    setTimeout(() => nameInput.focus(), 30);
  }

  function openEditModal(emp) {
    editingEmployeeId = emp.id;
    modalModeBadge.textContent = 'Form Mode: Edit Data';
    formModalTitle.innerHTML = 'EDIT DATA<br />KARYAWAN';
    codeInput.value = emp.employee_code;
    nameInput.value = emp.full_name;
    setToggleState(Number(emp.is_active) === 1);
    formErrorEl.classList.add('hidden');
    formErrorEl.textContent = '';
    formModal.classList.remove('hidden');
    setTimeout(() => nameInput.focus(), 30);
  }

  function closeFormModal() {
    formModal.classList.add('hidden');
    editingEmployeeId = null;
  }

  function openDeleteConfirmModal(emp) {
    deletingEmployee = emp;
    deleteTargetInitialsEl.textContent = getInitials(emp.full_name);
    deleteTargetNameEl.textContent = emp.full_name;
    deleteTargetCodeEl.textContent = emp.employee_code;
    deleteModal.classList.remove('hidden');
  }

  function closeDeleteConfirmModal() {
    deleteModal.classList.add('hidden');
    deletingEmployee = null;
  }

  btnAddEmployee.addEventListener('click', openAddModal);
  btnCloseFormModal.addEventListener('click', closeFormModal);
  btnCancelFormModal.addEventListener('click', closeFormModal);
  formModal.addEventListener('click', (e) => {
    if (e.target === formModal) closeFormModal();
  });

  btnCancelDelete.addEventListener('click', closeDeleteConfirmModal);
  deleteModal.addEventListener('click', (e) => {
    if (e.target === deleteModal) closeDeleteConfirmModal();
  });

  filterPillsBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.emp-filter-btn');
    if (!btn) return;
    statusFilter = btn.dataset.filter || 'all';
    updateFilterPillsUI();
    renderEmployeeCards();
  });

  listContainerEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const emp = employees.find((item) => item.id === id);
    if (!emp) return;

    if (btn.dataset.action === 'edit') {
      openEditModal(emp);
    } else if (btn.dataset.action === 'delete') {
      openDeleteConfirmModal(emp);
    }
  });

  employeeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    formErrorEl.classList.add('hidden');

    const employee_code = codeInput.value.trim().toUpperCase();
    const full_name = nameInput.value.trim();
    const is_active = Number(statusHiddenInput.value);

    if (!employee_code || !full_name) {
      formErrorEl.textContent = 'Kode karyawan dan nama lengkap wajib diisi.';
      formErrorEl.classList.remove('hidden');
      return;
    }

    btnSaveEmployee.disabled = true;
    btnSaveEmployee.textContent = 'Menyimpan...';

    try {
      if (editingEmployeeId) {
        await request(`/admin/employees/${editingEmployeeId}`, {
          method: 'PUT',
          auth: true,
          body: { employee_code, full_name, is_active }
        });
        showToast('Perubahan data karyawan berhasil disimpan', 'success');
      } else {
        await request('/admin/employees', {
          method: 'POST',
          auth: true,
          body: { employee_code, full_name, is_active }
        });
        showToast('Perubahan data karyawan berhasil disimpan', 'success');
      }

      closeFormModal();
      await loadEmployees();
    } catch (error) {
      formErrorEl.textContent = error.message || 'Gagal menyimpan data karyawan.';
      formErrorEl.classList.remove('hidden');
    } finally {
      btnSaveEmployee.disabled = false;
      btnSaveEmployee.textContent = 'Simpan Data Karyawan';
    }
  });

  btnConfirmDelete.addEventListener('click', async () => {
    if (!deletingEmployee) return;
    btnConfirmDelete.disabled = true;
    btnConfirmDelete.textContent = 'Menghapus...';

    try {
      const res = await request(`/admin/employees/${deletingEmployee.id}`, {
        method: 'DELETE',
        auth: true
      });
      showToast(res.message || 'Data karyawan berhasil dihapus.', 'success');
      closeDeleteConfirmModal();
      await loadEmployees();
    } catch (error) {
      showToast(error.message || 'Gagal menghapus data karyawan.', 'error');
    } finally {
      btnConfirmDelete.disabled = false;
      btnConfirmDelete.innerHTML = `
        <svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7h6m2 0H7m3-3h4a1 1 0 011 1v2H9V5a1 1 0 011-1z" />
        </svg>
        <span>Ya, Hapus Karyawan</span>
      `;
    }
  });

  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadEmployees, 200);
  });

  await loadEmployees();
});
