(function () {
    'use strict';

    const ADMIN_PASSWORD = '1223';
    const AUTH_KEY = 'comedu_admin_auth';

    // Login elements
    const loginSection = document.getElementById('loginSection');
    const adminDashboard = document.getElementById('adminDashboard');
    const loginForm = document.getElementById('loginForm');
    const adminPasswordInput = document.getElementById('adminPassword');
    const btnTogglePwd = document.getElementById('btnTogglePwd');
    const loginError = document.getElementById('loginError');
    const btnLogout = document.getElementById('btnLogout');

    // Dashboard general
    const adminAlert = document.getElementById('adminAlert');
    const adminFooterStatus = document.getElementById('adminFooterStatus');
    const statTotal = document.getElementById('statTotal');
    const statAvailable = document.getElementById('statAvailable');
    const statBorrowed = document.getElementById('statBorrowed');
    const statTotalLogs = document.getElementById('statTotalLogs');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');
    const btnRefreshAll = document.getElementById('btnRefreshAll');

    // Tab 1: Check barcode
    const checkBarcodeForm = document.getElementById('checkBarcodeForm');
    const checkBarcodeInput = document.getElementById('checkBarcodeInput');
    const checkScanResult = document.getElementById('checkScanResult');
    const filterBorrowedInput = document.getElementById('filterBorrowedInput');
    const activeBorrowedBody = document.getElementById('activeBorrowedBody');

    // Tab 2: Equipment CRUD
    const equipFormTitle = document.getElementById('equipFormTitle');
    const btnCancelEdit = document.getElementById('btnCancelEdit');
    const equipmentForm = document.getElementById('equipmentForm');
    const editOldCode = document.getElementById('editOldCode');
    const equipCodeInput = document.getElementById('equipCodeInput');
    const equipNameInput = document.getElementById('equipNameInput');
    const equipNoteInput = document.getElementById('equipNoteInput');
    const equipImageInput = document.getElementById('equipImageInput');
    const equipImagePreview = document.getElementById('equipImagePreview');
    const equipImageEmpty = document.getElementById('equipImageEmpty');
    const btnClearEquipImage = document.getElementById('btnClearEquipImage');
    const addBarcodePreview = document.getElementById('addBarcodePreview');
    const btnGenCode = document.getElementById('btnGenCode');
    const btnSaveEquipment = document.getElementById('btnSaveEquipment');
    const filterEquipInput = document.getElementById('filterEquipInput');
    const equipmentListBody = document.getElementById('equipmentListBody');

    // Tab 3: History
    const historyEquipmentSelect = document.getElementById('historyEquipmentSelect');
    const historySearchInput = document.getElementById('historySearchInput');
    const historyEquipmentSummary = document.getElementById('historyEquipmentSummary');
    const historyTableBody = document.getElementById('historyTableBody');
    const btnExportJson = document.getElementById('btnExportJson');
    const importJsonInput = document.getElementById('importJsonInput');

    // Modals
    const printBarcodeModal = document.getElementById('printBarcodeModal');
    const printEqName = document.getElementById('printEqName');
    const printBarcodeSvg = document.getElementById('printBarcodeSvg');
    const btnClosePrint = document.getElementById('btnClosePrint');
    const btnDoPrint = document.getElementById('btnDoPrint');

    const photoModal = document.getElementById('photoModal');
    const photoModalTitle = document.getElementById('photoModalTitle');
    const photoModalImg = document.getElementById('photoModalImg');
    const photoModalCaption = document.getElementById('photoModalCaption');
    const btnClosePhotoModal = document.getElementById('btnClosePhotoModal');

    // Return Modal elements
    const returnModal = document.getElementById('returnModal');
    const btnCloseReturnModal = document.getElementById('btnCloseReturnModal');
    const btnCancelReturnModal = document.getElementById('btnCancelReturnModal');
    const returnModalAlert = document.getElementById('returnModalAlert');
    const returnModalInfo = document.getElementById('returnModalInfo');
    const adminReturnForm = document.getElementById('adminReturnForm');
    const adminReturnCode = document.getElementById('adminReturnCode');
    const adminReturnNote = document.getElementById('adminReturnNote');
    const adminRetCamPlaceholder = document.getElementById('adminRetCamPlaceholder');
    const adminRetCamVideo = document.getElementById('adminRetCamVideo');
    const adminRetPhotoPreview = document.getElementById('adminRetPhotoPreview');
    const btnAdminRetStartCam = document.getElementById('btnAdminRetStartCam');
    const btnAdminRetCapture = document.getElementById('btnAdminRetCapture');
    const btnAdminRetRetake = document.getElementById('btnAdminRetRetake');
    const adminRetPhotoStatus = document.getElementById('adminRetPhotoStatus');
    const btnConfirmAdminReturn = document.getElementById('btnConfirmAdminReturn');

    let appState = { equipment: [], logs: [] };
    let lastCheckedCode = '';
    let pendingEquipImageDataUrl = '';
    let removeEquipImageFlag = false;
    let adminReturnStream = null;
    let adminReturnPhotoDataUrl = '';

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function showAdminAlert(msg, type) {
        adminAlert.textContent = msg;
        adminAlert.className = 'alert alert-' + (type || 'info') + ' no-print';
        adminAlert.classList.remove('hidden');
        setTimeout(() => {
            adminAlert.classList.add('hidden');
        }, 5000);
    }

    function formatThaiDateTime(iso) {
        if (!iso) return '-';
        try {
            return new Date(iso).toLocaleString('th-TH', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (_) {
            return iso;
        }
    }

    function formatDuration(startIso, endIso) {
        if (!startIso) return '-';
        const start = new Date(startIso).getTime();
        const end = endIso ? new Date(endIso).getTime() : Date.now();
        const diffMin = Math.max(0, Math.floor((end - start) / 60000));
        const days = Math.floor(diffMin / 1440);
        const hours = Math.floor((diffMin % 1440) / 60);
        const mins = diffMin % 60;
        const parts = [];
        if (days > 0) parts.push(days + ' วัน');
        if (hours > 0) parts.push(hours + ' ชม.');
        parts.push(mins + ' นาที');
        return parts.join(' ');
    }

    function switchTab(tabId) {
        tabBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabId);
        });
        tabPanels.forEach(panel => {
            panel.classList.toggle('hidden', panel.id !== tabId);
        });
        if (tabId === 'tabCheck') {
            setTimeout(() => checkBarcodeInput.focus(), 50);
        } else if (tabId === 'tabEquipment') {
            setTimeout(() => equipCodeInput.focus(), 50);
        }
    }

    function updateAddBarcodePreview() {
        const code = equipCodeInput.value.trim();
        addBarcodePreview.innerHTML = window.BarcodeHelper.renderBarcodeSVG(code, { barHeight: 50, fontSize: 13 });
    }

    function openPhotoZoom(src, title, caption) {
        if (!src) return;
        photoModalImg.src = src;
        photoModalTitle.textContent = title || 'ภาพถ่ายยืนยันการยืม';
        photoModalCaption.textContent = caption || '';
        photoModal.classList.add('open');
    }

    function openPrintModal(eq) {
        printEqName.textContent = eq.name;
        printBarcodeSvg.innerHTML = window.BarcodeHelper.renderBarcodeSVG(eq.code, { barHeight: 68, fontSize: 15 });
        printBarcodeModal.classList.add('open');
    }

    function setEquipImagePreview(src) {
        if (src) {
            equipImagePreview.src = src;
            equipImagePreview.classList.remove('hidden');
            equipImageEmpty.classList.add('hidden');
            btnClearEquipImage.classList.remove('hidden');
        } else {
            equipImagePreview.src = '';
            equipImagePreview.classList.add('hidden');
            equipImageEmpty.classList.remove('hidden');
            btnClearEquipImage.classList.add('hidden');
        }
    }

    function resizeImageFile(file, maxSize) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = function () {
                const img = new Image();
                img.onload = function () {
                    const maxDim = maxSize || 800;
                    let w = img.width;
                    let h = img.height;
                    if (w > maxDim || h > maxDim) {
                        if (w >= h) {
                            h = Math.round(h * (maxDim / w));
                            w = maxDim;
                        } else {
                            w = Math.round(w * (maxDim / h));
                            h = maxDim;
                        }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', 0.85));
                };
                img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error('ไม่สามารถเปิดไฟล์รูปภาพได้'));
            reader.readAsDataURL(file);
        });
    }

    async function refreshState() {
        appState = await window.AppStorage.getState();
        renderStats();
        renderActiveBorrowedTable();
        renderEquipmentTable();
        renderHistoryEquipmentSelector();
        renderHistoryTable();

        if (lastCheckedCode) {
            renderCheckResult(lastCheckedCode, false);
        }
    }

    function animateCounter(el, target) {
        const end = Number(target) || 0;
        const start = parseInt(el.textContent, 10) || 0;
        if (start === end || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
            el.textContent = end;
            return;
        }
        const duration = 380;
        const t0 = performance.now();
        function step(now) {
            const p = Math.min(1, (now - t0) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(start + (end - start) * eased);
            if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    function renderStats() {
        const eqs = appState.equipment || [];
        const logs = appState.logs || [];
        const borrowedCount = eqs.filter(e => e.status === 'borrowed').length;
        animateCounter(statTotal, eqs.length);
        animateCounter(statAvailable, eqs.length - borrowedCount);
        animateCounter(statBorrowed, borrowedCount);
        animateCounter(statTotalLogs, logs.length);
    }

    function renderCheckResult(code, announceMissing) {
        const clean = String(code || '').trim();
        if (!clean) {
            checkScanResult.classList.add('hidden');
            checkScanResult.innerHTML = '';
            return;
        }

        lastCheckedCode = clean;
        const found = window.AppStorage.lookupEquipmentFromState(appState, clean);

        if (!found) {
            if (!announceMissing) {
                checkScanResult.classList.add('hidden');
                return;
            }
            checkScanResult.className = 'scan-result-card';
            checkScanResult.style.borderColor = 'var(--danger)';
            checkScanResult.innerHTML =
                '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">' +
                    '<div>' +
                        '<h3 style="margin:0 0 4px; color:var(--danger);">ไม่พบรหัสอุปกรณ์: <span class="mono">' + escapeHtml(clean) + '</span></h3>' +
                        '<p style="margin:0; color:var(--text-muted); font-size:0.9rem;">ยังไม่มีอุปกรณ์รหัสนี้ในระบบ</p>' +
                    '</div>' +
                    '<button type="button" class="btn btn-primary" id="btnQuickAddFromScan">+ เพิ่มอุปกรณ์รหัสนี้</button>' +
                '</div>';
            checkScanResult.classList.remove('hidden');

            const quickAddBtn = document.getElementById('btnQuickAddFromScan');
            if (quickAddBtn) {
                quickAddBtn.addEventListener('click', function () {
                    resetEquipmentForm();
                    equipCodeInput.value = clean;
                    updateAddBarcodePreview();
                    switchTab('tabEquipment');
                    equipNameInput.focus();
                });
            }
            return;
        }

        const eq = found.equipment;
        const active = found.activeLog;
        const eqThumbHtml = eq.imageUrl
            ? '<img src="' + escapeHtml(eq.imageUrl) + '" alt="รูปอุปกรณ์" class="thumb-photo" id="checkedEqPhoto" style="width:68px;height:68px;flex-shrink:0;">'
            : '';

        checkScanResult.className = 'scan-result-card';
        if (eq.status === 'borrowed' && active) {
            checkScanResult.style.borderColor = 'var(--warning)';
            checkScanResult.innerHTML =
                '<div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">' +
                    '<div style="display:flex; gap:12px; align-items:center;">' +
                        eqThumbHtml +
                        '<div>' +
                            '<span class="badge badge-borrowed">กำลังถูกยืมอยู่</span>' +
                            '<h3 style="margin:8px 0 4px;">' + escapeHtml(eq.name) + '</h3>' +
                            '<div style="font-size:0.9rem; color:var(--text-muted);">รหัสอุปกรณ์: <span class="badge badge-code">' + escapeHtml(eq.code) + '</span></div>' +
                        '</div>' +
                    '</div>' +
                    '<div style="display:flex; gap:8px; flex-wrap:wrap;">' +
                        '<button type="button" class="btn btn-outline btn-sm" id="btnViewCheckedHistory">ดูประวัติอุปกรณ์นี้ (' + found.history.length + ')</button>' +
                        '<button type="button" class="btn btn-success" id="btnReturnScanned">บันทึกการคืนอุปกรณ์</button>' +
                    '</div>' +
                '</div>' +
                '<div class="borrower-detail">' +
                    '<img src="' + escapeHtml(active.photoUrl) + '" alt="รูปผู้ยืม" class="borrower-photo-lg" id="checkedBorrowerPhoto">' +
                    '<div style="flex:1; min-width:220px;">' +
                        '<div style="font-weight:700; margin-bottom:8px; color:var(--text);">ข้อมูลผู้ยืมปัจจุบัน</div>' +
                        '<p style="margin:0 0 6px;"><strong>รหัสนักศึกษา:</strong> <span class="mono">' + escapeHtml(active.studentId) + '</span></p>' +
                        '<p style="margin:0 0 6px;"><strong>ชื่อ-สกุล:</strong> ' + escapeHtml(active.studentName) + '</p>' +
                        '<p style="margin:0 0 6px;"><strong>วัน-เวลายืม:</strong> ' + escapeHtml(formatThaiDateTime(active.borrowedAt)) + '</p>' +
                        '<p style="margin:0;"><strong>ยืมมาแล้ว:</strong> ' + escapeHtml(formatDuration(active.borrowedAt, null)) + '</p>' +
                    '</div>' +
                '</div>';

            document.getElementById('checkedBorrowerPhoto').addEventListener('click', function () {
                openPhotoZoom(active.photoUrl, active.studentName + ' (' + active.studentId + ')', 'ยืม ' + eq.name + ' เมื่อ ' + formatThaiDateTime(active.borrowedAt));
            });
            document.getElementById('btnReturnScanned').addEventListener('click', function () {
                handleReturnEquipment(eq.code, eq.name, active.studentName);
            });
        } else {
            checkScanResult.style.borderColor = 'var(--success)';
            checkScanResult.innerHTML =
                '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">' +
                    '<div style="display:flex; gap:14px; align-items:center;">' +
                        eqThumbHtml +
                        '<div>' +
                            '<span class="badge badge-available">พร้อมให้ยืม (ว่าง)</span>' +
                            '<h3 style="margin:8px 0 4px;">' + escapeHtml(eq.name) + '</h3>' +
                            '<div style="font-size:0.9rem; color:var(--text-muted);">รหัสอุปกรณ์: <span class="badge badge-code">' + escapeHtml(eq.code) + '</span>' +
                            (eq.note ? ' • ' + escapeHtml(eq.note) : '') + '</div>' +
                            '<p style="margin:8px 0 0; font-size:0.88rem; color:var(--success);">ไม่มีผู้ยืมอุปกรณ์นี้ในขณะนี้ (เคยถูกยืมทั้งหมด ' + found.history.length + ' ครั้ง)</p>' +
                        '</div>' +
                    '</div>' +
                    '<button type="button" class="btn btn-outline btn-sm" id="btnViewCheckedHistory">ดูประวัติอุปกรณ์นี้</button>' +
                '</div>';
        }

        const eqPhotoEl = document.getElementById('checkedEqPhoto');
        if (eqPhotoEl && eq.imageUrl) {
            eqPhotoEl.addEventListener('click', function () {
                openPhotoZoom(eq.imageUrl, eq.name, 'รหัสอุปกรณ์: ' + eq.code);
            });
        }

        document.getElementById('btnViewCheckedHistory').addEventListener('click', function () {
            openHistoryForEquipment(eq.code);
        });
        checkScanResult.classList.remove('hidden');
    }

    function stopAdminReturnCamera() {
        if (adminReturnStream) {
            adminReturnStream.getTracks().forEach(t => t.stop());
            adminReturnStream = null;
        }
        adminRetCamVideo.srcObject = null;
    }

    async function startAdminReturnCamera() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            adminRetCamPlaceholder.innerHTML = 'เบราว์เซอร์ไม่รองรับการเปิดกล้อง';
            adminRetCamPlaceholder.classList.remove('hidden');
            btnAdminRetCapture.disabled = true;
            return;
        }
        try {
            stopAdminReturnCamera();
            adminRetCamPlaceholder.textContent = 'กำลังเปิดกล้อง...';
            adminRetCamPlaceholder.classList.remove('hidden');
            adminRetPhotoPreview.classList.add('hidden');

            adminReturnStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
                audio: false
            });
            adminRetCamVideo.srcObject = adminReturnStream;
            await adminRetCamVideo.play();

            adminRetCamPlaceholder.classList.add('hidden');
            adminRetCamVideo.classList.remove('hidden');
            btnAdminRetCapture.disabled = false;
            btnAdminRetCapture.classList.remove('hidden');
            btnAdminRetRetake.classList.add('hidden');
            btnAdminRetStartCam.classList.add('hidden');

            if (!adminReturnPhotoDataUrl) {
                adminRetPhotoStatus.innerHTML = 'กล้องพร้อมแล้ว กดปุ่ม <strong>ถ่ายภาพตอนคืน</strong>';
                adminRetPhotoStatus.style.color = 'var(--primary)';
            }
        } catch (err) {
            adminRetCamPlaceholder.innerHTML = 'ไม่สามารถเปิดกล้องได้: ' + escapeHtml(err.message) + '<br><small>กรุณาอนุญาตการใช้กล้องแล้วกดเปิดกล้อง</small>';
            adminRetCamPlaceholder.classList.remove('hidden');
            adminRetCamVideo.classList.add('hidden');
            btnAdminRetCapture.disabled = true;
            btnAdminRetStartCam.classList.remove('hidden');
        }
    }

    function captureAdminReturnPhoto() {
        if (!adminReturnStream || adminRetCamVideo.readyState < 2) return;
        const vw = adminRetCamVideo.videoWidth || 640;
        const vh = adminRetCamVideo.videoHeight || 480;
        const maxW = 640;
        const scale = vw > maxW ? (maxW / vw) : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vw * scale);
        canvas.height = Math.round(vh * scale);
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(adminRetCamVideo, 0, 0, canvas.width, canvas.height);
        ctx.restore();

        const stage = adminRetCamVideo && adminRetCamVideo.parentElement;
        if (stage) {
            stage.classList.remove('shutter-flash');
            void stage.offsetWidth;
            stage.classList.add('shutter-flash');
            setTimeout(() => stage.classList.remove('shutter-flash'), 420);
        }

        adminReturnPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        adminRetPhotoPreview.src = adminReturnPhotoDataUrl;
        adminRetPhotoPreview.classList.remove('hidden');
        adminRetCamVideo.classList.add('hidden');
        btnAdminRetCapture.classList.add('hidden');
        btnAdminRetRetake.classList.remove('hidden');
        adminRetPhotoStatus.innerHTML = '<strong>บันทึกภาพยืนยันการคืนเรียบร้อยแล้ว</strong>';
        adminRetPhotoStatus.style.color = 'var(--success)';
        btnConfirmAdminReturn.disabled = false;
        stopAdminReturnCamera();
    }

    function closeReturnModal() {
        stopAdminReturnCamera();
        returnModal.classList.remove('open');
        adminReturnPhotoDataUrl = '';
    }

    function handleReturnEquipment(code, name, studentName) {
        adminReturnCode.value = code;
        adminReturnNote.value = '';
        adminReturnPhotoDataUrl = '';
        adminRetPhotoPreview.src = '';
        adminRetPhotoPreview.classList.add('hidden');
        returnModalAlert.classList.add('hidden');
        btnConfirmAdminReturn.disabled = true;
        btnConfirmAdminReturn.textContent = 'ยืนยันรับคืนอุปกรณ์';
        adminRetPhotoStatus.innerHTML = 'ต้องถ่ายภาพตอนคืนก่อนจึงจะยืนยันการรับคืนได้';
        adminRetPhotoStatus.style.color = 'var(--text-light)';
        returnModalInfo.innerHTML = '<strong>อุปกรณ์:</strong> ' + escapeHtml(name) + ' (<span class="mono">' + escapeHtml(code) + '</span>)<br><strong>ผู้ยืม:</strong> ' + escapeHtml(studentName);
        returnModal.classList.add('open');
        startAdminReturnCamera();
    }

    function renderActiveBorrowedTable() {
        const q = filterBorrowedInput.value.trim().toLowerCase();
        const borrowedEqs = (appState.equipment || []).filter(e => e.status === 'borrowed');

        const rows = borrowedEqs.map(eq => {
            const log = (appState.logs || []).find(l => l.id === eq.currentBorrowId) ||
                (appState.logs || []).slice().reverse().find(l => l.equipmentCode === eq.code && l.status === 'borrowed');
            return { eq, log };
        }).filter(row => {
            if (!q) return true;
            const hay = [
                row.eq.code,
                row.eq.name,
                row.log ? row.log.studentId : '',
                row.log ? row.log.studentName : ''
            ].join(' ').toLowerCase();
            return hay.includes(q);
        });

        if (rows.length === 0) {
            activeBorrowedBody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--text-light); padding:24px;">ไม่มีอุปกรณ์ที่กำลังถูกยืมอยู่ในขณะนี้</td></tr>';
            return;
        }

        activeBorrowedBody.innerHTML = '';
        rows.forEach(({ eq, log }) => {
            const tr = document.createElement('tr');
            const sid = log ? log.studentId : '-';
            const sname = log ? log.studentName : '-';
            const bTime = log ? formatThaiDateTime(log.borrowedAt) : '-';
            const photoHtml = log && log.photoUrl
                ? '<img src="' + escapeHtml(log.photoUrl) + '" alt="ภาพยืนยัน" class="thumb-photo">'
                : '-';

            tr.innerHTML =
                '<td>' + photoHtml + '</td>' +
                '<td><span class="badge badge-code">' + escapeHtml(eq.code) + '</span></td>' +
                '<td><strong>' + escapeHtml(eq.name) + '</strong></td>' +
                '<td class="mono">' + escapeHtml(sid) + '</td>' +
                '<td>' + escapeHtml(sname) + '</td>' +
                '<td>' + escapeHtml(bTime) + '</td>' +
                '<td style="white-space:nowrap;">' +
                    '<button type="button" class="btn btn-success btn-sm btn-return-row">รับคืน</button> ' +
                    '<button type="button" class="btn btn-outline btn-sm btn-history-row">ประวัติ</button>' +
                '</td>';

            const img = tr.querySelector('.thumb-photo');
            if (img && log) {
                img.addEventListener('click', () => openPhotoZoom(log.photoUrl, sname + ' (' + sid + ')', 'ยืม ' + eq.name + ' เมื่อ ' + bTime));
            }
            tr.querySelector('.btn-return-row').addEventListener('click', () => handleReturnEquipment(eq.code, eq.name, sname));
            tr.querySelector('.btn-history-row').addEventListener('click', () => openHistoryForEquipment(eq.code));
            activeBorrowedBody.appendChild(tr);
        });
    }

    function renderEquipmentTable() {
        const q = filterEquipInput.value.trim().toLowerCase();
        const items = (appState.equipment || []).filter(eq => {
            if (!q) return true;
            return eq.code.toLowerCase().includes(q) || eq.name.toLowerCase().includes(q);
        });

        if (items.length === 0) {
            equipmentListBody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--text-light); padding:24px;">ยังไม่มีอุปกรณ์ในรายการ</td></tr>';
            return;
        }

        equipmentListBody.innerHTML = '';
        items.forEach(eq => {
            const tr = document.createElement('tr');
            const badgeHtml = eq.status === 'borrowed'
                ? '<span class="badge badge-borrowed">ถูกยืมอยู่</span>'
                : '<span class="badge badge-available">พร้อมให้ยืม</span>';
            const imgHtml = eq.imageUrl
                ? '<img src="' + escapeHtml(eq.imageUrl) + '" alt="รูปอุปกรณ์" class="thumb-photo eq-thumb">'
                : '<div style="width:50px;height:50px;border-radius:8px;background:var(--surface-muted);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:0.75rem;color:var(--text-light);">ไม่มีรูป</div>';

            tr.innerHTML =
                '<td>' + imgHtml + '</td>' +
                '<td><span class="badge badge-code">' + escapeHtml(eq.code) + '</span></td>' +
                '<td><strong>' + escapeHtml(eq.name) + '</strong>' + (eq.note ? '<div style="font-size:0.8rem; color:var(--text-light);">' + escapeHtml(eq.note) + '</div>' : '') + '</td>' +
                '<td>' + badgeHtml + '</td>' +
                '<td style="white-space:nowrap;">' +
                    '<button type="button" class="btn btn-outline btn-sm btn-barcode-row" title="ดู/พิมพ์บาร์โค้ด">' +
                        '<svg class="icon icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5v14M7 5v14M10 5v14M14 5v14M17 5v14M21 5v14"/></svg>' +
                    '</button> ' +
                    '<button type="button" class="btn btn-outline btn-sm btn-history-row" title="ดูประวัติการใช้งาน">' +
                        '<svg class="icon icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' +
                    '</button> ' +
                    '<button type="button" class="btn btn-outline btn-sm btn-edit-row" title="แก้ไข">' +
                        '<svg class="icon icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                    '</button> ' +
                    '<button type="button" class="btn btn-outline btn-sm btn-del-row" title="ลบ" ' + (eq.status === 'borrowed' ? 'disabled' : '') + '>' +
                        '<svg class="icon icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>' +
                    '</button>' +
                '</td>';

            const eqImg = tr.querySelector('.eq-thumb');
            if (eqImg) {
                eqImg.addEventListener('click', () => openPhotoZoom(eq.imageUrl, eq.name, 'รหัสอุปกรณ์: ' + eq.code));
            }
            tr.querySelector('.btn-barcode-row').addEventListener('click', () => openPrintModal(eq));
            tr.querySelector('.btn-history-row').addEventListener('click', () => openHistoryForEquipment(eq.code));
            tr.querySelector('.btn-edit-row').addEventListener('click', () => startEditEquipment(eq));
            tr.querySelector('.btn-del-row').addEventListener('click', () => handleDeleteEquipment(eq));
            equipmentListBody.appendChild(tr);
        });
    }

    function startEditEquipment(eq) {
        editOldCode.value = eq.code;
        equipCodeInput.value = eq.code;
        equipNameInput.value = eq.name;
        equipNoteInput.value = eq.note || '';
        equipImageInput.value = '';
        pendingEquipImageDataUrl = '';
        removeEquipImageFlag = false;
        setEquipImagePreview(eq.imageUrl || '');
        equipFormTitle.textContent = 'แก้ไขข้อมูลอุปกรณ์';
        btnSaveEquipment.textContent = 'บันทึกการแก้ไข';
        btnCancelEdit.classList.remove('hidden');
        updateAddBarcodePreview();
        switchTab('tabEquipment');
        equipNameInput.focus();
    }

    function resetEquipmentForm() {
        editOldCode.value = '';
        equipmentForm.reset();
        pendingEquipImageDataUrl = '';
        removeEquipImageFlag = false;
        setEquipImagePreview('');
        equipFormTitle.textContent = 'เพิ่มอุปกรณ์ใหม่';
        btnSaveEquipment.textContent = 'บันทึกอุปกรณ์';
        btnCancelEdit.classList.add('hidden');
        updateAddBarcodePreview();
    }

    async function handleDeleteEquipment(eq) {
        if (!confirm('ต้องการลบอุปกรณ์ "' + eq.name + '" (รหัส: ' + eq.code + ') ใช่หรือไม่?')) return;
        try {
            await window.AppStorage.deleteEquipment(eq.code);
            showAdminAlert('ลบอุปกรณ์ "' + eq.name + '" เรียบร้อยแล้ว', 'success');
            if (editOldCode.value === eq.code) resetEquipmentForm();
            await refreshState();
        } catch (err) {
            showAdminAlert(err.message, 'danger');
        }
    }

    function openHistoryForEquipment(code) {
        switchTab('tabHistory');
        historyEquipmentSelect.value = code;
        renderHistoryTable();
    }

    function renderHistoryEquipmentSelector() {
        const prev = historyEquipmentSelect.value || '__ALL__';
        historyEquipmentSelect.innerHTML = '<option value="__ALL__">-- แสดงประวัติทั้งหมดทุกอุปกรณ์ --</option>';

        (appState.equipment || []).forEach(eq => {
            const count = (appState.logs || []).filter(l => l.equipmentCode === eq.code).length;
            const opt = document.createElement('option');
            opt.value = eq.code;
            opt.textContent = eq.name + ' (รหัส: ' + eq.code + ') — ' + count + ' ครั้ง';
            historyEquipmentSelect.appendChild(opt);
        });

        if (prev === '__ALL__' || (appState.equipment || []).some(e => e.code === prev)) {
            historyEquipmentSelect.value = prev;
        }
    }

    function renderHistoryTable() {
        const selectedCode = historyEquipmentSelect.value || '__ALL__';
        const q = historySearchInput.value.trim().toLowerCase();

        if (selectedCode !== '__ALL__') {
            const found = window.AppStorage.lookupEquipmentFromState(appState, selectedCode);
            if (found) {
                const eq = found.equipment;
                const statusText = eq.status === 'borrowed' ? 'กำลังถูกยืมอยู่' : 'พร้อมให้ยืม (ว่าง)';
                const thumbHtml = eq.imageUrl
                    ? '<img src="' + escapeHtml(eq.imageUrl) + '" alt="รูปอุปกรณ์" style="width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid var(--border-strong);flex-shrink:0;">'
                    : '';
                historyEquipmentSummary.innerHTML =
                    '<div style="display:flex;align-items:center;gap:12px;">' +
                        thumbHtml +
                        '<div>' +
                            '<strong>อุปกรณ์:</strong> ' + escapeHtml(eq.name) +
                            ' (<span class="mono">' + escapeHtml(eq.code) + '</span>)' +
                            ' • <strong>สถานะปัจจุบัน:</strong> ' + statusText +
                            ' • <strong>จำนวนครั้งที่ถูกยืมทั้งหมด:</strong> ' + found.history.length + ' ครั้ง' +
                        '</div>' +
                    '</div>';
                historyEquipmentSummary.classList.remove('hidden');
            } else {
                historyEquipmentSummary.classList.add('hidden');
            }
        } else {
            historyEquipmentSummary.classList.add('hidden');
        }

        const logs = (appState.logs || [])
            .filter(l => selectedCode === '__ALL__' || l.equipmentCode === selectedCode)
            .filter(l => {
                if (!q) return true;
                const hay = [l.equipmentCode, l.equipmentName, l.studentId, l.studentName, l.returnNote].join(' ').toLowerCase();
                return hay.includes(q);
            })
            .slice()
            .sort((a, b) => new Date(b.borrowedAt) - new Date(a.borrowedAt));

        if (logs.length === 0) {
            historyTableBody.innerHTML = '<tr><td colspan="10" style="text-align:center; color:var(--text-light); padding:24px;">ยังไม่มีประวัติการใช้งานที่ตรงกับเงื่อนไข</td></tr>';
            return;
        }

        historyTableBody.innerHTML = '';
        logs.forEach((log, idx) => {
            const tr = document.createElement('tr');
            const statusBadge = log.status === 'borrowed'
                ? '<span class="badge badge-borrowed">กำลังยืมอยู่</span>'
                : '<span class="badge badge-returned">คืนแล้ว</span>';
            const borrowPhotoHtml = log.photoUrl
                ? '<img src="' + escapeHtml(log.photoUrl) + '" alt="ภาพตอนยืม" class="thumb-photo borrow-thumb">'
                : '-';
            const returnPhotoHtml = log.returnPhotoUrl
                ? '<img src="' + escapeHtml(log.returnPhotoUrl) + '" alt="ภาพตอนคืน" class="thumb-photo return-thumb">'
                : '<span style="color:var(--text-light); font-size:0.82rem;">-</span>';

            tr.innerHTML =
                '<td>' + (idx + 1) + '</td>' +
                '<td>' + borrowPhotoHtml + '</td>' +
                '<td>' + returnPhotoHtml + '</td>' +
                '<td><strong>' + escapeHtml(log.equipmentName) + '</strong><div class="mono" style="font-size:0.8rem; color:var(--text-light);">' + escapeHtml(log.equipmentCode) + '</div></td>' +
                '<td class="mono">' + escapeHtml(log.studentId) + '</td>' +
                '<td>' + escapeHtml(log.studentName) + '</td>' +
                '<td>' + escapeHtml(formatThaiDateTime(log.borrowedAt)) + '</td>' +
                '<td>' + (log.returnedAt ? escapeHtml(formatThaiDateTime(log.returnedAt)) : '<span style="color:var(--warning);">ยังไม่คืน</span>') + '</td>' +
                '<td>' + escapeHtml(formatDuration(log.borrowedAt, log.returnedAt)) + '</td>' +
                '<td>' + statusBadge + (log.returnNote ? '<div style="font-size:0.78rem; color:var(--text-light); margin-top:3px;">หมายเหตุ: ' + escapeHtml(log.returnNote) + '</div>' : '') + '</td>';

            const bImg = tr.querySelector('.borrow-thumb');
            if (bImg) {
                bImg.addEventListener('click', () => openPhotoZoom(log.photoUrl, 'ภาพตอนยืม: ' + log.studentName + ' (' + log.studentId + ')', 'ยืม ' + log.equipmentName + ' เมื่อ ' + formatThaiDateTime(log.borrowedAt)));
            }
            const rImg = tr.querySelector('.return-thumb');
            if (rImg) {
                rImg.addEventListener('click', () => openPhotoZoom(log.returnPhotoUrl, 'ภาพตอนคืน: ' + log.studentName + ' (' + log.studentId + ')', 'คืน ' + log.equipmentName + ' เมื่อ ' + formatThaiDateTime(log.returnedAt)));
            }
            historyTableBody.appendChild(tr);
        });
    }

    // Event wiring
    loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        loginError.classList.add('hidden');
        if (adminPasswordInput.value === ADMIN_PASSWORD) {
            sessionStorage.setItem(AUTH_KEY, '1');
            await enterDashboard();
        } else {
            loginError.textContent = 'รหัสผ่านแอดมินไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง';
            loginError.classList.remove('hidden');
            const loginCard = loginSection.querySelector('.login-card');
            if (loginCard) {
                loginCard.classList.remove('shake-error');
                void loginCard.offsetWidth;
                loginCard.classList.add('shake-error');
            }
            adminPasswordInput.select();
        }
    });

    btnTogglePwd.addEventListener('click', function () {
        adminPasswordInput.type = adminPasswordInput.type === 'password' ? 'text' : 'password';
    });

    btnLogout.addEventListener('click', function () {
        sessionStorage.removeItem(AUTH_KEY);
        adminDashboard.classList.add('hidden');
        btnLogout.classList.add('hidden');
        loginSection.classList.remove('hidden');
        adminPasswordInput.value = '';
        adminPasswordInput.focus();
    });

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    btnRefreshAll.addEventListener('click', async function () {
        await refreshState();
        showAdminAlert('อัปเดตข้อมูลล่าสุดแล้ว', 'info');
    });

    // Barcode check events
    checkBarcodeForm.addEventListener('submit', function (e) {
        e.preventDefault();
        renderCheckResult(checkBarcodeInput.value, true);
    });

    filterBorrowedInput.addEventListener('input', renderActiveBorrowedTable);

    // Equipment form events: USB scanner Enter inside code field moves to equipment name instead of submitting incomplete form
    equipCodeInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            updateAddBarcodePreview();
            if (equipCodeInput.value.trim()) {
                equipNameInput.focus();
            }
        }
    });

    equipCodeInput.addEventListener('input', updateAddBarcodePreview);

    btnGenCode.addEventListener('click', function () {
        equipCodeInput.value = window.BarcodeHelper.generateNumericBarcode();
        updateAddBarcodePreview();
        equipNameInput.focus();
    });

    btnCancelEdit.addEventListener('click', resetEquipmentForm);

    equipImageInput.addEventListener('change', async function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
            pendingEquipImageDataUrl = await resizeImageFile(file, 800);
            removeEquipImageFlag = false;
            setEquipImagePreview(pendingEquipImageDataUrl);
        } catch (err) {
            showAdminAlert(err.message, 'danger');
            equipImageInput.value = '';
        }
    });

    btnClearEquipImage.addEventListener('click', function () {
        equipImageInput.value = '';
        pendingEquipImageDataUrl = '';
        removeEquipImageFlag = true;
        setEquipImagePreview('');
    });

    equipmentForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const code = equipCodeInput.value.trim();
        const name = equipNameInput.value.trim();
        const note = equipNoteInput.value.trim();
        const oldCode = editOldCode.value.trim();

        try {
            if (oldCode) {
                await window.AppStorage.updateEquipment({
                    oldCode,
                    code,
                    name,
                    note,
                    imageDataUrl: pendingEquipImageDataUrl,
                    removeImage: removeEquipImageFlag
                });
                showAdminAlert('แก้ไขข้อมูลอุปกรณ์ "' + name + '" เรียบร้อยแล้ว', 'success');
            } else {
                await window.AppStorage.addEquipment({
                    code,
                    name,
                    note,
                    imageDataUrl: pendingEquipImageDataUrl
                });
                showAdminAlert('เพิ่มอุปกรณ์ "' + name + '" (รหัส: ' + code + ') เรียบร้อยแล้ว', 'success');
            }
            resetEquipmentForm();
            await refreshState();
            equipCodeInput.focus();
        } catch (err) {
            showAdminAlert(err.message, 'danger');
        }
    });

    filterEquipInput.addEventListener('input', renderEquipmentTable);
    historyEquipmentSelect.addEventListener('change', renderHistoryTable);
    historySearchInput.addEventListener('input', renderHistoryTable);

    // Export / Import backup
    btnExportJson.addEventListener('click', async function () {
        const state = await window.AppStorage.getState();
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'comedu-equipment-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        URL.revokeObjectURL(url);
    });

    importJsonInput.addEventListener('change', async function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            if (!confirm('การนำเข้าจะแทนที่ข้อมูลอุปกรณ์และประวัติปัจจุบัน ต้องการดำเนินการต่อหรือไม่?')) return;
            await window.AppStorage.importAll(parsed);
            showAdminAlert('นำเข้าข้อมูลสำรองเรียบร้อยแล้ว', 'success');
            await refreshState();
        } catch (err) {
            showAdminAlert('นำเข้าข้อมูลไม่สำเร็จ: ' + err.message, 'danger');
        } finally {
            importJsonInput.value = '';
        }
    });

    // Modals close
    btnClosePrint.addEventListener('click', () => printBarcodeModal.classList.remove('open'));
    btnDoPrint.addEventListener('click', () => window.print());
    printBarcodeModal.addEventListener('click', function (e) {
        if (e.target === printBarcodeModal) printBarcodeModal.classList.remove('open');
    });

    btnClosePhotoModal.addEventListener('click', () => photoModal.classList.remove('open'));
    photoModal.addEventListener('click', function (e) {
        if (e.target === photoModal) photoModal.classList.remove('open');
    });

    // Return modal events
    btnAdminRetStartCam.addEventListener('click', startAdminReturnCamera);
    btnAdminRetCapture.addEventListener('click', captureAdminReturnPhoto);
    btnAdminRetRetake.addEventListener('click', function () {
        adminReturnPhotoDataUrl = '';
        adminRetPhotoPreview.src = '';
        adminRetPhotoPreview.classList.add('hidden');
        btnConfirmAdminReturn.disabled = true;
        adminRetPhotoStatus.innerHTML = 'ต้องถ่ายภาพตอนคืนก่อนจึงจะยืนยันการรับคืนได้';
        adminRetPhotoStatus.style.color = 'var(--text-light)';
        startAdminReturnCamera();
    });
    btnCloseReturnModal.addEventListener('click', closeReturnModal);
    btnCancelReturnModal.addEventListener('click', closeReturnModal);
    returnModal.addEventListener('click', function (e) {
        if (e.target === returnModal) closeReturnModal();
    });

    adminReturnForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        returnModalAlert.classList.add('hidden');
        const code = adminReturnCode.value.trim();
        const note = adminReturnNote.value.trim();
        if (!adminReturnPhotoDataUrl) {
            returnModalAlert.textContent = 'บังคับถ่ายภาพตอนคืนก่อนยืนยันการรับคืน';
            returnModalAlert.classList.remove('hidden');
            return;
        }
        btnConfirmAdminReturn.disabled = true;
        btnConfirmAdminReturn.textContent = 'กำลังบันทึกการคืน...';
        try {
            await window.AppStorage.returnEquipment({
                equipmentCode: code,
                returnNote: note,
                returnPhotoDataUrl: adminReturnPhotoDataUrl
            });
            closeReturnModal();
            showAdminAlert('รับคืนอุปกรณ์รหัส "' + code + '" พร้อมภาพยืนยันเรียบร้อยแล้ว', 'success');
            await refreshState();
        } catch (err) {
            returnModalAlert.textContent = err.message;
            returnModalAlert.classList.remove('hidden');
            btnConfirmAdminReturn.disabled = false;
            btnConfirmAdminReturn.textContent = 'ยืนยันรับคืนอุปกรณ์';
        }
    });

    window.addEventListener('focus', function () {
        if (sessionStorage.getItem(AUTH_KEY) === '1') {
            refreshState();
        }
    });

    async function enterDashboard() {
        loginSection.classList.add('hidden');
        adminDashboard.classList.remove('hidden');
        btnLogout.classList.remove('hidden');
        await refreshState();
        checkBarcodeInput.focus();
    }

    async function bootstrap() {
        const mode = await window.AppStorage.init();
        adminFooterStatus.textContent = mode === 'supabase'
            ? 'ระบบแอดมิน • เชื่อมต่อฐานข้อมูล Supabase แล้ว'
            : mode === 'server'
                ? 'ระบบแอดมิน • เชื่อมต่อเซิร์ฟเวอร์ในเครื่องแล้ว (data/db.json)'
                : 'ระบบแอดมิน • โหมดไฟล์ในเครื่อง (IndexedDB)';

        if (sessionStorage.getItem(AUTH_KEY) === '1') {
            await enterDashboard();
        }
    }

    bootstrap();
})();
