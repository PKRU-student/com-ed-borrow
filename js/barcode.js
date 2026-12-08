(function (global) {
    'use strict';

    // Standard Code 128 bar/space width patterns (values 0..106)
    const CODE128_PATTERNS = [
        '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
        '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
        '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
        '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
        '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
        '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
        '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
        '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
        '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
        '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
        '114131','311141','411131','211412','211214','211232','2331112'
    ];

    function escapeXml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function encodeCode128B(text) {
        const str = String(text || '');
        if (!str.length) return null;

        const values = [104]; // Start B
        let checksum = 104;

        for (let i = 0; i < str.length; i++) {
            const code = str.charCodeAt(i);
            if (code < 32 || code > 126) {
                return null;
            }
            const val = code - 32;
            values.push(val);
            checksum += val * (i + 1);
        }

        const checkVal = checksum % 103;
        values.push(checkVal);
        values.push(106); // Stop

        return values.map(v => CODE128_PATTERNS[v]).join('');
    }

    function renderBarcodeSVG(text, opts) {
        const options = Object.assign({
            barHeight: 54,
            moduleWidth: 2,
            quietZone: 10,
            showText: true,
            fontSize: 13
        }, opts || {});

        const raw = String(text || '').trim();
        if (!raw) {
            return '<div class="barcode-empty">ยังไม่มีรหัสอุปกรณ์</div>';
        }

        const pattern = encodeCode128B(raw);
        if (!pattern) {
            return '<div class="barcode-fallback"><span class="barcode-code-pill">' +
                escapeXml(raw) + '</span><small>แสดงเป็นตัวอักษร (รองรับบาร์โค้ด ASCII)</small></div>';
        }

        let totalModules = 0;
        for (let i = 0; i < pattern.length; i++) {
            totalModules += parseInt(pattern[i], 10);
        }

        const svgWidth = (totalModules * options.moduleWidth) + (options.quietZone * 2);
        const textHeight = options.showText ? (options.fontSize + 10) : 0;
        const svgHeight = options.barHeight + textHeight + 12;

        let x = options.quietZone;
        let bars = '';
        for (let i = 0; i < pattern.length; i++) {
            const w = parseInt(pattern[i], 10) * options.moduleWidth;
            if (i % 2 === 0) {
                bars += '<rect x="' + x + '" y="6" width="' + w + '" height="' + options.barHeight + '" fill="#0f172a" />';
            }
            x += w;
        }

        const textEl = options.showText
            ? '<text x="' + (svgWidth / 2) + '" y="' + (options.barHeight + options.fontSize + 9) +
              '" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Consolas, monospace" font-size="' +
              options.fontSize + '" font-weight="700" fill="#0f172a" letter-spacing="1.5">' +
              escapeXml(raw) + '</text>'
            : '';

        return '<svg class="barcode-svg" viewBox="0 0 ' + svgWidth + ' ' + svgHeight + '" width="100%" height="' +
            svgHeight + '" style="max-width:' + Math.max(svgWidth, 220) + 'px;background:#fff;border-radius:8px;" xmlns="http://www.w3.org/2000/svg">' +
            '<rect width="100%" height="100%" fill="#ffffff" rx="6" />' +
            bars + textEl + '</svg>';
    }

    function generateNumericBarcode() {
        const now = new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const rand = String(Math.floor(1000 + Math.random() * 9000));
        return yy + mm + dd + rand;
    }

    global.BarcodeHelper = {
        renderBarcodeSVG,
        generateNumericBarcode
    };
})(window);
