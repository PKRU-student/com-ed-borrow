(function () {
    'use strict';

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
    const captureCanvas = document.getElementById('captureCanvas');

    const btnStartCamera = document.getElementById('btnStartCamera');
    const btnCapturePhoto = document.getElementById('btnCapturePhoto');
    const btnRetakePhoto = document.getElementById('btnRetakePhoto');
    const btnRefreshEquipment = document.getElementById('btnRefreshEquipment');
    const btnSubmitBorrow = document.getElementById('btnSubmitBorrow');
    const photoStatus = document.getElementById('photoStatus');

    const borrowForm = document.getElementById('borrowForm');
    const alertBox = document.getElementById('alertBox');
    const modeBanner = document.getElementById('modeBanner');
    const footerStatus = document.getElementById('footerStatus');

    const receiptModal = document.getElementById('receiptModal');
    const receiptContent = document.getElementById('receiptContent');
    const btnCloseReceipt = document.getElementById('btnCloseReceipt');
    const btnReceiptDone = document.getElementById('btnReceiptDone');
    const eqPhotoZoomModal = document.getElementById('eqPhotoZoomModal');
    const eqZoomTitle = document.getElementById('eqZoomTitle');
    const eqZoomImg = document.getElementById('eqZoomImg');
    const btnCloseEqZoom = document.getElementById('btnCloseEqZoom');

    let mediaStream = null;
    let capturedPhotoDataUrl = '';
    let equipmentCache = [];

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

    function updateSubmitState() {
        const sid = studentIdInput.value.trim();
        const sname = studentNameInput.value.trim();
        const eq = equipmentSelect.value;
        const hasPhoto = Boolean(capturedPhotoDataUrl);
        btnSubmitBorrow.disabled = !(sid && sname && eq && hasPhoto);
    }

    function formatThaiDateTime(iso) {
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

    async function loadEquipmentList() {
        try {
            const state = await window.AppStorage.getState();
            equipmentCache = Array.isArray(state.equipment) ? state.equipment : [];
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
        } catch (err) {
            showAlert('โหลดรายการอุปกรณ์ไม่สำเร็จ: ' + err.message, 'danger');
        }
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

    function stopCameraStream() {
        if (mediaStream) {
            mediaStream.getTracks().forEach(track => track.stop());
            mediaStream = null;
        }
        cameraVideo.srcObject = null;
    }

    async function startCamera() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            cameraPlaceholder.innerHTML = 'เบราว์เซอร์หรือโหมดนี้ไม่รองรับการเปิดกล้อง<br><small>กรุณาเปิดระบบผ่าน <strong>start.bat</strong> บน Chrome/Edge</small>';
            cameraPlaceholder.classList.remove('hidden');
            btnCapturePhoto.disabled = true;
            return;
        }

        try {
            stopCameraStream();
            cameraPlaceholder.textContent = 'กำลังเปิดกล้อง...';
            cameraPlaceholder.classList.remove('hidden');
            photoPreview.classList.add('hidden');

            mediaStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'user',
                    width: { ideal: 640 },
                    height: { ideal: 480 }
                },
                audio: false
            });

            cameraVideo.srcObject = mediaStream;
            await cameraVideo.play();

            cameraPlaceholder.classList.add('hidden');
            cameraVideo.classList.remove('hidden');
            faceGuide.classList.remove('hidden');
            btnCapturePhoto.disabled = false;
            btnCapturePhoto.classList.remove('hidden');
            btnRetakePhoto.classList.add('hidden');
            btnStartCamera.classList.add('hidden');

            if (!capturedPhotoDataUrl) {
                photoStatus.innerHTML = '📷 กล้องพร้อมแล้ว กรุณามองตรงแล้วกดปุ่ม <strong>ถ่ายภาพหน้าตรง</strong>';
                photoStatus.style.color = 'var(--primary)';
            }
        } catch (err) {
            cameraPlaceholder.innerHTML = 'ไม่สามารถเปิดกล้องได้: ' + escapeHtml(err.message) +
                '<br><small>กรุณากดอนุญาตการใช้กล้อง แล้วกดปุ่ม "เปิดกล้อง" อีกครั้ง</small>';
            cameraPlaceholder.classList.remove('hidden');
            cameraVideo.classList.add('hidden');
            faceGuide.classList.add('hidden');
            btnCapturePhoto.disabled = true;
            btnStartCamera.classList.remove('hidden');
        }
    }

    function captureFacePhoto() {
        if (!mediaStream || cameraVideo.readyState < 2) {
            showAlert('กล้องยังไม่พร้อม กรุณารอสักครู่หรือกดเปิดกล้องอีกครั้ง', 'warning');
            return;
        }

        const vw = cameraVideo.videoWidth || 640;
        const vh = cameraVideo.videoHeight || 480;
        const maxW = 640;
        const scale = vw > maxW ? (maxW / vw) : 1;
        captureCanvas.width = Math.round(vw * scale);
        captureCanvas.height = Math.round(vh * scale);

        const ctx = captureCanvas.getContext('2d');
        // Flip horizontally to match natural front-camera preview
        ctx.save();
        ctx.translate(captureCanvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(cameraVideo, 0, 0, captureCanvas.width, captureCanvas.height);
        ctx.restore();

        capturedPhotoDataUrl = captureCanvas.toDataURL('image/jpeg', 0.85);
        photoPreview.src = capturedPhotoDataUrl;
        photoPreview.classList.remove('hidden');
        cameraVideo.classList.add('hidden');
        faceGuide.classList.add('hidden');

        btnCapturePhoto.classList.add('hidden');
        btnRetakePhoto.classList.remove('hidden');

        photoStatus.innerHTML = '✅ <strong>ถ่ายภาพหน้าตรงยืนยันเรียบร้อยแล้ว</strong>';
        photoStatus.style.color = 'var(--success)';

        stopCameraStream();
        updateSubmitState();
    }

    function retakePhoto() {
        capturedPhotoDataUrl = '';
        photoPreview.src = '';
        photoPreview.classList.add('hidden');
        photoStatus.innerHTML = '⚠️ ต้องถ่ายภาพหน้าตรงจากกล้องสดจึงจะสามารถยืนยันการยืมได้';
        photoStatus.style.color = 'var(--text-light)';
        updateSubmitState();
        startCamera();
    }

    function showReceipt(log) {
        const eq = equipmentCache.find(e => e.code === log.equipmentCode);
        const eqImgHtml = (eq && eq.imageUrl)
            ? '<img src="' + escapeHtml(eq.imageUrl) + '" alt="รูปอุปกรณ์ที่ยืม" style="width:96px;height:96px;object-fit:cover;border-radius:10px;border:1.5px solid var(--border-strong);">'
            : '';

        receiptContent.innerHTML =
            '<div style="display:flex; gap:14px; align-items:flex-start; flex-wrap:wrap;">' +
                '<div style="display:flex; gap:10px; flex-wrap:wrap;">' +
                    '<img src="' + escapeHtml(log.photoUrl) + '" alt="ภาพยืนยันผู้ยืม" style="width:120px;height:120px;object-fit:cover;border-radius:12px;border:2px solid var(--border-strong);">' +
                    eqImgHtml +
                '</div>' +
                '<div style="flex:1; min-width:200px;">' +
                    '<p style="margin:0 0 6px;"><strong>รหัสอ้างอิง:</strong> <span class="badge badge-code">' + escapeHtml(log.id) + '</span></p>' +
                    '<p style="margin:0 0 6px;"><strong>รหัสนักศึกษา:</strong> ' + escapeHtml(log.studentId) + '</p>' +
                    '<p style="margin:0 0 6px;"><strong>ชื่อ-สกุล:</strong> ' + escapeHtml(log.studentName) + '</p>' +
                    '<p style="margin:0 0 6px;"><strong>อุปกรณ์ที่ยืม:</strong> ' + escapeHtml(log.equipmentName) + ' (' + escapeHtml(log.equipmentCode) + ')</p>' +
                    '<p style="margin:0;"><strong>วัน-เวลายืม:</strong> ' + escapeHtml(formatThaiDateTime(log.borrowedAt)) + '</p>' +
                '</div>' +
            '</div>';
        receiptModal.classList.add('open');
    }

    function resetFormAfterBorrow() {
        receiptModal.classList.remove('open');
        borrowForm.reset();
        capturedPhotoDataUrl = '';
        photoPreview.src = '';
        photoPreview.classList.add('hidden');
        selectedEquipmentBox.classList.add('hidden');
        photoStatus.innerHTML = '⚠️ ต้องถ่ายภาพหน้าตรงจากกล้องสดจึงจะสามารถยืนยันการยืมได้';
        photoStatus.style.color = 'var(--text-light)';
        loadEquipmentList();
        startCamera();
        updateSubmitState();
    }

    borrowForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAlert();

        const studentId = studentIdInput.value.trim();
        const studentName = studentNameInput.value.trim();
        const equipmentCode = equipmentSelect.value;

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
        if (!capturedPhotoDataUrl) {
            showAlert('บังคับถ่ายภาพหน้าตรงเพื่อยืนยันการยืม กรุณากดถ่ายภาพก่อนยืนยัน', 'danger');
            return;
        }

        btnSubmitBorrow.disabled = true;
        btnSubmitBorrow.textContent = '⏳ กำลังบันทึกข้อมูล...';

        try {
            const res = await window.AppStorage.borrowEquipment({
                equipmentCode,
                studentId,
                studentName,
                photoDataUrl: capturedPhotoDataUrl
            });
            showReceipt(res.log);
        } catch (err) {
            showAlert(err.message, 'danger');
            await loadEquipmentList();
        } finally {
            btnSubmitBorrow.textContent = '✅ ยืนยันการยืมอุปกรณ์';
            updateSubmitState();
        }
    });

    studentIdInput.addEventListener('input', updateSubmitState);
    studentNameInput.addEventListener('input', updateSubmitState);
    equipmentSelect.addEventListener('change', function () {
        renderSelectedEquipmentInfo();
        updateSubmitState();
    });

    btnStartCamera.addEventListener('click', startCamera);
    btnCapturePhoto.addEventListener('click', captureFacePhoto);
    btnRetakePhoto.addEventListener('click', retakePhoto);
    btnRefreshEquipment.addEventListener('click', loadEquipmentList);

    btnCloseReceipt.addEventListener('click', resetFormAfterBorrow);
    btnReceiptDone.addEventListener('click', resetFormAfterBorrow);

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

    window.addEventListener('focus', loadEquipmentList);

    async function bootstrap() {
        const mode = await window.AppStorage.init();
        if (mode === 'supabase') {
            footerStatus.textContent = 'สาขาคอมพิวเตอร์ศึกษา • เชื่อมต่อฐานข้อมูล Supabase แล้ว';
        } else if (mode === 'server') {
            footerStatus.textContent = 'สาขาคอมพิวเตอร์ศึกษา • เชื่อมต่อเซิร์ฟเวอร์ในเครื่องแล้ว (บันทึกข้อมูลลงโฟลเดอร์ data/)';
        } else {
            footerStatus.textContent = 'สาขาคอมพิวเตอร์ศึกษา • โหมดไฟล์ในเครื่อง (IndexedDB)';
            if (location.protocol === 'file:') {
                modeBanner.innerHTML = '💡 <strong>คำแนะนำ:</strong> แนะนำให้เปิดใช้งานผ่านไฟล์ <code>start.bat</code> หรือขึ้นเว็บ HTTPS (GitHub Pages) เพื่อเชื่อมต่อฐานข้อมูลและใช้งานกล้องเว็บแคมได้สมบูรณ์';
                modeBanner.classList.remove('hidden');
            }
        }
        await loadEquipmentList();
        startCamera();
    }

    bootstrap();
})();
