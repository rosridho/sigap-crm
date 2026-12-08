// =====================================================================
// hal-pengaturan.js — Bank Pertanyaan, Daftar Pilihan, Profil Perusahaan,
// Admin & Akses, Migrasi Data
// =====================================================================
(function () {
  'use strict';
  var U = window.U, Data = window.Data, UI = window.UI, Router = window.Router, API = window.API;
  var ik = function (n, k) { return window.ikon(n, k); };
  var esc = U.esc;
  var MENU = [['bank', 'Bank Pertanyaan', 'tanya'], ['pilihan', 'Daftar Pilihan', 'daftar'], ['profil', 'Profil Perusahaan', 'gedung'], ['admin', 'Admin & Akses', 'kunci'], ['migrasi', 'Migrasi Data', 'database']];
  var TIPE = { pilihan_tunggal: 'Pilihan Tunggal', pilihan_ganda: 'Pilihan Ganda', rentang: 'Rentang', skala_1_5: 'Skala 1–5', moscow: 'MoSCoW', teks_singkat: 'Teks Singkat', angka: 'Angka', tanggal: 'Tanggal' };
  var IKON_TIPE = { pilihan_tunggal: 'cekBulat', pilihan_ganda: 'daftar', rentang: 'chart', skala_1_5: 'chart', moscow: 'dashboard', teks_singkat: 'pensil', angka: 'tabel', tanggal: 'jam' };
  var K_MENU = 'sigap_menu_atur';
  var PROFIL = ['NAMA_PERUSAHAAN', 'NAMA_APLIKASI', 'JUDUL_FORMULIR', 'SUBJUDUL_FORMULIR', 'PIC_PENYUSUN', 'PERIODE', 'PREFIX_FORMULIR', 'VERSI_FORMULIR', 'TARGET_RESPONDEN', 'MAKS_MUST', 'AMBANG_PAIN', 'KERAHASIAAN', 'EMAIL_SUBJEK', 'EMAIL_PENGANTAR'];
  var LABEL = { NAMA_PERUSAHAAN: 'Nama perusahaan', NAMA_APLIKASI: 'Nama aplikasi', JUDUL_FORMULIR: 'Judul formulir (kop PDF)', SUBJUDUL_FORMULIR: 'Subjudul formulir', PIC_PENYUSUN: 'PIC penyusun PRD', PERIODE: 'Keterangan periode', PREFIX_FORMULIR: 'Awalan nomor formulir', VERSI_FORMULIR: 'Versi formulir', TARGET_RESPONDEN: 'Target jumlah responden', MAKS_MUST: 'Maksimal modul Must', AMBANG_PAIN: 'Ambang skor pain point', KERAHASIAAN: 'Kalimat kerahasiaan (footer PDF)', EMAIL_SUBJEK: 'Subjek email PDF', EMAIL_PENGANTAR: 'Isi email PDF' };
  var ANGKA = { TARGET_RESPONDEN: 1, MAKS_MUST: 1, AMBANG_PAIN: 1 };

  Router.tambah(/^\/pengaturan$/, 'pengaturan', 'umum', function (ctx) {
    return Promise.all([Data.baca('set.get', {}), Data.baca('bank.list', {}, { ttl: 60000 })]).then(function (h) { if (ctx.aktif()) halAtur(ctx, h[0], h[1]); });
  });

  function halAtur(ctx, S, bank) {
    var menu = sessionStorage.getItem(K_MENU) || 'bank', pilih = null, cari = '', filterBagian = '';
    var urutBagian = (window.App.boot() && window.App.boot().urutBagian) || [];
    var meta = (window.App.boot() && window.App.boot().meta) || {};
    var peranOpsi = ((bank.filter(function (q) { return q.kode === 'PERAN'; })[0] || {}).opsi) || [];
    var html = '<div class="kepala"><div><h1>Pengaturan</h1><p>Kelola bank pertanyaan, daftar pilihan, profil perusahaan, hak akses admin, dan migrasi data</p></div><div class="aksi" id="aksi-kepala"></div></div>' +
      '<div class="g-atur" id="g-atur"><nav class="kartu menu-atur" aria-label="Menu pengaturan">' + MENU.map(function (m) { return '<button data-menu="' + m[0] + '">' + ik(m[2]) + m[1] + '</button>'; }).join('') + '</nav><div id="atur-isi"></div><div id="atur-laci" hidden></div></div>';
    if (!ctx.pasang(html)) return;
    var w = ctx.wadah;

    function gantiMenu(m) {
      menu = m; pilih = null;
      try { sessionStorage.setItem(K_MENU, m); } catch (e) { }
      U.$$('[data-menu]', w).forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-menu') === m); });
      tutupLaci();
      U.$('#aksi-kepala', w).innerHTML = m === 'bank' ? '<button class="tb tb-utama" data-aksi="tambah">' + ik('plus') + 'Tambah Pertanyaan</button>' : '';
      var isi = U.$('#atur-isi', w);
      isi.innerHTML = m === 'bank' ? halBank() : m === 'pilihan' ? halPilihan() : m === 'profil' ? halProfil() : m === 'admin' ? halAdmin() : halMigrasi();
      if (m === 'bank') pasangSeret();
    }

    // =============================== BANK ===============================
    function halBank() {
      return '<section class="wadah-tabel"><div class="bank-alat"><label class="cari"><span class="sr">Cari</span>' + ik('cari') + '<input class="inp" id="b-cari" placeholder="Cari kode atau teks…" value="' + esc(cari) + '"></label>' +
        '<select class="inp" id="b-bagian" style="max-width:200px" aria-label="Filter bagian"><option value="">Semua Bagian</option>' + urutBagian.map(function (b) { return '<option value="' + b + '"' + (b === filterBagian ? ' selected' : '') + '>Bagian ' + b + '</option>'; }).join('') + '</select></div>' +
        '<div id="b-daftar">' + daftarBank() + '</div></section><p class="ket" style="margin-top:10px">' + ik('info', 'kecil') + ' Seret ikon titik untuk mengubah urutan dalam satu bagian. Butir nonaktif tidak tampil di wawancara & PDF, tetapi jawabannya tetap tersimpan.</p>';
    }
    function daftarBank() {
      var q = cari.trim().toLowerCase(), h = '', lama = null, n = 0;
      bank.forEach(function (b) {
        if (filterBagian && b.bagian !== filterBagian) return;
        if (q && (b.kode + ' ' + b.teks).toLowerCase().indexOf(q) < 0) return;
        if (b.bagian !== lama) { lama = b.bagian; h += '<div class="bank-grup">Bagian ' + esc(b.bagian) + ': ' + esc((meta[b.bagian] && meta[b.bagian].judul) || '') + '</div>'; }
        n++;
        h += '<div class="bank-baris' + (pilih === b.kode ? ' pilih' : '') + (b.aktif ? '' : ' mati') + '" data-kode="' + esc(b.kode) + '" data-bagian="' + esc(b.bagian) + '" draggable="' + (q ? 'false' : 'true') + '" tabindex="0">' +
          '<span class="seret" aria-hidden="true">' + ik('seret', 'kecil') + '</span><span class="soal-kode" style="text-align:center">' + esc(b.kode) + '</span>' +
          '<span>' + esc(b.teks) + (b.wajib ? ' <span style="color:var(--err)">*</span>' : '') + (b.peran ? '<br><small style="color:var(--teks-2)">' + esc(U.peranPendek(b.peran)) + '</small>' : '') + '</span>' +
          '<span class="tipe-pil">' + ik(IKON_TIPE[b.tipe] || 'form', 'kecil') + (TIPE[b.tipe] || b.tipe) + '</span></div>';
      });
      return n ? h : UI.kosong('Tidak ada butir', 'Ubah kata kunci atau filter bagian.', '', 'cari');
    }
    function gambarDaftar() { var d = U.$('#b-daftar', w); if (d) { d.innerHTML = daftarBank(); } }

    function bukaLaci(kode) {
      var baru = !kode, q = baru ? { kode: '', bagian: filterBagian || 'B', sub: '', peran: '', teks: '', tipe: 'pilihan_tunggal', opsi: [], lainnya: false, wajib: false, catatan: false, labelCatatan: 'Contoh nyata', maks: 0, aktif: true } : JSON.parse(JSON.stringify(bank.filter(function (b) { return b.kode === kode; })[0]));
      pilih = kode; gambarDaftar();
      var laci = U.$('#atur-laci', w); laci.hidden = false;
      U.$('#g-atur', w).classList.add('dengan-laci');
      var identitas = /^A\d+$|^PERAN$/.test(q.kode);
      var saklar = function (id, label, on) { return '<label class="baris-saklar"><span>' + label + '</span><span class="saklar"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span></span></span></label>'; };
      laci.className = 'kartu laci';
      laci.innerHTML = '<div class="kp"><b>' + (baru ? 'Tambah Pertanyaan' : 'Edit Pertanyaan · ' + esc(q.kode)) + '</b><button class="tb-ikon" data-aksi="tutup-laci" aria-label="Tutup">' + ik('x') + '</button></div>' +
        '<form class="badan" id="f-bank" novalidate>' +
        '<div class="grid-set"><div><label class="lbl" for="q-kode">Kode <span class="wajib">*</span></label><input class="inp mono" id="q-kode" value="' + esc(q.kode) + '"' + (baru ? '' : ' readonly') + ' maxlength="20" placeholder="mis. B2.12"></div>' +
        '<div><label class="lbl" for="q-bagian">Bagian</label><select class="inp" id="q-bagian"' + (identitas ? ' disabled' : '') + '>' + urutBagian.map(function (b) { return '<option' + (b === q.bagian ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select></div></div>' +
        '<div id="w-peran"' + (q.bagian.charAt(0) === 'C' ? '' : ' hidden') + '><label class="lbl" for="q-peran">Peran target (Bagian C)</label><select class="inp" id="q-peran"><option value="">— Semua peran —</option>' + peranOpsi.map(function (p) { return '<option' + (p === q.peran ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></div>' +
        '<div><label class="lbl" for="q-sub">Sub-bagian (judul kelompok)</label><input class="inp" id="q-sub" value="' + esc(q.sub) + '" placeholder="mis. B2. Masalah utama (pain point)"></div>' +
        '<div><label class="lbl" for="q-teks">Teks pertanyaan <span class="wajib">*</span></label><textarea class="inp" id="q-teks" rows="3">' + esc(q.teks) + '</textarea></div>' +
        '<div><label class="lbl" for="q-tipe">Tipe isian</label><select class="inp" id="q-tipe"' + (identitas && !baru ? ' disabled' : '') + '>' + Object.keys(TIPE).map(function (t) { return '<option value="' + t + '"' + (t === q.tipe ? ' selected' : '') + '>' + TIPE[t] + '</option>'; }).join('') + '</select>' + (identitas && !baru ? '<small class="ket">Tipe butir identitas dikunci agar data responden tetap konsisten.</small>' : '') + '</div>' +
        '<div id="w-opsi"><label class="lbl" id="l-opsi">Opsi</label><div class="opsi-edit" id="q-opsi"></div><div style="display:flex;gap:8px;margin-top:8px"><input class="inp" id="q-opsi-baru" placeholder="Ketik opsi lalu Enter"><button type="button" class="tb tb-kedua" data-aksi="tambah-opsi">' + ik('plus') + '</button></div></div>' +
        '<div id="w-maks"><label class="lbl" for="q-maks">Maksimal pilihan (0 = bebas)</label><input class="inp" type="number" min="0" max="20" id="q-maks" value="' + (q.maks || 0) + '" style="max-width:140px"></div>' +
        '<div style="border-top:1px solid var(--garis);padding-top:8px">' + saklar('q-wajib', 'Wajib diisi', q.wajib) + '<span id="w-lain">' + saklar('q-lainnya', 'Tampilkan opsi "Lainnya"', q.lainnya) + '</span>' + saklar('q-catatan', 'Aktifkan kolom contoh nyata / catatan', q.catatan) +
        '<div id="w-labcat"' + (q.catatan ? '' : ' hidden') + '><label class="lbl" for="q-labcat">Label kolom catatan</label><input class="inp" id="q-labcat" value="' + esc(q.labelCatatan) + '"></div>' + saklar('q-aktif', 'Aktif (tampil di wawancara)', q.aktif) + '</div>' +
        '<div class="pesan-galat" id="q-galat" hidden></div></form>' +
        '<div class="kaki"><button class="tb tb-hantu" data-aksi="tutup-laci">Batal</button><button class="tb tb-utama" data-aksi="simpan-butir">Simpan Perubahan</button></div>';
      var opsi = q.opsi.slice();
      function gambarOpsi() {
        var tipe = U.$('#q-tipe', laci).value;
        var pakaiOpsi = /^pilihan|rentang|skala/.test(tipe);
        U.$('#w-opsi', laci).hidden = !pakaiOpsi;
        U.$('#w-maks', laci).hidden = tipe !== 'pilihan_ganda';
        U.$('#w-lain', laci).hidden = !/^pilihan/.test(tipe);
        U.$('#l-opsi', laci).textContent = tipe === 'skala_1_5' ? 'Label skala (pertama = skor 1, terakhir = skor 5)' : 'Opsi pilihan';
        U.$('#q-opsi', laci).innerHTML = opsi.map(function (o, i) { return '<span class="pil">' + esc(o) + '<button type="button" data-hapus-opsi="' + i + '" aria-label="Hapus ' + esc(o) + '">' + ik('x', 'kecil') + '</button></span>'; }).join('') || '<small class="ket">Belum ada opsi.</small>';
      }
      gambarOpsi();
      laci.onclick = function (e) {
        var t = e.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-hapus-opsi')) { opsi.splice(Number(t.getAttribute('data-hapus-opsi')), 1); gambarOpsi(); }
        else if (t.getAttribute('data-aksi') === 'tambah-opsi') tambahOpsi();
        else if (t.getAttribute('data-aksi') === 'simpan-butir') simpan(t);
      };
      function tambahOpsi() { var i = U.$('#q-opsi-baru', laci), v = i.value.trim().replace(/\|/g, '/'); if (v && opsi.indexOf(v) < 0) opsi.push(v); i.value = ''; i.focus(); gambarOpsi(); }
      U.$('#q-opsi-baru', laci).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tambahOpsi(); } });
      U.$('#q-tipe', laci).addEventListener('change', gambarOpsi);
      U.$('#q-bagian', laci).addEventListener('change', function (e) { U.$('#w-peran', laci).hidden = e.target.value.charAt(0) !== 'C'; });
      U.$('#q-catatan', laci).addEventListener('change', function (e) { U.$('#w-labcat', laci).hidden = !e.target.checked; });
      U.$('#f-bank', laci).addEventListener('submit', function (e) { e.preventDefault(); });
      function simpan(tb) {
        var g = U.$('#q-galat', laci);
        var item = {
          baru: baru, kode: U.$('#q-kode', laci).value.trim().toUpperCase(), bagian: U.$('#q-bagian', laci).value, sub: U.$('#q-sub', laci).value.trim(),
          peran: U.$('#q-bagian', laci).value.charAt(0) === 'C' ? U.$('#q-peran', laci).value : '', teks: U.$('#q-teks', laci).value.trim(), tipe: U.$('#q-tipe', laci).value,
          opsi: opsi, lainnya: U.$('#q-lainnya', laci).checked, wajib: U.$('#q-wajib', laci).checked, catatan: U.$('#q-catatan', laci).checked,
          labelCatatan: U.$('#q-labcat', laci).value.trim(), maks: Number(U.$('#q-maks', laci).value) || 0, aktif: U.$('#q-aktif', laci).checked
        };
        var salah = !item.kode ? 'Kode wajib diisi.' : !item.teks ? 'Teks pertanyaan wajib diisi.' : (/^pilihan|rentang/.test(item.tipe) && item.opsi.length < 2) ? 'Tipe pilihan/rentang butuh minimal 2 opsi.' : '';
        if (salah) { g.hidden = false; g.textContent = salah; return; }
        g.hidden = true; tb.disabled = true; tb.innerHTML = ik('ulang', 'putar') + 'Menyimpan…';
        Data.tulis('bank.simpan', { item: item }, [['bank.list', {}]]).then(function (h) {
          bank = h.sesudah[0] || bank; pilih = item.kode;
          UI.toast('ok', 'Butir ' + item.kode + ' tersimpan.');
          tutupLaci(); gambarDaftar();
        }, function (er) { g.hidden = false; g.textContent = er.message; tb.disabled = false; tb.textContent = 'Simpan Perubahan'; });
      }
    }
    function tutupLaci() {
      var l = U.$('#atur-laci', w); if (!l) return;
      l.hidden = true; l.innerHTML = ''; U.$('#g-atur', w).classList.remove('dengan-laci');
      if (pilih) { pilih = null; gambarDaftar(); }
    }
    function pasangSeret() {
      var daftar = U.$('#b-daftar', w), asal = null;
      daftar.addEventListener('dragstart', function (e) { var b = e.target.closest('.bank-baris'); if (!b) return; asal = b; b.classList.add('diseret'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', b.getAttribute('data-kode')); } catch (er) { } });
      daftar.addEventListener('dragend', function () { if (asal) asal.classList.remove('diseret'); U.$$('.target', daftar).forEach(function (x) { x.classList.remove('target'); }); asal = null; });
      daftar.addEventListener('dragover', function (e) {
        var b = e.target.closest('.bank-baris'); if (!b || !asal || b === asal || b.getAttribute('data-bagian') !== asal.getAttribute('data-bagian')) return;
        e.preventDefault(); U.$$('.target', daftar).forEach(function (x) { x.classList.remove('target'); }); b.classList.add('target');
      });
      daftar.addEventListener('drop', function (e) {
        var b = e.target.closest('.bank-baris'); if (!b || !asal || b === asal) return;
        e.preventDefault();
        var bag = asal.getAttribute('data-bagian'), kodeAsal = asal.getAttribute('data-kode'), kodeTuju = b.getAttribute('data-kode');
        var urut = bank.filter(function (q) { return q.bagian === bag; }).map(function (q) { return q.kode; });
        urut.splice(urut.indexOf(kodeAsal), 1); urut.splice(urut.indexOf(kodeTuju), 0, kodeAsal);
        // optimistis: susun ulang lokal dulu, server menyusul
        var peta = {}; bank.forEach(function (q) { peta[q.kode] = q; });
        var lain = bank.filter(function (q) { return q.bagian !== bag; }), idx = bank.map(function (q) { return q.bagian; }).indexOf(bag);
        var susunan = urut.map(function (k) { return peta[k]; });
        bank = lain.slice(0, idx).concat(susunan).concat(lain.slice(idx));
        gambarDaftar();
        Data.tulis('bank.urut', { kode: urut }, [['bank.list', {}]]).then(function (h) { if (h.sesudah[0]) bank = h.sesudah[0]; UI.toast('ok', 'Urutan Bagian ' + bag + ' tersimpan.'); }, function (er) { UI.galat(er); Router.jalan(); });
      });
    }

    // ============================= PILIHAN =============================
    function halPilihan() {
      var daftar = bank.filter(function (q) { return /^pilihan|rentang|skala/.test(q.tipe); });
      return '<section class="kartu" style="padding:0"><div class="kartu-kepala" style="padding:20px 20px 0"><div><h2>Daftar Pilihan</h2><p class="ket">Ubah opsi jawaban langsung di sini. Jawaban lama tetap tersimpan walau opsinya dihapus.</p></div></div>' +
        '<div class="bank-alat"><label class="cari"><span class="sr">Cari</span>' + ik('cari') + '<input class="inp" id="p-cari" placeholder="Cari kode atau pertanyaan…"></label></div><div class="daftar-pilihan">' +
        daftar.map(function (q) {
          return '<div class="baris" data-pkode="' + esc(q.kode) + '" data-cari="' + esc((q.kode + ' ' + q.teks).toLowerCase()) + '"><div style="display:flex;gap:10px;align-items:flex-start;margin-bottom:10px"><span class="soal-kode">' + esc(q.kode) + '</span><div style="flex:1"><b style="font-weight:600">' + esc(q.teks) + '</b><br><small class="ket">' + (TIPE[q.tipe] || q.tipe) + (q.lainnya ? ' · + Lainnya' : '') + '</small></div><button class="tb tb-utama tb-kecil" data-psimpan="' + esc(q.kode) + '" hidden>Simpan</button></div>' +
            '<div class="opsi-edit">' + q.opsi.map(function (o, i) { return '<span class="pil" data-o="' + esc(o) + '">' + esc(o) + '<button type="button" data-phapus="' + i + '" aria-label="Hapus ' + esc(o) + '">' + ik('x', 'kecil') + '</button></span>'; }).join('') +
            '<input class="inp" data-ptambah="' + esc(q.kode) + '" placeholder="+ opsi baru (Enter)" style="max-width:220px;min-height:34px;padding:4px 10px;font-size:13px"></div></div>';
        }).join('') + '</div></section>';
    }
    function opsiDariBaris(baris) { return U.$$('.pil', baris).map(function (p) { return p.getAttribute('data-o'); }); }

    // ============================== PROFIL ==============================
    function halProfil() {
      var nilai = {}; S.pengaturan.forEach(function (p) { nilai[p.kunci] = p.nilai; });
      return '<section class="kartu"><div class="kartu-kepala"><div><h2>Profil Perusahaan & Formulir</h2><p class="ket">Tampil di layar masuk, Dashboard, kop PDF, dan email</p></div></div>' +
        '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:20px"><img class="logo-pratinjau" id="logo-prev" src="' + esc(S.logo || U.urlAset('assets/logo-sbi.png')) + '" alt="Logo"><div><label class="tb tb-kedua tb-kecil" style="cursor:pointer">' + ik('unggah', 'kecil') + 'Ganti logo<input type="file" id="logo-file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden></label><p class="ket">PNG/JPG/SVG, maks ±500 KB. Dipakai di kop PDF.</p></div></div>' +
        '<form id="f-profil" class="grid-set">' + PROFIL.map(function (k) {
          var panjang = k === 'EMAIL_PENGANTAR';
          return '<div class="' + (panjang || k === 'KERAHASIAAN' || k === 'EMAIL_SUBJEK' ? 'lebar' : '') + '"><label class="lbl" for="s-' + k + '">' + esc(LABEL[k] || k) + '</label>' +
            (panjang ? '<textarea class="inp" id="s-' + k + '" name="' + k + '" rows="6">' + esc(nilai[k] || '') + '</textarea><small class="ket">Penanda: {nama}, {no}, {pic}</small>' : '<input class="inp" id="s-' + k + '" name="' + k + '"' + (ANGKA[k] ? ' type="number" step="' + (k === 'AMBANG_PAIN' ? '0.1' : '1') + '" min="0"' : '') + ' value="' + esc(nilai[k] || '') + '">') + '</div>';
        }).join('') + '<div class="lebar" style="display:flex;justify-content:flex-end;gap:10px"><button class="tb tb-utama" type="submit">Simpan Profil</button></div></form></section>' +
        '<section class="kartu" style="margin-top:20px"><h2>Penyimpanan data</h2><p class="ket">Database dan berkas berada di Google Drive akun pemilik skrip.</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">' +
        '<a class="tb tb-kedua" href="' + esc(S.spreadsheetUrl) + '" target="_blank" rel="noopener">' + ik('tabel') + 'Buka Spreadsheet</a>' + (S.folderUrl ? '<a class="tb tb-kedua" href="' + esc(S.folderUrl) + '" target="_blank" rel="noopener">' + ik('database') + 'Buka Folder Drive</a>' : '') + '</div></section>';
    }

    // ============================== ADMIN ==============================
    function halAdmin() {
      var me = (window.App.boot() && window.App.boot().me) || {};
      return '<section class="kartu"><div class="kartu-kepala"><div><h2>Admin Pewawancara</h2><p class="ket">Hanya email di daftar ini yang dapat masuk dengan Google. Disimpan aman di Script Properties.</p></div><span class="pil">' + S.admins.length + ' admin</span></div>' +
        '<div id="daftar-admin">' + daftarAdmin(me) + '</div>' +
        '<form id="f-admin" style="display:grid;grid-template-columns:1fr 1fr auto;gap:10px;margin-top:16px;align-items:end"><div><label class="lbl" for="ad-email">Email Google</label><input class="inp" id="ad-email" type="email" required placeholder="nama@perusahaan.co.id"></div><div><label class="lbl" for="ad-nama">Nama</label><input class="inp" id="ad-nama" placeholder="Nama tampilan"></div><button class="tb tb-utama" type="submit">' + ik('plus') + 'Tambah</button></form></section>' +
        '<section class="kartu" style="margin-top:20px"><h2>Login Google (Google Identity Services)</h2><p class="ket">Buat OAuth Client ID tipe <b>Web application</b> di Google Cloud Console, isi <b>Authorized JavaScript origins</b> dengan alamat GitHub Pages Anda, lalu tempel Client ID di sini.</p>' +
        '<form id="f-client" style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap"><input class="inp mono" id="cl-id" style="flex:1;min-width:260px" placeholder="1234567890-abc123.apps.googleusercontent.com" value="' + esc(S.googleClientId || '') + '"><button class="tb tb-utama" type="submit">Simpan Client ID</button></form>' +
        '<p class="ket" style="margin-top:10px">Origin aplikasi ini: <span class="mono">' + esc(location.origin) + '</span> <button class="tb tb-hantu tb-kecil" data-salin="' + esc(location.origin) + '">' + ik('salin', 'kecil') + 'Salin</button></p></section>' +
        '<section class="kartu" style="margin-top:20px"><h2>Akses darurat & kuota</h2><div class="info-kotak kuning" style="margin-top:12px">' + ik('kunci') + '<span>Akses darurat dipakai bila login Google bermasalah. Kata sandi hanya tersimpan sebagai hash di Script Properties. Untuk mengganti, jalankan fungsi <span class="mono">resetAksesDarurat</span> dari editor Apps Script; sandi baru muncul di log eksekusi.</span></div>' +
        '<div style="margin-top:16px"><div style="display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:6px"><span>Sisa kuota email hari ini</span><b>' + (S.kuotaEmail < 0 ? '—' : S.kuotaEmail) + '</b></div><div class="meter"><div style="width:' + Math.min(100, Math.max(0, S.kuotaEmail) / 100 * 100) + '%"></div></div></div></section>';
    }
    function daftarAdmin(me) {
      if (!S.admins.length) return '<div class="info-kotak kuning">' + ik('peringatan') + '<span>Belum ada admin Google. Tambahkan minimal satu email agar tidak bergantung pada akses darurat.</span></div>';
      return S.admins.map(function (a) {
        return '<div class="admin-baris"><span class="av-bulat" style="width:38px;height:38px;font-size:13px">' + esc(U.inisial(a.nama || a.email)) + '</span><div><b>' + esc(a.nama || a.email) + (String(a.email).toLowerCase() === String(me.email).toLowerCase() ? ' <span class="pil" style="margin-left:6px">Anda</span>' : '') + '</b><small>' + esc(a.email) + '</small></div><button class="tb-ikon bahaya" data-hapus-admin="' + esc(a.email) + '" aria-label="Hapus ' + esc(a.email) + '">' + ik('hapus') + '</button></div>';
      }).join('');
    }

    // ============================= MIGRASI =============================
    function halMigrasi() {
      return '<section class="kartu"><div class="kartu-kepala"><div><h2>Migrasi Data dari Spreadsheet Lama</h2><p class="ket">Untuk upgrade versi: data di spreadsheet lama hanya <b>dibaca</b>, lalu disalin ke database aplikasi ini berdasarkan nama kolom.</p></div></div>' +
        '<ol style="margin:0 0 16px;padding-left:20px;color:var(--teks-2);line-height:1.7"><li>Tempel URL atau ID spreadsheet SIGAP lama (harus milik akun Google yang sama).</li><li>Klik <b>Pindai</b> untuk melihat rencana tanpa mengubah apa pun.</li><li>Klik <b>Jalankan Migrasi</b>. Aman diulang: data yang sudah ada tidak digandakan, dan data yang lebih baru di aplikasi ini tidak ditimpa.</li></ol>' +
        '<form id="f-migrasi" style="display:flex;gap:10px;flex-wrap:wrap"><input class="inp" id="mg-sumber" style="flex:1;min-width:260px" placeholder="https://docs.google.com/spreadsheets/d/…" required><button class="tb tb-kedua" type="submit" data-mode="pindai">' + ik('cari') + 'Pindai</button><button class="tb tb-utama" type="button" data-aksi="migrasi-jalan" disabled>' + ik('database') + 'Jalankan Migrasi</button></form>' +
        '<div id="mg-hasil" style="margin-top:18px"></div></section>';
    }
    function tabelMigrasi(r) {
      return '<div class="info-kotak' + (r.tulis ? '' : ' kuning') + '" style="margin-bottom:12px">' + ik(r.tulis ? 'cekBulat' : 'info') + '<span>' + (r.tulis ? 'Migrasi selesai dari <b>' : 'Hasil pindai (belum ada yang diubah) dari <b>') + esc(r.sumber) + '</b> · ' + esc(r.waktu) + '</span></div>' +
        '<div class="wadah-tabel"><table class="tabel hasil-migrasi"><thead><tr><th>Tab</th><th style="text-align:right">' + (r.tulis ? 'Ditambah' : 'Akan ditambah') + '</th><th style="text-align:right">' + (r.tulis ? 'Diperbarui' : 'Akan diperbarui') + '</th><th style="text-align:right">Dilewati</th><th>Catatan</th></tr></thead><tbody>' +
        r.hasil.map(function (h) { return '<tr><td><b>' + esc(h.tab) + '</b></td><td class="num" style="text-align:right">' + h.tambah + '</td><td class="num" style="text-align:right">' + h.perbarui + '</td><td class="num" style="text-align:right">' + h.lewati + '</td><td style="font-size:12.5px;color:var(--teks-2)">' + esc(!h.ditemukan ? 'Tab tidak ada di sumber' : h.galat ? h.galat : h.kolomHilang.length ? 'Kolom tidak ada: ' + h.kolomHilang.join(', ') : 'OK') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }

    // ============================= EVENT =============================
    w.addEventListener('click', function (e) {
      var t = e.target.closest('button, .bank-baris'); if (!t) return;
      if (t.hasAttribute('data-menu')) { gantiMenu(t.getAttribute('data-menu')); return; }
      if (t.classList.contains('bank-baris')) { bukaLaci(t.getAttribute('data-kode')); return; }
      var aksi = t.getAttribute('data-aksi');
      if (aksi === 'tambah') { bukaLaci(null); return; }
      if (aksi === 'tutup-laci') { tutupLaci(); return; }
      if (t.hasAttribute('data-salin')) { U.salin(t.getAttribute('data-salin')).then(function () { UI.toast('ok', 'Disalin.'); }); return; }
      if (t.hasAttribute('data-phapus')) {
        var pil = t.closest('.pil'), baris = t.closest('[data-pkode]');
        pil.remove(); U.$('[data-psimpan]', baris).hidden = false; return;
      }
      if (t.hasAttribute('data-psimpan')) {
        var kode = t.getAttribute('data-psimpan'), br = t.closest('[data-pkode]'), q = JSON.parse(JSON.stringify(bank.filter(function (b) { return b.kode === kode; })[0]));
        q.opsi = opsiDariBaris(br);
        if (/^pilihan|rentang/.test(q.tipe) && q.opsi.length < 2) { UI.toast('warn', 'Minimal 2 opsi.'); return; }
        t.disabled = true;
        Data.tulis('bank.simpan', { item: q }, [['bank.list', {}]]).then(function (h) { bank = h.sesudah[0] || bank; t.hidden = true; UI.toast('ok', 'Opsi ' + kode + ' tersimpan.'); }, UI.galat).finally(function () { t.disabled = false; });
        return;
      }
      if (t.hasAttribute('data-hapus-admin')) {
        var em = t.getAttribute('data-hapus-admin');
        UI.konfirmasi({ judul: 'Hapus admin?', pesan: em + ' tidak bisa masuk lagi dan sesi aktifnya dicabut.', ya: 'Hapus', bahaya: true }).then(function (ya) {
          if (!ya) return;
          Data.tulis('admin.hapus', { email: em }).then(function (h) { S.admins = h.data; U.$('#daftar-admin', w).innerHTML = daftarAdmin((window.App.boot() || {}).me || {}); UI.toast('ok', 'Admin dihapus.'); }, UI.galat);
        });
        return;
      }
      if (aksi === 'migrasi-jalan') {
        var sumber = U.$('#mg-sumber', w).value.trim();
        UI.konfirmasi({ judul: 'Jalankan migrasi?', pesan: 'Data dari spreadsheet lama akan disalin ke database aplikasi ini. Spreadsheet lama tidak diubah.', ya: 'Jalankan' }).then(function (ya) {
          if (!ya) return;
          t.disabled = true; t.innerHTML = ik('ulang', 'putar') + 'Memigrasi…';
          Data.tulis('migrasi.jalankan', { sumber: sumber }, [['bank.list', {}]], { timeout: 300000 }).then(function (h) {
            U.$('#mg-hasil', w).innerHTML = tabelMigrasi(h.data); if (h.sesudah[0]) bank = h.sesudah[0];
            UI.toast('ok', 'Migrasi selesai.'); window.App.perbaruiBadge();
          }, UI.galat).finally(function () { t.disabled = false; t.innerHTML = ik('database') + 'Jalankan Migrasi'; });
        });
      }
    });
    w.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.classList.contains('bank-baris')) { bukaLaci(e.target.getAttribute('data-kode')); return; }
      if (e.key === 'Enter' && e.target.hasAttribute('data-ptambah')) {
        e.preventDefault();
        var inp = e.target, v = inp.value.trim().replace(/\|/g, '/'), baris = inp.closest('[data-pkode]');
        if (!v || opsiDariBaris(baris).indexOf(v) > -1) { inp.value = ''; return; }
        inp.insertAdjacentHTML('beforebegin', '<span class="pil" data-o="' + esc(v) + '">' + esc(v) + '<button type="button" data-phapus="x" aria-label="Hapus ' + esc(v) + '">' + ik('x', 'kecil') + '</button></span>');
        inp.value = ''; U.$('[data-psimpan]', baris).hidden = false;
      }
    });
    w.addEventListener('input', function (e) {
      if (e.target.id === 'b-cari') { cari = e.target.value; gambarDaftar(); }
      if (e.target.id === 'p-cari') { var q = e.target.value.trim().toLowerCase(); U.$$('[data-pkode]', w).forEach(function (b) { b.hidden = q && b.getAttribute('data-cari').indexOf(q) < 0; }); }
    });
    w.addEventListener('change', function (e) {
      if (e.target.id === 'b-bagian') { filterBagian = e.target.value; gambarDaftar(); }
      if (e.target.id === 'logo-file') {
        var f = e.target.files[0]; if (!f) return;
        if (f.size > 500 * 1024) { UI.toast('warn', 'Ukuran logo maksimal 500 KB.'); return; }
        U.fileKeBase64(f).then(function (b64) { return Data.tulis('set.logo', { data: b64, mime: f.type }, [['auth.boot', {}], ['set.get', {}]]); }).then(function (h) {
          U.$('#logo-prev', w).src = h.data.logo; if (h.sesudah[1]) S = h.sesudah[1];
          window.App.perbaruiBadge(); UI.toast('ok', 'Logo diperbarui.');
        }, UI.galat);
      }
    });
    w.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, tb = f.querySelector('[type=submit]');
      if (f.id === 'f-profil') {
        var nilai = {}; PROFIL.forEach(function (k) { nilai[k] = f.elements[k].value; });
        if (Number(nilai.MAKS_MUST) < 1) { UI.toast('warn', 'Maksimal Must minimal 1.'); return; }
        tb.disabled = true;
        Data.tulis('set.simpan', { nilai: nilai }, [['set.get', {}], ['auth.boot', {}]]).then(function (h) { if (h.sesudah[0]) S = h.sesudah[0]; window.App.perbaruiBadge(); UI.toast('ok', 'Profil tersimpan.'); }, UI.galat).finally(function () { tb.disabled = false; });
      } else if (f.id === 'f-admin') {
        var em = U.$('#ad-email', w).value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { UI.toast('warn', 'Format email tidak valid.'); return; }
        tb.disabled = true;
        Data.tulis('admin.simpan', { email: em, nama: U.$('#ad-nama', w).value.trim() }).then(function (h) { S.admins = h.data; U.$('#daftar-admin', w).innerHTML = daftarAdmin((window.App.boot() || {}).me || {}); f.reset(); UI.toast('ok', em + ' ditambahkan sebagai admin.'); }, UI.galat).finally(function () { tb.disabled = false; });
      } else if (f.id === 'f-client') {
        tb.disabled = true;
        Data.tulis('auth.setClient', { clientId: U.$('#cl-id', w).value.trim() }).then(function (h) { S.googleClientId = h.data.googleClientId; UI.toast('ok', h.data.googleClientId ? 'Client ID tersimpan. Tombol Google aktif di layar masuk.' : 'Login Google dinonaktifkan.'); }, UI.galat).finally(function () { tb.disabled = false; });
      } else if (f.id === 'f-migrasi') {
        var sumber = U.$('#mg-sumber', w).value.trim(); if (!sumber) return;
        tb.disabled = true; tb.innerHTML = ik('ulang', 'putar') + 'Memindai…';
        API.kirim('migrasi.pindai', { sumber: sumber }, { timeout: 300000 }).then(function (j) {
          U.$('#mg-hasil', w).innerHTML = tabelMigrasi(j.data);
          U.$('[data-aksi="migrasi-jalan"]', w).disabled = false;
        }, UI.galat).finally(function () { tb.disabled = false; tb.innerHTML = ik('cari') + 'Pindai'; });
      }
    });

    gantiMenu(menu);
  }
})();
