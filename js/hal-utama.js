// =====================================================================
// hal-utama.js — Dashboard Progres & Daftar Responden
// =====================================================================
(function () {
  'use strict';
  var U = window.U, Data = window.Data, UI = window.UI, Router = window.Router, Grafik = window.Grafik;
  var ik = function (n, k) { return window.ikon(n, k); };

  // ------------------------------------------------------------------
  // DASHBOARD
  // ------------------------------------------------------------------
  function gambarDashboard(ctx, d) {
    var me = (window.App.boot() && window.App.boot().me) || window.Sesi.me || {}, k = d.kpi;
    var nama = me.darurat ? 'Admin' : String(me.nama || 'Admin').split(' ')[0];
    var persen = k.target ? Math.round(k.total / k.target * 100) : 0;
    var kpi = function (kelas, titik, label, angka, bawah, status) {
      return '<a class="kartu kpi ' + kelas + '" href="#/responden' + (status ? '?status=' + encodeURIComponent(status) : '') + '" style="color:inherit;text-decoration:none">' +
        '<div class="lab">' + titik + label + '</div><div class="angka">' + U.angka(angka) + '</div><div class="bawah">' + bawah + '</div></a>';
    };
    var html = '<div class="kepala"><div><h1>' + U.sapaan() + ', ' + U.esc(nama) + '</h1><p>' + U.tglPanjang() + ' • ' + U.esc(d.periode || '') + '</p></div>' +
      '<div class="aksi"><a class="tb tb-utama" href="#/wawancara/baru">' + ik('plus') + 'Wawancara Baru</a></div></div>';
    html += '<div class="grid g4 kpi-grid">' +
      kpi('utama', '', 'Total Responden ' + (k.target ? '<span class="pil">Target ' + k.target + '</span>' : ''), k.total, k.target ? persen + '% dari target responden' : 'Responden aktif', '') +
      kpi('', '<span class="titik t-draft"></span>', 'Draft', k.draft, 'Sedang dalam pengisian', 'Draft') +
      kpi('', '<span class="titik t-selesai"></span>', 'Selesai', k.selesai, 'Menunggu validasi', 'Selesai') +
      kpi('', '<span class="titik t-valid"></span>', 'Tervalidasi', k.tervalidasi, 'Siap masuk rekap kebutuhan', 'Tervalidasi') + '</div>';

    // Progres per peran + pain point
    html += '<div class="grid g2" style="margin-top:20px">';
    html += '<section class="kartu"><div class="kartu-kepala"><div><h2>Progres per Peran</h2><p class="ket">Distribusi status wawancara tiap peran</p></div>' + Grafik.legendaStatus() + '</div>' +
      (d.perPeran.length ? Grafik.tumpukPeran(d.perPeran.slice(0, 8)) : UI.kosong('Belum ada responden', 'Mulai wawancara pertama untuk melihat progres.', '<a class="tb tb-utama" href="#/wawancara/baru">' + ik('plus') + 'Wawancara Baru</a>', 'users')) + '</section>';
    html += '<section class="kartu"><div class="kartu-kepala"><div><h2>5 Pain Point Tertinggi</h2><p class="ket">Rata-rata skor dampak (skala 1–5) · ' + d.nFinal + ' wawancara final</p></div><span class="pil abu">Ambang batas: ' + U.angka(d.ambang, 1) + '</span></div>' +
      (d.painTop.length ? Grafik.barSkor(d.painTop, d.ambang, true) : UI.kosong('Belum ada skor', 'Skor muncul setelah wawancara berstatus Selesai atau Tervalidasi.', '', 'chart')) + '</section>';
    html += '</div>';

    // MoSCoW + terakhir
    var adaMoscow = d.moscow.some(function (m) { return m.n > 0; });
    html += '<div class="grid g2" style="margin-top:20px">';
    html += '<section class="kartu"><div class="kartu-kepala"><div><h2>Sebaran MoSCoW per Modul</h2><p class="ket">Proporsi prioritas modul D1–D18 (100% bertumpuk)</p></div>' + Grafik.legendaMoscow() + '</div>' +
      (adaMoscow ? Grafik.moscowKolom(d.moscow) : UI.kosong('Belum ada prioritas', 'Prioritas modul diisi di langkah D wawancara.', '', 'chart')) + '</section>';
    html += '<section class="kartu"><div class="kartu-kepala"><div><h2>Wawancara Terakhir</h2><p class="ket">' + d.terakhir.length + ' sesi wawancara terbaru</p></div><a href="#/responden" style="font-weight:600">Lihat semua</a></div>' +
      (d.terakhir.length ? '<div class="daftar-terakhir">' + d.terakhir.map(function (r) {
        var kls = U.statusKelas(r.status);
        return '<div class="item" data-buka="' + U.esc(r.id) + '" data-status="' + U.esc(r.status) + '" tabindex="0" role="link"><div class="av-bulat">' + U.esc(U.inisial(r.nama)) + '</div><div class="tengah"><b>' + U.esc(r.nama || '(tanpa nama)') + '</b>' +
          (r.peran[0] ? '<span class="chip-peran">' + U.esc(U.peranPendek(r.peran[0])) + '</span>' : '<small style="color:var(--teks-2)">' + U.esc(r.jabatan) + '</small>') + '</div>' +
          '<div class="kanan"><span class="st-teks ' + kls + '"><span class="titik t-' + (kls === 'tervalidasi' ? 'valid' : kls) + '"></span>' + U.esc(r.status) + '</span><div>' + U.esc(U.relatif(r.diubah)) + '</div></div></div>';
      }).join('') + '</div>' : UI.kosong('Belum ada wawancara', 'Wawancara yang dibuat akan tampil di sini.', '', 'jam')) + '</section>';
    html += '</div>';
    if (!ctx.pasang(html)) return;
    ctx.wadah.addEventListener('click', function (e) {
      var it = e.target.closest('[data-buka]'); if (!it) return;
      var st = it.getAttribute('data-status'), id = it.getAttribute('data-buka');
      Router.ke(st === 'Draft' ? '#/wawancara/' + encodeURIComponent(id) : '#/pratinjau/' + encodeURIComponent(id));
    });
    ctx.wadah.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-buka]')) e.target.click(); });
  }

  Router.tambah(/^\/dashboard$/, 'dashboard', 'dashboard', function (ctx) {
    return Data.baca('dash.data', {}, { onBaru: function (d) { if (ctx.aktif()) gambarDashboard(ctx, d); } }).then(function (d) { gambarDashboard(ctx, d); });
  });

  // ------------------------------------------------------------------
  // DAFTAR RESPONDEN
  // ------------------------------------------------------------------
  var K_FILTER = 'sigap_filter_resp', PER_HAL = 10;
  function filterAwal(query) {
    var f = { q: '', peran: '', plant: '', status: '', hal: 1 };
    try { Object.assign(f, JSON.parse(sessionStorage.getItem(K_FILTER) || '{}')); } catch (e) { }
    if (query.status !== undefined) { f = { q: '', peran: '', plant: '', status: query.status, hal: 1 }; }
    return f;
  }

  function halResponden(ctx, daftar) {
    var f = filterAwal(ctx.query);
    var semuaPeran = {}, semuaPlant = {};
    daftar.forEach(function (r) {
      r.peran.forEach(function (p) { semuaPeran[/^Lainnya/.test(p) ? 'Lainnya' : p] = 1; });
      r.plant.forEach(function (p) { semuaPlant[/^Lainnya/.test(p) ? 'Lainnya' : p] = 1; });
    });
    var opsi = function (obj, pilih, semua) { return '<option value="">' + semua + '</option>' + Object.keys(obj).sort().map(function (p) { return '<option' + (p === pilih ? ' selected' : '') + ' value="' + U.esc(p) + '">' + U.esc(U.peranPendek(p)) + '</option>'; }).join(''); };
    var cocok = function (arr, v) { return !v || arr.some(function (x) { return x === v || (v === 'Lainnya' && /^Lainnya/.test(x)); }); };

    var html = '<div class="kepala"><div><h1>Daftar Responden <span class="pil" id="jml-resp">' + daftar.length + ' Responden</span></h1></div>' +
      '<div class="aksi"><a class="tb tb-utama" href="#/wawancara/baru">' + ik('plus') + 'Wawancara Baru</a></div></div>';
    html += '<section class="kartu" style="margin-bottom:20px;padding:20px"><div class="filter">' +
      '<label class="cari"><span class="sr">Cari</span>' + ik('cari') + '<input class="inp" id="f-q" placeholder="Cari nama, jabatan, atau no. formulir…" value="' + U.esc(f.q) + '"></label>' +
      '<select class="inp" id="f-peran" aria-label="Filter peran">' + opsi(semuaPeran, f.peran, 'Semua Peran') + '</select>' +
      '<select class="inp" id="f-plant" aria-label="Filter plant">' + opsi(semuaPlant, f.plant, 'Semua Plant') + '</select>' +
      '<select class="inp" id="f-status" aria-label="Filter status">' + ['', 'Draft', 'Selesai', 'Tervalidasi'].map(function (s) { return '<option value="' + s + '"' + (s === f.status ? ' selected' : '') + '>' + (s || 'Semua Status') + '</option>'; }).join('') + '</select>' +
      '</div><div class="filter-aktif" id="f-aktif" hidden></div></section>';
    html += '<div class="wadah-tabel"><table class="tabel tabel-responden"><thead><tr><th>No. Formulir</th><th>Nama + Jabatan</th><th>Peran</th><th>Plant</th><th>Tanggal</th><th>Status</th><th class="aksi-sel">Aksi</th></tr></thead><tbody id="tb-resp"></tbody></table><div class="halaman-nav" id="hal-nav"></div></div>';
    if (!ctx.pasang(html)) return;
    var w = ctx.wadah;

    function gambar() {
      try { sessionStorage.setItem(K_FILTER, JSON.stringify(f)); } catch (e) { }
      var q = f.q.trim().toLowerCase();
      var hasil = daftar.filter(function (r) {
        if (f.status && r.status !== f.status) return false;
        if (!cocok(r.peran, f.peran) || !cocok(r.plant, f.plant)) return false;
        if (q && (r.nama + ' ' + r.jabatan + ' ' + r.no + ' ' + r.departemen).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var maksHal = Math.max(1, Math.ceil(hasil.length / PER_HAL));
      if (f.hal > maksHal) f.hal = maksHal;
      var potong = hasil.slice((f.hal - 1) * PER_HAL, f.hal * PER_HAL);
      // chip filter aktif
      var aktif = [];
      if (f.peran) aktif.push(['peran', 'Peran: ' + U.peranPendek(f.peran)]);
      if (f.plant) aktif.push(['plant', 'Plant: ' + f.plant]);
      if (f.status) aktif.push(['status', 'Status: ' + f.status]);
      if (f.q) aktif.push(['q', 'Cari: ' + f.q]);
      var fa = U.$('#f-aktif', w); fa.hidden = !aktif.length;
      fa.innerHTML = 'Filter aktif:' + aktif.map(function (a) { return '<span class="pil" data-lepas="' + a[0] + '">' + U.esc(a[1]) + ' ' + ik('x', 'kecil') + '</span>'; }).join('') + '<button class="hapus-semua" data-lepas="semua">Hapus Semua</button>';
      U.$('#jml-resp', w).textContent = (hasil.length !== daftar.length ? hasil.length + ' dari ' : '') + daftar.length + ' Responden';
      var tb = U.$('#tb-resp', w);
      if (!potong.length) {
        tb.innerHTML = '<tr><td colspan="7">' + (daftar.length ? UI.kosong('Tidak ada yang cocok', 'Ubah kata kunci atau hapus filter.', '<button class="tb tb-kedua" data-lepas="semua">Hapus filter</button>', 'cari') : UI.kosong('Belum ada responden', 'Mulai wawancara pertama dengan pengguna CRM.', '<a class="tb tb-utama" href="#/wawancara/baru">' + ik('plus') + 'Wawancara Baru</a>', 'users')) + '</td></tr>';
      } else {
        tb.innerHTML = potong.map(function (r) {
          var chips = r.peran.slice(0, 2).map(function (p) { return '<span class="chip-peran" title="' + U.esc(p) + '">' + U.esc(U.peranPendek(p)) + '</span>'; }).join('') + (r.peran.length > 2 ? '<span class="chip-peran plus" title="' + U.esc(r.peran.slice(2).join(', ')) + '">+' + (r.peran.length - 2) + '</span>' : '');
          var idE = encodeURIComponent(r.id);
          return '<tr><td class="k-no mono">' + U.esc(r.no) + '</td><td class="k-nama nama"><b>' + U.esc(r.nama || '(tanpa nama)') + '</b><span>' + U.esc(r.jabatan) + '</span></td>' +
            '<td class="k-peran">' + (chips || '<span style="color:var(--teks-3)">—</span>') + '</td><td class="k-plant">' + U.esc(r.plant.map(function (p) { return p.replace(/^Lainnya: ?/, ''); }).join(', ') || '—') + '</td>' +
            '<td class="k-tgl num">' + U.esc(U.tgl(r.tanggal || r.dibuat)) + '</td><td class="k-status">' + U.lencana(r.status) + '</td>' +
            '<td class="aksi-sel"><a class="tb tb-hantu tb-kecil" href="#/wawancara/' + idE + '">' + (r.status === 'Draft' ? 'Lanjutkan' : 'Ubah') + '</a>' +
            '<a class="tb-ikon" href="#/pratinjau/' + idE + '" title="Pratinjau PDF" aria-label="Pratinjau PDF ' + U.esc(r.nama) + '">' + ik('mata') + '</a>' +
            '<button class="tb-ikon" data-pdf="' + U.esc(r.id) + '" title="Buat ulang PDF di Drive" aria-label="Buat ulang PDF">' + ik('ulang') + '</button>' +
            '<button class="tb-ikon bahaya" data-hapus="' + U.esc(r.id) + '" title="Hapus responden" aria-label="Hapus ' + U.esc(r.nama) + '">' + ik('hapus') + '</button></td></tr>';
        }).join('');
      }
      var awal = hasil.length ? (f.hal - 1) * PER_HAL + 1 : 0, akhir = Math.min(f.hal * PER_HAL, hasil.length);
      var pg = [], i;
      for (i = 1; i <= maksHal; i++) { if (i === 1 || i === maksHal || Math.abs(i - f.hal) <= 1) pg.push(i); else if (pg[pg.length - 1] !== '…') pg.push('…'); }
      U.$('#hal-nav', w).innerHTML = '<span>Menampilkan <b>' + awal + '–' + akhir + '</b> dari <b>' + hasil.length + '</b> responden</span><div class="pg">' +
        '<button data-hal="' + (f.hal - 1) + '"' + (f.hal <= 1 ? ' disabled' : '') + '>Sebelumnya</button>' +
        pg.map(function (p) { return p === '…' ? '<span>…</span>' : '<button data-hal="' + p + '" class="' + (p === f.hal ? 'aktif' : '') + '">' + p + '</button>'; }).join('') +
        '<button data-hal="' + (f.hal + 1) + '"' + (f.hal >= maksHal ? ' disabled' : '') + '>Berikutnya</button></div>';
    }
    gambar();

    U.$('#f-q', w).addEventListener('input', U.debounce(function (e) { f.q = e.target.value; f.hal = 1; gambar(); }, 180));
    ['peran', 'plant', 'status'].forEach(function (k) { U.$('#f-' + k, w).addEventListener('change', function (e) { f[k] = e.target.value; f.hal = 1; gambar(); }); });
    w.addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('[data-lepas]'))) {
        var k = t.getAttribute('data-lepas');
        if (k === 'semua') { f.q = f.peran = f.plant = f.status = ''; } else f[k] = '';
        U.$('#f-q', w).value = f.q; ['peran', 'plant', 'status'].forEach(function (x) { U.$('#f-' + x, w).value = f[x]; });
        f.hal = 1; gambar(); return;
      }
      if ((t = e.target.closest('[data-hal]')) && !t.disabled) { f.hal = Number(t.getAttribute('data-hal')); gambar(); return; }
      if ((t = e.target.closest('[data-hapus]'))) {
        var id = t.getAttribute('data-hapus'), r = daftar.filter(function (x) { return x.id === id; })[0];
        UI.konfirmasi({ judul: 'Hapus responden ini?', pesan: (r ? r.no + ' · ' + r.nama : id) + ' akan disembunyikan dari daftar dan rekap. Data tetap tersimpan di spreadsheet untuk audit.', ya: 'Hapus', bahaya: true }).then(function (ya) {
          if (!ya) return;
          Data.tulis('resp.hapus', { id: id }, [['resp.list', {}]]).then(function (h) {
            UI.toast('ok', 'Responden ' + id + ' dihapus.');
            daftar = h.sesudah[0] || daftar.filter(function (x) { return x.id !== id; });
            gambar(); window.App.perbaruiBadge();
          }, UI.galat);
        });
        return;
      }
      if ((t = e.target.closest('[data-pdf]'))) {
        var idp = t.getAttribute('data-pdf');
        t.disabled = true; t.innerHTML = ik('ulang', 'putar');
        UI.toast('info', 'Membuat PDF ' + idp + ' di Google Drive…');
        Data.tulis('pdf.buat', { id: idp }, [['resp.list', {}]]).then(function (h) {
          daftar = h.sesudah[0] || daftar; gambar();
          UI.toast('ok', 'PDF ' + idp + ' tersimpan di Drive.');
        }, function (er) { UI.galat(er); t.disabled = false; t.innerHTML = ik('ulang'); });
      }
    });
  }

  Router.tambah(/^\/responden$/, 'responden', 'tabel', function (ctx) {
    return Data.baca('resp.list', {}, { onBaru: function (d) { if (ctx.aktif() && !document.activeElement.matches('#f-q')) halResponden(ctx, d); } }).then(function (d) { halResponden(ctx, d); });
  });
})();
