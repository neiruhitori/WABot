# WA Bot Belajar

Bot WhatsApp berbasis Node.js untuk pembelian produk, konfirmasi pembayaran, dan pencarian profil pengguna Roblox.

## Teknologi

- Node.js 18 atau lebih baru
- `whatsapp-web.js` untuk WhatsApp Web
- Puppeteer dan Chromium untuk pencarian profil Roblox
- `qrcode` dan `qrcode-terminal` untuk QR login WhatsApp

## Instalasi dari GitHub

### Prasyarat

Pastikan perangkat sudah memiliki:

- Git
- Node.js 18 atau lebih baru
- WhatsApp yang akan dijadikan akun bot
- Akun Roblox
- Koneksi internet

### Clone dan instal dependency

```powershell
git clone <URL_REPOSITORY_GITHUB>
cd <NAMA_FOLDER_REPOSITORY>
npm install
```

Contoh:

```powershell
git clone https://github.com/username/wabot.git
cd wabot
npm install
```

`npm install` memasang dependency Node.js dari `package.json` ke folder `node_modules/`.

Puppeteer juga memasang Chromium yang dipakai untuk pencarian profil Roblox. Dependency dan Chromium tidak perlu ditambahkan secara manual ke kode proyek.

## File dan folder lokal

Folder atau file berikut tidak diisi ulang dari Git atau sengaja tidak disimpan ke Git:

| Berkas/folder | Keterangan |
|---|---|
| `node_modules/` | Dependency hasil `npm install` |
| `.wwebjs_auth/` | Sesi login WhatsApp |
| `.wwebjs_cache/` | Cache WhatsApp Web |
| `.roblox_chromium/` | Profil Chromium dan sesi akun Roblox |
| `whatsapp-qr.png` | Gambar QR login WhatsApp |
| `data/catalog.json` | Data menu, layanan, dan produk |
| `qris.jpeg` | Gambar QRIS pembayaran |

Sesi WhatsApp dan Roblox harus dibuat ulang pada komputer tempat bot dijalankan.

## Konfigurasi

1. Masuk ke folder proyek:

   ```powershell
   cd <NAMA_FOLDER_REPOSITORY>
   ```

2. Tambahkan nomor admin ke `src/admins.js`:

   ```js
   module.exports = {
     phones: [
       "6289602603124",
       "628123456789",
     ],
     lidAliases: [],
   };
   ```

   Gunakan format nomor Indonesia dengan awalan `62`, tanpa `+`, spasi, atau tanda hubung.

3. Letakkan QRIS sebagai `qris.jpeg` pada folder utama proyek, sejajar dengan `package.json`.

## Menjalankan bot

```powershell
npm start
```

Saat pertama kali dijalankan:

1. Terminal menampilkan status koneksi bot.
2. Bot membuat `whatsapp-qr.png`.
3. Buka gambar QR tersebut.
4. Pada WhatsApp, buka **Perangkat tertaut > Tautkan perangkat**.
5. Pindai QR sampai bot aktif.

Sesi WhatsApp tersimpan di `.wwebjs_auth/`, jadi pemindaian QR biasanya hanya diperlukan sekali.

## Membuka Chromium dan switch akun Roblox

Chromium Roblox tidak perlu dibuka melalui perintah di WhatsApp. Saat ini Chromium dibuka otomatis hanya pada tahap setelah pelanggan memasukkan display name.

Untuk membuka Chromium secara manual guna login atau switch akun:

1. Hentikan bot dengan `Ctrl+C`.
2. Jalankan perintah berikut pada terminal proyek:

   ```powershell
   npm run roblox-login
   ```

3. Chromium terbuka pada halaman login Roblox.
4. Login dengan akun yang diinginkan, atau logout dari akun lama lalu login ke akun baru.
5. Tutup jendela Chromium setelah selesai.
6. Jalankan bot kembali:

   ```powershell
   npm start
   ```

