import { expect, test } from '@playwright/test'

test('setiap ruang mengarahkan tamu ke formulir masuk sesuai peran', async ({
  page,
}) => {
  for (const [path, login, title] of [
    ['/app/sesi', '/masuk', 'Masuk sebagai Mahasiswa'],
    ['/mentor/sesi', '/mentor/masuk', 'Masuk sebagai Mentor'],
    ['/admin/pengguna', '/admin/masuk', 'Masuk sebagai Admin'],
  ]) {
    await page.goto(path)
    await expect(page).toHaveURL(new RegExp(login + '$'))
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible()
  }
  await expect(
    page.getByRole('link', { name: 'Daftar', exact: true }),
  ).toHaveCount(0)
  await page.goto('/')
  await expect(
    page.getByRole('link', { name: 'Masuk sebagai Mahasiswa', exact: true }),
  ).toHaveAttribute('href', '/masuk')
  await expect(
    page.getByRole('link', { name: 'Jadi Mentor', exact: true }),
  ).toHaveAttribute('href', '/mentor/daftar')
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0)
})

test('mentee dan mentor kembali ke dasbor sendiri saat membuka ruang peran lain', async ({
  page,
}) => {
  await page.goto('/masuk')
  await page.getByRole('button', { name: 'AKUN DEMO · Mahasiswa' }).click()
  await expect(page).toHaveURL(/\/app$/)
  for (const path of ['/mentor/jadwal', '/admin/pengguna']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/app$/)
  }
  await page.getByRole('button', { name: 'Keluar' }).click()
  await expect(page).toHaveURL(/\/masuk$/)
  await page.goto('/mentor/masuk')
  await page.getByRole('button', { name: 'AKUN DEMO · Mentor' }).click()
  await expect(page).toHaveURL(/\/mentor$/)
  await page.goto('/admin/pengguna')
  await expect(page).toHaveURL(/\/mentor$/)
  await page.goto('/app/sesi')
  await expect(page).toHaveURL(/\/mentor$/)
})

test('mentor yang baru mendaftar hanya dapat membuka status verifikasi', async ({
  page,
}) => {
  await page.goto('/mentor/daftar')
  await page.getByLabel('Nama', { exact: true }).fill('Mentor Contoh')
  await page
    .getByLabel('Email kampus')
    .fill('pending-browser@student.ums.ac.id')
  await page.getByLabel('Kata sandi').fill('uji-khusus-browser')
  await page.getByLabel('Program studi').selectOption('Informatika')
  await page.getByLabel('Tahun angkatan').fill('2024')
  await page.getByRole('button', { name: 'Basis Data', exact: true }).click()
  await page
    .getByLabel('Bukti penguasaan')
    .setInputFiles({
      name: 'contoh.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n% contoh'),
    })
  await page.getByRole('checkbox', { name: 'Saya setuju' }).check()
  await page.getByRole('button', { name: 'Daftar', exact: true }).click()
  await expect(page).toHaveURL(/\/mentor\/verifikasi$/)
  await expect(
    page.getByRole('heading', { name: 'Menunggu verifikasi' }),
  ).toBeVisible()
  await page.goto('/mentor/sesi')
  await expect(page).toHaveURL(/\/mentor\/verifikasi$/)
  await expect(page.getByRole('link', { name: 'Permintaan sesi' })).toHaveCount(
    0,
  )
})

test('portal dan dasbor tiga peran muat pada empat lebar layar', async ({
  page,
}) => {
  for (const [login, label, dashboard] of [
    ['/masuk', 'Mahasiswa', '/app'],
    ['/mentor/masuk', 'Mentor', '/mentor'],
    ['/admin/masuk', 'Admin', '/admin'],
  ]) {
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 920 })
      await page.goto(login)
      await expect(
        page.getByRole('heading', { name: 'Masuk sebagai ' + label }),
      ).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
    }
    await page.getByRole('button', { name: 'AKUN DEMO · ' + label }).click()
    await expect(page).toHaveURL(new RegExp(dashboard + '$'))
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 920 })
      const nav = page.getByRole('navigation', { name: 'Navigasi ' + label })
      const menu = page.getByRole('button', { name: 'Menu ' + label })
      if (width < 1000) {
        await menu.click()
        await expect(nav).toBeVisible()
        await menu.click()
      } else await expect(nav).toBeVisible()
      await expect(page.locator('main h1')).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width)
    }
    await page.getByRole('button', { name: 'Keluar' }).click()
  }
})
test('satu sesi mengalir dari pengajuan mahasiswa ke ulasan mentor', async ({
  page,
  browser,
  baseURL,
}) => {
  const second = await browser.newContext({ baseURL })
  try {
    await page.goto('/masuk')
    await page.getByRole('button', { name: 'AKUN DEMO · Mahasiswa' }).click()
    await expect(page).toHaveURL(/\/app$/)
    await page.goto('/app/teman/m1')
    const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    await page.getByLabel('Tanggal', { exact: true }).fill(date)
    await page.getByLabel('Jam (WIB)', { exact: true }).selectOption('19:00')
    await page.getByRole('button', { name: 'Ajukan sesi' }).click()
    await expect(
      page.getByText('Pengajuan sesi berhasil dikirim.'),
    ).toBeVisible()
    await expect(
      page.getByText('Kuesioner singkat · Menjadwalkan sesi'),
    ).toBeVisible()

    const mentor = await second.newPage()
    await mentor.goto('/mentor/masuk')
    await mentor.getByRole('button', { name: 'AKUN DEMO · Mentor' }).click()
    await expect(mentor).toHaveURL(/\/mentor$/)
    await mentor.goto('/mentor/sesi')
    await mentor.getByRole('button', { name: 'Terima', exact: true }).click()
    await mentor.getByRole('button', { name: 'Tandai selesai' }).click()

    await page.goto('/app/sesi')
    await page.getByRole('button', { name: 'Riwayat', exact: true }).click()
    await page.getByRole('button', { name: 'Beri penilaian' }).click()
    await page
      .getByRole('radio', { name: '4 bintang', exact: true })
      .press('Space')
    await page
      .getByLabel('Ulasan (opsional)')
      .fill('Ulasan contoh dari tes browser.')
    await page.getByRole('button', { name: 'Simpan penilaian' }).click()
    await expect(page.getByText('4/5 bintang')).toBeVisible()
    await mentor.goto('/mentor/ulasan')
    await expect(
      mentor.getByText('Ulasan contoh dari tes browser.'),
    ).toBeVisible()
  } finally {
    await second.close()
  }
})
