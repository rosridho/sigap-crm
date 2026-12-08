// =====================================================================
// inti.js — Lapisan inti frontend (gas-scale-turbo2 §4)
// U (utilitas) · Sesi · API (POST text/plain, batcher) · Data (SWR + dedupe + epoch)
// UI (toast, dialog, progres) · Router (hash, skeleton > 90 ms)
// =====================================================================
(function () {
  'use strict';
  var URL_API = (window.CONFIG && window.CONFIG.GAS_API_URL) || '';
  var K_TOKEN = 'sigap_tok', K_ME = 'sigap_me', PREF_SS = 'sg1:';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  // ------------------------------------------------------------------
  // Utilitas
  // ------------------------------------------------------------------
  var U = {
    esc: function (s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
    $: function (s, r) { return (r || document).querySelector(s); },
    $$: function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); },
    keTanggal: function (s) {
      var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
      return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
    },
    tgl: function (s) { var d = U.keTanggal(s); return d ? d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() : (s || '—'); },
    tglPanjang: function (d) { d = d || new Date(); return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); },
    jam: function (s) { var m = String(s || '').match(/(\d{2}:\d{2})/); return m ? m[1] : ''; },
    relatif: function (s) {
      var d = U.keTanggal(s); if (!d) return '';
      var mnt = Math.round((Date.now() - d.getTime()) / 60000);
      if (mnt < 1) return 'baru saja';
      if (mnt < 60) return mnt + ' mnt lalu';
      if (mnt < 24 * 60) return Math.floor(mnt / 60) + ' jam lalu';
      var hr = Math.floor(mnt / 1440);
      if (hr === 1) return 'Kemarin';
      if (hr < 7) return hr + ' hari lalu';
      return U.tgl(s);
    },
    hariIni: function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    inisial: function (n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); },
    sapaan: function () { var h = new Date().getHours(); return h < 4 ? 'Selamat malam' : h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; },
    angka: function (x, d) { return Number(x || 0).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); },
    debounce: function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; },
    statusKelas: function (st) { return st === 'Tervalidasi' ? 'tervalidasi' : st === 'Selesai' ? 'selesai' : 'draft'; },
    lencana: function (st) { var k = U.statusKelas(st); return '<span class="lencana ' + k + '"><span class="titik t-' + (k === 'tervalidasi' ? 'valid' : k) + '"></span>' + U.esc(st || 'Draft') + '</span>'; },
    peranPendek: function (p) { return String(p || '').replace(/^Lainnya: ?/, '').split(' / ')[0]; },
    fileKeBase64: function (file) {
      return new Promise(function (ok, gagal) {
        var r = new FileReader();
        r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
        r.onerror = function () { gagal(new Error('Gagal membaca file.')); };
        r.readAsDataURL(file);
      });
    },
    unduhBase64: function (nama, b64, mime) {
      var bin = atob(b64), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: mime || 'application/octet-stream' }));
      var a = document.createElement('a'); a.href = url; a.download = nama; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    },
    salin: function (teks) {
      if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(teks);
      var t = document.createElement('textarea'); t.value = teks; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } finally { t.remove(); }
      return Promise.resolve();
    },
    galat: function (code, message, fields) { var e = new Error(message); e.code = code; e.fields = fields || null; return e; },
    urlAset: function (p) { try { return new URL(p, location.href).href; } catch (e) { return p; } }
  };

  // ------------------------------------------------------------------
  // Sesi (token HMAC dari server; disimpan di localStorage perangkat Admin)
  // ------------------------------------------------------------------
  var Sesi = {
    token: '', me: null,
    muat: function () {
      try { Sesi.token = localStorage.getItem(K_TOKEN) || ''; Sesi.me = JSON.parse(localStorage.getItem(K_ME) || 'null'); } catch (e) { Sesi.token = ''; Sesi.me = null; }
    },
    set: function (token, me) {
      Sesi.token = token || ''; if (me) Sesi.me = me;
      try { localStorage.setItem(K_TOKEN, Sesi.token); if (me) localStorage.setItem(K_ME, JSON.stringify(me)); } catch (e) { }
    },
    perbarui: function (token) { if (token) { Sesi.token = token; try { localStorage.setItem(K_TOKEN, token); } catch (e) { } } },
    hapus: function () {
      Sesi.token = ''; Sesi.me = null;
      try { localStorage.removeItem(K_TOKEN); localStorage.removeItem(K_ME); } catch (e) { }
      Data.hapusSemua();
    }
  };
  Sesi.muat();

  // ------------------------------------------------------------------
  // Bilah progres atas
  // ------------------------------------------------------------------
  var Muat = {
    n: 0,
    mulai: function () { var el = document.getElementById('muat'); if (!el) return; if (++Muat.n === 1) { el.className = ''; void el.offsetWidth; el.className = 'jalan'; } },
    selesai: function () { var el = document.getElementById('muat'); if (!el) return; if (--Muat.n <= 0) { Muat.n = 0; el.className = 'selesai'; } }
  };

  // ------------------------------------------------------------------
  // API — fetch POST text/plain (tanpa preflight CORS)
  // ------------------------------------------------------------------
  var API = {
    siap: function () { return !!URL_API && !/XXXX/.test(URL_API); },
    url: function () { return URL_API; },
    kirim: function (action, payload, opsi) {
      opsi = opsi || {};
      if (!API.siap()) return Promise.reject(U.galat('CONFIG', 'URL backend belum diisi. Buka js/config.js lalu isi GAS_API_URL dengan URL Web App Apps Script.'));
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, opsi.timeout || 60000);
      if (!opsi.diam) Muat.mulai();
      return fetch(URL_API, {
        method: 'POST', redirect: 'follow', cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: action, token: Sesi.token, payload: payload || {} }),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        if (!r.ok) throw U.galat('NETWORK', 'Server membalas ' + r.status + '. Coba lagi sebentar.');
        return r.json();
      }, function (e) {
        if (e && e.name === 'AbortError') throw U.galat('TIMEOUT', 'Permintaan terlalu lama. Periksa koneksi lalu coba lagi.');
        throw U.galat(navigator.onLine === false ? 'OFFLINE' : 'NETWORK', navigator.onLine === false ? 'Perangkat sedang offline.' : 'Tidak dapat menghubungi server. Periksa koneksi internet.');
      }).then(function (j) {
        if (j && j.tokenBaru) Sesi.perbarui(j.tokenBaru);
        if (!j || !j.ok) {
          var er = (j && j.error) || {};
          if (er.code === 'AUTH_REQUIRED' && action.indexOf('auth.') !== 0 && window.App) window.App.sesiHabis();
          throw U.galat(er.code || 'SERVER', er.message || 'Terjadi kesalahan di server.', er.fields);
        }
        return j;
      }).finally(function () { clearTimeout(batas); if (!opsi.diam) Muat.selesai(); });
    },
    // ping hangat (GET sederhana; tidak memicu preflight)
    hangatkan: function (lingkup) { if (API.siap()) fetch(URL_API + '?w=' + encodeURIComponent(lingkup || 'app'), { cache: 'no-store' }).catch(function () { }); }
  };

  // Batcher: aksi BACA dalam jendela 12 ms digabung jadi 1 eksekusi 'batch' (maks 10)
  var Batch = {
    antre: [], timer: null,
    tambah: function (action, payload) {
      return new Promise(function (ok, gagal) {
        Batch.antre.push({ action: action, payload: payload || {}, ok: ok, gagal: gagal });
        if (Batch.antre.length >= 10) Batch.kirim(); else if (!Batch.timer) Batch.timer = setTimeout(Batch.kirim, 12);
      });
    },
    kirim: function () {
      clearTimeout(Batch.timer); Batch.timer = null;
      var daftar = Batch.antre.splice(0, 10);
      if (!daftar.length) return;
      if (Batch.antre.length) Batch.timer = setTimeout(Batch.kirim, 0);
      if (daftar.length === 1) {
        var x = daftar[0];
        API.kirim(x.action, x.payload).then(function (j) { x.ok(j.data); }, x.gagal);
        return;
      }
      API.kirim('batch', { calls: daftar.map(function (d) { return { action: d.action, payload: d.payload }; }) }).then(function (j) {
        (j.data || []).forEach(function (r, i) {
          var d = daftar[i]; if (!d) return;
          if (r && r.tokenBaru) Sesi.perbarui(r.tokenBaru);
          if (r && r.ok) d.ok(r.data);
          else {
            var er = (r && r.error) || {};
            if (er.code === 'AUTH_REQUIRED' && window.App) window.App.sesiHabis();
            d.gagal(U.galat(er.code || 'SERVER', er.message || 'Gagal memuat data.', er.fields));
          }
        });
      }, function (e) { daftar.forEach(function (d) { d.gagal(e); }); });
    }
  };

  // ------------------------------------------------------------------
  // Data — SWR 30 dtk + dedupe + epoch (respons basi setelah tulis dibuang)
  // ------------------------------------------------------------------
  var Data = {
    mem: {}, jalan: {}, epoch: 0,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (k) {
      if (Data.mem[k]) return Data.mem[k];
      try { var s = sessionStorage.getItem(PREF_SS + k); if (s) return (Data.mem[k] = JSON.parse(s)); } catch (e) { }
      return null;
    },
    simpan: function (k, d) {
      var rec = { t: Date.now(), d: d };
      Data.mem[k] = rec;
      try { sessionStorage.setItem(PREF_SS + k, JSON.stringify(rec)); } catch (e) { /* penuh: cukup di memori */ }
    },
    sisip: function (a, p, d) { Data.simpan(Data.kunci(a, p), d); },
    lihat: function (a, p) { var c = Data.ambil(Data.kunci(a, p)); return c ? c.d : null; },
    // baca(action, payload, {ttl, segar, onBaru}) → Promise<data>
    baca: function (a, p, o) {
      o = o || {};
      var k = Data.kunci(a, p), c = Data.ambil(k), ttl = o.ttl === undefined ? 30000 : o.ttl;
      if (c && !o.segar) {
        if (Date.now() - c.t > ttl) {
          Data.ulang(a, p, k).then(function (d) { if (o.onBaru && JSON.stringify(d) !== JSON.stringify(c.d)) o.onBaru(d); }, function () { });
        }
        return Promise.resolve(c.d);
      }
      return Data.ulang(a, p, k, o.segar);
    },
    ulang: function (a, p, k, segar) {
      if (Data.jalan[k]) return Data.jalan[k];
      var ep = Data.epoch, pay = segar ? Object.assign({}, p || {}, { _fresh: 1 }) : (p || {});
      var pr = Batch.tambah(a, pay).then(function (d) { if (ep === Data.epoch) Data.simpan(k, d); return d; });
      Data.jalan[k] = pr;
      pr.then(function () { delete Data.jalan[k]; }, function () { delete Data.jalan[k]; });
      return pr;
    },
    prefetch: function (a, p) { var k = Data.kunci(a, p), c = Data.ambil(k); if (!c || Date.now() - c.t > 30000) Data.ulang(a, p, k).catch(function () { }); },
    // tulis(action, payload, sesudah[[aksi, payload], ...]) → Promise<{data, sesudah}>
    tulis: function (a, p, sesudah, opsi) {
      Data.epoch++;
      var pay = Object.assign({}, p || {});
      if (sesudah && sesudah.length) pay._sesudah = sesudah;
      return API.kirim(a, pay, opsi).then(function (j) {
        Data.hapusSemua(a.indexOf('bank.') !== 0);
        (sesudah || []).forEach(function (s, i) { var r = j.sesudah && j.sesudah[i]; if (r && r.ok) Data.sisip(s[0], s[1] || {}, r.data); });
        return { data: j.data, sesudah: (j.sesudah || []).map(function (r) { return r && r.ok ? r.data : null; }) };
      });
    },
    // Kosongkan cache; bank.list dipertahankan bila tulisan bukan perubahan bank
    hapusSemua: function (simpanBank) {
      var kb = Data.kunci('bank.list', {}), bank = simpanBank ? Data.ambil(kb) : null;
      Data.mem = {};
      try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf(PREF_SS) === 0) sessionStorage.removeItem(k); }); } catch (e) { }
      if (bank) Data.simpan(kb, bank.d);
    }
  };

  // ------------------------------------------------------------------
  // UI — toast, dialog, skeleton, keadaan kosong & galat
  // ------------------------------------------------------------------
  var IKON_TOAST = { ok: 'cekBulat', galat: 'peringatan', warn: 'peringatan', info: 'info' };
  var UI = {
    toast: function (jenis, pesan, ms) {
      var w = document.getElementById('toast'); if (!w) return;
      var el = document.createElement('div');
      el.className = 'toast ' + (jenis || 'info');
      el.innerHTML = window.ikon(IKON_TOAST[jenis] || 'info') + '<div style="flex:1">' + U.esc(pesan) + '</div><button class="tb-ikon" style="width:26px;min-height:26px" aria-label="Tutup">' + window.ikon('x', 'kecil') + '</button>';
      el.querySelector('button').onclick = function () { el.remove(); };
      w.appendChild(el);
      setTimeout(function () { el.remove(); }, ms || (jenis === 'galat' ? 7000 : 4000));
    },
    galat: function (e) { UI.toast(e && e.code === 'OFFLINE' ? 'warn' : 'galat', (e && e.message) || String(e)); },
    dialog: function (html, siapkan) {
      return new Promise(function (selesai) {
        var lat = document.createElement('div');
        lat.className = 'latar-dialog';
        lat.innerHTML = '<div class="dialog" role="dialog" aria-modal="true">' + html + '</div>';
        document.body.appendChild(lat);
        var tutup = function (hasil) { document.removeEventListener('keydown', esc); lat.remove(); selesai(hasil); };
        var esc = function (ev) { if (ev.key === 'Escape') tutup(null); };
        document.addEventListener('keydown', esc);
        lat.addEventListener('click', function (ev) { if (ev.target === lat) tutup(null); var b = ev.target.closest('[data-tutup]'); if (b) tutup(b.getAttribute('data-tutup') === 'ya' ? true : null); });
        if (siapkan) siapkan(lat.firstChild, tutup);
        var f = lat.querySelector('input,textarea,select,button.tb-utama,button.tb-bahaya'); if (f) setTimeout(function () { f.focus(); }, 30);
      });
    },
    konfirmasi: function (o) {
      return UI.dialog('<h3>' + U.esc(o.judul) + '</h3><p>' + U.esc(o.pesan || '') + '</p><div class="tombol"><button class="tb tb-kedua" data-tutup="tidak">' + U.esc(o.batal || 'Batal') + '</button><button class="tb ' + (o.bahaya ? 'tb-bahaya' : 'tb-utama') + '" data-tutup="ya">' + U.esc(o.ya || 'Ya, lanjutkan') + '</button></div>').then(function (r) { return r === true; });
    },
    kerangka: function (jenis) {
      var k = function (w, h, extra) { return '<div class="kerangka" style="width:' + w + ';height:' + h + 'px;' + (extra || '') + '"></div>'; };
      var kepala = '<div class="kepala"><div>' + k('320px', 30) + k('240px', 16, 'margin-top:10px') + '</div>' + k('170px', 44) + '</div>';
      if (jenis === 'dashboard') return kepala + '<div class="grid g4">' + [1, 2, 3, 4].map(function () { return '<div class="kartu">' + k('60%', 16) + k('40%', 34, 'margin:14px 0 8px') + k('80%', 14) + '</div>'; }).join('') + '</div><div class="grid g2" style="margin-top:20px">' + [1, 2].map(function () { return '<div class="kartu">' + k('50%', 20) + [1, 2, 3, 4, 5].map(function () { return k('100%', 14, 'margin-top:26px'); }).join('') + '</div>'; }).join('') + '</div>';
      if (jenis === 'tabel') return kepala + '<div class="kartu" style="margin-bottom:20px">' + k('100%', 44) + '</div><div class="wadah-tabel">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div style="display:flex;gap:16px;padding:18px 16px;border-bottom:1px solid var(--garis)">' + k('90px', 16) + k('30%', 16) + k('20%', 16) + k('12%', 16) + '</div>'; }).join('') + '</div>';
      if (jenis === 'wizard') return '<div class="wiz-isi" style="margin-top:8px">' + k('60%', 26) + k('100%', 40, 'margin-top:4px') + [1, 2, 3].map(function () { return '<div class="kartu">' + k('50%', 20) + '<div style="display:flex;gap:10px;margin-top:20px">' + k('110px', 48, 'border-radius:999px') + k('130px', 48, 'border-radius:999px') + k('100px', 48, 'border-radius:999px') + '</div></div>'; }).join('') + '</div>';
      return kepala + '<div class="grid g2">' + [1, 2].map(function () { return '<div class="kartu">' + k('50%', 20) + [1, 2, 3, 4].map(function () { return k('100%', 14, 'margin-top:24px'); }).join('') + '</div>'; }).join('') + '</div>';
    },
    kosong: function (judul, pesan, aksiHtml, ikonNama) {
      return '<div class="kosong-state"><div class="ilus">' + window.ikon(ikonNama || 'form', 'besar') + '</div><h3>' + U.esc(judul) + '</h3><p>' + U.esc(pesan || '') + '</p>' + (aksiHtml || '') + '</div>';
    },
    halGalat: function (e, ulang) {
      return '<div class="kartu" style="max-width:560px;margin:40px auto">' + UI.kosong('Data belum bisa dimuat', (e && e.message) || 'Terjadi kesalahan.', '<button class="tb tb-utama" data-ulang>' + window.ikon('ulang') + 'Coba lagi</button>', 'awanPutus') + '</div>';
    }
  };

  // ------------------------------------------------------------------
  // Router hash — skeleton hanya jika render > 90 ms
  // ------------------------------------------------------------------
  var Router = {
    rute: [], seq: 0, diamSekali: '', saatKeluar: null, aktifNama: '',
    tambah: function (pola, nama, jenisKerangka, fn) { Router.rute.push({ pola: pola, nama: nama, kerangka: jenisKerangka, fn: fn }); },
    ke: function (hash) { if (location.hash === hash) Router.jalan(); else location.hash = hash; },
    gantiDiam: function (hash) { Router.diamSekali = hash; history.replaceState(null, '', hash); },
    jalan: function () {
      var hash = location.hash || '#/dashboard';
      if (Router.diamSekali && Router.diamSekali === hash) { Router.diamSekali = ''; return; }
      var bagian = hash.replace(/^#/, '').split('?'), jalur = bagian[0], query = {};
      (bagian[1] || '').split('&').forEach(function (x) { if (!x) return; var kv = x.split('='); query[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
      var r = null, m = null;
      for (var i = 0; i < Router.rute.length; i++) { m = jalur.match(Router.rute[i].pola); if (m) { r = Router.rute[i]; break; } }
      if (!r) { location.replace('#/dashboard'); return; }
      if (Router.saatKeluar) { try { Router.saatKeluar(); } catch (e) { } Router.saatKeluar = null; }
      var token = ++Router.seq, isi = document.getElementById('isi');
      Router.aktifNama = r.nama;
      if (window.App) window.App.tandaiNav(r.nama);
      var lama = isi.firstElementChild; if (lama) lama.classList.add('redup');
      var tSk = setTimeout(function () { if (token === Router.seq) { isi.innerHTML = '<div class="isi-hal">' + UI.kerangka(r.kerangka) + '</div>'; } }, 90);
      var ctx = {
        params: m.slice(1), query: query, wadah: null, kali: 0,
        aktif: function () { return token === Router.seq; },
        // Setiap pasang membuat wadah baru agar pendengar event tidak menumpuk saat render ulang (SWR)
        pasang: function (html) {
          if (token !== Router.seq) return false;
          clearTimeout(tSk);
          var w = document.createElement('div');
          w.className = ctx.kali++ ? 'isi-hal-ulang' : 'isi-hal';
          w.innerHTML = html;
          isi.innerHTML = ''; isi.appendChild(w);
          ctx.wadah = w;
          return true;
        }
      };
      window.scrollTo(0, 0);
      Promise.resolve().then(function () { return r.fn(ctx); }).catch(function (e) {
        clearTimeout(tSk);
        if (token !== Router.seq) return;
        if (e && e.code === 'AUTH_REQUIRED') return;
        console.error(e);
        ctx.pasang(UI.halGalat(e));
        var b = ctx.wadah.querySelector('[data-ulang]'); if (b) b.onclick = function () { Data.hapusSemua(); Router.jalan(); };
      });
    }
  };

  window.U = U; window.Sesi = Sesi; window.API = API; window.Data = Data; window.UI = UI; window.Router = Router; window.Muat = Muat;
})();