Perintah manual ini menggunakan profil yang sama dengan pencarian otomatis melalui folder `.roblox_chromium/`. Akun Roblox yang sudah login akan tersimpan sehingga tidak perlu login berulang.

Jangan menjalankan `npm run roblox-login` saat bot sedang aktif karena Chromium memakai profil yang sama. Jangan menghapus `.roblox_chromium/` kecuali ingin menghapus seluruh sesi login Roblox yang tersimpan.

## Alur profil Roblox

Setelah pelanggan memasukkan:

```text
Username
Display name
```

bot akan:

1. Membuka atau menggunakan Chromium profil `.roblox_chromium/`.
2. Membuka halaman login Roblox jika akun belum login.
3. Mencari username yang dimasukkan.
4. Mencocokkan username secara persis, termasuk huruf dan angka.
5. Membuka halaman profil yang cocok.
6. Memverifikasi nama akun pada profil.
7. Menambahkan link profil pada konfirmasi pesanan.

Jika username tidak ditemukan atau nama profil tidak cocok, konfirmasi tetap dikirim dengan keterangan:

```text
Profil : Tidak ditemukan (...)
```

Username mirip tidak dianggap sebagai pencocokan yang benar. Contohnya, input `Danielle_0021` tidak akan mengambil profil `Danielle_002143`.

## Alur konfirmasi pesanan

Setelah display name:

1. Bot mengirim konfirmasi pesanan beserta profil dan harga.
2. Bot mengirim gambar `qris.jpeg` secara otomatis.
3. Pelanggan dapat membalas `2` untuk membatalkan pesanan.
4. Pelanggan dapat mengunggah bukti pembayaran berupa gambar.
5. Gambar yang diunggah pembeli mengubah status menjadi pembayaran diterima.
6. Pesanan dibatalkan otomatis jika tidak ada konfirmasi dalam 5 menit.

Gambar QRIS milik bot tidak dihitung sebagai bukti pembayaran. Teks biasa tidak menghasilkan respons berulang dan tidak mengonfirmasi pembayaran.

Setelah dibatalkan atau pembayaran diterima, pelanggan dapat memulai pesanan baru dengan `/menu`.

## Perintah pelanggan

- `/menu` atau `menu` - membuka menu pembelian
- `/batal` - membatalkan proses pengisian pesanan
- `2` - membatalkan pesanan saat sedang menunggu pembayaran
- `/pesan-baru` - memulai kembali pemesanan

## Perintah admin

Nomor admin diatur di `src/admins.js`.

- `/admin`
- `/menu-list`
- `/menu-tambah|Nama`
- `/menu-ubah|ID|Nama`
- `/menu-hapus|ID`
- `/layanan-list`
- `/layanan-tambah|Nama layanan|ID menu`
- `/layanan-ubah|ID|Nama baru|ID menu`
- `/layanan-hapus|ID`
- `/produk-list|ID layanan`
- `/produk-tambah|ID layanan|Nama produk|Harga`
- `/produk-ubah|ID produk|Nama baru|Harga baru`
- `/produk-hapus|ID produk`
- `/menu-reset|YA`
- `/layanan-reset|YA|ID menu`
- `/produk-reset|YA|ID layanan`
- `/data-reset|YA`

## Reset sesi dan cache

Reset sesi WhatsApp:

```powershell
Remove-Item -Recurse -Force .wwebjs_auth
npm start
```

Reset cache WhatsApp:

```powershell
Remove-Item -Recurse -Force .wwebjs_cache
npm start
```

Switch atau reset login Roblox:

```powershell
npm run roblox-login
```

Jangan hapus `.roblox_chromium/` jika hanya ingin mengganti akun. Gunakan logout/login manual di jendela Chromium.

## Catatan

Bot menggunakan WhatsApp Web dan tidak didukung secara resmi sebagai WhatsApp Bot API. Gunakan dengan nomor percobaan, patuhi batasan WhatsApp dan Roblox, serta jangan mengirim pesan massal.
