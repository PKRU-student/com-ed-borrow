(function () {
    'use strict';

    // Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');
    let activeTab = 'tabBorrow';

    // Borrow elements
    const studentIdInput = document.getElementById('studentId');
    const studentNameInput = document.getElementById('studentName');
    const equipmentSelect = document.getElementById('equipmentSelect');
    const equipmentCountHint = document.getElementById('equipmentCountHint');
    const selectedEquipmentBox = document.getElementById('selectedEquipmentBox');
    const selectedEqImage = document.getElementById('selectedEqImage');
    const selectedEqNoImage = document.getElementById('selectedEqNoImage');
    const selectedEqTitle = document.getElementById('selectedEqTitle');
    const selectedEqMeta = document.getElementById('selectedEqMeta');

    const cameraVideo = document.getElementById('cameraVideo');
    const photoPreview = document.getElementById('photoPreview');
    const cameraPlaceholder = document.getElementById('cameraPlaceholder');
    const faceGuide = document.getElementById('faceGuide');
    const btnStartCamera = document.getElementById('btnStartCamera');
    const btnCapturePhoto = document.getElementById('btnCapturePhoto');
    const btnRetakePhoto = document.getElementById('btnRetakePhoto');
    const btnRefreshEquipment = document.getElementById('btnRefreshEquipment');
    const btnSubmitBorrow = document.getElementById('btnSubmitBorrow');
    const photoStatus = document.getElementById('photoStatus');
    const borrowForm = document.getElementById('borrowForm');

    // Return elements
    const returnSearchInput = document.getElementById('returnSearchInput');
    const returnEquipmentSelect = document.getElementById('returnEquipmentSelect');
    const returnCountHint = document.getElementById('returnCountHint');
    const selectedReturnBox = document.getElementById('selectedReturnBox');
    const returnEqImage = document.getElementById('returnEqImage');
    const returnEqTitle = document.getElementById('returnEqTitle');
    const returnBorrowerMeta = document.getElementById('returnBorrowerMeta');
    const returnNoteInput = document.getElementById('returnNoteInput');
    const btnRefreshReturnList = document.getElementById('btnRefreshReturnList');
    const btnSubmitReturn = document.getElementById('btnSubmitReturn');
    const returnForm = document.getElementById('returnForm');

    const returnCamVideo = document.getElementById('returnCamVideo');
    const returnPhotoPreview = document.getElementById('returnPhotoPreview');
    const returnCamPlaceholder = document.getElementById('returnCamPlaceholder');
    const btnStartReturnCam = document.getElementById('btnStartReturnCam');
    const btnCaptureReturnPhoto = document.getElementById('btnCaptureReturnPhoto');
    const btnRetakeReturnPhoto = document.getElementById('btnRetakeReturnPhoto');
    const returnPhotoStatus = document.getElementById('returnPhotoStatus');

    // Shared UI
    const captureCanvas = document.getElementById('captureCanvas');
    const alertBox = document.getElementById('alertBox');
    const modeBanner = document.getElementById('modeBanner');
    const footerStatus = document.getElementById('footerStatus');

    const receiptModal = document.getElementById('receiptModal');
    const receiptTitle = document.getElementById('receiptTitle');
    const receiptContent = document.getElementById('receiptContent');
    const btnCloseReceipt = document.getElementById('btnCloseReceipt');
    const btnReceiptDone = document.getElementById('btnReceiptDone');
    const eqPhotoZoomModal = document.getElementById('eqPhotoZoomModal');
    const eqZoomTitle = document.getElementById('eqZoomTitle');
    const eqZoomImg = document.getElementById('eqZoomImg');
    const btnCloseEqZoom = document.getElementById('btnCloseEqZoom');

    let equipmentCache = [];
    let logsCache = [];
    let lastReceiptAction = 'borrow';

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function showAlert(msg, type) {
        alertBox.textContent = msg;
        alertBox.className = 'alert alert-' + (type || 'danger');
        alertBox.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function hideAlert() {
        alertBox.classList.add('hidden');
    }

    function formatThaiDateTime(iso) {
        if (!iso) return '-';
        try {
            return new Date(iso).toLocaleString('th-TH', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        } catch (_) {
            return iso;
        }
    }

    function createCameraController(cfg) {
        let stream = null;
        let photoDataUrl = '';

        function stop() {
            if (stream) {
                stream.getTracks().forEach(t => t.stop());
                stream = null;
            }
            cfg.videoEl.srcObject = null;
        }

        async function start() {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                cfg.placeholderEl.innerHTML = 'เบราว์เซอร์หรือโหมดนี้ไม่รองรับการเปิดกล้อง<br><small>กรุณาเปิดระบบผ่าน <strong>start.bat</strong> หรือเว็บ HTTPS</small>';
                cfg.placeholderEl.classList.remove('hidden');
                cfg.captureBtn.disabled = true;
                return;
            }

            try {
                stop();
                cfg.placeholderEl.textContent = 'กำลังเปิดกล้อง...';
                cfg.placeholderEl.classList.remove('hidden');
                cfg.previewEl.classList.add('hidden');

                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
                    audio: false
                });

                cfg.videoEl.srcObject = stream;
                await cfg.videoEl.play();

                cfg.placeholderEl.classList.add('hidden');
                cfg.videoEl.classList.remove('hidden');
                if (cfg.guideEl) cfg.guideEl.classList.remove('hidden');

                cfg.captureBtn.disabled = false;
                cfg.captureBtn.classList.remove('hidden');
                cfg.retakeBtn.classList.add('hidden');
                cfg.startBtn.classList.add('hidden');

                if (!photoDataUrl) {
                    cfg.statusEl.innerHTML = cfg.readyText;
                    cfg.statusEl.style.color = 'var(--primary)';
                }
            } catch (err) {
                cfg.placeholderEl.innerHTML = 'ไม่สามารถเปิดกล้องได้: ' + escapeHtml(err.message) +
                    '<br><small>กรุณากดอนุญาตการใช้กล้อง แล้วกดปุ่ม "เปิดกล้อง" อีกครั้ง</small>';
                cfg.placeholderEl.classList.remove('hidden');
                cfg.videoEl.classList.add('hidden');
                if (cfg.guideEl) cfg.guideEl.classList.add('hidden');
                cfg.captureBtn.disabled = true;
                cfg.startBtn.classList.remove('hidden');
            }
        }

        function triggerShutterFlash() {
            const stage = cfg.videoEl && cfg.videoEl.parentElement;
            if (!stage) return;
            stage.classList.remove('shutter-flash');
            void stage.offsetWidth;
            stage.classList.add('shutter-flash');
            setTimeout(() => stage.classList.remove('shutter-flash'), 400);
        }

        function capture() {
            if (!stream || cfg.videoEl.readyState < 2) {
                showAlert('กล้องยังไม่พร้อม กรุณารอสักครู่หรือกดเปิดกล้องอีกครั้ง', 'warning');
                return;
            }
            const vw = cfg.videoEl.videoWidth || 640;
            const vh = cfg.videoEl.videoHeight || 480;
            const maxW = 640;
            const scale = vw > maxW ? (maxW / vw) : 1;
            captureCanvas.width = Math.round(vw * scale);
            captureCanvas.height = Math.round(vh * scale);

            const ctx = captureCanvas.getContext('2d');
            ctx.save();
            ctx.translate(captureCanvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(cfg.videoEl, 0, 0, captureCanvas.width, captureCanvas.height);
            ctx.restore();

            triggerShutterFlash();
            photoDataUrl = captureCanvas.toDataURL('image/jpeg', 0.85);
            cfg.previewEl.src = photoDataUrl;
            cfg.previewEl.classList.remove('hidden');
            cfg.videoEl.classList.add('hidden');
            if (cfg.guideEl) cfg.guideEl.classList.add('hidden');

            cfg.captureBtn.classList.add('hidden');
            cfg.retakeBtn.classList.remove('hidden');

            cfg.statusEl.innerHTML = cfg.capturedText;
            cfg.statusEl.style.color = 'var(--success)';

            stop();
            cfg.onChange();
        }

        function reset(restartCamera) {
            photoDataUrl = '';
            cfg.previewEl.src = '';
            cfg.previewEl.classList.add('hidden');
            cfg.statusEl.innerHTML = cfg.requiredText;
            cfg.statusEl.style.color = 'var(--text-light)';
            cfg.onChange();
            if (restartCamera) start();
        }

        cfg.startBtn.addEventListener('click', start);
        cfg.captureBtn.addEventListener('click', capture);
        cfg.retakeBtn.addEventListener('click', () => reset(true));

        return {
            start,
            stop,
            reset,
            getPhoto: () => photoDataUrl
        };
    }

    const borrowCam = createCameraController({
        videoEl: cameraVideo,
        previewEl: photoPreview,
        placeholderEl: cameraPlaceholder,
        guideEl: faceGuide,
        startBtn: btnStartCamera,
        captureBtn: btnCapturePhoto,
        retakeBtn: btnRetakePhoto,
        statusEl: photoStatus,
        readyText: 'กล้องพร้อมแล้ว กรุณามองตรงแล้วกดปุ่ม <strong>ถ่ายภาพหน้าตรง</strong>',
        capturedText: '<strong>บันทึกภาพหน้าตรงยืนยันเรียบร้อยแล้ว</strong>',
        requiredText: 'ต้องถ่ายภาพหน้าตรงจากกล้องสดจึงจะสามารถยืนยันการยืมได้',
        onChange: updateSubmitState
    });

    const returnCam = createCameraController({
        videoEl: returnCamVideo,
        previewEl: returnPhotoPreview,
        placeholderEl: returnCamPlaceholder,
        guideEl: null,
        startBtn: btnStartReturnCam,
        captureBtn: btnCaptureReturnPhoto,
        retakeBtn: btnRetakeReturnPhoto,
        statusEl: returnPhotoStatus,
        readyText: 'กล้องพร้อมแล้ว กดปุ่ม <strong>ถ่ายภาพตอนคืน</strong> เพื่อยืนยัน',
        capturedText: '<strong>บันทึกภาพยืนยันการคืนเรียบร้อยแล้ว</strong>',
        requiredText: 'บังคับถ่ายภาพอุปกรณ์หรือผู้คืนจากกล้องสดก่อนยืนยันการคืน',
        onChange: updateReturnSubmitState
    });

    function updateSubmitState() {
        const sid = studentIdInput.value.trim();
        const sname = studentNameInput.value.trim();
        const eq = equipmentSelect.value;
        btnSubmitBorrow.disabled = !(sid && sname && eq && borrowCam.getPhoto());
    }

    function updateReturnSubmitState() {
        const eq = returnEquipmentSelect.value;
        btnSubmitReturn.disabled = !(eq && returnCam.getPhoto());
    }

    async function loadAllState() {
        try {
            const state = await window.AppStorage.getState();
            equipmentCache = Array.isArray(state.equipment) ? state.equipment : [];
            logsCache = Array.isArray(state.logs) ? state.logs : [];
            renderBorrowDropdown();
            renderReturnDropdown();
        } catch (err) {
            showAlert('โหลดรายการอุปกรณ์ไม่สำเร็จ: ' + err.message, 'danger');
        }
    }

    function renderBorrowDropdown() {
        const prevVal = equipmentSelect.value;
        equipmentSelect.innerHTML = '';

        if (equipmentCache.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = '-- ยังไม่มีอุปกรณ์ในระบบ (กรุณาติดต่อเจ้าหน้าที่) --';
            equipmentSelect.appendChild(opt);
            equipmentCountHint.textContent = 'ยังไม่มีรายการอุปกรณ์';
            selectedEquipmentBox.classList.add('hidden');
            updateSubmitState();
            return;
        }

        const defaultOpt = document.createElement('option');
        defaultOpt.value = '';
        defaultOpt.textContent = '-- เลือกอุปกรณ์ที่ต้องการยืม --';
        equipmentSelect.appendChild(defaultOpt);

        let availableCount = 0;
        const sorted = equipmentCache.slice().sort((a, b) => {
            if (a.status !== b.status) return a.status === 'available' ? -1 : 1;
            return String(a.name).localeCompare(String(b.name), 'th');
        });

        sorted.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.code;
            if (item.status === 'available') {
                availableCount++;
                opt.textContent = item.name + ' (รหัส: ' + item.code + ')';
            } else {
                opt.textContent = item.name + ' (รหัส: ' + item.code + ') — กำลังถูกยืมอยู่';
                opt.disabled = true;
            }
            equipmentSelect.appendChild(opt);
        });

        if (prevVal && sorted.some(e => e.code === prevVal && e.status === 'available')) {
            equipmentSelect.value = prevVal;
        }

        equipmentCountHint.textContent = 'พร้อมให้ยืม ' + availableCount + ' รายการ จากทั้งหมด ' + equipmentCache.length + ' รายการ';
        renderSelectedEquipmentInfo();
        updateSubmitState();
    }

    function renderSelectedEquipmentInfo() {
        const code = equipmentSelect.value;
        const item = equipmentCache.find(e => e.code === code);
        if (!item) {
            selectedEquipmentBox.classList.add('hidden');
            selectedEqImage.src = '';
            selectedEqImage.classList.add('hidden');
            selectedEqNoImage.classList.add('hidden');
            return;
        }
        if (item.imageUrl) {
            selectedEqImage.src = item.imageUrl;
            selectedEqImage.classList.remove('hidden');
            selectedEqNoImage.classList.add('hidden');
        } else {
            selectedEqImage.src = '';
            selectedEqImage.classList.add('hidden');
            selectedEqNoImage.classList.remove('hidden');
        }
        selectedEqTitle.textContent = 'อุปกรณ์ที่เลือก: ' + item.name;
        selectedEqMeta.textContent = 'รหัสอุปกรณ์: ' + item.code + (item.note ? ' • ' + item.note : '');
        selectedEquipmentBox.classList.remove('hidden');
    }

    function getActiveBorrowLog(eq) {
        return logsCache.find(l => l.id === eq.currentBorrowId) ||
            logsCache.slice().reverse().find(l => l.equipmentCode === eq.code && l.status === 'borrowed') ||
            null;
    }

    function renderReturnDropdown() {
        const q = returnSearchInput.value.trim().toLowerCase();
        const prevVal = returnEquipmentSelect.value;
        const borrowedEqs = equipmentCache.filter(e => e.status === 'borrowed');

        const filtered = borrowedEqs.filter(eq => {
            if (!q) return true;
            const log = getActiveBorrowLog(eq);
            const hay = [
                eq.code,
                eq.name,
                log ? log.studentId : '',
                log ? log.studentName : ''
            ].join(' ').toLowerCase();
            return hay.includes(q);
        });

        returnEquipmentSelect.innerHTML = '';

        if (borrowedEqs.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = '-- ไม่มีอุปกรณ์ที่กำลังถูกยืมอยู่ในขณะนี้ --';
            returnEquipmentSelect.appendChild(opt);
            returnCountHint.textContent = 'ไม่มีรายการค้างคืน';
            selectedReturnBox.classList.add('hidden');
            updateReturnSubmitState();
            return;
        }

        const defaultOpt = document.createElement('option');
        defaultOpt.value = '';
        defaultOpt.textContent = '-- เลือกอุปกรณ์ที่ต้องการคืน --';
        returnEquipmentSelect.appendChild(defaultOpt);

        filtered.forEach(eq => {
            const log = getActiveBorrowLog(eq);
            const borrower = log ? (' — ผู้ยืม: ' + log.studentId + ' ' + log.studentName) : '';
            const opt = document.createElement('option');
            opt.value = eq.code;
            opt.textContent = eq.name + ' (รหัส: ' + eq.code + ')' + borrower;
            returnEquipmentSelect.appendChild(opt);
        });

        if (prevVal && filtered.some(e => e.code === prevVal)) {
            returnEquipmentSelect.value = prevVal;
        } else if (filtered.length === 1 && q) {
            returnEquipmentSelect.value = filtered[0].code;
        }

        returnCountHint.textContent = 'กำลังถูกยืมอยู่ ' + borrowedEqs.length + ' รายการ' + (q ? ' (ตรงกับคำค้น ' + filtered.length + ' รายการ)' : '');
        renderSelectedReturnInfo();
        updateReturnSubmitState();
    }

    function renderSelectedReturnInfo() {
        const code = returnEquipmentSelect.value;
        const eq = equipmentCache.find(e => e.code === code);
        if (!eq) {
            selectedReturnBox.classList.add('hidden');
            returnEqImage.src = '';
            returnEqImage.classList.add('hidden');
            return;
        }
        const log = getActiveBorrowLog(eq);
        if (eq.imageUrl) {
            returnEqImage.src = eq.imageUrl;
            returnEqImage.classList.remove('hidden');
        } else {
            returnEqImage.src = '';
            returnEqImage.classList.add('hidden');
        }
        returnEqTitle.textContent = eq.name + ' (รหัส: ' + eq.code + ')';
        returnBorrowerMeta.innerHTML = log
            ? '<strong>ผู้ยืม:</strong> ' + escapeHtml(log.studentId) + ' — ' + escapeHtml(log.studentName) + '<br><strong>ยืมเมื่อ:</strong> ' + escapeHtml(formatThaiDateTime(log.borrowedAt))
            : 'กำลังถูกยืมอยู่';
        selectedReturnBox.classList.remove('hidden');
    }

    function replayCheckAnimation() {
        const path = document.querySelector('#receiptModal .check-draw path');
        if (!path) return;
        path.style.animation = 'none';
        void path.getBoundingClientRect();
        path.style.animation = '';
    }

    function showBorrowReceipt(log) {
        lastReceiptAction = 'borrow';
        const eq = equipmentCache.find(e => e.code === log.equipmentCode);
        const eqImgHtml = (eq && eq.imageUrl)
            ? '<img src="' + escapeHtml(eq.imageUrl) + '" alt="รูปอุปกรณ์ที่ยืม" style="width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid var(--border-strong);">'
            : '';

        receiptTitle.textContent = 'บันทึกการยืมอุปกรณ์เรียบร้อย';
        receiptContent.innerHTML =
            '<div style="display:flex; gap:14px; align-items:flex-start; flex-wrap:wrap;">' +
                '<div style="display:flex; gap:10px; flex-wrap:wrap;">' +
                    '<img src="' + escapeHtml(log.photoUrl) + '" alt="ภาพยืนยันผู้ยืม" style="width:120px;height:120px;object-fit:cover;border-radius:10px;border:1.5px solid var(--border-strong);">' +
                    eqImgHtml +
                '</div>' +
                '<div style="flex:1; min-width:200px;">' +
                    '<p style="margin:0 0 6px;"><strong>รหัสอ้างอิง:</strong> <span class="badge badge-code">' + escapeHtml(log.id) + '</span></p>' +
                    '<p style="margin:0 0 6px;"><strong>รหัสนักศึกษา:</strong> <span class="mono">' + escapeHtml(log.studentId) + '</span></p>' +
                    '<p style="margin:0 0 6px;"><strong>ชื่อ-สกุล:</strong> ' + escapeHtml(log.studentName) + '</p>' +
                    '<p style="margin:0 0 6px;"><strong>อุปกรณ์ที่ยืม:</strong> ' + escapeHtml(log.equipmentName) + ' (' + escapeHtml(log.equipmentCode) + ')</p>' +
                    '<p style="margin:0;"><strong>วัน-เวลายืม:</strong> ' + escapeHtml(formatThaiDateTime(log.borrowedAt)) + '</p>' +
                '</div>' +
            '</div>';
        receiptModal.classList.add('open');
        replayCheckAnimation();
    }

    function showReturnReceipt(log) {
        lastReceiptAction = 'return';
        receiptTitle.textContent = 'บันทึกการคืนอุปกรณ์เรียบร้อย';
        const retImg = log && log.returnPhotoUrl ? log.returnPhotoUrl : '';
        receiptContent.innerHTML =
            '<div style="display:flex; gap:14px; align-items:flex-start; flex-wrap:wrap;">' +
                (retImg ? '<img src="' + escapeHtml(retImg) + '" alt="ภาพยืนยันการคืน" style="width:128px;height:128px;object-fit:cover;border-radius:10px;border:1.5px solid var(--border-strong);">' : '') +
                '<div style="flex:1; min-width:200px;">' +
                    '<p style="margin:0 0 6px;"><strong>อุปกรณ์ที่คืน:</strong> ' + escapeHtml(log ? log.equipmentName : '-') + ' (' + escapeHtml(log ? log.equipmentCode : '-') + ')</p>' +
                    '<p style="margin:0 0 6px;"><strong>ผู้คืน:</strong> <span class="mono">' + escapeHtml(log ? log.studentId : '-') + '</span> — ' + escapeHtml(log ? log.studentName : '-') + '</p>' +
                    '<p style="margin:0 0 6px;"><strong>วัน-เวลายืม:</strong> ' + escapeHtml(log ? formatThaiDateTime(log.borrowedAt) : '-') + '</p>' +
                    '<p style="margin:0 0 6px;"><strong>วัน-เวลาคืน:</strong> ' + escapeHtml(log ? formatThaiDateTime(log.returnedAt) : '-') + '</p>' +
                    (log && log.returnNote ? '<p style="margin:0;"><strong>หมายเหตุ:</strong> ' + escapeHtml(log.returnNote) + '</p>' : '') +
                '</div>' +
            '</div>';
        receiptModal.classList.add('open');
        replayCheckAnimation();
    }

    function resetAfterReceipt() {
        receiptModal.classList.remove('open');
        if (lastReceiptAction === 'borrow') {
            borrowForm.reset();
            selectedEquipmentBox.classList.add('hidden');
            borrowCam.reset(true);
            loadAllState();
            updateSubmitState();
        } else {
            returnForm.reset();
            selectedReturnBox.classList.add('hidden');
            returnCam.reset(true);
            loadAllState();
            updateReturnSubmitState();
        }
    }

    function switchTab(tabId) {
        if (activeTab === tabId) return;
        activeTab = tabId;
        hideAlert();

        tabBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabId));
        tabPanels.forEach(panel => panel.classList.toggle('hidden', panel.id !== tabId));

        if (tabId === 'tabBorrow') {
            returnCam.stop();
            if (!borrowCam.getPhoto()) borrowCam.start();
        } else {
            borrowCam.stop();
            loadAllState();
            if (!returnCam.getPhoto()) returnCam.start();
        }
    }

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    borrowForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAlert();

        const studentId = studentIdInput.value.trim();
        const studentName = studentNameInput.value.trim();
        const equipmentCode = equipmentSelect.value;
        const photoDataUrl = borrowCam.getPhoto();

        if (!studentId) {
            showAlert('กรุณากรอกรหัสนักศึกษา', 'danger');
            studentIdInput.focus();
            return;
        }
        if (!studentName) {
            showAlert('กรุณากรอกชื่อ-สกุล', 'danger');
            studentNameInput.focus();
            return;
        }
        if (!equipmentCode) {
            showAlert('กรุณาเลือกอุปกรณ์ที่ต้องการยืม', 'danger');
            equipmentSelect.focus();
            return;
        }
        if (!photoDataUrl) {
            showAlert('บังคับถ่ายภาพหน้าตรงเพื่อยืนยันการยืม กรุณากดถ่ายภาพก่อนยืนยัน', 'danger');
            return;
        }

        const originalHtml = btnSubmitBorrow.innerHTML;
        btnSubmitBorrow.disabled = true;
        btnSubmitBorrow.textContent = 'กำลังบันทึกข้อมูล...';

        try {
            const res = await window.AppStorage.borrowEquipment({
                equipmentCode,
                studentId,
                studentName,
                photoDataUrl
            });
            showBorrowReceipt(res.log);
        } catch (err) {
            showAlert(err.message, 'danger');
            await loadAllState();
        } finally {
            btnSubmitBorrow.innerHTML = originalHtml;
            updateSubmitState();
        }
    });

    returnForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAlert();

        const equipmentCode = returnEquipmentSelect.value;
        const returnNote = returnNoteInput.value.trim();
        const returnPhotoDataUrl = returnCam.getPhoto();

        if (!equipmentCode) {
            showAlert('กรุณาเลือกอุปกรณ์ที่ต้องการคืน', 'danger');
            returnEquipmentSelect.focus();
            return;
        }
        if (!returnPhotoDataUrl) {
            showAlert('บังคับถ่ายภาพยืนยันการคืนอุปกรณ์ กรุณากดถ่ายภาพก่อนยืนยัน', 'danger');
            return;
        }

        const originalHtml = btnSubmitReturn.innerHTML;
        btnSubmitReturn.disabled = true;
        btnSubmitReturn.textContent = 'กำลังบันทึกการคืน...';

        try {
            const res = await window.AppStorage.returnEquipment({
                equipmentCode,
                returnNote,
                returnPhotoDataUrl
            });
            showReturnReceipt(res.log);
        } catch (err) {
            showAlert(err.message, 'danger');
            await loadAllState();
        } finally {
            btnSubmitReturn.innerHTML = originalHtml;
            updateReturnSubmitState();
        }
    });

    studentIdInput.addEventListener('input', updateSubmitState);
    studentNameInput.addEventListener('input', updateSubmitState);
    equipmentSelect.addEventListener('change', function () {
        renderSelectedEquipmentInfo();
        updateSubmitState();
    });

    returnSearchInput.addEventListener('input', renderReturnDropdown);
    returnEquipmentSelect.addEventListener('change', function () {
        renderSelectedReturnInfo();
        updateReturnSubmitState();
    });

    btnRefreshEquipment.addEventListener('click', loadAllState);
    btnRefreshReturnList.addEventListener('click', loadAllState);

    btnCloseReceipt.addEventListener('click', resetAfterReceipt);
    btnReceiptDone.addEventListener('click', resetAfterReceipt);

    selectedEqImage.addEventListener('click', function () {
        if (!selectedEqImage.src) return;
        eqZoomTitle.textContent = selectedEqTitle.textContent || 'รูปภาพอุปกรณ์';
        eqZoomImg.src = selectedEqImage.src;
        eqPhotoZoomModal.classList.add('open');
    });
    btnCloseEqZoom.addEventListener('click', () => eqPhotoZoomModal.classList.remove('open'));
    eqPhotoZoomModal.addEventListener('click', function (e) {
        if (e.target === eqPhotoZoomModal) eqPhotoZoomModal.classList.remove('open');
    });

    window.addEventListener('focus', loadAllState);

    async function bootstrap() {
        const mode = await window.AppStorage.init();
        if (mode === 'supabase') {
            footerStatus.textContent = 'สาขาคอมพิวเตอร์ศึกษา • เชื่อมต่อฐานข้อมูล Supabase แล้ว';
        } else if (mode === 'server') {
            footerStatus.textContent = 'สาขาคอมพิวเตอร์ศึกษา • เชื่อมต่อเซิร์ฟเวอร์ในเครื่องแล้ว (บันทึกข้อมูลลงโฟลเดอร์ data/)';
        } else {
            footerStatus.textContent = 'สาขาคอมพิวเตอร์ศึกษา • โหมดไฟล์ในเครื่อง (IndexedDB)';
            if (location.protocol === 'file:') {
                modeBanner.innerHTML = '<strong>คำแนะนำ:</strong> แนะนำให้เปิดใช้งานผ่านไฟล์ <code>start.bat</code> หรือขึ้นเว็บ HTTPS (GitHub Pages) เพื่อเชื่อมต่อฐานข้อมูลและใช้งานกล้องเว็บแคมได้สมบูรณ์';
                modeBanner.classList.remove('hidden');
            }
        }
        await loadAllState();
        borrowCam.start();
    }

    bootstrap();
})();
