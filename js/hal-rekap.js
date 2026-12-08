// =====================================================================
// hal-rekap.js — Rekap Kebutuhan: grafik + tabel, filter, unduh PDF & Excel
// =====================================================================
(function () {
  'use strict';
  var U = window.U, Data = window.Data, UI = window.UI, Router = window.Router, Grafik = window.Grafik, API = window.API;
  var ik = function (n, k) { return window.ikon(n, k); };
  var esc = U.esc;
  var K_F = 'sigap_filter_rekap', K_TAB = 'sigap_tab_rekap';
  var TAB = [['ringkasan', 'Ringkasan'], ['pain', 'Pain Point'], ['modul', 'Prioritas Modul'], ['butir', 'Per Butir'], ['contoh', 'Contoh Nyata']];
  var RENTANG = [['', 'Semua waktu'], ['7', '7 hari terakhir'], ['30', '30 hari terakhir'], ['90', '90 hari terakhir'], ['tahun', 'Tahun ini']];
  var desimal = function (x) { return U.angka(x, 1); };

  function keFilterServer(f) {
    var o = {};
    if (f.status) o.status = f.status;
    if (f.peran) o.peran = f.peran;
    if (f.plant) o.plant = f.plant;
    if (f.rentang) {
      var d = new Date();
      if (f.rentang === 'tahun') o.dari = d.getFullYear() + '-01-01';
      else { d.setDate(d.getDate() - Number(f.rentang)); o.dari = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    }
    return o;
  }
  function labelFilter(f) {
    var p = [f.status === 'Final' ? 'Selesai + Tervalidasi' : (f.status || 'Semua status')];
    if (f.peran) p.push(U.peranPendek(f.peran));
    if (f.plant) p.push(f.plant);
    if (f.rentang) p.push(RENTANG.filter(function (r) { return r[0] === f.rentang; })[0][1]);
    return p.join(' · ');
  }

  Router.tambah(/^\/rekap$/, 'rekap', 'umum', function (ctx) {
    var f = { status: 'Final', peran: '', plant: '', rentang: '' }, tab = 'ringkasan';
    try { Object.assign(f, JSON.parse(sessionStorage.getItem(K_F) || '{}')); tab = sessionStorage.getItem(K_TAB) || tab; } catch (e) { }
    return Data.baca('bank.list', {}, { ttl: 300000 }).then(function (bank) {
      if (!ctx.aktif()) return;
      var peranOpsi = ((bank.filter(function (q) { return q.kode === 'PERAN'; })[0] || {}).opsi) || [];
      var plantOpsi = ((bank.filter(function (q) { return q.kode === 'A4'; })[0] || {}).opsi) || [];
      var sel = function (id, label, opsi, nilai) {
        return '<div><label class="lbl" for="' + id + '">' + label + '</label><select class="inp" id="' + id + '">' + opsi.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === nilai ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
      };
      var html = '<div class="kepala"><div><h1>Rekap Kebutuhan</h1><p id="rk-sub">Analisis hasil wawancara kebutuhan CRM &amp; Kanal Penjualan</p></div><div class="aksi">' +
        '<button class="tb tb-kedua" data-aksi="excel">' + ik('tabel') + 'Unduh Excel</button><button class="tb tb-utama" data-aksi="pdf">' + ik('cetak') + 'Unduh PDF</button></div></div>' +
        '<section class="kartu" style="padding:18px 20px"><div class="filter-rekap">' +
        sel('rf-peran', 'Peran', [['', 'Semua Peran']].concat(peranOpsi.map(function (p) { return [p, U.peranPendek(p)]; })).concat([['Lainnya', 'Lainnya']]), f.peran) +
        sel('rf-plant', 'Plant / Wilayah', [['', 'Semua Plant']].concat(plantOpsi.map(function (p) { return [p, p]; })), f.plant) +
        sel('rf-status', 'Status', [['Final', 'Selesai + Tervalidasi'], ['Tervalidasi', 'Tervalidasi'], ['Selesai', 'Selesai'], ['Draft', 'Draft'], ['', 'Semua status']], f.status) +
        sel('rf-rentang', 'Rentang Tanggal', RENTANG, f.rentang) + '</div></section>' +
        '<div class="tab" role="tablist">' + TAB.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '"' + (t[0] === tab ? ' class="aktif" aria-selected="true"' : ' aria-selected="false"') + '>' + t[1] + '</button>'; }).join('') + '</div>' +
        '<div id="rk-isi">' + UI.kerangka('umum').replace(/^[\s\S]*?<div class="grid g2">/, '<div class="grid g2">') + '</div>';
      if (!ctx.pasang(html)) return;
      var w = ctx.wadah, RK = null, seq = 0;

      function muat() {
        try { sessionStorage.setItem(K_F, JSON.stringify(f)); } catch (e) { }
        var my = ++seq, fs = keFilterServer(f);
        U.$('#rk-isi', w).style.opacity = RK ? '.55' : '1';
        Data.baca('rekap.data', fs, { onBaru: function (d) { if (my === seq && ctx.aktif()) { RK = d; gambar(); } } }).then(function (d) {
          if (my !== seq || !ctx.aktif()) return;
          RK = d; gambar();
        }, function (e) { if (my === seq) { U.$('#rk-isi', w).style.opacity = '1'; U.$('#rk-isi', w).innerHTML = UI.halGalat(e); } });
      }
      function gambar() {
        var isi = U.$('#rk-isi', w); isi.style.opacity = '1';
        U.$('#rk-sub', w).innerHTML = 'Analisis hasil wawancara kebutuhan CRM &amp; Kanal Penjualan (n = ' + RK.n + ' responden) · ' + esc(labelFilter(f));
        if (!RK.n) { isi.innerHTML = '<section class="kartu">' + UI.kosong('Belum ada data untuk filter ini', f.status === 'Final' ? 'Rekap memakai wawancara berstatus Selesai atau Tervalidasi. Ubah filter Status bila ingin melihat draft.' : 'Ubah filter untuk melihat data lain.', '<button class="tb tb-kedua" data-aksi="reset">Atur ulang filter</button>', 'chart') + '</section>'; return; }
        var konten = tab === 'pain' ? tabPain() : tab === 'modul' ? tabModul() : tab === 'butir' ? tabButir() : tab === 'contoh' ? tabContoh() : tabRingkas();
        var samping = (tab === 'ringkasan' || tab === 'pain') ? kartuMust() : '';
        isi.innerHTML = samping ? '<div class="grid g-rekap"><div class="grid">' + konten + '</div>' + samping + '</div>' : '<div class="grid">' + konten + '</div>';
        if (tab === 'butir' || tab === 'contoh') pasangCari();
      }
      function ambang() { return Number(window.App.set().AMBANG_PAIN) || 3; }
      function kartuMust() {
        return '<aside class="kartu"><div class="kartu-kepala"><div><h2>' + RK.mustTop.length + ' Modul Must Teratas</h2><p class="ket">Prioritas tertinggi hasil MoSCoW</p></div><span class="pil">Must</span></div>' +
          (RK.mustTop.length ? RK.mustTop.map(function (m, i) { return '<div class="must-item"><span class="no">' + (i + 1) + '</span><div><b>' + esc(m.teks) + '</b><small>' + m.M + '/' + RK.n + ' responden (' + Math.round(m.M / RK.n * 100) + '%)</small></div></div>'; }).join('') +
            '<button class="tb tb-kedua tb-penuh" data-tab="modul">Lihat Semua Prioritas Modul</button>' : UI.kosong('Belum ada Must', 'Prioritas diisi di langkah D wawancara.', '', 'chart')) + '</aside>';
      }
      function tabRingkas() {
        var kritis = RK.pain.filter(function (p) { return p.rata >= ambang(); }).length;
        var kpi = function (lab, angka, bawah) { return '<div class="kartu kpi"><div class="lab">' + lab + '</div><div class="angka">' + angka + '</div><div class="bawah">' + bawah + '</div></div>'; };
        return '<div class="grid g2" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">' +
          kpi('Responden', RK.n, 'Sesuai filter') + kpi('Peran terwakili', RK.perPeran.length, 'dari ' + RK.perPeran.reduce(function (a, b) { return a + b.n; }, 0) + ' penugasan peran') +
          kpi('Pain point kritis', kritis, 'Skor ≥ ' + desimal(ambang())) + kpi('Modul Must #1', RK.mustTop[0] ? RK.mustTop[0].kode : '—', RK.mustTop[0] ? esc(RK.mustTop[0].teks).slice(0, 42) : 'Belum ada') + '</div>' +
          '<section class="kartu"><div class="kartu-kepala"><div><h2>5 Pain Point Tertinggi</h2><p class="ket">Rata-rata skor dampak (1–5)</p></div><span class="pil abu">Ambang: ' + desimal(ambang()) + '</span></div>' + (RK.pain.length ? Grafik.barSkor(RK.pain.slice(0, 5), ambang(), true) : UI.kosong('Belum ada skor', '', '', 'chart')) + '</section>' +
          '<div class="grid g2"><section class="kartu"><div class="kartu-kepala"><div><h2>Komposisi Peran</h2><p class="ket">Responden boleh merangkap peran</p></div></div>' + Grafik.barH(RK.perPeran, RK.n) + '</section>' +
          '<section class="kartu"><div class="kartu-kepala"><div><h2>Plant / Wilayah</h2><p class="ket">Wilayah yang ditangani responden</p></div></div>' + (RK.perPlant.length ? Grafik.barH(RK.perPlant, RK.n) : UI.kosong('Belum diisi', '', '', 'gedung')) + '</section></div>';
      }
      function tabPain() {
        return '<section class="kartu"><div class="kartu-kepala"><div><h2>Peringkat Pain Point</h2><p class="ket">Skor rata-rata tingkat keparahan kendala (skala 1–5), diurutkan dari tertinggi</p></div><span class="pil abu">— Batas kritis (skor ' + desimal(ambang()) + ')</span></div>' +
          (RK.pain.length ? Grafik.painPeringkat(RK.pain, ambang()) : UI.kosong('Belum ada skor', '', '', 'chart')) + '</section>' +
          '<section class="wadah-tabel"><div class="kartu-kepala" style="padding:20px 20px 0"><div><h2 style="font-size:18px;margin:0">Tabel Ringkasan Pain Point</h2><p class="ket">Rata-rata, median, sebaran skor, dan jumlah responden per butir</p></div><span class="pil abu">' + RK.pain.length + ' butir</span></div>' +
          '<div style="overflow-x:auto"><table class="tabel"><thead><tr><th>Kode</th><th>Pain point</th><th style="text-align:right">Rata-rata</th><th style="text-align:right">Median</th><th>Sebaran 1→5</th><th style="text-align:right">n</th></tr></thead><tbody>' +
          RK.pain.map(function (p) {
            var maks = Math.max.apply(null, p.dist) || 1;
            return '<tr><td><b>' + esc(p.kode) + '</b></td><td>' + esc(p.teks) + '</td><td class="num" style="text-align:right;color:var(--olive);font-weight:700">' + desimal(p.rata) + '</td><td class="num" style="text-align:right">' + desimal(p.median) + '</td>' +
              '<td><div style="display:flex;gap:3px;align-items:flex-end;height:26px" aria-label="Sebaran skor ' + p.dist.join(', ') + '">' + p.dist.map(function (n, i) { return '<span data-tip="Skor ' + (i + 1) + ': ' + n + ' responden" style="width:12px;height:' + Math.max(2, n / maks * 26) + 'px;background:' + (i + 1 >= ambang() ? '#BED748' : '#C9CBCE') + ';border-radius:2px"></span>'; }).join('') + '</div></td>' +
              '<td class="num" style="text-align:right">' + p.n + '</td></tr>';
          }).join('') + '</tbody></table></div></section>';
      }
      function tabModul() {
        var urut = RK.moscow.slice().sort(function (a, b) { return b.M - a.M || b.S - a.S; });
        return '<section class="kartu"><div class="kartu-kepala"><div><h2>Sebaran MoSCoW per Modul</h2><p class="ket">Diurutkan dari jumlah Must terbanyak · maks ' + esc(window.App.set().MAKS_MUST || 6) + ' Must per responden</p></div>' + Grafik.legendaMoscow() + '</div>' + Grafik.moscowBaris(urut) + '</section>' +
          '<section class="wadah-tabel"><div style="overflow-x:auto"><table class="tabel"><thead><tr><th>Kode</th><th>Modul</th><th style="text-align:right">Must</th><th style="text-align:right">Should</th><th style="text-align:right">Could</th><th style="text-align:right">Won\'t</th><th style="text-align:right">% Must</th></tr></thead><tbody>' +
          urut.map(function (m) { return '<tr><td><b>' + esc(m.kode) + '</b></td><td>' + esc(m.teks) + '</td><td class="num" style="text-align:right;font-weight:700;color:var(--olive)">' + m.M + '</td><td class="num" style="text-align:right">' + m.S + '</td><td class="num" style="text-align:right">' + m.C + '</td><td class="num" style="text-align:right">' + m.W + '</td><td class="num" style="text-align:right">' + (RK.n ? Math.round(m.M / RK.n * 100) : 0) + '%</td></tr>'; }).join('') +
          '</tbody></table></div></section>';
      }
      function pilihBagian(daftar, id) {
        var b = {}; daftar.forEach(function (x) { b[x.bagian] = 1; });
        return '<select class="inp" id="' + id + '" style="max-width:220px" aria-label="Filter bagian"><option value="">Semua Bagian</option>' + Object.keys(b).map(function (x) { return '<option value="' + esc(x) + '">Bagian ' + esc(x) + '</option>'; }).join('') + '</select>';
      }
      function tabButir() {
        var daftar = RK.butir.filter(function (b) { return b.n > 0; });
        return '<div style="display:flex;gap:12px;flex-wrap:wrap"><label class="cari" style="flex:1;min-width:220px"><span class="sr">Cari butir</span>' + ik('cari') + '<input class="inp" id="rk-cari" placeholder="Cari kode atau teks pertanyaan…"></label>' + pilihBagian(daftar, 'rk-bagian') + '</div>' +
          (daftar.length ? daftar.map(function (b) {
            var maks = b.frek.reduce(function (m, x) { return Math.max(m, x.jml); }, 0) || 1;
            return '<section class="kartu butir-kartu" data-cari="' + esc((b.kode + ' ' + b.teks).toLowerCase()) + '" data-bagian="' + esc(b.bagian) + '"><h3><span class="soal-kode" style="margin-right:8px">' + esc(b.kode) + '</span>' + esc(b.teks) + '</h3><p class="ket">n = ' + b.n + ' responden menjawab</p>' +
              b.frek.slice().sort(function (a, c) { return c.jml - a.jml; }).map(function (x) {
                return '<div class="frek"><span>' + esc(x.opsi) + '</span><div class="jalur"><div style="width:' + (x.jml / maks * 100) + '%"></div></div><span class="n">' + x.jml + ' (' + Math.round(x.jml / b.n * 100) + '%)</span></div>';
              }).join('') + (b.lainnya.length ? '<p class="ket" style="margin-top:12px"><b>Lainnya:</b> ' + b.lainnya.map(esc).join(' · ') + '</p>' : '') + '</section>';
          }).join('') : '<section class="kartu">' + UI.kosong('Belum ada jawaban pilihan', '', '', 'daftar') + '</section>');
      }
      function tabContoh() {
        var semua = RK.contoh.map(function (c) { return { kode: c.kode, bagian: c.bagian, teks: c.teks, isi: c.isi, peran: c.peran, id: c.id }; });
        RK.naratif.forEach(function (n) { n.jawaban.forEach(function (j) { semua.push({ kode: n.kode, bagian: n.bagian, teks: n.teks, isi: j.isi, peran: j.peran, id: j.id }); }); });
        var grup = {}, urut = [];
        semua.forEach(function (c) { if (!grup[c.kode]) { grup[c.kode] = []; urut.push(c.kode); } grup[c.kode].push(c); });
        return '<div style="display:flex;gap:12px;flex-wrap:wrap"><label class="cari" style="flex:1;min-width:220px"><span class="sr">Cari</span>' + ik('cari') + '<input class="inp" id="rk-cari" placeholder="Cari kata kunci dalam contoh nyata…"></label>' + pilihBagian(semua, 'rk-bagian') + '</div>' +
          (urut.length ? urut.map(function (k) {
            var d = grup[k];
            return '<section class="kartu" data-cari="' + esc((k + ' ' + d[0].teks + ' ' + d.map(function (x) { return x.isi; }).join(' ')).toLowerCase()) + '" data-bagian="' + esc(d[0].bagian) + '"><h3 style="margin:0 0 12px;font-size:15.5px"><span class="soal-kode" style="margin-right:8px">' + esc(k) + '</span>' + esc(d[0].teks) + ' <small style="color:var(--teks-2);font-weight:400">(' + d.length + ')</small></h3>' +
              d.map(function (c) { return '<div class="kutipan"><i>"' + esc(c.isi) + '"</i><small>' + esc(c.peran) + ' · ' + esc(c.id) + '</small></div>'; }).join('') + '</section>';
          }).join('') : '<section class="kartu">' + UI.kosong('Belum ada contoh nyata', 'Contoh nyata diisi pada kolom catatan di setiap pertanyaan.', '', 'dokumen') + '</section>');
      }
      function pasangCari() {
        var cari = U.$('#rk-cari', w), bag = U.$('#rk-bagian', w);
        var saring = function () {
          var q = cari.value.trim().toLowerCase(), b = bag.value;
          U.$$('[data-cari]', w).forEach(function (el) { el.hidden = (q && el.getAttribute('data-cari').indexOf(q) < 0) || (b && el.getAttribute('data-bagian') !== b); });
        };
        cari.addEventListener('input', U.debounce(saring, 150)); bag.addEventListener('change', saring);
      }

      ['peran', 'plant', 'status', 'rentang'].forEach(function (k) { U.$('#rf-' + k, w).addEventListener('change', function (e) { f[k] = e.target.value; muat(); }); });
      w.addEventListener('click', function (e) {
        var t = e.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-tab')) {
          tab = t.getAttribute('data-tab'); try { sessionStorage.setItem(K_TAB, tab); } catch (er) { }
          U.$$('.tab button', w).forEach(function (b) { var on = b.getAttribute('data-tab') === tab; b.classList.toggle('aktif', on); b.setAttribute('aria-selected', on); });
          if (RK) gambar();
          if (!t.closest('.tab')) window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        var aksi = t.getAttribute('data-aksi');
        if (aksi === 'reset') { f = { status: 'Final', peran: '', plant: '', rentang: '' }; ['peran', 'plant', 'status', 'rentang'].forEach(function (k) { U.$('#rf-' + k, w).value = f[k]; }); muat(); }
        else if (aksi === 'pdf') {
          if (!RK) return;
          var html = window.SIGAP_PDF.rekap({ rekap: RK, set: window.App.set(), logo: window.App.logo(), filterLabel: labelFilter(f), mode: 'browser' });
          cetakHtml(html);
        } else if (aksi === 'excel') {
          var asli = t.innerHTML; t.disabled = true; t.innerHTML = ik('ulang', 'putar') + 'Menyiapkan Excel…';
          API.kirim('rekap.excel', keFilterServer(f), { timeout: 180000 }).then(function (j) {
            U.unduhBase64(j.data.nama, j.data.base64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            UI.toast('ok', 'Excel ' + j.data.nama + ' diunduh' + (j.data.url ? ' dan salinannya tersimpan di folder Rekap Drive.' : '.'));
          }, UI.galat).finally(function () { t.disabled = false; t.innerHTML = asli; });
        }
      });
      muat();
    });
  });

  // Cetak dokumen HTML lewat iframe tersembunyi (Simpan sebagai PDF di dialog cetak)
  function cetakHtml(html) {
    var fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(fr);
    fr.onload = function () {
      setTimeout(function () {
        try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { UI.toast('galat', 'Dialog cetak diblokir peramban.'); }
        setTimeout(function () { fr.remove(); }, 60000);
      }, 250);
    };
    fr.srcdoc = html;
  }
  window.cetakHtml = cetakHtml;
})();
