// =====================================================================
// hal-wawancara.js — Wizard wawancara A–E (simpan otomatis + cadangan offline)
// dan Pratinjau PDF hasil wawancara
// =====================================================================
(function () {
  'use strict';
  var U = window.U, Data = window.Data, UI = window.UI, Router = window.Router;
  var ik = function (n, k) { return window.ikon(n, k); };
  var esc = U.esc;

  var LANGKAH = [
    { k: 'A', label: 'Identitas & Peran' },
    { k: 'B', label: 'Kondisi, Masalah & Harapan' },
    { k: 'C', label: 'Pertanyaan per Peran' },
    { k: 'D', label: 'Prioritas MoSCoW' },
    { k: 'E', label: 'Ketersediaan & Lampiran' }
  ];
  var IDENTITAS = { A1: 1, A2: 1, A3: 1, A4: 1, A5: 1, A6: 1, A7: 1, A8: 1, A9: 1, A10: 1, A11: 1, A12: 1, PERAN: 1 };
  var IKON_PERAN = [[/^Key Account/, 'gedung'], [/^Sales/, 'users'], [/^Commercial/, 'chart'], [/^Direktur/, 'dashboard'], [/^Finance/, 'database'], [/^Dispatch/, 'jam'], [/^QC/, 'cekBulat'], [/^IT/, 'settings'], [/^CRM/, 'daftar'], [/^Marketing/, 'surat'], [/^Customer/, 'tanya']];
  var JENIS_LAMPIRAN = ['Penawaran', 'PO', 'SO', 'DO', 'Invoice', 'Laporan Excel', 'Format kontrak', 'Lainnya'];
  var MAKS_TEKS = 300;
  var RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function terisi(j) {
    if (!j) return false;
    var v = j.v;
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && v !== null && String(v).trim() !== '';
  }
  function kLokal(id) { return 'sigap_wiz_' + (id || 'baru'); }

  // ------------------------------------------------------------------
  // WIZARD
  // ------------------------------------------------------------------
  Router.tambah(/^\/wawancara\/(.+)$/, 'wawancara', 'wizard', function (ctx) {
    var param = decodeURIComponent(ctx.params[0]), idAwal = param === 'baru' ? '' : param;
    return Promise.all([
      Data.baca('bank.list', {}, { ttl: 300000 }),
      idAwal ? Data.baca('resp.get', { id: idAwal }) : Promise.resolve(null)
    ]).then(function (h) { if (ctx.aktif()) mulaiWizard(ctx, h[0], h[1], idAwal); });
  });

  function mulaiWizard(ctx, bank, data, idAwal) {
    var set = window.App.set();
    var maksMust = Number(set.MAKS_MUST) || 6;
    bank = bank.filter(function (q) { return q.aktif; });
    var peta = {}; bank.forEach(function (q) { peta[q.kode] = q; });
    var W = {
      id: idAwal, no: data ? data.resp.no : '', status: data ? data.resp.status : 'Draft',
      jawaban: data ? JSON.parse(JSON.stringify(data.jawaban)) : {}, kotor: {},
      lampiran: data ? data.lampiran.slice() : [], langkah: 'A',
      tersimpan: data ? U.jam(data.resp.diubah) : '', menyimpan: false, antri: false, galat: null, dipulihkan: false, janji: Promise.resolve()
    };
    try { var lk = sessionStorage.getItem('sigap_langkah_' + (idAwal || 'baru')); if (lk && /^[A-E]$/.test(lk)) W.langkah = lk; } catch (e) { }
    if (ctx.query.langkah && /^[A-E]$/.test(ctx.query.langkah)) W.langkah = ctx.query.langkah;
    if (!idAwal && !W.jawaban.A11) { W.jawaban.A11 = { v: U.hariIni() }; W.kotor.A11 = 1; }
    // Pulihkan isian lokal yang belum tersinkron (offline / tab tertutup)
    try {
      var rec = JSON.parse(localStorage.getItem(kLokal(idAwal)) || 'null');
      if (rec && rec.kotor && Object.keys(rec.kotor).length) {
        Object.keys(rec.kotor).forEach(function (k) { if (rec.jawaban[k] !== undefined) W.jawaban[k] = rec.jawaban[k]; W.kotor[k] = 1; });
        W.dipulihkan = true;
      }
    } catch (e) { }

    // ---------------- penyimpanan ----------------
    function simpanLokal() {
      try {
        if (Object.keys(W.kotor).length) localStorage.setItem(kLokal(W.id), JSON.stringify({ t: Date.now(), kotor: W.kotor, jawaban: W.jawaban }));
        else localStorage.removeItem(kLokal(W.id));
      } catch (e) { }
    }
    function indikator() {
      var el = U.$('#ind', ctx.wadah); if (!el) return;
      var nKotor = Object.keys(W.kotor).length;
      if (W.menyimpan) { el.className = 'simpan-ind proses'; el.innerHTML = ik('ulang', 'putar kecil') + 'Menyimpan…'; return; }
      if (!W.id && !terisi(W.jawaban.A1)) { el.className = 'simpan-ind belum'; el.innerHTML = ik('info', 'kecil') + 'Isi Nama (A1) agar tersimpan'; return; }
      if (W.galat && nKotor) { el.className = 'simpan-ind belum'; el.innerHTML = ik('awanPutus', 'kecil') + (W.galat.code === 'OFFLINE' || W.galat.code === 'NETWORK' ? 'Offline · tersimpan di perangkat' : 'Belum tersimpan'); el.title = W.galat.message; return; }
      if (nKotor) { el.className = 'simpan-ind belum'; el.innerHTML = ik('jam', 'kecil') + 'Perubahan belum tersinkron'; return; }
      el.className = 'simpan-ind'; el.innerHTML = ik('awanOk', 'kecil') + (W.tersimpan ? 'Tersimpan ' + W.tersimpan : 'Tersimpan');
    }
    function sinkron() {
      if (W.menyimpan) { W.antri = true; return W.janji; }
      var kodes = Object.keys(W.kotor);
      if (!kodes.length) { indikator(); return Promise.resolve(true); }
      if (!W.id && !terisi(W.jawaban.A1)) { indikator(); return Promise.resolve(false); }
      var kirim = { identitas: {}, jawaban: {} }, snap = {};
      kodes.forEach(function (k) {
        var j = W.jawaban[k] || { v: '' };
        if (k === 'A12' && terisi(j) && !RE_EMAIL.test(String(j.v).trim())) return;   // tahan email tak valid
        snap[k] = JSON.stringify(j);
        (IDENTITAS[k] ? kirim.identitas : kirim.jawaban)[k] = j;
      });
      if (!Object.keys(snap).length) { indikator(); return Promise.resolve(false); }
      if (W.id) kirim.id = W.id;
      W.menyimpan = true; indikator();
      W.janji = Data.tulis('wawancara.simpan', kirim, null, { diam: true }).then(function (h) {
        var d = h.data;
        if (!W.id) {
          try { localStorage.removeItem(kLokal('')); sessionStorage.removeItem('sigap_langkah_baru'); } catch (e) { }
          W.id = d.id; W.no = d.no;
          Router.gantiDiam('#/wawancara/' + encodeURIComponent(d.id));
          window.App.perbaruiBadge();
        }
        W.status = d.status; W.tersimpan = U.jam(d.diubah); W.galat = null;
        Object.keys(snap).forEach(function (k) { if (JSON.stringify(W.jawaban[k] || { v: '' }) === snap[k]) delete W.kotor[k]; });
        simpanLokal(); judul();
        return true;
      }, function (e) {
        W.galat = e;
        if (e.code !== 'OFFLINE' && e.code !== 'NETWORK' && e.code !== 'TIMEOUT') UI.galat(e);
        return false;
      }).finally(function () {
        W.menyimpan = false; indikator();
        if (W.antri) { W.antri = false; setTimeout(sinkron, 50); }
      });
      return W.janji;
    }
    var jadwal = U.debounce(sinkron, 1800);
    function ubah(kode, bidang, nilai, tanpaJadwal) {
      var j = W.jawaban[kode] || (W.jawaban[kode] = { v: peta[kode] && peta[kode].tipe === 'pilihan_ganda' ? [] : '' });
      if (nilai === '' && bidang !== 'v') delete j[bidang]; else j[bidang] = nilai;
      W.kotor[kode] = 1; simpanLokal(); indikator();
      if (!tanpaJadwal) jadwal();
      perbaruiStepper();
    }
    var saatOnline = function () { sinkron(); };
    var saatSembunyi = function () { if (document.visibilityState === 'hidden') sinkron(); };
    window.addEventListener('online', saatOnline);
    document.addEventListener('visibilitychange', saatSembunyi);
    Router.saatKeluar = function () { window.removeEventListener('online', saatOnline); document.removeEventListener('visibilitychange', saatSembunyi); sinkron(); };

    // ---------------- status langkah ----------------
    function peranDipilih() { var j = W.jawaban.PERAN; return j && Array.isArray(j.v) ? j.v : []; }
    function soalC() {
      var p = peranDipilih();
      return bank.filter(function (q) { return q.bagian.charAt(0) === 'C' && q.peran && p.indexOf(q.peran) > -1; });
    }
    function selesaiLangkah(k) {
      var j = W.jawaban;
      if (k === 'A') return terisi(j.A1) && terisi(j.A2) && terisi(j.PERAN);
      var qs = k === 'C' ? soalC() : bank.filter(function (q) { return q.bagian === k; });
      if (!qs.length) return false;
      var wajibOk = qs.every(function (q) { return !q.wajib || terisi(j[q.kode]); });
      var n = qs.filter(function (q) { return terisi(j[q.kode]); }).length;
      if (k === 'D') return n === qs.length;
      if (k === 'E') return wajibOk && terisi(j.E1) && terisi(j.E2);
      return wajibOk && n >= Math.ceil(qs.length / 2);
    }
    function perbaruiStepper() {
      U.$$('.step[data-langkah]', ctx.wadah).forEach(function (b) {
        var k = b.getAttribute('data-langkah'), aktif = k === W.langkah, ok = selesaiLangkah(k);
        b.className = 'step' + (aktif ? ' aktif' : '') + (ok && !aktif ? ' selesai' : '');
        b.querySelector('.bul').innerHTML = ok && !aktif ? ik('cek', 'kecil') : k;
        if (aktif) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
    }
    function judul() {
      var el = U.$('#wiz-judul', ctx.wadah); if (!el) return;
      var nama = terisi(W.jawaban.A1) ? String(W.jawaban.A1.v) : 'Wawancara Baru';
      var p = peranDipilih()[0];
      el.innerHTML = esc(nama) + (p ? ' · ' + esc(U.peranPendek(p)) : '') + ' <span class="kode-pil">' + esc(W.no || 'Belum bernomor') + '</span>' + (W.status !== 'Draft' ? ' ' + U.lencana(W.status) : '');
    }

    // ---------------- komponen soal ----------------
    function kepalaSoal(q, ket) {
      return '<div class="soal-kepala">' + (q.kode === 'PERAN' ? '' : '<span class="soal-kode">' + esc(q.kode) + '</span>') + '<div class="soal-teks">' + esc(q.teks) + (q.wajib ? ' <span class="wajib">*</span>' : '') + (ket ? '<small>' + esc(ket) + '</small>' : '') + '</div></div>';
    }
    function catatan(q, j) {
      if (!q.catatan) return '';
      var c = (j && j.c) || '';
      return '<div class="catatan-wadah"><label class="lbl" for="c-' + esc(q.kode) + '">' + esc(q.labelCatatan || 'Catatan') + '<span data-hitung="' + esc(q.kode) + '">' + c.length + '/' + MAKS_TEKS + '</span></label>' +
        '<textarea class="inp" id="c-' + esc(q.kode) + '" data-inp="c" data-kode="' + esc(q.kode) + '" maxlength="' + MAKS_TEKS + '" rows="2" placeholder="Opsional — tulis contoh nyata, angka, nama proyek…">' + esc(c) + '</textarea></div>';
    }
    function lainnyaInput(q, j, dipilih) {
      if (!q.lainnya || !dipilih) return '';
      return '<div class="lainnya-inp"><input class="inp" data-inp="l" data-kode="' + esc(q.kode) + '" maxlength="' + MAKS_TEKS + '" placeholder="Sebutkan lainnya…" value="' + esc((j && j.l) || '') + '" aria-label="Lainnya untuk ' + esc(q.kode) + '"></div>';
    }
    function isiSoal(q) {
      var j = W.jawaban[q.kode] || {}, v = j.v, h = '';
      if (q.tipe === 'pilihan_tunggal' || q.tipe === 'pilihan_ganda') {
        var ganda = q.tipe === 'pilihan_ganda', arr = ganda ? (Array.isArray(v) ? v : []) : (v ? [v] : []);
        var opsi = q.opsi.slice(); if (q.lainnya) opsi.push('Lainnya');
        arr.forEach(function (x) { if (opsi.indexOf(x) < 0) opsi.push(x); });
        var penuh = ganda && q.maks && arr.length >= q.maks;
        h = '<div class="chips' + (opsi.length === 2 ? ' dua' : '') + '" role="' + (ganda ? 'group' : 'radiogroup') + '">' + opsi.map(function (o) {
          var on = arr.indexOf(o) > -1;
          return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-pilih="' + esc(o) + '" data-kode="' + esc(q.kode) + '" role="' + (ganda ? 'checkbox' : 'radio') + '" aria-checked="' + on + '"' + (penuh && !on ? ' disabled' : '') + '>' + ik('cek') + esc(o) + '</button>';
        }).join('') + '</div>' + lainnyaInput(q, j, arr.indexOf('Lainnya') > -1);
      } else if (q.tipe === 'rentang') {
        h = '<div class="seg" role="radiogroup">' + q.opsi.map(function (o) { var on = v === o; return '<button type="button" class="' + (on ? 'on' : '') + '" data-pilih="' + esc(o) + '" data-kode="' + esc(q.kode) + '" role="radio" aria-checked="' + on + '">' + esc(o) + '</button>'; }).join('') + '</div>';
      } else if (q.tipe === 'skala_1_5') {
        var lab = q.opsi.length >= 2 ? q.opsi : ['Kecil', 'Sangat besar'];
        h = '<div class="skala" role="radiogroup" aria-label="Skala 1 sampai 5">' + [1, 2, 3, 4, 5].map(function (n) {
          var on = Number(v) === n;
          return '<div class="opsi-skala"><button type="button" class="' + (on ? 'on' : '') + '" data-skala="' + n + '" data-kode="' + esc(q.kode) + '" role="radio" aria-checked="' + on + '" aria-label="' + n + (n === 1 ? ' ' + lab[0] : n === 5 ? ' ' + lab[lab.length - 1] : '') + '">' + n + '</button><small>' + (n === 1 ? esc(lab[0]) : n === 5 ? esc(lab[lab.length - 1]) : '&nbsp;') + '</small></div>';
        }).join('') + '</div>';
      } else if (q.tipe === 'tanggal') {
        h = '<input type="date" class="inp" style="max-width:240px" data-inp="v" data-kode="' + esc(q.kode) + '" value="' + esc(v || '') + '">';
      } else if (q.tipe === 'angka') {
        h = '<input type="number" inputmode="decimal" class="inp" style="max-width:240px" data-inp="v" data-kode="' + esc(q.kode) + '" value="' + esc(v === undefined ? '' : v) + '">';
      } else {
        var panjang = q.bagian !== 'A';
        h = panjang ? '<textarea class="inp" rows="2" maxlength="' + MAKS_TEKS + '" data-inp="v" data-kode="' + esc(q.kode) + '" placeholder="Ketik jawaban singkat…">' + esc(v || '') + '</textarea>'
          : '<input class="inp" maxlength="' + MAKS_TEKS + '" data-inp="v" data-kode="' + esc(q.kode) + '" value="' + esc(v || '') + '"' + (q.kode === 'A12' ? ' type="email" inputmode="email" placeholder="nama@perusahaan.co.id"' : '') + '>';
      }
      return h;
    }
    function kartuSoal(q) {
      var ket = q.tipe === 'pilihan_ganda' ? (q.maks ? 'Pilih maksimal ' + q.maks : 'Boleh pilih lebih dari satu') : '';
      return '<section class="kartu" data-kartu="' + esc(q.kode) + '">' + kepalaSoal(q, ket) + isiSoal(q) + catatan(q, W.jawaban[q.kode]) + '<div data-galat="' + esc(q.kode) + '"></div></section>';
    }
    function gambarUlangKartu(kode) {
      var el = U.$('[data-kartu="' + kode + '"]', ctx.wadah), q = peta[kode];
      if (!el || !q) return;
      if (kode === 'PERAN') { el.outerHTML = kartuPeran(); return; }
      var baru = document.createElement('div'); baru.innerHTML = kartuSoal(q);
      el.replaceWith(baru.firstChild);
    }
    function kartuPeran() {
      var q = peta.PERAN; if (!q) return '';
      var arr = peranDipilih(), j = W.jawaban.PERAN || {};
      var opsi = q.opsi.slice(); if (q.lainnya) opsi.push('Lainnya');
      return '<section class="kartu" data-kartu="PERAN"><div class="soal-kepala"><div class="soal-teks">Peran dalam sistem baru <span class="wajib">*</span><small>Boleh lebih dari satu bila merangkap. Bagian C mengikuti peran yang dipilih.</small></div></div>' +
        '<div class="peran-grid" role="group">' + opsi.map(function (o) {
          var on = arr.indexOf(o) > -1, ikn = 'form';
          IKON_PERAN.forEach(function (x) { if (x[0].test(o)) ikn = x[1]; });
          return '<button type="button" class="peran-kartu' + (on ? ' on' : '') + '" data-pilih="' + esc(o) + '" data-kode="PERAN" role="checkbox" aria-checked="' + on + '">' + ik(on ? 'cekBulat' : ikn) + '<span>' + esc(o) + '</span></button>';
        }).join('') + '</div>' + lainnyaInput(q, j, arr.indexOf('Lainnya') > -1) +
        '<div class="bantuan">' + ik('info', 'kecil') + '<span>' + (arr.length ? arr.length + ' peran dipilih · ' + soalC().length + ' pertanyaan di Bagian C' : 'Pilih minimal satu peran') + '</span></div><div data-galat="PERAN"></div></section>';
    }

    // ---------------- isi per langkah ----------------
    function isiLangkah(k) {
      var meta = (window.App.boot() && window.App.boot().meta) || {};
      var info = LANGKAH.filter(function (x) { return x.k === k; })[0];
      var h = '<div><h2 style="margin:0;font-size:22px;letter-spacing:-.01em">' + k + '. ' + esc((meta[k] && meta[k].judul) || info.label) + '</h2>' +
        '<p style="margin:4px 0 0;color:var(--teks-2)">' + esc(k === 'C' ? 'Hanya sub-bagian sesuai peran responden' : k === 'D' ? 'Tandai prioritas tiap modul: M = Must have, S = Should have, C = Could have, W = Won\'t have. Maksimal ' + maksMust + ' modul Must.' : ((meta[k] && meta[k].ket) || '')) + '</p></div>';
      if (W.dipulihkan && k === W.langkah) {
        h += '<div class="info-kotak kuning">' + ik('info') + '<span style="flex:1">Isian yang belum tersinkron dipulihkan dari perangkat ini.' + (!W.id ? ' <button class="tb tb-hantu tb-kecil" data-aksi="buang-lokal">Mulai dari awal</button>' : '') + '</span></div>';
      }
      if (k === 'A') {
        var teksA = ['A1', 'A2', 'A7', 'A11', 'A12'].filter(function (x) { return peta[x]; });
        h += '<section class="kartu"><div class="soal-kepala"><span class="soal-kode">A</span><div class="soal-teks">Data diri responden</div></div><div class="grid-set">' + teksA.map(function (x) {
          var q = peta[x];
          return '<div class="' + (x === 'A12' ? '' : '') + '" data-kartu="' + x + '"><label class="lbl" for="i-' + x + '"><span class="mono" style="color:var(--olive);margin-right:6px">' + x + '</span>' + esc(q.teks) + (q.wajib || x === 'A2' ? ' <span class="wajib">*</span>' : '') + '</label>' +
            isiSoal(q).replace('data-inp="v"', 'id="i-' + x + '" data-inp="v"') + '<div data-galat="' + x + '"></div></div>';
        }).join('') + '</div></section>';
        h += kartuPeran();
        bank.filter(function (q) { return q.bagian === 'A' && q.kode !== 'PERAN' && teksA.indexOf(q.kode) < 0; }).forEach(function (q) { h += kartuSoal(q); });
      } else if (k === 'B' || k === 'E') {
        var sub = null;
        bank.filter(function (q) { return q.bagian === k; }).forEach(function (q) {
          if (q.sub && q.sub !== sub) { h += '<div class="sub-judul">' + esc(q.sub) + '</div>'; sub = q.sub; }
          h += kartuSoal(q);
        });
        if (k === 'E') h += kartuLampiran() + kartuRingkas();
      } else if (k === 'C') {
        var qs = soalC();
        if (!peranDipilih().length) h += '<section class="kartu">' + UI.kosong('Peran belum dipilih', 'Pilih peran responden di langkah A agar pertanyaan Bagian C muncul.', '<button class="tb tb-utama" data-ke="A">' + ik('panahKiri') + 'Ke langkah A</button>', 'users') + '</section>';
        else if (!qs.length) h += '<section class="kartu">' + UI.kosong('Tidak ada pertanyaan khusus', 'Peran yang dipilih tidak memiliki sub-bagian C. Lanjutkan ke langkah D.', '', 'form') + '</section>';
        var grup = {};
        qs.forEach(function (q) { (grup[q.bagian] = grup[q.bagian] || []).push(q); });
        Object.keys(grup).sort(function (a, b) { return (window.App.boot().urutBagian || []).indexOf(a) - (window.App.boot().urutBagian || []).indexOf(b); }).forEach(function (b, i) {
          var daftar = grup[b], n = daftar.filter(function (q) { return terisi(W.jawaban[q.kode]); }).length;
          h += '<details class="bagian-c"' + (i === 0 || n < daftar.length ? ' open' : '') + '><summary><span class="kode-bagian">' + esc(b) + '</span><span>' + esc((meta[b] && meta[b].judul) || b) + '<br><small>' + esc((meta[b] && meta[b].ket) || '') + ' · ' + n + '/' + daftar.length + ' terjawab</small></span>' + ik('bawah') + '</summary><div class="isi-c">' + daftar.map(kartuSoal).join('') + '</div></details>';
        });
      } else if (k === 'D') {
        var mos = bank.filter(function (q) { return q.bagian === 'D'; });
        var nM = mos.filter(function (q) { return (W.jawaban[q.kode] || {}).v === 'M'; }).length;
        h += '<section class="kartu"><div class="kartu-kepala" style="margin-bottom:6px"><div><h2>Prioritas modul</h2><p class="ket">' + mos.length + ' modul · klik huruf untuk memilih</p></div><span class="pil hitung-must' + (nM >= maksMust ? ' penuh' : '') + '" id="hitung-must" style="float:none;position:static">Must: ' + nM + '/' + maksMust + '</span></div>' +
          mos.map(barisMoscow).join('') + '</section>';
      }
      return h;
    }
    function barisMoscow(q) {
      var j = W.jawaban[q.kode] || {};
      return '<div class="mos-baris" data-kartu="' + esc(q.kode) + '"><span class="soal-kode" style="text-align:center">' + esc(q.kode) + '</span><div style="font-size:15px">' + esc(q.teks) + '</div>' +
        '<div class="mos-seg" role="radiogroup" aria-label="Prioritas ' + esc(q.kode) + '">' + ['M', 'S', 'C', 'W'].map(function (m) {
          return '<button type="button" data-m="' + m + '" data-mos="' + m + '" data-kode="' + esc(q.kode) + '" class="' + (j.v === m ? 'on' : '') + '" role="radio" aria-checked="' + (j.v === m) + '" title="' + { M: 'Must have', S: 'Should have', C: 'Could have', W: "Won't have" }[m] + '">' + m + '</button>';
        }).join('') + '</div>' +
        (q.catatan && (j.v === 'M' || j.c) ? '<div class="alasan"><input class="inp" data-inp="c" data-kode="' + esc(q.kode) + '" maxlength="' + MAKS_TEKS + '" placeholder="Alasan singkat (mengapa modul ini penting?)" value="' + esc(j.c || '') + '" aria-label="Alasan ' + esc(q.kode) + '"></div>' : '') + '</div>';
    }
    function kartuLampiran() {
      return '<div class="sub-judul">Lampiran contoh dokumen</div><section class="kartu" data-kartu="__lampiran"><div class="soal-kepala"><span class="soal-kode">' + ik('klip', 'kecil') + '</span><div class="soal-teks">Unggah contoh dokumen yang dipakai sekarang<small>Penawaran, PO, SO, DO, invoice, laporan Excel · maks 10 MB per file · disimpan di Google Drive</small></div></div>' +
        '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px"><div style="min-width:200px"><label class="lbl" for="jenis-lamp">Jenis dokumen</label><select class="inp" id="jenis-lamp">' + JENIS_LAMPIRAN.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></div></div>' +
        '<label class="zona-unggah" id="zona" tabindex="0">' + ik('unggah', 'besar') + '<div style="margin-top:8px"><b style="color:var(--arang)">Klik untuk memilih file</b> atau seret ke sini</div><input type="file" id="berkas" hidden multiple></label>' +
        '<div class="daftar-lampiran" id="daftar-lamp">' + daftarLampiran() + '</div></section>';
    }
    function daftarLampiran() {
      return W.lampiran.map(function (l) {
        return '<span class="berkas">' + ik('dokumen', 'kecil') + '<span class="jenis">' + esc(l.jenis) + '</span><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.nama) + '</a><button class="tb-ikon bahaya" style="width:28px;min-height:28px" data-hapus-lamp="' + esc(l.id) + '" aria-label="Hapus ' + esc(l.nama) + '">' + ik('x', 'kecil') + '</button></span>';
      }).join('');
    }
    function kartuRingkas() {
      return '<div class="sub-judul">Kelengkapan wawancara</div><section class="kartu"><div class="grid" style="gap:10px">' + LANGKAH.map(function (x) {
        var ok = selesaiLangkah(x.k);
        return '<div style="display:flex;align-items:center;gap:10px"><span class="st-teks ' + (ok ? 'tervalidasi' : 'draft') + '">' + ik(ok ? 'cekBulat' : 'jam', 'kecil') + '</span><span style="flex:1">' + x.k + '. ' + esc(x.label) + '</span>' + (ok ? '<span class="pil">Lengkap</span>' : '<button class="tb tb-hantu tb-kecil" data-ke="' + x.k + '">Lengkapi</button>') + '</div>';
      }).join('') + '</div><p class="ket" style="margin-top:14px">Klik <b>Selesai &amp; Buat PDF</b> untuk menandai wawancara selesai dan menyimpan PDF hasil (format formulir asli) ke Google Drive.</p></section>';
    }

    // ---------------- render kerangka wizard ----------------
    var html = '<div class="wiz-kepala"><div class="wiz-baris1"><h1 id="wiz-judul"></h1><span class="simpan-ind" id="ind" aria-live="polite"></span></div><div class="stepper" role="list">' +
      LANGKAH.map(function (x, i) { return (i ? '<span class="step-garis"></span>' : '') + '<button type="button" class="step" data-langkah="' + x.k + '" role="listitem"><span class="bul">' + x.k + '</span><span class="lbl-step">' + esc(x.label) + '</span></button>'; }).join('') +
      '<span class="step-garis"></span><button type="button" class="step mata" data-aksi="pratinjau" title="Pratinjau PDF"><span class="bul">' + ik('mata', 'kecil') + '</span><span class="lbl-step sr">Pratinjau</span></button></div></div>' +
      '<div class="wiz-isi" id="wiz-isi"></div>' +
      '<div class="bilah-bawah"><button type="button" class="tb tb-hantu" data-aksi="sebelum">' + ik('panahKiri') + '<span class="teks">Sebelumnya</span></button><div class="kanan"><button type="button" class="tb tb-kedua" data-aksi="simpan">Simpan Draf</button><button type="button" class="tb tb-utama" data-aksi="lanjut" id="tb-lanjut"></button></div></div>';
    if (!ctx.pasang(html)) return;
    var w = ctx.wadah;

    function keLangkah(k, gulir) {
      W.langkah = k;
      try { sessionStorage.setItem('sigap_langkah_' + (W.id || 'baru'), k); } catch (e) { }
      U.$('#wiz-isi', w).innerHTML = isiLangkah(k);
      W.dipulihkan = false;
      perbaruiStepper(); judul(); indikator();
      var idx = LANGKAH.map(function (x) { return x.k; }).indexOf(k);
      U.$('[data-aksi="sebelum"]', w).disabled = idx === 0;
      U.$('#tb-lanjut', w).innerHTML = idx === LANGKAH.length - 1 ? ik('cekBulat') + 'Selesai &amp; Buat PDF' : 'Lanjut' + ik('panahKanan');
      var aktif = U.$('.step.aktif', w); if (aktif && aktif.scrollIntoView) aktif.scrollIntoView({ block: 'nearest', inline: 'center' });
      if (gulir !== false) window.scrollTo({ top: 0, behavior: 'smooth' });
      if (k === 'E') pasangUnggah();
    }
    function galatField(kode, pesan) {
      var el = U.$('[data-galat="' + kode + '"]', w); if (!el) return;
      el.innerHTML = pesan ? '<div class="pesan-galat">' + ik('peringatan', 'kecil') + esc(pesan) + '</div>' : '';
      var inp = U.$('[data-kode="' + kode + '"][data-inp="v"]', w); if (inp) inp.classList.toggle('galat', !!pesan);
    }
    function cekA() {
      var kurang = [];
      if (!terisi(W.jawaban.A1)) { galatField('A1', 'Nama wajib diisi'); kurang.push('Nama'); }
      if (!terisi(W.jawaban.A2)) { galatField('A2', 'Jabatan wajib diisi'); kurang.push('Jabatan'); }
      if (!terisi(W.jawaban.PERAN)) { galatField('PERAN', 'Pilih minimal satu peran'); kurang.push('Peran'); }
      if (terisi(W.jawaban.A12) && !RE_EMAIL.test(String(W.jawaban.A12.v).trim())) { galatField('A12', 'Format email tidak valid'); kurang.push('Email'); }
      return kurang;
    }

    // ---------------- interaksi ----------------
    w.addEventListener('click', function (e) {
      var t = e.target.closest('button, [data-ke]'); if (!t || t.disabled) return;
      var kode = t.getAttribute('data-kode');
      if (t.hasAttribute('data-pilih')) {
        var q = peta[kode], o = t.getAttribute('data-pilih');
        if (!q) return;
        if (q.tipe === 'pilihan_ganda') {
          var arr = Array.isArray((W.jawaban[kode] || {}).v) ? W.jawaban[kode].v.slice() : [];
          var i = arr.indexOf(o);
          if (i > -1) arr.splice(i, 1); else { if (q.maks && arr.length >= q.maks) { UI.toast('warn', 'Maksimal ' + q.maks + ' pilihan.'); return; } arr.push(o); }
          ubah(kode, 'v', arr);
          if (o === 'Lainnya' && i > -1) ubah(kode, 'l', '');
        } else {
          var cur = (W.jawaban[kode] || {}).v;
          ubah(kode, 'v', cur === o ? '' : o);
          if (cur === 'Lainnya') ubah(kode, 'l', '');
        }
        gambarUlangKartu(kode); galatField(kode, '');
        if (kode === 'PERAN') judul();
        if (o === 'Lainnya') { var li = U.$('[data-kartu="' + kode + '"] [data-inp="l"]', w); if (li) li.focus(); }
        return;
      }
      if (t.hasAttribute('data-skala')) {
        var n = Number(t.getAttribute('data-skala'));
        ubah(kode, 'v', Number((W.jawaban[kode] || {}).v) === n ? '' : n);
        gambarUlangKartu(kode); return;
      }
      if (t.hasAttribute('data-mos')) {
        var m = t.getAttribute('data-mos'), lama = (W.jawaban[kode] || {}).v;
        if (m === 'M' && lama !== 'M') {
          var nM = bank.filter(function (q) { return q.tipe === 'moscow' && (W.jawaban[q.kode] || {}).v === 'M'; }).length;
          if (nM >= maksMust) { UI.toast('warn', 'Maksimal ' + maksMust + ' modul Must have. Ubah salah satu Must menjadi S/C/W dulu.'); return; }
        }
        ubah(kode, 'v', lama === m ? '' : m);
        var el = U.$('[data-kartu="' + kode + '"]', w), baru = document.createElement('div'); baru.innerHTML = barisMoscow(peta[kode]); el.replaceWith(baru.firstChild);
        var nM2 = bank.filter(function (q) { return q.tipe === 'moscow' && (W.jawaban[q.kode] || {}).v === 'M'; }).length, hm = U.$('#hitung-must', w);
        if (hm) { hm.textContent = 'Must: ' + nM2 + '/' + maksMust; hm.classList.toggle('penuh', nM2 >= maksMust); }
        if (m === 'M' && lama !== 'M') { var al = U.$('[data-kartu="' + kode + '"] [data-inp="c"]', w); if (al) al.focus(); }
        return;
      }
      if (t.hasAttribute('data-langkah')) { var tujuan = t.getAttribute('data-langkah'); if (tujuan !== 'A' && W.langkah === 'A' && !terisi(W.jawaban.A1)) { cekA(); UI.toast('warn', 'Isi Nama responden (A1) terlebih dahulu.'); return; } sinkron(); keLangkah(tujuan); return; }
      if (t.hasAttribute('data-ke')) { keLangkah(t.getAttribute('data-ke')); return; }
      if (t.hasAttribute('data-hapus-lamp')) { hapusLampiran(t.getAttribute('data-hapus-lamp')); return; }
      var aksi = t.getAttribute('data-aksi');
      var idx = LANGKAH.map(function (x) { return x.k; }).indexOf(W.langkah);
      if (aksi === 'sebelum' && idx > 0) { sinkron(); keLangkah(LANGKAH[idx - 1].k); }
      else if (aksi === 'lanjut') {
        if (idx === 0) { var kurang = cekA(); if (kurang.length) { UI.toast('warn', 'Lengkapi: ' + kurang.join(', ') + '.'); return; } }
        if (idx < LANGKAH.length - 1) { sinkron(); keLangkah(LANGKAH[idx + 1].k); } else selesai(t);
      } else if (aksi === 'simpan') {
        if (!W.id && !terisi(W.jawaban.A1)) { keLangkah('A'); cekA(); UI.toast('warn', 'Isi Nama responden (A1) agar draf bisa disimpan.'); return; }
        t.disabled = true;
        sinkron().then(function (ok) { if (ok !== false && !Object.keys(W.kotor).length) UI.toast('ok', 'Draf ' + (W.no || '') + ' tersimpan.'); else if (W.galat) UI.toast('warn', 'Belum tersinkron ke server. Isian aman di perangkat ini dan akan dikirim otomatis saat online.'); }).finally(function () { t.disabled = false; });
      } else if (aksi === 'pratinjau') {
        if (!W.id) { UI.toast('warn', 'Simpan draf terlebih dahulu (isi Nama A1).'); return; }
        sinkron().then(function () { Router.ke('#/pratinjau/' + encodeURIComponent(W.id)); });
      } else if (aksi === 'buang-lokal') {
        UI.konfirmasi({ judul: 'Mulai dari awal?', pesan: 'Isian lokal yang belum tersimpan akan dihapus dari perangkat ini.', ya: 'Hapus & mulai baru', bahaya: true }).then(function (ya) {
          if (!ya) return;
          try { localStorage.removeItem(kLokal('')); } catch (er) { }
          Router.jalan();
        });
      }
    });
    w.addEventListener('input', function (e) {
      var t = e.target, kode = t.getAttribute('data-kode'), bidang = t.getAttribute('data-inp');
      if (!kode || !bidang) return;
      var v = t.value;
      if (bidang === 'v' && peta[kode] && peta[kode].tipe === 'angka') v = v === '' ? '' : v;
      ubah(kode, bidang, v);
      var hit = U.$('[data-hitung="' + kode + '"]', w); if (hit && bidang === 'c') hit.textContent = v.length + '/' + MAKS_TEKS;
      if (bidang === 'v') galatField(kode, '');
      if (kode === 'A1') judul();
    });
    w.addEventListener('change', function (e) {
      var t = e.target;
      if (t.getAttribute('data-kode') === 'A12' && t.value && !RE_EMAIL.test(t.value.trim())) galatField('A12', 'Format email tidak valid');
      if (t.matches('[data-inp]')) sinkron();
    });

    // ---------------- lampiran ----------------
    function pasangUnggah() {
      var zona = U.$('#zona', w), inp = U.$('#berkas', w); if (!zona) return;
      inp.addEventListener('change', function () { unggah(Array.prototype.slice.call(inp.files)); inp.value = ''; });
      zona.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
      ['dragenter', 'dragover'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add('atas'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove('atas'); }); });
      zona.addEventListener('drop', function (e) { unggah(Array.prototype.slice.call(e.dataTransfer.files || [])); });
    }
    function unggah(files) {
      if (!files.length) return;
      var jenis = U.$('#jenis-lamp', w).value;
      var siap = W.id ? Promise.resolve(true) : sinkron();
      siap.then(function () {
        if (!W.id) { UI.toast('warn', 'Isi Nama responden (A1) dan simpan draf sebelum mengunggah lampiran.'); return; }
        files.reduce(function (p, f) {
          return p.then(function () {
            if (f.size > 10 * 1024 * 1024) { UI.toast('warn', f.name + ' melebihi 10 MB.'); return; }
            var zona = U.$('#zona', w); if (zona) zona.innerHTML = ik('ulang', 'putar besar') + '<div style="margin-top:8px">Mengunggah ' + esc(f.name) + '…</div>';
            return U.fileKeBase64(f).then(function (b64) {
              return Data.tulis('lampiran.unggah', { id: W.id, nama: f.name, mime: f.type || 'application/octet-stream', data: b64, jenis: jenis }, null, { timeout: 120000 });
            }).then(function (h) { W.lampiran.push(h.data); UI.toast('ok', f.name + ' terunggah ke Drive.'); }, UI.galat);
          });
        }, Promise.resolve()).then(function () {
          var kartu = U.$('[data-kartu="__lampiran"]', w);
          if (kartu) { var b = document.createElement('div'); b.innerHTML = kartuLampiran(); kartu.replaceWith(b.lastChild); U.$('#jenis-lamp', w).value = jenis; pasangUnggah(); }
        });
      });
    }
    function hapusLampiran(idL) {
      var l = W.lampiran.filter(function (x) { return x.id === idL; })[0];
      UI.konfirmasi({ judul: 'Hapus lampiran?', pesan: (l ? l.nama : idL) + ' akan dipindahkan ke sampah Drive.', ya: 'Hapus', bahaya: true }).then(function (ya) {
        if (!ya) return;
        Data.tulis('lampiran.hapus', { idLampiran: idL }).then(function () {
          W.lampiran = W.lampiran.filter(function (x) { return x.id !== idL; });
          var d = U.$('#daftar-lamp', w); if (d) d.innerHTML = daftarLampiran();
          UI.toast('ok', 'Lampiran dihapus.');
        }, UI.galat);
      });
    }

    // ---------------- selesai ----------------
    function selesai(tb) {
      var kurang = cekA();
      if (kurang.length) { keLangkah('A'); setTimeout(cekA, 30); UI.toast('warn', 'Lengkapi ' + kurang.join(', ') + ' di langkah A sebelum menyelesaikan.'); return; }
      tb.disabled = true; tb.innerHTML = ik('ulang', 'putar') + 'Menyimpan & membuat PDF…';
      sinkron().then(function () {
        if (Object.keys(W.kotor).length || !W.id) throw U.galat(W.galat ? W.galat.code : 'VALIDATION', 'Isian belum tersimpan ke server. ' + (W.galat ? W.galat.message : 'Coba lagi.'));
        return Data.tulis('wawancara.selesai', { id: W.id }, [['resp.get', { id: W.id }], ['resp.list', {}]], { timeout: 120000 });
      }).then(function (h) {
        try { localStorage.removeItem(kLokal(W.id)); sessionStorage.removeItem('sigap_langkah_' + W.id); } catch (e) { }
        if (h.data.galatPdf) UI.toast('warn', 'Wawancara selesai, tetapi PDF belum terbuat: ' + h.data.galatPdf + ' Anda bisa membuatnya dari halaman pratinjau.', 9000);
        else UI.toast('ok', 'Wawancara ' + W.no + ' selesai. PDF tersimpan di Google Drive.');
        window.App.perbaruiBadge();
        Router.ke('#/pratinjau/' + encodeURIComponent(W.id));
      }).catch(function (e) {
        UI.galat(e);
        tb.disabled = false; tb.innerHTML = ik('cekBulat') + 'Selesai &amp; Buat PDF';
      });
    }

    keLangkah(W.langkah, false);
    if (Object.keys(W.kotor).length) jadwal();
  }

  // ------------------------------------------------------------------
  // PRATINJAU PDF
  // ------------------------------------------------------------------
  Router.tambah(/^\/pratinjau\/(.+)$/, 'pratinjau', 'umum', function (ctx) {
    var id = decodeURIComponent(ctx.params[0]);
    return Promise.all([Data.baca('bank.list', {}, { ttl: 300000 }), Data.baca('resp.get', { id: id })]).then(function (h) {
      if (ctx.aktif()) halPratinjau(ctx, h[0], h[1]);
    });
  });

  function halPratinjau(ctx, bank, d) {
    var boot = window.App.boot() || {}, r = d.resp;
    var dok = window.SIGAP_PDF.wawancara({ bank: bank, resp: r, jawaban: d.jawaban, lampiran: d.lampiran, set: boot.set || {}, meta: boot.meta || {}, logo: window.App.logo(), mode: 'browser' });
    var tombolStatus = r.status === 'Selesai' ? '<button class="tb tb-hijau tb-penuh" data-status="Tervalidasi">' + ik('cekBulat') + 'Validasi Hasil Wawancara</button>'
      : r.status === 'Tervalidasi' ? '<button class="tb tb-kedua tb-penuh" data-status="Selesai">' + ik('ulang') + 'Batalkan Validasi</button>'
        : '<a class="tb tb-utama tb-penuh" href="#/wawancara/' + encodeURIComponent(r.id) + '">' + ik('form') + 'Lanjutkan Wawancara</a>';
    var html = '<div class="kepala"><div><a class="kembali" href="#/responden">' + ik('panahKiri', 'kecil') + 'Daftar Responden</a><h1>Pratinjau PDF Hasil Wawancara</h1><p>' + esc(r.no) + ' · ' + esc(r.nama) + ' — format mengikuti Formulir Kebutuhan Pengguna</p></div></div>' +
      '<div class="g-pratinjau"><div class="kanvas"><iframe id="pdf-frame" title="Pratinjau PDF ' + esc(r.nama) + '"></iframe></div>' +
      '<aside class="panel-aksi"><div class="kartu" style="display:grid;gap:12px">' +
      '<div class="judul"><div><b>' + esc(r.nama) + '</b><small>' + esc(r.jabatan) + '</small></div>' + U.lencana(r.status) + '</div>' +
      '<div style="font-size:13.5px;color:var(--teks-2);display:grid;gap:4px"><span>' + ik('jam', 'kecil') + ' Wawancara: ' + esc(U.tgl(r.tanggal)) + ' oleh ' + esc(r.pewawancara || '—') + '</span><span>' + ik('users', 'kecil') + ' ' + esc(r.peran.map(U.peranPendek).join(', ') || '—') + '</span><span>' + ik('klip', 'kecil') + ' ' + d.lampiran.length + ' lampiran</span></div>' +
      '<button class="tb tb-utama tb-penuh" data-aksi="cetak">' + ik('unduh') + 'Unduh / Cetak PDF</button>' +
      '<button class="tb tb-kedua tb-penuh" data-aksi="drive">' + ik('unggah') + (r.linkPdf ? 'Perbarui PDF di Drive' : 'Simpan PDF ke Drive') + '</button>' +
      '<div id="tautan-pdf">' + tautanPdf(r) + '</div>' +
      '<button class="tb tb-kedua tb-penuh" data-aksi="email">' + ik('surat') + 'Kirim PDF ke Email Responden</button>' +
      tombolStatus +
      (r.status !== 'Draft' ? '<a class="tb tb-hantu tb-penuh" href="#/wawancara/' + encodeURIComponent(r.id) + '">' + ik('pensil') + 'Ubah Jawaban</a>' : '') +
      '</div><div class="info-kotak">' + ik('info') + '<span>Tombol <b>Unduh / Cetak PDF</b> membuka dialog cetak. Pilih <b>Simpan sebagai PDF</b>, kertas A4.</span></div></aside></div>';
    if (!ctx.pasang(html)) return;
    var w = ctx.wadah, fr = U.$('#pdf-frame', w);
    fr.addEventListener('load', function () { try { fr.style.height = (fr.contentDocument.documentElement.scrollHeight + 20) + 'px'; } catch (e) { } });
    fr.srcdoc = dok;

    w.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || t.disabled) return;
      var aksi = t.getAttribute('data-aksi');
      if (aksi === 'cetak') { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (er) { UI.toast('galat', 'Peramban menolak dialog cetak. Coba lagi.'); } }
      else if (aksi === 'drive') {
        var asli = t.innerHTML; t.disabled = true; t.innerHTML = ik('ulang', 'putar') + 'Membuat PDF…';
        Data.tulis('pdf.buat', { id: r.id }, [['resp.get', { id: r.id }]], { timeout: 120000 }).then(function (h) {
          r.linkPdf = h.data.linkPdf; r.pdfDibuat = h.data.dibuat;
          U.$('#tautan-pdf', w).innerHTML = tautanPdf(r);
          UI.toast('ok', 'PDF tersimpan di Google Drive.');
          t.innerHTML = ik('unggah') + 'Perbarui PDF di Drive';
        }, function (er) { UI.galat(er); t.innerHTML = asli; }).finally(function () { t.disabled = false; });
      } else if (aksi === 'salin') { U.salin(r.linkPdf).then(function () { UI.toast('ok', 'Tautan PDF disalin.'); }); }
      else if (aksi === 'email') {
        UI.dialog('<h3>Kirim PDF ke email</h3><p>PDF hasil wawancara ' + esc(r.no) + ' dikirim sebagai lampiran dari akun Google pemilik skrip.</p><label class="lbl" for="em-ke">Email tujuan</label><input class="inp" id="em-ke" type="email" value="' + esc(r.email) + '" placeholder="nama@perusahaan.co.id"><div class="pesan-galat" id="em-galat" hidden></div><div class="tombol"><button class="tb tb-kedua" data-tutup="tidak">Batal</button><button class="tb tb-utama" id="em-kirim">' + ik('surat') + 'Kirim</button></div>', function (dlg, tutup) {
          var kirimTb = dlg.querySelector('#em-kirim'), inp = dlg.querySelector('#em-ke'), gl = dlg.querySelector('#em-galat');
          kirimTb.onclick = function () {
            var ke = inp.value.trim();
            if (!RE_EMAIL.test(ke)) { gl.hidden = false; gl.textContent = 'Format email tidak valid.'; inp.classList.add('galat'); return; }
            kirimTb.disabled = true; kirimTb.innerHTML = ik('ulang', 'putar') + 'Mengirim…';
            Data.tulis('pdf.email', { id: r.id, email: ke }, null, { timeout: 120000 }).then(function (h) {
              UI.toast('ok', 'PDF terkirim ke ' + h.data.ke + '. Sisa kuota email hari ini: ' + h.data.sisaKuota + '.');
              tutup(true);
            }, function (er) { gl.hidden = false; gl.textContent = er.message; kirimTb.disabled = false; kirimTb.innerHTML = ik('surat') + 'Kirim'; });
          };
        });
      } else if (t.hasAttribute('data-status')) {
        var st = t.getAttribute('data-status');
        var lanjut = st === 'Tervalidasi' ? UI.konfirmasi({ judul: 'Validasi hasil wawancara?', pesan: 'Tandai bahwa jawaban ' + r.nama + ' sudah dikonfirmasi dan siap masuk rekap kebutuhan.', ya: 'Validasi' }) : Promise.resolve(true);
        lanjut.then(function (ya) {
          if (!ya) return;
          t.disabled = true;
          Data.tulis('resp.status', { id: r.id, status: st }, [['resp.get', { id: r.id }]]).then(function () {
            UI.toast('ok', st === 'Tervalidasi' ? 'Hasil wawancara divalidasi.' : 'Validasi dibatalkan.');
            window.App.perbaruiBadge();
            Router.jalan();
          }, function (er) { UI.galat(er); t.disabled = false; });
        });
      }
    });
  }
  function tautanPdf(r) {
    if (!r.linkPdf) return '<p class="ket" style="margin:0">Belum ada PDF di Drive.</p>';
    return '<label class="lbl" style="font-size:12.5px;color:var(--teks-2)">PDF di Google Drive · ' + esc(r.pdfDibuat || '') + '</label><div class="tautan-drive"><input class="inp" readonly value="' + esc(r.linkPdf) + '" aria-label="Tautan PDF"><button class="tb tb-kedua tb-kecil" data-aksi="salin" title="Salin tautan" aria-label="Salin tautan">' + ik('salin', 'kecil') + '</button><a class="tb tb-kedua tb-kecil" href="' + esc(r.linkPdf) + '" target="_blank" rel="noopener" title="Buka di Drive" aria-label="Buka di Drive">' + ik('tautan', 'kecil') + '</a></div>';
  }
})();
