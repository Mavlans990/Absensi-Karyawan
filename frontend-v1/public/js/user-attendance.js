/**
 * Logika Halaman Form Absensi Karyawan Publik (Gaya Neo-Brutalism Retro)
 * Mengikuti screen_form_absensi.png & screen_bukti_absensi.png tanpa menyentuh Backend.
 */
document.addEventListener('DOMContentLoaded', () => {
  const {
    request,
    escapeHtml,
    getInitials,
    formatTanggalLengkap,
    renderStatusBadge,
    showToast
  } = window.AbsensiAPI;

  let employees = [];
  let selectedType = 'MASUK';
  let selectedEmployee = null;
  let serverOffsetMs = 0;
  let isListVisible = true;
  let searchQuery = '';
  let hasDrawnSignature = false;
  let isDrawing = false;
  let lastPoint = null;

  // Elemen DOM Jam
  const clockTimeEl = document.getElementById('live-clock-time');
  const clockDateEl = document.getElementById('live-clock-date');
  const scheduleIndicatorEl = document.getElementById('live-schedule-indicator');

  // Toggle Masuk / Pulang
  const btnTypeMasuk = document.getElementById('btn-type-masuk');
  const btnTypePulang = document.getElementById('btn-type-pulang');
  const ruleBannerEl = document.getElementById('attendance-rule-banner');

  // Pilih Karyawan
  const selectTriggerBtn = document.getElementById('employee-select-trigger');
  const selectTriggerText = document.getElementById('employee-select-label');
  const dropdownPanel = document.getElementById('employee-dropdown-panel');
  const searchInput = document.getElementById('employee-search-input');
  const optionsListEl = document.getElementById('employee-options-list');
  const employeeCountInfoEl = document.getElementById('employee-count-info');

  // Kanvas Tanda Tangan
  const canvas = document.getElementById('signature-canvas');
  const canvasPlaceholder = document.getElementById('signature-placeholder');
  const signatureStatusBadge = document.getElementById('signature-status-badge');
  const btnClearCanvas = document.getElementById('btn-clear-signature');

  // Form & Submit
  const formErrorAlert = document.getElementById('form-error-alert');
  const formErrorText = document.getElementById('form-error-text');
  const attendanceForm = document.getElementById('attendance-form');
  const submitBtn = document.getElementById('btn-submit-attendance');
  const submitBtnLabel = document.getElementById('btn-submit-label');

  // Modal Bukti Absensi
  const receiptModal = document.getElementById('receipt-modal');
  const receiptNameEl = document.getElementById('receipt-employee-name');
  const receiptSubEl = document.getElementById('receipt-employee-sub');
  const receiptCodeEl = document.getElementById('receipt-employee-code');
  const receiptInitialsEl = document.getElementById('receipt-initials');
  const receiptTypeEl = document.getElementById('receipt-type');
  const receiptDateEl = document.getElementById('receipt-date');
  const receiptTimeEl = document.getElementById('receipt-time');
  const receiptStatusEl = document.getElementById('receipt-status-badge');
  const receiptSignatureImg = document.getElementById('receipt-signature-img');
  const receiptSigFilenameEl = document.getElementById('receipt-sig-filename');
  const btnDownloadReceipt = document.getElementById('btn-download-receipt');
  const btnCloseReceipt = document.getElementById('btn-close-receipt');
  const btnCloseReceiptTop = document.getElementById('btn-close-receipt-top');

  const jakartaTimeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  const jakartaDateFmt = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  function getSyncedJakartaNow() {
    const syncedDate = new Date(Date.now() + serverOffsetMs);
    return {
      timeStr: jakartaTimeFmt.format(syncedDate),
      dateStr: jakartaDateFmt.format(syncedDate)
    };
  }

  function updateLiveClock() {
    const { timeStr, dateStr } = getSyncedJakartaNow();
    clockTimeEl.textContent = timeStr;
    clockDateEl.textContent = dateStr;

    if (selectedType === 'MASUK') {
      if (timeStr <= '08:00:00') {
        scheduleIndicatorEl.className = 'pt-1 text-[11px] font-extrabold text-[#00995E]';
        scheduleIndicatorEl.textContent = '● Status Saat Ini: Jendela Masuk Tepat Waktu (≤ 08:00 WIB)';
      } else {
        scheduleIndicatorEl.className = 'pt-1 text-[11px] font-extrabold text-[#FD5A46]';
        scheduleIndicatorEl.textContent = '● Lewat 08:00 WIB: Masuk Otomatis Tercatat Terlambat';
      }
    } else {
      if (timeStr >= '15:00:00') {
        scheduleIndicatorEl.className = 'pt-1 text-[11px] font-extrabold text-[#00995E]';
        scheduleIndicatorEl.textContent = '● Status Saat Ini: Jendela Absen Pulang Terbuka (≥ 15:00 WIB)';
      } else {
        scheduleIndicatorEl.className = 'pt-1 text-[11px] font-extrabold text-[#FD5A46]';
        scheduleIndicatorEl.textContent = '● Perhatian: Absen Pulang Baru Dibuka Mulai Pukul 15:00 WIB';
      }
    }
  }

  function showFormError(msg) {
    if (!msg) {
      formErrorAlert.classList.add('hidden');
      formErrorText.textContent = '';
      return;
    }
    formErrorText.textContent = msg;
    formErrorAlert.classList.remove('hidden');
  }

  function isEmployeeAlreadySubmitted(emp, type) {
    if (type === 'MASUK') {
      return Boolean(emp.has_checked_in);
    }
    return Boolean(emp.has_checked_out);
  }

  function updateTypeUI() {
    showFormError('');

    if (selectedType === 'MASUK') {
      btnTypeMasuk.className =
        'flex items-center justify-center gap-2.5 rounded-2xl border-[3px] border-[#111111] bg-[#00995E] px-4 py-3.5 text-sm font-extrabold uppercase text-white shadow-neo -translate-y-0.5 transition-all';
      btnTypePulang.className =
        'flex items-center justify-center gap-2.5 rounded-2xl border-[3px] border-[#111111] bg-[#058CD7] px-4 py-3.5 text-sm font-extrabold uppercase text-white opacity-75 hover:opacity-100 transition-all';

      ruleBannerEl.className =
        'mt-3 flex items-start gap-2.5 rounded-xl border-[2px] border-[#111111] bg-[#FFF8EC] px-3.5 py-2.5 text-xs font-semibold text-[#111111]';
      ruleBannerEl.innerHTML = `
        <span class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#552CB7] text-[10px] font-black text-[#552CB7]">i</span>
        <span>Sistem mencatat presensi kedatangan pagi hari kerja reguler (lewat pukul 08:00 WIB tercatat Terlambat).</span>
      `;
      submitBtnLabel.textContent = 'KIRIM ABSENSI MASUK';
    } else {
      btnTypePulang.className =
        'flex items-center justify-center gap-2.5 rounded-2xl border-[3px] border-[#111111] bg-[#058CD7] px-4 py-3.5 text-sm font-extrabold uppercase text-white shadow-neo -translate-y-0.5 transition-all';
      btnTypeMasuk.className =
        'flex items-center justify-center gap-2.5 rounded-2xl border-[3px] border-[#111111] bg-[#00995E] px-4 py-3.5 text-sm font-extrabold uppercase text-white opacity-75 hover:opacity-100 transition-all';

      const { timeStr } = getSyncedJakartaNow();
      const before15 = timeStr < '15:00:00';
      ruleBannerEl.className = before15
        ? 'mt-3 flex items-start gap-2.5 rounded-xl border-[2px] border-[#111111] bg-[#FFC567]/60 px-3.5 py-2.5 text-xs font-bold text-[#111111]'
        : 'mt-3 flex items-start gap-2.5 rounded-xl border-[2px] border-[#111111] bg-[#FFF8EC] px-3.5 py-2.5 text-xs font-semibold text-[#111111]';
      ruleBannerEl.innerHTML = `
        <span class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#111111] bg-white text-[10px] font-black text-[#111111]">!</span>
        <span>Absen Pulang dibuka mulai pukul <strong>15:00 WIB</strong> dan wajib sudah tercatat Absen Masuk pada hari yang sama.</span>
      `;
      submitBtnLabel.textContent = 'KIRIM ABSENSI PULANG';
    }

    if (selectedEmployee) {
      const freshEmp = employees.find((e) => e.id === selectedEmployee.id);
      if (!freshEmp || isEmployeeAlreadySubmitted(freshEmp, selectedType)) {
        selectedEmployee = null;
      } else {
        selectedEmployee = freshEmp;
      }
    }

    renderSelectedEmployeeTrigger();
    renderDropdownOptions();
    updateLiveClock();
  }

  function renderSelectedEmployeeTrigger() {
    if (!selectedEmployee) {
      selectTriggerBtn.className =
        'mt-3.5 flex w-full items-center justify-between gap-3 rounded-2xl border-[3px] border-[#111111] bg-[#FFF8EC] p-3.5 text-left shadow-neo transition hover:-translate-y-0.5';
      selectTriggerText.innerHTML = `
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-white text-xs font-extrabold text-[#111111]">
          ?
        </div>
        <div class="min-w-0">
          <div class="text-sm font-extrabold text-[#111111]/70 truncate">Belum ada karyawan dipilih</div>
          <div class="text-xs font-semibold text-[#111111]/55">Cari &amp; ketuk nama karyawan di bawah</div>
        </div>
      `;
      return;
    }

    selectTriggerBtn.className =
      'mt-3.5 flex w-full items-center justify-between gap-3 rounded-2xl border-[3px] border-[#111111] bg-[#FFC567] p-3.5 text-left shadow-neo transition hover:-translate-y-0.5';
    selectTriggerText.innerHTML = `
      <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[2.5px] border-[#111111] bg-[#552CB7] text-xs font-extrabold text-white">
        ${escapeHtml(getInitials(selectedEmployee.full_name))}
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm font-extrabold text-[#111111] truncate">${escapeHtml(selectedEmployee.full_name)}</span>
          <span class="rounded-full border-2 border-[#111111] bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[#111111]">${escapeHtml(selectedEmployee.employee_code)}</span>
        </div>
        <div class="text-xs font-semibold text-[#111111]/80">Karyawan Aktif Terpilih</div>
      </div>
    `;
  }

  function renderDropdownOptions() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = employees.filter((emp) => {
      if (!q) return true;
      return (
        emp.employee_code.toLowerCase().includes(q) ||
        emp.full_name.toLowerCase().includes(q)
      );
    });

    const availableCount = employees.filter((e) => !isEmployeeAlreadySubmitted(e, selectedType)).length;
    employeeCountInfoEl.textContent = `${availableCount} dari ${employees.length} karyawan belum absen ${selectedType === 'MASUK' ? 'Masuk' : 'Pulang'} hari ini`;

    if (filtered.length === 0) {
      optionsListEl.innerHTML = `
        <li class="rounded-xl border-2 border-dashed border-[#111111]/40 bg-[#FFF8EC] px-4 py-5 text-center text-xs font-bold text-[#111111]/70">
          Tidak ditemukan karyawan dengan kata kunci "${escapeHtml(searchQuery)}".
        </li>
      `;
      return;
    }

    optionsListEl.innerHTML = filtered
      .map((emp) => {
        const disabled = isEmployeeAlreadySubmitted(emp, selectedType);
        const isSelected = selectedEmployee && selectedEmployee.id === emp.id;
        const initials = getInitials(emp.full_name);

        if (disabled) {
          const extraStatus = emp.is_leave_today && emp.today_status ? ` (${escapeHtml(emp.today_status)})` : '';
          return `
            <li
              role="option"
              aria-disabled="true"
              data-emp-id="${emp.id}"
              data-disabled="true"
              class="flex items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[#111111] bg-[#E5E7EB] p-3 opacity-80 cursor-not-allowed select-none"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-white text-xs font-extrabold text-[#111111]/60">
                  ${escapeHtml(initials)}
                </div>
                <div class="min-w-0">
                  <div class="truncate text-sm font-extrabold text-[#111111]/65">${escapeHtml(emp.full_name)}</div>
                  <div class="text-xs font-bold text-[#111111]/50">${escapeHtml(emp.employee_code)} &bull; Tercatat Hari Ini</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1 rounded-full border-2 border-[#111111] bg-[#FDE6B8] px-3 py-1 text-[10px] font-extrabold uppercase text-[#111111] shrink-0">
                &check;&check; SUDAH ABSEN${extraStatus}
              </span>
            </li>
          `;
        }

        if (isSelected) {
          return `
            <li
              role="option"
              aria-selected="true"
              data-emp-id="${emp.id}"
              data-disabled="false"
              class="flex items-center justify-between gap-3 rounded-2xl border-[3px] border-[#111111] bg-[#FB7DA8] p-3 cursor-pointer shadow-neo-sm transition"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-[#552CB7] text-xs font-extrabold text-white">
                  ${escapeHtml(initials)}
                </div>
                <div class="min-w-0">
                  <div class="truncate text-sm font-extrabold text-[#111111]">${escapeHtml(emp.full_name)}</div>
                  <div class="text-xs font-bold text-[#111111]/85">${escapeHtml(emp.employee_code)} &bull; Staf Aktif</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1 rounded-full border-2 border-[#111111] bg-white px-3 py-1 text-[10px] font-extrabold uppercase text-[#00995E] shrink-0">
                &check; TERPILIH
              </span>
            </li>
          `;
        }

        const badgeRight =
          selectedType === 'PULANG' && !emp.has_checked_in
            ? `<span class="inline-flex items-center rounded-full border-2 border-[#111111] bg-[#FFC567] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#111111] shrink-0">BELUM MASUK</span>`
            : `<span class="inline-flex items-center rounded-full border-2 border-[#111111] bg-[#00995E] px-3 py-0.5 text-[10px] font-extrabold uppercase text-white shrink-0">AKTIF</span>`;

        return `
          <li
            role="option"
            aria-selected="false"
            data-emp-id="${emp.id}"
            data-disabled="false"
            class="flex items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[#111111] bg-[#FFF8EC] hover:bg-[#FFC567]/45 p-3 cursor-pointer transition"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-white text-xs font-extrabold text-[#111111]">
                ${escapeHtml(initials)}
              </div>
              <div class="min-w-0">
                <div class="truncate text-sm font-extrabold text-[#111111]">${escapeHtml(emp.full_name)}</div>
                <div class="text-xs font-semibold text-[#111111]/70">${escapeHtml(emp.employee_code)} &bull; Staf Aktif</div>
              </div>
            </div>
            ${badgeRight}
          </li>
        `;
      })
      .join('');
  }

  // Ambil Data Karyawan dari Server
  async function loadAttendanceOptions() {
    try {
      const result = await request('/employees/attendance-options');
      if (typeof result.server_timestamp_ms === 'number') {
        serverOffsetMs = result.server_timestamp_ms - Date.now();
      }
      employees = Array.isArray(result.data) ? result.data : [];
      updateTypeUI();
    } catch (error) {
      showFormError(error.message || 'Gagal memuat daftar karyawan dari server.');
    }
  }

  // =========================================================================
  // Kanvas Tanda Tangan Digital (High-DPI Mouse & Touch)
  // =========================================================================
  const ctx = canvas.getContext('2d');

  function setupCanvasResolution() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dpr = Math.max(window.devicePixelRatio || 1, 1);

    let previousDataUrl = null;
    if (hasDrawnSignature && canvas.width > 0 && canvas.height > 0) {
      previousDataUrl = canvas.toDataURL('image/png');
    }

    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#FFF8EC';
    ctx.fillRect(0, 0, rect.width, rect.height);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.8;

    if (previousDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = previousDataUrl;
    }
  }

  function clearSignatureCanvas() {
    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = '#FFF8EC';
    ctx.fillRect(0, 0, rect.width, rect.height);
    hasDrawnSignature = false;
    isDrawing = false;
    lastPoint = null;
    canvasPlaceholder.classList.remove('hidden');
    signatureStatusBadge.className =
      'inline-block rounded-full border-[2px] border-[#111111] bg-white px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#111111]';
    signatureStatusBadge.textContent = 'VALIDASI PRESENSI';
  }

  function markSignatureActive() {
    if (!hasDrawnSignature) {
      hasDrawnSignature = true;
      canvasPlaceholder.classList.add('hidden');
      signatureStatusBadge.className =
        'inline-block rounded-full border-[2px] border-[#111111] bg-[#00995E] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-neo-sm';
      signatureStatusBadge.textContent = '✓ TANDA TANGAN SIAP';
      showFormError('');
    }
  }

  function getCanvasCoordinates(evt) {
    const rect = canvas.getBoundingClientRect();
    let clientX;
    let clientY;
    if (evt.touches && evt.touches.length > 0) {
      clientX = evt.touches[0].clientX;
      clientY = evt.touches[0].clientY;
    } else {
      clientX = evt.clientX;
      clientY = evt.clientY;
    }
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  function handlePointerStart(evt) {
    if (evt.cancelable) evt.preventDefault();
    isDrawing = true;
    const pt = getCanvasCoordinates(evt);
    lastPoint = pt;

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#111111';
    ctx.fill();
    markSignatureActive();
  }

  function handlePointerMove(evt) {
    if (!isDrawing) return;
    if (evt.cancelable) evt.preventDefault();
    const pt = getCanvasCoordinates(evt);

    ctx.beginPath();
    ctx.moveTo(lastPoint.x, lastPoint.y);
    const midX = (lastPoint.x + pt.x) / 2;
    const midY = (lastPoint.y + pt.y) / 2;
    ctx.quadraticCurveTo(lastPoint.x, lastPoint.y, midX, midY);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    lastPoint = pt;
    markSignatureActive();
  }

  function handlePointerEnd() {
    if (!isDrawing) return;
    isDrawing = false;
    lastPoint = null;
  }

  canvas.addEventListener('mousedown', handlePointerStart);
  canvas.addEventListener('mousemove', handlePointerMove);
  window.addEventListener('mouseup', handlePointerEnd);

  canvas.addEventListener('touchstart', handlePointerStart, { passive: false });
  canvas.addEventListener('touchmove', handlePointerMove, { passive: false });
  window.addEventListener('touchend', handlePointerEnd);

  btnClearCanvas.addEventListener('click', clearSignatureCanvas);
  window.addEventListener('resize', setupCanvasResolution);

  // Event Toggle & Pilih Karyawan
  btnTypeMasuk.addEventListener('click', () => {
    if (selectedType !== 'MASUK') {
      selectedType = 'MASUK';
      updateTypeUI();
    }
  });

  btnTypePulang.addEventListener('click', () => {
    if (selectedType !== 'PULANG') {
      selectedType = 'PULANG';
      updateTypeUI();
    }
  });

  selectTriggerBtn.addEventListener('click', () => {
    isListVisible = !isListVisible;
    dropdownPanel.classList.toggle('hidden', !isListVisible);
    selectTriggerBtn.setAttribute('aria-expanded', isListVisible ? 'true' : 'false');
    if (isListVisible) {
      setTimeout(() => searchInput.focus(), 20);
    }
  });

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value || '';
    renderDropdownOptions();
  });

  optionsListEl.addEventListener('click', (e) => {
    const item = e.target.closest('li[data-emp-id]');
    if (!item) return;
    if (item.dataset.disabled === 'true') {
      showToast('Karyawan ini sudah tercatat melakukan absensi untuk jenis ini hari ini.', 'warning');
      return;
    }
    const empId = Number(item.dataset.empId);
    const found = employees.find((emp) => emp.id === empId);
    if (found) {
      selectedEmployee = found;
      renderSelectedEmployeeTrigger();
      renderDropdownOptions();
      showFormError('');
    }
  });

  // Submit Absensi
  attendanceForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showFormError('');

    if (!selectedEmployee) {
      const msg = 'Silakan pilih nama karyawan terlebih dahulu.';
      showFormError(msg);
      showToast(msg, 'warning');
      dropdownPanel.classList.remove('hidden');
      isListVisible = true;
      searchInput.focus();
      return;
    }

    if (!hasDrawnSignature) {
      const msg = 'Tanda tangan digital wajib dibubuhkan sebelum mengirim absensi.';
      showFormError(msg);
      showToast(msg, 'warning');
      return;
    }

    const signatureDataUrl = canvas.toDataURL('image/png');
    submitBtn.disabled = true;
    submitBtnLabel.textContent = 'MEMPROSES PRESENSI...';

    try {
      const response = await request('/attendances', {
        method: 'POST',
        body: {
          employee_id: selectedEmployee.id,
          attendance_type: selectedType,
          signature_image: signatureDataUrl
        }
      });

      const data = response.data;
      const empCode = data.employee_code || selectedEmployee.employee_code;

      // Isi Modal Bukti Absensi sesuai screen_bukti_absensi.png
      receiptCodeEl.textContent = empCode;
      receiptNameEl.textContent = data.full_name;
      receiptSubEl.textContent = `${empCode} • Karyawan Aktif`;
      receiptInitialsEl.textContent = getInitials(data.full_name);

      const isPulang = data.attendance_type === 'PULANG';
      receiptTypeEl.textContent = isPulang ? 'ABSEN PULANG' : 'ABSEN MASUK';
      receiptTypeEl.className = isPulang
        ? 'rounded-full border-[2.5px] border-[#111111] bg-[#552CB7] px-4 py-1.5 text-xs font-extrabold uppercase text-white shadow-neo-sm'
        : 'rounded-full border-[2.5px] border-[#111111] bg-[#058CD7] px-4 py-1.5 text-xs font-extrabold uppercase text-white shadow-neo-sm';

      receiptDateEl.textContent = formatTanggalLengkap(data.attendance_date);
      receiptTimeEl.textContent = `${data.check_time || data.attendance_time} WIB`;
      receiptStatusEl.innerHTML = renderStatusBadge(data.status, { detailed: true });

      if (data.signature_path) {
        receiptSignatureImg.src = data.signature_path;
        receiptSignatureImg.classList.remove('hidden');
        const fileNameOnly = data.signature_path.split('/').pop();
        receiptSigFilenameEl.textContent = `Tanda Tangan Digital Terverifikasi (${fileNameOnly})`;
        btnDownloadReceipt.href = data.signature_path;
        btnDownloadReceipt.setAttribute('download', fileNameOnly || 'bukti-tanda-tangan.png');
      }

      receiptModal.classList.remove('hidden');
      showToast('Presensi berhasil tercatat di server!', 'success');

      selectedEmployee = null;
      clearSignatureCanvas();
      await loadAttendanceOptions();
    } catch (error) {
      showFormError(error.message || 'Gagal mengirim data absensi.');
      showToast(error.message || 'Gagal mengirim data absensi.', 'error');
      if (error.status === 409) {
        await loadAttendanceOptions();
      }
    } finally {
      submitBtn.disabled = false;
      submitBtnLabel.textContent =
        selectedType === 'PULANG' ? 'KIRIM ABSENSI PULANG' : 'KIRIM ABSENSI MASUK';
    }
  });

  function closeReceipt() {
    receiptModal.classList.add('hidden');
  }

  btnCloseReceipt.addEventListener('click', closeReceipt);
  btnCloseReceiptTop.addEventListener('click', closeReceipt);
  receiptModal.addEventListener('click', (e) => {
    if (e.target === receiptModal) closeReceipt();
  });

  setupCanvasResolution();
  updateLiveClock();
  setInterval(updateLiveClock, 1000);
  loadAttendanceOptions();
});
