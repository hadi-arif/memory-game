# Memory Game

Game mencocokkan kartu bergambar monster, dibuat dengan JavaScript dan p5.js. Temukan 8 pasang kartu yang sama.

![Tampilan Memory Game](./assets/screenshot.png)

## Fitur

- Papan 4x4 dengan 8 pasang kartu yang diacak setiap permainan
- Penghitung langkah, timer, dan rekor terbaik (tersimpan di browser)
- Konfeti dan ringkasan hasil saat menang
- Bisa dimainkan dengan keyboard (tombol panah, Enter, atau Spasi)

## Teknologi

- JavaScript dan [p5.js](https://p5js.org/)
- HTML dan CSS
- Mocha dan Chai untuk unit test

## Cara Menjalankan

1. Clone atau unduh repository ini.
2. Buka `index.html` di browser, atau gunakan ekstensi Live Server di VS Code.
3. Alternatif lewat terminal (perlu Node.js):
   ```
   npm start
   ```
   lalu buka `http://localhost:3000`.

Koneksi internet diperlukan karena p5.js dan font dimuat dari CDN.

## Menjalankan Test

```
npm install
npm test
```

## Struktur Proyek

```
memory-game/
├── index.html     # halaman utama
├── style.css      # tampilan
├── sketch.js      # logika game dan animasi
├── test/test.js   # unit test
└── assets/        # gambar
```

