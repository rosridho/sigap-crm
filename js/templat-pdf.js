// =====================================================================
// templat-pdf.js — Templat PDF (format Formulir Kebutuhan Pengguna asli)
// SATU sumber untuk dua tempat: peramban (pratinjau + cetak) dan GAS (TemplatPdf.gs → PDF di Drive).
// Hanya string HTML + CSS sederhana berbasis tabel (konverter PDF Apps Script tidak mendukung flexbox).
// mode 'gas' memakai glyph yang pasti ada di font server (■ □ ●).
// =====================================================================
var SIGAP_PDF = (function () {
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var URUT = ['A', 'B', 'C1', 'C2', 'C3', 'C4', 'C5.1', 'C5.2', 'C5.3', 'C5.4', 'C5.5', 'C5.6', 'C5.7', 'D', 'E'];

  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function tgl(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? Number(m[3]) + ' ' + BULAN[Number(m[2]) - 1] + ' ' + m[1] : esc(s);
  }
  function glyph(mode) { return mode === 'gas' ? { ya: '&#9632;', tidak: '&#9633;', cek: '&#9679;' } : { ya: '&#9745;', tidak: '&#9744;', cek: '&#10003;' }; }

  var CSS = [
    '*{box-sizing:border-box}',
    'body{margin:0;font-family:Inter,"Segoe UI",Arial,Helvetica,sans-serif;color:#2B2C30;font-size:10.5pt;line-height:1.4;background:#fff}',
    '.hal{width:100%;max-width:190mm;margin:0 auto}',
    'table{border-collapse:collapse;width:100%}',
    '.kop{background:#2B2C30;color:#fff}',
    '.kop td{padding:14px 16px;vertical-align:middle}',
    '.logo{background:#fff;border-radius:6px;padding:6px 8px;display:inline-block}',
    '.logo img{height:30px;display:block}',
    '.pt{color:#BED748;font-size:8.5pt;font-weight:700;letter-spacing:.06em;text-transform:uppercase}',
    '.judul{font-size:14pt;font-weight:700;color:#fff;margin-top:2px}',
    '.info td{background:#2B2C30;padding:0 16px 14px 16px}',
    '.info .box{background:#3B3C41;border-radius:6px;padding:7px 10px}',
    '.info .lab{color:#B9BAC0;font-size:7.5pt}',
    '.info .val{color:#fff;font-size:9.5pt;font-weight:700}',
    '.lime{height:4px;background:#BED748;font-size:0;line-height:0}',
    '.bag{margin-top:14px;page-break-inside:auto}',
    '.bag-h td{background:#2B2C30;color:#fff;font-weight:700;padding:8px 12px;font-size:10.5pt;text-transform:uppercase;letter-spacing:.02em}',
    '.bag-h .huruf{color:#BED748;font-size:12pt;padding-right:6px}',
    '.bag-k{font-size:8.5pt;color:#5E6066;padding:4px 2px 0 2px}',
    '.q td{border:1px solid #E3E5E8;padding:7px 10px;vertical-align:top}',
    '.q .tanya{width:38%;background:#F2F5E4;font-weight:600;font-size:9pt}',
    '.q .kode{color:#5F7A0E;font-weight:700}',
    '.sub td{background:#F7F8F9;color:#535458;font-weight:700;font-size:8.5pt;padding:5px 10px;border:1px solid #E3E5E8}',
    '.opsi{display:inline-block;margin:0 12px 3px 0;white-space:nowrap;color:#8A8C92}',
    '.opsi.on{color:#2B2C30;font-weight:600}',
    '.box-g{font-family:"DejaVu Sans","Segoe UI Symbol",Arial,sans-serif;margin-right:3px}',
    '.kosong{color:#B0B2B8}',
    '.cat{margin-top:6px;background:#F7F8F9;border:1px solid #E3E5E8;border-radius:6px;padding:6px 9px;font-style:italic;color:#46474C;font-size:9pt}',
    '.cat b{font-style:normal;color:#5E6066;font-weight:600}',
    '.skor{display:inline-block;width:22px;height:22px;line-height:22px;border-radius:11px;background:#BED748;color:#2B2C30;font-weight:700;text-align:center}',
    '.bar{background:#E8E9EC;height:7px;border-radius:4px}',
    '.bar div{background:#BED748;height:7px;border-radius:4px}',
    '.mos th{background:#F2F5E4;border:1px solid #E3E5E8;padding:6px 8px;font-size:8.5pt;text-align:left}',
    '.mos td{border:1px solid #E3E5E8;padding:6px 8px;font-size:9pt;vertical-align:top}',
    '.mos .c{text-align:center;width:28px;color:#5F7A0E;font-weight:700}',
    '.mos .c.on{background:#F2F5E4}',
    '.ttd{margin-top:18px;page-break-inside:avoid}',
    '.ttd td{width:33.3%;padding:0 6px;vertical-align:top}',
    '.ttd .k{border:1px solid #E3E5E8;border-radius:8px;padding:10px;text-align:center;height:118px}',
    '.ttd .t{font-weight:700;font-size:9.5pt}',
    '.ttd .gar{border-top:1px solid #C9CBCE;margin:44px 14px 4px 14px}',
    '.ttd .n{font-weight:600;font-size:9pt}',
    '.ttd .d{font-size:8pt;color:#5E6066}',
    '.kaki{margin-top:16px;background:#F7F8F9;padding:8px 12px;font-size:8pt;color:#5E6066}',
    '.kaki .r{text-align:right;color:#5F7A0E;font-weight:700}',
    '.rk td,.rk th{border:1px solid #E3E5E8;padding:6px 8px;font-size:9pt;text-align:left;vertical-align:middle}',
    '.rk th{background:#F2F5E4;font-size:8.5pt}',
    '.rk .num{text-align:right;white-space:nowrap}',
    '.stack{height:10px;font-size:0;line-height:0;white-space:nowrap}',
    '.stack span{display:inline-block;height:10px}',
    '.kpi td{border:1px solid #E3E5E8;padding:10px;text-align:center}',
    '.kpi .a{font-size:16pt;font-weight:700}',
    '.kpi .l{font-size:8pt;color:#5E6066}',
    '.kutip{border-left:3px solid #BED748;background:#F7F8F9;padding:6px 10px;margin:4px 0;font-size:9pt}',
    '.kutip i{color:#46474C}',
    '.kutip .s{font-size:8pt;color:#5E6066;font-style:normal}'
  ].join('\n');
  var CSS_CETAK = '@page{size:A4;margin:12mm 10mm}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.bag-h,.sub,.ttd{page-break-inside:avoid}tr{page-break-inside:avoid}';

  function dok(isi, judul, mode) {
    return '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>' + esc(judul) + '</title><style>' + CSS + (mode === 'gas' ? '' : CSS_CETAK) + '</style></head><body><div class="hal">' + isi + '</div></body></html>';
  }

  function kop(o, info, judul) {
    var set = o.set || {};
    var h = '<table class="kop"><tr><td style="width:150px">' + (o.logo ? '<span class="logo"><img src="' + o.logo + '" alt="logo"></span>' : '') + '</td>' +
      '<td><div class="pt">' + esc(set.NAMA_PERUSAHAAN) + '</div><div class="judul">' + esc(judul) + '</div></td></tr></table>';
    h += '<table class="info"><tr>' + info.map(function (x) { return '<td style="width:' + (100 / info.length) + '%"><div class="box"><div class="lab">' + esc(x[0]) + '</div><div class="val"' + (x[2] ? ' style="color:#BED748"' : '') + '>' + esc(x[1] || '—') + '</div></div></td>'; }).join('') + '</tr></table>';
    return h + '<div class="lime">&nbsp;</div>';
  }

  function jawabanHtml(q, j, g) {
    j = j || {};
    var v = j.v, h = '';
    var kosong = '<span class="kosong">—</span>';
    if (q.tipe === 'skala_1_5') {
      var n = Number(v) || 0;
      h = n ? '<table style="width:auto"><tr><td style="padding:0 8px 0 0;border:0"><span class="skor">' + n + '</span></td><td style="padding:0;border:0;width:150px"><div class="bar"><div style="width:' + (n * 20) + '%">&nbsp;</div></div></td><td style="padding:0 0 0 8px;border:0;font-size:9pt;color:#5E6066">' + n + '/5</td></tr></table>' : kosong;
    } else if (q.tipe === 'pilihan_ganda' || q.tipe === 'pilihan_tunggal' || q.tipe === 'rentang') {
      var dipilih = Array.isArray(v) ? v : (v ? [v] : []);
      var semua = q.opsi.slice(); if (q.lainnya && semua.indexOf('Lainnya') < 0) semua.push('Lainnya');
      dipilih.forEach(function (x) { if (semua.indexOf(x) < 0) semua.push(x); });
      var tampil = semua.length > 8 ? semua.filter(function (x) { return dipilih.indexOf(x) > -1; }) : semua;
      h = tampil.length ? tampil.map(function (x) {
        var on = dipilih.indexOf(x) > -1;
        var label = x === 'Lainnya' && on && j.l ? 'Lainnya: ' + j.l : x;
        return '<span class="opsi' + (on ? ' on' : '') + '"><span class="box-g">' + (on ? g.ya : g.tidak) + '</span>' + esc(label) + '</span>';
      }).join(' ') : kosong;
      if (semua.length > 8 && tampil.length) h += '<div style="font-size:7.5pt;color:#8A8C92;margin-top:2px">' + tampil.length + ' dari ' + semua.length + ' pilihan</div>';
    } else if (q.tipe === 'tanggal') {
      h = v ? tgl(v) : kosong;
    } else {
      h = (v !== undefined && v !== null && String(v) !== '') ? esc(v).replace(/\n/g, '<br>') : kosong;
    }
    if (j.c) h += '<div class="cat"><b>' + esc(q.labelCatatan || 'Catatan') + ':</b> "' + esc(j.c) + '"</div>';
    return h;
  }

  function bagianHeader(kode, meta) {
    var m = meta[kode] || { judul: kode, ket: '' };
    return '<table class="bag-h"><tr><td><span class="huruf">' + esc(kode) + '</span> · ' + esc(m.judul) + '</td></tr></table>';
  }

  function wawancara(o) {
    var g = glyph(o.mode), resp = o.resp || {}, jaw = o.jawaban || {}, set = o.set || {}, meta = o.meta || {};
    var peran = resp.peran || [];
    var perBagian = {};
    (o.bank || []).forEach(function (q) { if (q.aktif === false) return; (perBagian[q.bagian] = perBagian[q.bagian] || []).push(q); });
    var judul = (set.JUDUL_FORMULIR || 'FORMULIR KEBUTUHAN PENGGUNA') + ' · ' + (set.SUBJUDUL_FORMULIR || '');
    var h = kop(o, [['No. Formulir', resp.no], ['Tanggal Wawancara', resp.tanggal ? tgl(resp.tanggal) : ''], ['PIC Penyusun', set.PIC_PENYUSUN], ['Versi', 'v' + (set.VERSI_FORMULIR || '1.0'), true]], judul);
    URUT.forEach(function (b) {
      var qs = perBagian[b]; if (!qs || !qs.length) return;
      if (b.charAt(0) === 'C') { qs = qs.filter(function (q) { return !q.peran || peran.indexOf(q.peran) > -1; }); if (!qs.length) return; }
      h += '<div class="bag">' + bagianHeader(b, meta);
      if (b === 'D') {
        h += '<table class="mos"><tr><th style="width:44px">Kode</th><th>Modul</th><th class="c">M</th><th class="c">S</th><th class="c">C</th><th class="c">W</th><th style="width:32%">Alasan singkat</th></tr>';
        qs.forEach(function (q) {
          var j = jaw[q.kode] || {};
          h += '<tr><td><b>' + esc(q.kode) + '</b></td><td>' + esc(q.teks) + '</td>' + ['M', 'S', 'C', 'W'].map(function (x) { return '<td class="c' + (j.v === x ? ' on' : '') + '">' + (j.v === x ? g.cek : '') + '</td>'; }).join('') + '<td style="font-size:8.5pt;color:#46474C">' + esc(j.c || '') + '</td></tr>';
        });
        var nM = qs.filter(function (q) { return (jaw[q.kode] || {}).v === 'M'; }).length;
        h += '</table><div class="bag-k">Modul Must have dipilih: ' + nM + ' dari maksimal ' + esc(set.MAKS_MUST || 6) + '.</div></div>';
        return;
      }
      h += '<table class="q">';
      var subLama = null;
      qs.forEach(function (q) {
        if (q.sub && q.sub !== subLama && b === 'B') { h += '<tr class="sub"><td colspan="2">' + esc(q.sub) + '</td></tr>'; }
        subLama = q.sub;
        h += '<tr><td class="tanya"><span class="kode">' + esc(q.kode === 'PERAN' ? '' : q.kode + '.') + '</span> ' + esc(q.teks) + '</td><td>' + jawabanHtml(q, jaw[q.kode], g) + '</td></tr>';
      });
      if (b === 'E' && o.lampiran && o.lampiran.length) {
        h += '<tr><td class="tanya">Berkas lampiran terunggah</td><td>' + o.lampiran.map(function (l) { return '<div>' + esc(l.jenis) + ': ' + esc(l.nama) + '</div>'; }).join('') + '</td></tr>';
      }
      h += '</table></div>';
    });
    var atasan = jaw.A7 && jaw.A7.v ? jaw.A7.v : '';
    h += '<table class="ttd"><tr>' +
      ttd('Responden', resp.nama, resp.tanggal ? tgl(resp.tanggal) : '') +
      ttd('Atasan Langsung', atasan ? atasan : '( ................................ )', '') +
      ttd('PIC Penyusun PRD', set.PIC_PENYUSUN, resp.tanggal ? tgl(resp.tanggal) : '') + '</tr></table>';
    h += '<table class="kaki"><tr><td>' + esc(set.KERAHASIAAN || 'Dokumen Internal Rahasia') + ' — ' + esc(set.NAMA_PERUSAHAAN) + ' · ' + esc(resp.no) + '</td><td class="r">' + esc(set.NAMA_APLIKASI || 'SIGAP Kebutuhan CRM') + '</td></tr></table>';
    return dok(h, (resp.no || '') + ' ' + (resp.nama || ''), o.mode);
  }
  function ttd(judul, nama, tanggal) {
    return '<td><div class="k"><div class="t">' + esc(judul) + '</div><div class="gar"></div><div class="n">' + esc(nama || '') + '</div><div class="d">Tanggal: ' + (tanggal || '.....................') + '</div></div></td>';
  }

  // ------------------------------- REKAP -------------------------------
  function rekap(o) {
    var r = o.rekap || {}, set = o.set || {}, g = glyph(o.mode);
    var h = kop(o, [['Responden (n)', String(r.n || 0)], ['Filter', o.filterLabel || 'Semua'], ['PIC Penyusun', set.PIC_PENYUSUN], ['Dibuat', r.dibuat || '', true]], 'REKAP KEBUTUHAN · ' + (set.SUBJUDUL_FORMULIR || 'CRM & Kanal Penjualan'));
    var ambang = Number(set.AMBANG_PAIN) || 3;
    h += '<div class="bag">' + barJudul('1', 'Komposisi Responden') + '<table><tr><td style="width:50%;vertical-align:top;padding-right:6px">' + tabelHitung('Peran', r.perPeran || [], r.n) + '</td><td style="vertical-align:top;padding-left:6px">' + tabelHitung('Plant / Wilayah', r.perPlant || [], r.n) + '</td></tr></table></div>';
    h += '<div class="bag">' + barJudul('2', 'Peringkat Pain Point (skala 1–5)') + '<table class="rk"><tr><th style="width:52px">Kode</th><th>Pain point</th><th style="width:34%">Skor rata-rata (garis acuan ' + ambang + ')</th><th class="num">Rata</th><th class="num">Median</th><th class="num">n</th></tr>' +
      (r.pain || []).map(function (p) {
        return '<tr><td><b>' + esc(p.kode) + '</b></td><td>' + esc(p.teks) + '</td><td><div class="bar"><div style="width:' + (p.rata * 20) + '%;background:' + (p.rata >= ambang ? '#BED748' : '#C9CBCE') + '">&nbsp;</div></div></td><td class="num" style="color:#5F7A0E;font-weight:700">' + p.rata.toFixed(1).replace('.', ',') + '</td><td class="num">' + String(p.median).replace('.', ',') + '</td><td class="num">' + p.n + '</td></tr>';
      }).join('') + ((r.pain || []).length ? '' : '<tr><td colspan="6" class="kosong">Belum ada data skor.</td></tr>') + '</table></div>';
    h += '<div class="bag">' + barJudul('3', 'Prioritas Modul (MoSCoW)') + '<table class="rk"><tr><th style="width:44px">Kode</th><th>Modul</th><th style="width:30%">Sebaran M / S / C / W</th><th class="num">M</th><th class="num">S</th><th class="num">C</th><th class="num">W</th></tr>' +
      (r.moscow || []).map(function (m) {
        var t = m.n || 1, w = function (x) { return (x / t * 100).toFixed(1); };
        return '<tr><td><b>' + esc(m.kode) + '</b></td><td>' + esc(m.teks) + '</td><td><div class="stack">' +
          '<span style="width:' + w(m.M) + '%;background:#5F7A0E"></span><span style="width:' + w(m.S) + '%;background:#BED748"></span><span style="width:' + w(m.C) + '%;background:#C9CBCE"></span><span style="width:' + w(m.W) + '%;background:#EDEEF0"></span></div></td>' +
          '<td class="num"><b>' + m.M + '</b></td><td class="num">' + m.S + '</td><td class="num">' + m.C + '</td><td class="num">' + m.W + '</td></tr>';
      }).join('') + '</table>';
    if ((r.mustTop || []).length) h += '<div class="bag-k" style="margin-top:6px"><b>6 modul Must teratas:</b> ' + r.mustTop.map(function (m, i) { return (i + 1) + '. ' + esc(m.teks) + ' (' + m.M + '/' + r.n + ')'; }).join(' · ') + '</div>';
    h += '</div>';
    h += '<div class="bag">' + barJudul('4', 'Frekuensi Pilihan per Butir') + (r.butir || []).filter(function (b) { return b.n; }).map(function (b) {
      var maks = b.frek.reduce(function (m, x) { return Math.max(m, x.jml); }, 0) || 1;
      return '<table class="rk" style="margin-top:6px"><tr><th colspan="3">' + esc(b.kode) + ' · ' + esc(b.teks) + ' <span style="font-weight:400;color:#5E6066">(n = ' + b.n + ')</span></th></tr>' +
        b.frek.filter(function (x) { return x.jml > 0; }).sort(function (a, c) { return c.jml - a.jml; }).map(function (x) {
          return '<tr><td style="width:40%">' + esc(x.opsi) + '</td><td><div class="bar"><div style="width:' + (x.jml / maks * 100) + '%">&nbsp;</div></div></td><td class="num" style="width:60px"><b>' + x.jml + '</b> (' + Math.round(x.jml / b.n * 100) + '%)</td></tr>';
        }).join('') + (b.lainnya.length ? '<tr><td colspan="3" style="font-size:8.5pt;color:#46474C">Lainnya: ' + b.lainnya.map(esc).join('; ') + '</td></tr>' : '') + '</table>';
    }).join('') + '</div>';
    var kel = {};
    (r.contoh || []).concat((r.naratif || []).reduce(function (a, n) { return a.concat(n.jawaban.map(function (j) { return { kode: n.kode, teks: n.teks, peran: j.peran, id: j.id, isi: j.isi }; })); }, [])).forEach(function (c) { (kel[c.kode + ' · ' + c.teks] = kel[c.kode + ' · ' + c.teks] || []).push(c); });
    var kunci = Object.keys(kel);
    if (kunci.length) {
      h += '<div class="bag">' + barJudul('5', 'Contoh Nyata & Jawaban Naratif') + kunci.map(function (k) {
        return '<div style="margin-top:8px;font-weight:700;font-size:9pt">' + esc(k) + '</div>' + kel[k].map(function (c) { return '<div class="kutip"><i>"' + esc(c.isi) + '"</i><div class="s">' + esc(c.peran) + ' · ' + esc(c.id) + '</div></div>'; }).join('');
      }).join('') + '</div>';
    }
    h += '<table class="kaki"><tr><td>' + esc(set.KERAHASIAAN || 'Dokumen Internal Rahasia') + ' — ' + esc(set.NAMA_PERUSAHAAN) + '</td><td class="r">' + esc(set.NAMA_APLIKASI || 'SIGAP Kebutuhan CRM') + '</td></tr></table>';
    return dok(h, 'Rekap Kebutuhan CRM', o.mode);
  }
  function barJudul(no, judul) { return '<table class="bag-h"><tr><td><span class="huruf">' + no + '</span> · ' + esc(judul) + '</td></tr></table>'; }
  function tabelHitung(judul, list, n) {
    return '<table class="rk" style="margin-top:6px"><tr><th>' + esc(judul) + '</th><th class="num">Responden</th></tr>' + (list.length ? list.map(function (x) { return '<tr><td>' + esc(x.label) + '</td><td class="num"><b>' + x.n + '</b>' + (n ? ' (' + Math.round(x.n / n * 100) + '%)' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="2" class="kosong">—</td></tr>') + '</table>';
  }

  return { wawancara: wawancara, rekap: rekap, esc: esc, tgl: tgl };
})();
