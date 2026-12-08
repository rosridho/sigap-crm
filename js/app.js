// =====================================================================
// app.js — Boot aplikasi: layar masuk (Google + akses darurat), kerangka, navigasi
// =====================================================================
(function () {
  'use strict';
  var U = window.U, API = window.API, Data = window.Data, UI = window.UI, Router = window.Router, Sesi = window.Sesi;

  var NAV = [
    { nama: 'dashboard', href: '#/dashboard', label: 'Dashboard Progres', pendek: 'Dashboard', ikon: 'dashboard', baca: [['dash.data', {}]] },
    { nama: 'responden', href: '#/responden', label: 'Daftar Responden', pendek: 'Responden', ikon: 'users', baca: [['resp.list', {}]] },
    { nama: 'wawancara', href: '#/wawancara/baru', label: 'Form Wawancara', pendek: 'Wawancara', ikon: 'form', baca: [['bank.list', {}]] },
    { nama: 'rekap', href: '#/rekap', label: 'Rekap Kebutuhan', pendek: 'Rekap', ikon: 'chart', baca: [] },
    { nama: 'pengaturan', href: '#/pengaturan', label: 'Pengaturan', pendek: 'Atur', ikon: 'settings', baca: [['set.get', {}], ['bank.list', {}]] }
  ];
  var BOOT = null;
  var LAYAR_SEBELUM = { pratinjau: 'responden' };

  var App = {
    boot: function () { return BOOT; },
    set: function () { return (BOOT && BOOT.set) || {}; },
    logo: function () { return (BOOT && BOOT.logo) || U.urlAset('assets/logo-sbi.png'); },

    mulai: function () {
      API.hangatkan('buka');
      if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
      document.addEventListener('click', function (e) { if (e.target.closest('[data-keluar]')) App.keluar(); });
      window.addEventListener('hashchange', Router.jalan);
      if (Sesi.token) App.masukKeAplikasi(); else App.tampilkanMasuk();
    },

    // ---------------- Layar masuk ----------------
    tampilkanMasuk: function (pesanGalat) {
      document.getElementById('aplikasi').hidden = true;
      var layar = document.getElementById('layar-masuk'); layar.hidden = false;
      var galatEl = document.getElementById('masuk-galat');
      var tampilGalat = function (judul, pesan) { galatEl.innerHTML = judul ? '<div class="galat-kartu"><div class="ikon-wadah">' + window.ikon('perisaiX') + '</div><div><b>' + U.esc(judul) + '</b><span>' + U.esc(pesan) + '</span></div></div>' : ''; };
      tampilGalat(pesanGalat ? 'Sesi berakhir' : '', pesanGalat || '');
      var form = document.getElementById('form-darurat'), tbD = document.getElementById('tb-darurat');
      tbD.onclick = function () { form.hidden = !form.hidden; if (!form.hidden) document.getElementById('d-user').focus(); };
      var setelahMasuk = function (j) {
        Sesi.set(j.data.token, j.data.me);
        if (j.sesudah && j.sesudah[0] && j.sesudah[0].ok) Data.sisip('auth.boot', {}, j.sesudah[0].data);
        if (j.sesudah && j.sesudah[1] && j.sesudah[1].ok) Data.sisip('dash.data', {}, j.sesudah[1].data);
        App.masukKeAplikasi();
      };
      form.onsubmit = function (e) {
        e.preventDefault();
        var tb = document.getElementById('d-kirim'); tb.disabled = true; tb.innerHTML = window.ikon('ulang', 'putar') + 'Memeriksa…';
        tampilGalat('', '');
        API.kirim('auth.darurat', { username: form.username.value, password: form.password.value, _sesudah: [['auth.boot', {}], ['dash.data', {}]] })
          .then(setelahMasuk, function (er) { tampilGalat(er.code === 'LOCKED' ? 'Akses darurat terkunci' : 'Gagal masuk', er.message); form.password.value = ''; })
          .finally(function () { tb.disabled = false; tb.textContent = 'Masuk'; });
      };
      if (!API.siap()) { tampilGalat('Backend belum terhubung', 'Isi GAS_API_URL di js/config.js dengan URL Web App Apps Script, lalu muat ulang halaman.'); return; }
      API.kirim('auth.config', {}, { diam: true }).then(function (j) {
        var c = j.data || {};
        if (c.namaAplikasi) document.getElementById('masuk-judul').textContent = c.namaAplikasi;
        if (c.namaPerusahaan) document.getElementById('masuk-sub').textContent = 'Sistem Pengumpulan Kebutuhan Pengguna · ' + c.namaPerusahaan;
        if (!c.siap) { tampilGalat('Backend belum di-setup', 'Jalankan fungsi setupAppEnvironment di editor Apps Script terlebih dahulu.'); return; }
        if (!c.googleClientId) {
          document.getElementById('gsi').innerHTML = '<div class="info-kotak kuning" style="text-align:left">' + window.ikon('info') + '<span>Login Google belum diaktifkan. Masuk dengan akses darurat, lalu isi Google Client ID di Pengaturan › Admin &amp; Akses.</span></div>';
          form.hidden = false;
          return;
        }
        App.pasangGoogle(c.googleClientId, function (cred) {
          tampilGalat('', '');
          API.kirim('auth.google', { credential: cred, _sesudah: [['auth.boot', {}], ['dash.data', {}]] })
            .then(setelahMasuk, function (er) { tampilGalat(er.code === 'FORBIDDEN' ? 'Akses ditolak' : 'Gagal masuk', er.message); });
        });
      }, function (er) { tampilGalat('Server tidak terjangkau', er.message); });
    },
    pasangGoogle: function (clientId, cb) {
      var render = function () {
        try {
          window.google.accounts.id.initialize({ client_id: clientId, callback: function (r) { cb(r.credential); }, auto_select: false, cancel_on_tap_outside: true });
          var w = Math.min(340, document.querySelector('.masuk-kartu').clientWidth - 72);
          window.google.accounts.id.renderButton(document.getElementById('gsi'), { theme: 'outline', size: 'large', shape: 'rectangular', text: 'signin_with', width: w, locale: 'id' });
        } catch (e) { document.getElementById('gsi').innerHTML = '<span class="catat">Tombol Google gagal dimuat. Gunakan akses darurat.</span>'; }
      };
      if (window.google && window.google.accounts) return render();
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true; s.onload = render;
      s.onerror = function () { document.getElementById('gsi').innerHTML = '<span class="catat">Layanan Google tidak terjangkau. Gunakan akses darurat.</span>'; };
      document.head.appendChild(s);
    },

    // ---------------- Kerangka aplikasi ----------------
    masukKeAplikasi: function () {
      document.getElementById('layar-masuk').hidden = true;
      document.getElementById('aplikasi').hidden = false;
      App.gambarNav(0);
      var me = Sesi.me || {};
      App.isiPengguna(me);
      Data.baca('auth.boot', {}, { onBaru: function (b) { BOOT = b; App.terapkanBoot(); } }).then(function (b) {
        BOOT = b; App.terapkanBoot();
        if (!location.hash || location.hash === '#/' ) location.replace('#/dashboard');
        Router.jalan();
      }, function (e) {
        if (e.code === 'AUTH_REQUIRED') return;
        document.getElementById('isi').innerHTML = UI.halGalat(e);
        var b = document.querySelector('[data-ulang]'); if (b) b.onclick = function () { App.masukKeAplikasi(); };
      });
    },
    terapkanBoot: function () {
      if (!BOOT) return;
      App.isiPengguna(BOOT.me || Sesi.me || {});
      App.gambarNav((BOOT.badge && BOOT.badge.draft) || 0);
      App.tandaiNav(Router.aktifNama);
      var nama = (BOOT.set && BOOT.set.NAMA_APLIKASI) || 'SIGAP Kebutuhan CRM';
      document.title = nama;
      document.getElementById('nama-app').textContent = nama.replace(/\s+CRM$/i, '');
    },
    isiPengguna: function (me) {
      document.getElementById('nama-saya').textContent = me.nama || me.email || 'Admin';
      document.getElementById('email-saya').textContent = me.darurat ? 'Mode akses darurat' : (me.email || '');
      document.getElementById('av-saya').textContent = U.inisial(me.nama || me.email);
    },
    gambarNav: function (draft) {
      document.getElementById('nav').innerHTML = NAV.map(function (n) {
        return '<a href="' + n.href + '" data-nav="' + n.nama + '">' + window.ikon(n.ikon) + '<span>' + n.label + '</span>' + (n.nama === 'responden' && draft ? '<span class="hitung" title="Wawancara draft">' + draft + '</span>' : '') + '</a>';
      }).join('');
      document.getElementById('navbawah').innerHTML = NAV.map(function (n) { return '<a href="' + n.href + '" data-nav="' + n.nama + '">' + window.ikon(n.ikon) + '<span>' + n.pendek + '</span></a>'; }).join('');
      // prefetch saat kursor mendekat (turbo2: data siap sebelum diklik)
      U.$$('[data-nav]').forEach(function (a) {
        a.addEventListener('mouseenter', function () { var n = NAV.filter(function (x) { return x.nama === a.getAttribute('data-nav'); })[0]; if (n) n.baca.forEach(function (b) { Data.prefetch(b[0], b[1]); }); }, { passive: true });
      });
    },
    tandaiNav: function (nama) {
      nama = LAYAR_SEBELUM[nama] || nama;
      U.$$('[data-nav]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-nav') === nama); if (a.getAttribute('data-nav') === nama) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      var n = NAV.filter(function (x) { return x.nama === nama; })[0];
      document.getElementById('judul-topbar').textContent = n ? n.label : 'SIGAP Kebutuhan';
    },
    perbaruiBadge: function () {
      Data.baca('auth.boot', {}, { segar: true }).then(function (b) { BOOT = b; App.terapkanBoot(); }, function () { });
    },
    keluar: function () {
      UI.konfirmasi({ judul: 'Keluar dari aplikasi?', pesan: 'Isian wawancara yang belum tersinkron tetap tersimpan di perangkat ini.', ya: 'Keluar' }).then(function (ya) {
        if (!ya) return;
        Sesi.hapus(); BOOT = null;
        try { if (window.google && window.google.accounts) window.google.accounts.id.disableAutoSelect(); } catch (e) { }
        location.hash = '';
        App.tampilkanMasuk();
      });
    },
    sesiHabis: function () {
      if (!Sesi.token) return;
      Sesi.hapus(); BOOT = null;
      App.tampilkanMasuk('Silakan masuk kembali untuk melanjutkan. Isian yang belum tersinkron aman di perangkat ini.');
    }
  };

  window.App = App;
  document.addEventListener('DOMContentLoaded', App.mulai);
})();
