// =====================================================================
// grafik.js — Grafik ringan tanpa pustaka (SVG/CSS), tooltip [data-tip]
// =====================================================================
(function () {
  'use strict';
  var esc = function (s) { return window.U.esc(s); };
  var WARNA = { draft: '#E0A100', selesai: '#2F6FDE', tervalidasi: '#2E9E5B', M: '#5F7A0E', S: '#BED748', C: '#C9CBCE', W: '#EEF0F2', lime: '#BED748', abu: '#C9CBCE' };
  var pct = function (a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; };
  var desimal = function (x) { return Number(x || 0).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };

  var Grafik = {
    WARNA: WARNA,
    legendaStatus: function () {
      return '<div class="legenda"><span><i style="background:' + WARNA.draft + ';border-radius:50%"></i>Draft</span><span><i style="background:' + WARNA.selesai + ';border-radius:50%"></i>Selesai</span><span><i style="background:' + WARNA.tervalidasi + ';border-radius:50%"></i>Tervalidasi</span></div>';
    },
    legendaMoscow: function () {
      return '<div class="legenda">' + [['M', 'Must'], ['S', 'Should'], ['C', 'Could'], ['W', "Won't"]].map(function (x) {
        return '<span><i style="background:' + WARNA[x[0]] + (x[0] === 'W' ? ';box-shadow:inset 0 0 0 1px #D7D9DD' : '') + '"></i>' + x[0] + '<span class="sr"> ' + x[1] + '</span></span>';
      }).join('') + '</div>';
    },
    // Progres per peran: batang bertumpuk Draft/Selesai/Tervalidasi
    tumpukPeran: function (rows) {
      return rows.map(function (r) {
        var seg = ['draft', 'selesai', 'tervalidasi'].map(function (k) {
          if (!r[k]) return '';
          return '<span style="width:' + pct(r[k], r.n) + '%;background:' + WARNA[k] + '" data-tip="' + esc(r.peran) + ' · ' + (k === 'tervalidasi' ? 'Tervalidasi' : k === 'selesai' ? 'Selesai' : 'Draft') + ': ' + r[k] + '"></span>';
        }).join('');
        return '<div class="bar-peran"><div class="atas"><span>' + esc(window.U.peranPendek(r.peran)) + '</span><small>' + r.n + ' responden</small></div><div class="tumpuk" role="img" aria-label="' + esc(r.peran) + ': draft ' + r.draft + ', selesai ' + r.selesai + ', tervalidasi ' + r.tervalidasi + '">' + seg + '</div></div>';
      }).join('');
    },
    // Skor pain point (gaya Dashboard): batang lime + garis acuan
    barSkor: function (rows, ambang, bernomor) {
      var garis = 'left:' + (ambang / 5 * 100) + '%';
      return rows.map(function (r, i) {
        return '<div class="bar-skor"><div class="atas"><span>' + (bernomor ? (i + 1) + '. ' : '') + esc(r.teks) + '</span><b>' + desimal(r.rata) + '</b></div>' +
          '<div class="jalur" data-tip="' + esc(r.kode) + ' · rata-rata ' + desimal(r.rata) + ' · median ' + desimal(r.median) + ' · n=' + r.n + '"><div class="isi' + (r.rata < ambang ? ' rendah' : '') + '" style="width:' + (r.rata / 5 * 100) + '%"></div><div class="garis-acuan" style="' + garis + '"></div></div></div>';
      }).join('') + (rows.length ? '<div style="position:relative;height:16px;font-size:11.5px;color:var(--teks-2)"><span style="position:absolute;' + garis + ';transform:translateX(-50%)">' + desimal(ambang) + '</span></div>' : '');
    },
    // Peringkat pain point (gaya Rekap): SVG dengan sumbu 0–5
    painPeringkat: function (rows, ambang) {
      if (!rows.length) return '';
      var W = 760, kiri = 300, kanan = 50, tinggiBaris = 40, atas = 26, H = atas + rows.length * tinggiBaris + 30, lebar = W - kiri - kanan;
      var x = function (v) { return kiri + v / 5 * lebar; };
      var s = '<svg class="svg-grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Peringkat pain point">';
      [0, 1, 2, 3, 4, 5].forEach(function (v) { s += '<line x1="' + x(v) + '" x2="' + x(v) + '" y1="' + (atas - 6) + '" y2="' + (H - 26) + '" stroke="#EEF0F2"/><text x="' + x(v) + '" y="' + (H - 8) + '" font-size="11" fill="#5E6066" text-anchor="middle">' + v + '</text>'; });
      rows.forEach(function (r, i) {
        var y = atas + i * tinggiBaris, label = r.teks.length > 32 ? r.teks.slice(0, 31) + '…' : r.teks;
        s += '<g data-tip="' + esc(r.kode + ' · ' + r.teks + ' · rata-rata ' + desimal(r.rata) + ' (n=' + r.n + ')') + '">';
        s += '<text x="0" y="' + (y + 20) + '" font-size="12" font-weight="700" fill="#2B2C30">' + esc(r.kode) + '</text>';
        s += '<text x="52" y="' + (y + 20) + '" font-size="12.5" fill="#5E6066">' + esc(label) + '</text>';
        s += '<rect x="' + kiri + '" y="' + (y + 6) + '" width="' + lebar + '" height="22" rx="5" fill="#F4F5F7"/>';
        s += '<rect x="' + kiri + '" y="' + (y + 6) + '" width="' + Math.max(2, r.rata / 5 * lebar) + '" height="22" rx="5" fill="' + (r.rata >= ambang ? WARNA.lime : WARNA.abu) + '"/>';
        s += '<text x="' + (W - 4) + '" y="' + (y + 22) + '" font-size="13" font-weight="700" fill="#5F7A0E" text-anchor="end">' + desimal(r.rata) + '</text></g>';
      });
      s += '<line x1="' + x(ambang) + '" x2="' + x(ambang) + '" y1="' + (atas - 10) + '" y2="' + (H - 24) + '" stroke="#535458" stroke-width="1.5" stroke-dasharray="4 4"/>';
      s += '<text x="' + x(ambang) + '" y="' + (atas - 12) + '" font-size="11" fill="#535458" text-anchor="middle">' + desimal(ambang) + '</text>';
      return s + '</svg>';
    },
    // MoSCoW per modul: kolom 100% bertumpuk (Dashboard)
    moscowKolom: function (rows) {
      if (!rows.length) return '';
      var W = 560, H = 260, bawah = 22, atas = 6, celah = 6, n = rows.length, lebar = (W - celah * (n - 1)) / n, tinggi = H - bawah - atas;
      var s = '<svg class="svg-grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sebaran MoSCoW per modul">';
      rows.forEach(function (r, i) {
        var x = i * (lebar + celah), y = atas + tinggi, tot = r.n || 0;
        s += '<g data-tip="' + esc(r.kode + ' · ' + r.teks + ' — M ' + r.M + ' · S ' + r.S + ' · C ' + r.C + ' · W ' + r.W) + '">';
        if (!tot) s += '<rect x="' + x + '" y="' + atas + '" width="' + lebar + '" height="' + tinggi + '" fill="#F4F5F7" rx="2"/>';
        ['M', 'S', 'C', 'W'].forEach(function (k) {
          if (!tot || !r[k]) return;
          var h = r[k] / tot * tinggi; y -= h;
          s += '<rect x="' + x + '" y="' + y + '" width="' + lebar + '" height="' + h + '" fill="' + WARNA[k] + '"/>';
        });
        s += '<text x="' + (x + lebar / 2) + '" y="' + (H - 6) + '" font-size="10.5" fill="#5E6066" text-anchor="middle">' + esc(r.kode) + '</text></g>';
      });
      return s + '</svg>';
    },
    // MoSCoW per modul: baris 100% bertumpuk + angka (Rekap)
    moscowBaris: function (rows) {
      return rows.map(function (r) {
        var tot = r.n || 0;
        var seg = ['M', 'S', 'C', 'W'].map(function (k) { return tot && r[k] ? '<span style="width:' + pct(r[k], tot) + '%;background:' + WARNA[k] + '" data-tip="' + k + ': ' + r[k] + ' (' + pct(r[k], tot) + '%)"></span>' : ''; }).join('');
        return '<div class="bar-peran"><div class="atas"><span><b class="mono" style="color:var(--olive);margin-right:8px">' + esc(r.kode) + '</b>' + esc(r.teks) + '</span><small>M ' + r.M + ' · S ' + r.S + ' · C ' + r.C + ' · W ' + r.W + '</small></div><div class="tumpuk">' + seg + '</div></div>';
      }).join('');
    },
    // Batang horizontal sederhana (distribusi peran / plant)
    barH: function (rows, total) {
      var maks = rows.reduce(function (m, r) { return Math.max(m, r.n); }, 0) || 1;
      return rows.map(function (r) {
        return '<div class="bar-skor"><div class="atas"><span>' + esc(window.U.peranPendek(r.label)) + '</span><b>' + r.n + (total ? ' <small style="color:var(--teks-2);font-weight:400">(' + Math.round(r.n / total * 100) + '%)</small>' : '') + '</b></div><div class="jalur" data-tip="' + esc(r.label) + ': ' + r.n + '"><div class="isi" style="width:' + (r.n / maks * 100) + '%"></div></div></div>';
      }).join('');
    },
    // Donat status
    donat: function (seg, label) {
      var tot = seg.reduce(function (a, s) { return a + s.n; }, 0), r = 52, keliling = 2 * Math.PI * r, off = 0;
      var s = '<svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="' + esc(label || '') + '"><circle cx="70" cy="70" r="' + r + '" fill="none" stroke="#EEF0F2" stroke-width="16"/>';
      seg.forEach(function (x) {
        if (!x.n || !tot) return;
        var p = x.n / tot * keliling;
        s += '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + x.warna + '" stroke-width="16" stroke-dasharray="' + p + ' ' + (keliling - p) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"><title>' + esc(x.label + ': ' + x.n) + '</title></circle>';
        off += p;
      });
      return s + '<text x="70" y="68" text-anchor="middle" font-size="26" font-weight="700" fill="#2B2C30">' + tot + '</text><text x="70" y="88" text-anchor="middle" font-size="11" fill="#5E6066">' + esc(label || '') + '</text></svg>';
    }
  };

  // Tooltip global untuk elemen ber-data-tip
  var tip = null;
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) { if (tip) tip.hidden = true; return; }
    if (!tip) { tip = document.createElement('div'); tip.className = 'grafik-tip'; document.body.appendChild(tip); }
    tip.textContent = el.getAttribute('data-tip'); tip.hidden = false;
  });
  document.addEventListener('mousemove', function (e) {
    if (!tip || tip.hidden) return;
    var x = e.clientX + 14, y = e.clientY + 14;
    if (x + 270 > innerWidth) x = e.clientX - 270;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });
  document.addEventListener('scroll', function () { if (tip) tip.hidden = true; }, true);

  window.Grafik = Grafik;
})();
