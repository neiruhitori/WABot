# WA Bot Belajar

Bot WhatsApp sederhana berbasis Node.js untuk pembelajaran.

## Instalasi melalui GitHub

Pastikan Git dan Node.js sudah terpasang. Jalankan perintah berikut di terminal atau PowerShell:

```powershell
git clone <URL_REPOSITORY_GITHUB>
cd <NAMA_FOLDER_REPOSITORY>
npm install
```

Ganti `<URL_REPOSITORY_GITHUB>` dengan URL repository dan `<NAMA_FOLDER_REPOSITORY>` dengan nama folder hasil clone.

Contoh:

```powershell
git clone https://github.com/username/wabot.git
cd wabot
npm install
```

File dan folder berikut tidak ikut tersimpan ke Git karena bersifat lokal atau sensitif:

- `node_modules/`
- `.wwebjs_auth/` - sesi login WhatsApp
- `.wwebjs_cache/` - cache WhatsApp Web
- `whatsapp-qr.png` - QR yang dibuat saat bot dijalankan
- `data/catalog.json` - data menu, layanan, dan produk
- `.env` - konfigurasi rahasia

`npm install` hanya memasang dependency Node.js ke folder `node_modules`.
Folder `.wwebjs_auth` dan `.wwebjs_cache` **tidak dibuat oleh `npm install`**.
Folder-folder tersebut dibuat otomatis oleh `whatsapp-web.js` pada saat menjalankan bot:

```powershell
npm start
```

Proses startup akan:

1. Membuat `.wwebjs_auth` untuk menyimpan sesi login WhatsApp.
2. Membuat `.wwebjs_cache` untuk menyimpan cache WhatsApp Web.
3. Membuat atau memperbarui `whatsapp-qr.png`.
4. Menampilkan QR Code pada terminal dan menyimpannya sebagai gambar.

Karena folder `.wwebjs_auth` tidak ikut clone, pengguna yang baru meng-clone proyek perlu memindai QR sekali.

## Persyaratan

- Node.js 18 atau lebih baru
- Google Chrome atau Chromium
- WhatsApp yang akan dijadikan bot sudah terpasang di telepon

## Persiapan sebelum menjalankan

1. Masuk ke folder proyek:

   ```powershell
   cd <NAMA_FOLDER_REPOSITORY>
   ```

2. Tambahkan atau ubah nomor admin di `src/admins.js`:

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

3. Jika belum memiliki QRIS, tambahkan file:

   ```text
   qris.jpeg
   ```

   letakkan di folder utama proyek, sejajar dengan `package.json`.

## Jalankan

```powershell
npm start
```

`npm install` cukup dijalankan sekali saat pertama kali clone atau setelah dependency berubah.

Buka file `whatsapp-qr.png` yang dibuat di folder proyek, lalu pindai menggunakan:

**WhatsApp > Perangkat tertaut > Tautkan perangkat**

Sesi akan disimpan secara lokal agar tidak perlu pemindaian QR setiap kali bot dijalankan.

Pada pemakaian berikutnya, cukup jalankan:

```powershell
npm start
```

## Konfirmasi pesanan dan profil Roblox

Saat pelanggan memasukkan display name, bot membuka Chromium dengan sesi login Roblox tersimpan di folder `.roblox_chromium`. Login pertama kali dilakukan secara manual pada jendela Chromium yang terbuka. Sesi login tersebut disimpan untuk pencarian username berikutnya.

Bot mencari username secara otomatis dan menampilkan link profil:

```text
https://www.roblox.com/users/<ID>/profile
```

Jika akun Roblox tidak ditemukan atau Chrome tidak dapat digunakan, konfirmasi tetap dikirim dengan keterangan bahwa profil tidak ditemukan.

Pada saat konfirmasi:

- QRIS dikirim otomatis setelah pesan konfirmasi.
- Pelanggan dapat balas `2` untuk membatalkan pesanan.
- Upload gambar oleh pembeli dalam waktu 5 menit otomatis mengubah status pesanan menjadi pembayaran diterima.
- Jika tidak ada konfirmasi dalam 5 menit, pesanan dibatalkan otomatis dan pelanggan diminta memulai lagi dengan `/menu`.

QR baru hanya dibuat lagi jika sesi `.wwebjs_auth` dihapus atau WhatsApp melakukan logout/perangkat tertaut.

Untuk memulai sesi baru, berhentikan bot dengan `Ctrl+C`, lalu hapus `.wwebjs_auth`:

```powershell
Remove-Item -Recurse -Force .wwebjs_auth
npm start
```

Hapus `.wwebjs_cache` juga jika cache WhatsApp Web rusak atau startup mengalami masalah:

```powershell
Remove-Item -Recurse -Force .wwebjs_cache
npm start
```

Hanya hapus `.wwebjs_auth` jika Anda memang ingin logout dan memindai QR baru. Menghapus `.wwebjs_cache` aman dan biasanya tidak memerlukan pemindaian QR ulang.

## Perintah

### Pelanggan

- `/menu` atau `menu` - membuka pilihan layanan
- `/batal` - membatalkan proses pengisian pesanan
- `/pesan-baru` - memulai kembali pemesanan

### Admin

Nomor admin diatur hanya di `src/admins.js`. Tambahkan nomor dalam format 62.

Perintah admin:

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
- `/layanan-reset|YA`
- `/layanan-reset|YA|ID menu`
- `/produk-reset|YA`
- `/produk-reset|YA|ID layanan`
- `/data-reset|YA`

## Catatan

Proyek ini menggunakan automasi WhatsApp Web dan tidak didukung secara resmi untuk integrasi bot. Gunakan nomor percobaan, hormati batasan WhatsApp, dan jangan mengirim pesan massal.
