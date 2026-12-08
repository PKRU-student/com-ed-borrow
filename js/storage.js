(function (global) {
    'use strict';

    const DB_NAME = 'ComEduBorrowDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'appState';
    const STATE_KEY = 'main';

    let mode = 'indexeddb'; // 'supabase' | 'server' | 'indexeddb'
    let idbInstance = null;

    // ------------------------------------------------------------------------
    // Supabase helpers
    // ------------------------------------------------------------------------
    function getSupabaseCfg() {
        const cfg = global.SUPABASE_CONFIG;
        if (!cfg || !cfg.url || !cfg.anonKey) return null;
        const url = String(cfg.url).trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
        const anonKey = String(cfg.anonKey).trim();
        const bucket = String(cfg.bucket || 'equipment-photos').trim();
        if (!url || !anonKey) return null;
        return { url, anonKey, bucket };
    }

    function buildSupabaseAuthHeaders(cfg) {
        const headers = { 'apikey': cfg.anonKey };
        if (!cfg.anonKey.startsWith('sb_publishable_')) {
            headers['Authorization'] = 'Bearer ' + cfg.anonKey;
        }
        return headers;
    }

    function mapEquipmentRow(r) {
        return {
            code: r.code,
            name: r.name,
            note: r.note || '',
            imageUrl: r.image_url || '',
            status: r.status || 'available',
            currentBorrowId: r.current_borrow_id || null,
            createdAt: r.created_at || ''
        };
    }

    function mapLogRow(r) {
        return {
            id: r.id,
            equipmentCode: r.equipment_code,
            equipmentName: r.equipment_name,
            studentId: r.student_id,
            studentName: r.student_name,
            photoUrl: r.photo_url,
            returnPhotoUrl: r.return_photo_url || '',
            borrowedAt: r.borrowed_at,
            returnedAt: r.returned_at || null,
            returnNote: r.return_note || '',
            status: r.status
        };
    }

    async function sbFetch(path, options) {
        const cfg = getSupabaseCfg();
        if (!cfg) throw new Error('ยังไม่ได้ตั้งค่า Supabase');

        const opts = options || {};
        const headers = Object.assign(
            buildSupabaseAuthHeaders(cfg),
            { 'Content-Type': 'application/json' },
            opts.headers || {}
        );

        const res = await fetch(cfg.url + path, Object.assign({}, opts, { headers, cache: 'no-store' }));
        const text = await res.text();
        let data = null;
        if (text) {
            try { data = JSON.parse(text); } catch (_) { data = text; }
        }
        if (!res.ok) {
            const msg = (data && (data.message || data.error_description || data.error)) || ('Supabase error (' + res.status + ')');
            if (data && data.code === '23505') {
                throw new Error('ข้อมูลซ้ำ: รหัสนี้มีอยู่ในระบบแล้ว');
            }
            throw new Error(msg);
        }
        return data;
    }

    function dataUrlToBlob(dataUrl) {
        const match = String(dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (!match) return null;
        const mime = match[1];
        const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
        const binStr = atob(match[2]);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) {
            bytes[i] = binStr.charCodeAt(i);
        }
        return { blob: new Blob([bytes], { type: mime }), mime, ext };
    }

    async function sbUploadImage(dataUrl, folder, fileBase) {
        if (!dataUrl) return '';
        if (/^https?:\/\//i.test(dataUrl)) return dataUrl;

        const parsed = dataUrlToBlob(dataUrl);
        if (!parsed) return dataUrl;

        const cfg = getSupabaseCfg();
        const objectPath = folder + '/' + fileBase + '.' + parsed.ext;
        const uploadUrl = cfg.url + '/storage/v1/object/' + encodeURIComponent(cfg.bucket) + '/' + objectPath;

        const res = await fetch(uploadUrl, {
            method: 'POST',
            headers: Object.assign(
                buildSupabaseAuthHeaders(cfg),
                {
                    'Content-Type': parsed.mime,
                    'x-upsert': 'true'
                }
            ),
            body: parsed.blob
        });

        if (!res.ok) {
            const errText = await res.text().catch(() => '');
            throw new Error('อัปโหลดรูปภาพไปยัง Supabase Storage ไม่สำเร็จ (ตรวจสอบ Bucket "' + cfg.bucket + '" และ Policy ใน schema.sql): ' + errText);
        }

        return cfg.url + '/storage/v1/object/public/' + encodeURIComponent(cfg.bucket) + '/' + objectPath;
    }

    // ------------------------------------------------------------------------
    // IndexedDB helpers
    // ------------------------------------------------------------------------
    function openIDB() {
        return new Promise((resolve, reject) => {
            if (idbInstance) {
                resolve(idbInstance);
                return;
            }
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = function (e) {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };
            req.onsuccess = function (e) {
                idbInstance = e.target.result;
                resolve(idbInstance);
            };
            req.onerror = function () {
                reject(req.error || new Error('ไม่สามารถเปิด IndexedDB ได้'));
            };
        });
    }

    async function readIDBState() {
        const db = await openIDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(STATE_KEY);
            req.onsuccess = function () {
                const val = req.result;
                if (val && typeof val === 'object') {
                    resolve({
                        equipment: Array.isArray(val.equipment) ? val.equipment : [],
                        logs: Array.isArray(val.logs) ? val.logs : []
                    });
                } else {
                    resolve({ equipment: [], logs: [] });
                }
            };
            req.onerror = function () {
                reject(req.error);
            };
        });
    }

    async function writeIDBState(state) {
        const db = await openIDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.put({
                equipment: Array.isArray(state.equipment) ? state.equipment : [],
                logs: Array.isArray(state.logs) ? state.logs : []
            }, STATE_KEY);
            req.onsuccess = function () { resolve(); };
            req.onerror = function () { reject(req.error); };
        });
    }

    async function apiFetch(url, options) {
        const res = await fetch(url, Object.assign({
            headers: { 'Content-Type': 'application/json' },
            cache: 'no-store'
        }, options || {}));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || ('เกิดข้อผิดพลาด (' + res.status + ')'));
        }
        return data;
    }

    // ------------------------------------------------------------------------
    // Public API
    // ------------------------------------------------------------------------
    async function init() {
        if (getSupabaseCfg()) {
            mode = 'supabase';
            return mode;
        }

        if (location.protocol === 'http:' || location.protocol === 'https:') {
            try {
                const health = await fetch('/api/health', { cache: 'no-store' });
                if (health.ok) {
                    const data = await health.json();
                    if (data && data.ok) {
                        mode = 'server';
                        return mode;
                    }
                }
            } catch (_) {
                // fallback to indexeddb
            }
        }
        mode = 'indexeddb';
        await openIDB();
        return mode;
    }

    function getMode() {
        return mode;
    }

    async function getState() {
        if (mode === 'supabase') {
            const [eqRows, logRows] = await Promise.all([
                sbFetch('/rest/v1/equipment?select=*&order=created_at.asc'),
                sbFetch('/rest/v1/borrow_logs?select=*&order=borrowed_at.asc')
            ]);
            return {
                equipment: Array.isArray(eqRows) ? eqRows.map(mapEquipmentRow) : [],
                logs: Array.isArray(logRows) ? logRows.map(mapLogRow) : []
            };
        }
        if (mode === 'server') {
            return await apiFetch('/api/state');
        }
        return await readIDBState();
    }

    async function addEquipment({ code, name, note, imageDataUrl }) {
        const cleanCode = String(code || '').trim();
        const cleanName = String(name || '').trim();
        const cleanNote = String(note || '').trim();
        const cleanImg = String(imageDataUrl || '');
        if (!cleanCode || !cleanName) {
            throw new Error('กรุณาระบุรหัสอุปกรณ์และชื่ออุปกรณ์');
        }

        if (mode === 'supabase') {
            let uploadedUrl = '';
            if (cleanImg) {
                const imgId = 'eq-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
                uploadedUrl = await sbUploadImage(cleanImg, 'equipment', imgId);
            }
            const inserted = await sbFetch('/rest/v1/equipment', {
                method: 'POST',
                headers: { 'Prefer': 'return=representation' },
                body: JSON.stringify({
                    code: cleanCode,
                    name: cleanName,
                    note: cleanNote,
                    image_url: uploadedUrl,
                    status: 'available',
                    current_borrow_id: null
                })
            });
            const row = Array.isArray(inserted) ? inserted[0] : inserted;
            return { ok: true, item: mapEquipmentRow(row) };
        }

        if (mode === 'server') {
            return await apiFetch('/api/equipment', {
                method: 'POST',
                body: JSON.stringify({ code: cleanCode, name: cleanName, note: cleanNote, imageDataUrl: cleanImg })
            });
        }

        const state = await readIDBState();
        if (state.equipment.some(e => e.code === cleanCode)) {
            throw new Error('รหัสอุปกรณ์ ' + cleanCode + ' มีอยู่ในระบบแล้ว');
        }
        const item = {
            code: cleanCode,
            name: cleanName,
            note: cleanNote,
            imageUrl: cleanImg,
            status: 'available',
            currentBorrowId: null,
            createdAt: new Date().toISOString()
        };
        state.equipment.push(item);
        await writeIDBState(state);
        return { ok: true, item };
    }

    async function updateEquipment({ oldCode, code, name, note, imageDataUrl, removeImage }) {
        const cleanOld = String(oldCode || '').trim();
        const cleanCode = String(code || '').trim();
        const cleanName = String(name || '').trim();
        const cleanNote = String(note || '').trim();
        const cleanImg = String(imageDataUrl || '');
        if (!cleanCode || !cleanName) {
            throw new Error('กรุณาระบุรหัสอุปกรณ์และชื่ออุปกรณ์');
        }

        if (mode === 'supabase') {
            const patch = {
                code: cleanCode,
                name: cleanName,
                note: cleanNote
            };
            if (removeImage) {
                patch.image_url = '';
            } else if (cleanImg) {
                const imgId = 'eq-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
                patch.image_url = await sbUploadImage(cleanImg, 'equipment', imgId);
            }
            const updated = await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanOld), {
                method: 'PATCH',
                headers: { 'Prefer': 'return=representation' },
                body: JSON.stringify(patch)
            });
            if (!Array.isArray(updated) || updated.length === 0) {
                throw new Error('ไม่พบอุปกรณ์ที่ต้องการแก้ไข');
            }
            await sbFetch('/rest/v1/borrow_logs?equipment_code=eq.' + encodeURIComponent(cleanCode), {
                method: 'PATCH',
                body: JSON.stringify({ equipment_name: cleanName })
            });
            return { ok: true, item: mapEquipmentRow(updated[0]) };
        }

        if (mode === 'server') {
            return await apiFetch('/api/equipment', {
                method: 'PUT',
                body: JSON.stringify({
                    oldCode: cleanOld,
                    code: cleanCode,
                    name: cleanName,
                    note: cleanNote,
                    imageDataUrl: cleanImg,
                    removeImage: Boolean(removeImage)
                })
            });
        }

        const state = await readIDBState();
        const target = state.equipment.find(e => e.code === cleanOld);
        if (!target) throw new Error('ไม่พบอุปกรณ์ที่ต้องการแก้ไข');
        if (cleanOld !== cleanCode && state.equipment.some(e => e.code === cleanCode)) {
            throw new Error('รหัสอุปกรณ์ ' + cleanCode + ' มีอยู่แล้ว');
        }
        target.code = cleanCode;
        target.name = cleanName;
        target.note = cleanNote;
        if (removeImage) {
            target.imageUrl = '';
        } else if (cleanImg) {
            target.imageUrl = cleanImg;
        }
        state.logs.forEach(l => {
            if (l.equipmentCode === cleanOld) {
                l.equipmentCode = cleanCode;
                l.equipmentName = cleanName;
            }
        });
        await writeIDBState(state);
        return { ok: true, item: target };
    }

    async function deleteEquipment(code) {
        const cleanCode = String(code || '').trim();

        if (mode === 'supabase') {
            const rows = await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanCode) + '&select=code,status');
            if (!Array.isArray(rows) || rows.length === 0) throw new Error('ไม่พบอุปกรณ์');
            if (rows[0].status === 'borrowed') {
                throw new Error('ไม่สามารถลบได้ เนื่องจากอุปกรณ์กำลังถูกยืมอยู่');
            }
            await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanCode), {
                method: 'DELETE'
            });
            return { ok: true };
        }

        if (mode === 'server') {
            return await apiFetch('/api/equipment?code=' + encodeURIComponent(cleanCode), {
                method: 'DELETE'
            });
        }

        const state = await readIDBState();
        const idx = state.equipment.findIndex(e => e.code === cleanCode);
        if (idx < 0) throw new Error('ไม่พบอุปกรณ์');
        if (state.equipment[idx].status === 'borrowed') {
            throw new Error('ไม่สามารถลบได้ เนื่องจากอุปกรณ์กำลังถูกยืมอยู่');
        }
        state.equipment.splice(idx, 1);
        await writeIDBState(state);
        return { ok: true };
    }

    async function borrowEquipment({ equipmentCode, studentId, studentName, photoDataUrl }) {
        const cleanCode = String(equipmentCode || '').trim();
        const cleanSid = String(studentId || '').trim();
        const cleanSname = String(studentName || '').trim();
        if (!cleanCode || !cleanSid || !cleanSname || !photoDataUrl) {
            throw new Error('กรุณากรอกข้อมูลให้ครบและถ่ายภาพหน้าตรงเพื่อยืนยัน');
        }

        if (mode === 'supabase') {
            const borrowId = 'BRW-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
            const eqRows = await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanCode) + '&select=*');
            if (!Array.isArray(eqRows) || eqRows.length === 0) {
                throw new Error('ไม่พบอุปกรณ์ที่เลือก');
            }
            const target = eqRows[0];
            if (target.status === 'borrowed') {
                throw new Error('อุปกรณ์นี้ถูกยืมไปแล้ว กรุณาเลือกอุปกรณ์อื่น');
            }

            const uploadedPhotoUrl = await sbUploadImage(photoDataUrl, 'borrow', borrowId);
            const claimed = await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanCode) + '&status=eq.available', {
                method: 'PATCH',
                headers: { 'Prefer': 'return=representation' },
                body: JSON.stringify({ status: 'borrowed', current_borrow_id: borrowId })
            });
            if (!Array.isArray(claimed) || claimed.length === 0) {
                throw new Error('อุปกรณ์นี้เพิ่งถูกยืมไป กรุณาเลือกอุปกรณ์อื่น');
            }

            try {
                const insertedLog = await sbFetch('/rest/v1/borrow_logs', {
                    method: 'POST',
                    headers: { 'Prefer': 'return=representation' },
                    body: JSON.stringify({
                        id: borrowId,
                        equipment_code: target.code,
                        equipment_name: target.name,
                        student_id: cleanSid,
                        student_name: cleanSname,
                        photo_url: uploadedPhotoUrl,
                        borrowed_at: new Date().toISOString(),
                        returned_at: null,
                        return_note: '',
                        status: 'borrowed'
                    })
                });
                const logRow = Array.isArray(insertedLog) ? insertedLog[0] : insertedLog;
                return { ok: true, log: mapLogRow(logRow) };
            } catch (err) {
                await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanCode), {
                    method: 'PATCH',
                    body: JSON.stringify({ status: 'available', current_borrow_id: null })
                }).catch(() => {});
                throw err;
            }
        }

        if (mode === 'server') {
            return await apiFetch('/api/borrow', {
                method: 'POST',
                body: JSON.stringify({
                    equipmentCode: cleanCode,
                    studentId: cleanSid,
                    studentName: cleanSname,
                    photoDataUrl: photoDataUrl
                })
            });
        }

        const state = await readIDBState();
        const target = state.equipment.find(e => e.code === cleanCode);
        if (!target) throw new Error('ไม่พบอุปกรณ์ที่เลือก');
        if (target.status === 'borrowed') {
            throw new Error('อุปกรณ์นี้ถูกยืมไปแล้ว กรุณาเลือกอุปกรณ์อื่น');
        }

        const borrowId = 'BRW-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
        const logEntry = {
            id: borrowId,
            equipmentCode: target.code,
            equipmentName: target.name,
            studentId: cleanSid,
            studentName: cleanSname,
            photoUrl: photoDataUrl,
            borrowedAt: new Date().toISOString(),
            returnedAt: null,
            returnNote: '',
            status: 'borrowed'
        };
        target.status = 'borrowed';
        target.currentBorrowId = borrowId;
        state.logs.push(logEntry);
        await writeIDBState(state);
        return { ok: true, log: logEntry };
    }

    async function returnEquipment({ equipmentCode, returnNote, returnPhotoDataUrl }) {
        const cleanCode = String(equipmentCode || '').trim();
        const cleanNote = String(returnNote || '').trim();
        const cleanRetPhoto = String(returnPhotoDataUrl || '');
        if (!cleanCode) {
            throw new Error('กรุณาเลือกอุปกรณ์ที่ต้องการคืน');
        }
        if (!cleanRetPhoto) {
            throw new Error('บังคับถ่ายภาพยืนยันการคืนอุปกรณ์ กรุณาถ่ายภาพก่อนยืนยัน');
        }

        if (mode === 'supabase') {
            const eqRows = await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanCode) + '&select=*');
            if (!Array.isArray(eqRows) || eqRows.length === 0) throw new Error('ไม่พบอุปกรณ์');
            const target = eqRows[0];
            if (target.status !== 'borrowed') {
                throw new Error('อุปกรณ์นี้ไม่ได้อยู่ในสถานะถูกยืม');
            }

            const nowIso = new Date().toISOString();
            const retId = 'RET-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
            const uploadedReturnPhotoUrl = await sbUploadImage(cleanRetPhoto, 'return', retId);
            const logFilter = target.current_borrow_id
                ? 'id=eq.' + encodeURIComponent(target.current_borrow_id)
                : 'equipment_code=eq.' + encodeURIComponent(cleanCode) + '&status=eq.borrowed';

            const updatedLogs = await sbFetch('/rest/v1/borrow_logs?' + logFilter, {
                method: 'PATCH',
                headers: { 'Prefer': 'return=representation' },
                body: JSON.stringify({
                    status: 'returned',
                    returned_at: nowIso,
                    return_note: cleanNote,
                    return_photo_url: uploadedReturnPhotoUrl
                })
            });

            await sbFetch('/rest/v1/equipment?code=eq.' + encodeURIComponent(cleanCode), {
                method: 'PATCH',
                body: JSON.stringify({ status: 'available', current_borrow_id: null })
            });

            const logRow = Array.isArray(updatedLogs) && updatedLogs.length > 0 ? mapLogRow(updatedLogs[0]) : null;
            return { ok: true, log: logRow };
        }

        if (mode === 'server') {
            return await apiFetch('/api/return', {
                method: 'POST',
                body: JSON.stringify({
                    equipmentCode: cleanCode,
                    returnNote: cleanNote,
                    returnPhotoDataUrl: cleanRetPhoto
                })
            });
        }

        const state = await readIDBState();
        const target = state.equipment.find(e => e.code === cleanCode);
        if (!target) throw new Error('ไม่พบอุปกรณ์');
        if (target.status !== 'borrowed') {
            throw new Error('อุปกรณ์นี้ไม่ได้อยู่ในสถานะถูกยืม');
        }

        const curId = target.currentBorrowId;
        const log = state.logs.find(l => l.id === curId || (l.equipmentCode === cleanCode && l.status === 'borrowed'));
        if (log) {
            log.status = 'returned';
            log.returnedAt = new Date().toISOString();
            log.returnNote = cleanNote;
            log.returnPhotoUrl = cleanRetPhoto;
        }
        target.status = 'available';
        target.currentBorrowId = null;
        await writeIDBState(state);
        return { ok: true, log };
    }

    async function importAll(data) {
        const payload = {
            equipment: Array.isArray(data && data.equipment) ? data.equipment : [],
            logs: Array.isArray(data && data.logs) ? data.logs : []
        };

        if (mode === 'supabase') {
            if (payload.equipment.length > 0) {
                const eqRows = payload.equipment.map(e => ({
                    code: e.code,
                    name: e.name,
                    note: e.note || '',
                    image_url: e.imageUrl || '',
                    status: e.status || 'available',
                    current_borrow_id: e.currentBorrowId || null,
                    created_at: e.createdAt || new Date().toISOString()
                }));
                await sbFetch('/rest/v1/equipment?on_conflict=code', {
                    method: 'POST',
                    headers: { 'Prefer': 'resolution=merge-duplicates' },
                    body: JSON.stringify(eqRows)
                });
            }
            if (payload.logs.length > 0) {
                const logRows = payload.logs.map(l => ({
                    id: l.id,
                    equipment_code: l.equipmentCode,
                    equipment_name: l.equipmentName,
                    student_id: l.studentId,
                    student_name: l.studentName,
                    photo_url: l.photoUrl,
                    return_photo_url: l.returnPhotoUrl || '',
                    borrowed_at: l.borrowedAt,
                    returned_at: l.returnedAt || null,
                    return_note: l.returnNote || '',
                    status: l.status || 'borrowed'
                }));
                await sbFetch('/rest/v1/borrow_logs?on_conflict=id', {
                    method: 'POST',
                    headers: { 'Prefer': 'resolution=merge-duplicates' },
                    body: JSON.stringify(logRows)
                });
            }
            return { ok: true };
        }

        if (mode === 'server') {
            return await apiFetch('/api/import', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
        }
        await writeIDBState(payload);
        return { ok: true };
    }

    function lookupEquipmentFromState(state, code) {
        const clean = String(code || '').trim();
        if (!clean) return null;
        const eq = state.equipment.find(e => e.code === clean) ||
            state.equipment.find(e => e.code.toLowerCase() === clean.toLowerCase());
        if (!eq) return null;
        const history = state.logs
            .filter(l => l.equipmentCode === eq.code)
            .slice()
            .sort((a, b) => new Date(b.borrowedAt) - new Date(a.borrowedAt));
        const activeLog = eq.status === 'borrowed'
            ? (history.find(l => l.id === eq.currentBorrowId) || history.find(l => l.status === 'borrowed') || null)
            : null;
        return { equipment: eq, activeLog, history };
    }

    global.AppStorage = {
        init,
        getMode,
        getState,
        addEquipment,
        updateEquipment,
        deleteEquipment,
        borrowEquipment,
        returnEquipment,
        importAll,
        lookupEquipmentFromState
    };
})(window);
