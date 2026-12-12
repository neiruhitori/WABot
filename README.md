# WA Bot Belajar

Bot WhatsApp sederhana berbasis Node.js untuk pembelajaran.

## Persyaratan

- Node.js 18 atau lebih baru
- Google Chrome atau Chromium
- WhatsApp yang akan dijadikan bot sudah terpasang di telepon

## Jalankan

```powershell
npm install
npm start
```

Buka file `whatsapp-qr.png` yang dibuat di folder proyek, lalu pindai menggunakan:

**WhatsApp > Perangkat tertaut > Tautkan perangkat**

Sesi akan disimpan secara lokal agar tidak perlu pemindaian QR setiap kali bot dijalankan.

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
- `/menu-tambah|Nama|text|Isi teks`
- `/menu-tambah|Nama|list`
- `/menu-ubah|ID|Nama|text|Isi teks`
- `/menu-ubah|ID|Nama|list`
- `/menu-hapus|ID`
- `/layanan-list`
- `/layanan-tambah|Nama layanan|ID menu`
- `/layanan-ubah|ID|Nama baru|ID menu`
- `/layanan-hapus|ID`
- `/produk-list|ID layanan`
- `/produk-tambah|ID layanan|Nama produk|Harga`
- `/produk-ubah|ID produk|Nama baru|Harga baru`
- `/produk-hapus|ID produk`
- `/data-reset|YA`

## Catatan

Proyek ini menggunakan automasi WhatsApp Web dan tidak didukung secara resmi untuk integrasi bot. Gunakan nomor percobaan, hormati batasan WhatsApp, dan jangan mengirim pesan massal.
