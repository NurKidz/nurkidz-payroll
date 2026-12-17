'use client';
// English / Bahasa Malaysia switch. English text is the key: t('Dashboard') -> 'Papan Pemuka' when Malay is selected.
// Anything not in the dictionary simply stays in English, so nothing can break. Use {name} placeholders for variables.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
export type Lang = 'en' | 'ms';
export const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const MONTHS_MS = ['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];

const MS: Record<string, string> = {
  // navigation / shell
  'Payroll': 'Penggajian', 'Dashboard': 'Papan Pemuka', 'Employees': 'Pekerja', 'Forms': 'Borang', 'Reports': 'Laporan', 'Leave & Holiday': 'Cuti & Cuti Umum',
  'Settings': 'Tetapan', 'Company Settings': 'Tetapan Syarikat', 'Payroll Settings': 'Tetapan Penggajian', 'Integrations': 'Integrasi', 'Manage Users': 'Urus Pengguna',
  'All branches': 'Semua cawangan', 'My Profile': 'Profil Saya', 'Logout': 'Log Keluar', 'Me': 'Saya', 'Toggle settings menu': 'Togol menu tetapan', 'Main menu': 'Menu utama', 'PCB can be edited here before you press Finalize. Clear the box to go back to the calculated amount.': 'PCB boleh diedit di sini sebelum anda tekan Finalize. Kosongkan kotak untuk kembali kepada jumlah yang dikira.', 'Unpaid leave = Basic ÷ 26 × days. Rates are loaded from Settings → Payroll Settings. PCB can be edited in its box after Calculate and before Finalize (edited boxes turn yellow). Finalized payslips: Dashboard (staff) or Reports.': 'Cuti tanpa gaji = Gaji pokok ÷ 26 × hari. Kadar dimuatkan daripada Tetapan → Tetapan Penggajian. PCB boleh diedit dalam kotaknya selepas Calculate dan sebelum Finalize (kotak yang diedit bertukar kuning). Slip gaji yang dimuktamadkan: Papan Pemuka (kakitangan) atau Laporan.', 'Intern': 'Pelatih', 'leave': 'cuti', 'absent': 'tidak hadir', 'Menu': 'Menu', 'Language': 'Bahasa',
  // login
  'Email': 'E-mel', 'Password': 'Kata laluan', 'Sign in': 'Log masuk',
  'Website is missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (Vercel → Settings → Environment Variables), then Redeploy.': 'Laman web tiada NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (Vercel → Settings → Environment Variables), kemudian Redeploy.',
  // auth / loading screens
  'Loading…': 'Memuatkan…', 'Website is not connected to the database': 'Laman web tidak disambungkan ke pangkalan data',
  'Your login has no profile yet': 'Log masuk anda belum mempunyai profil', 'I ran it — try again': 'Saya sudah jalankan — cuba lagi', 'Try again': 'Cuba lagi',
  'Could not load your data': 'Tidak dapat memuatkan data anda',
  // dashboard
  'My Dashboard': 'Papan Pemuka Saya', 'Admin Dashboard': 'Papan Pemuka Admin', 'Run monthly payroll': 'Jalankan gaji bulanan',
  'YTD Gross': 'Kasar Tahun Semasa', 'YTD EPF': 'KWSP Tahun Semasa', 'YTD SOCSO': 'PERKESO Tahun Semasa', 'YTD PCB': 'PCB Tahun Semasa',
  'Month': 'Bulan', 'Gross': 'Kasar', 'Deductions': 'Potongan', 'Net': 'Bersih', 'Download Official Payslip (PDF)': 'Muat Turun Slip Gaji Rasmi (PDF)',
  'No finalized payslips yet.': 'Belum ada slip gaji yang dimuktamadkan.',
  'Total Gross': 'Jumlah Kasar', 'Total Net': 'Jumlah Bersih', 'Employer Statutory Cost': 'Kos Berkanun Majikan', 'Active Headcount': 'Bilangan Pekerja Aktif',
  '{label} (selected month)': '{label} (bulan dipilih)', 'Monthly gross trend': 'Trend gaji kasar bulanan', 'Run payroll to see trends.': 'Jalankan gaji untuk melihat trend.',
  'Click a month to see its payroll summary.': 'Klik satu bulan untuk melihat ringkasan gajinya.',
  // editable basic
  'Basic must be a number of 0 or more.': 'Gaji pokok mesti nombor 0 atau lebih.', 'days': 'hari', 'use': 'guna',
  'Basic can be edited here after Calculate and before Finalize (for example when someone leaves part-way through the month). Clear the box to go back to {basic}.': 'Gaji pokok boleh diubah di sini selepas Kira dan sebelum Muktamad (contohnya apabila seseorang berhenti pada pertengahan bulan). Kosongkan kotak untuk kembali kepada {basic}.',
  'Someone leaving or joining part-way through the month: after Calculate, change the Basic box to the amount for the days worked (the suggestion under the box uses calendar days). EPF, SOCSO, EIS, PCB and net pay are calculated again from it. Do not also fill Unpaid days for the same days. The employee record and Salary history are not changed.': 'Pekerja yang berhenti atau mula bekerja pada pertengahan bulan: selepas Kira, tukar kotak Gaji pokok kepada jumlah untuk hari bekerja (cadangan di bawah kotak menggunakan hari kalendar). KWSP, PERKESO, SIP, PCB dan gaji bersih dikira semula daripadanya. Jangan isi Hari tanpa gaji untuk hari yang sama. Rekod pekerja dan Sejarah gaji tidak diubah.',
  // reports downloads
  'Download files to make payments': 'Muat turun fail untuk membuat pembayaran', 'Bank Payment': 'Pembayaran Bank', 'Manual Payment': 'Pembayaran Manual', 'Payroll Files': 'Fail Gaji', 'Individual Payments': 'Pembayaran Individu',
  'BANK PAYMENT FILES': 'FAIL PEMBAYARAN BANK', 'MANUAL PAYMENT FILES': 'FAIL PEMBAYARAN MANUAL', 'PAYROLL FILES': 'FAIL GAJI',
  'Upload to your bank to pay salaries, or print the list for the finance team.': 'Muat naik ke bank untuk membayar gaji, atau cetak senarai untuk pasukan kewangan.',
  'Upload files to individual statutory portals for submission and payment.': 'Muat naik fail ke portal berkanun masing-masing untuk penghantaran dan pembayaran.',
  'Download payslips and other payroll records.': 'Muat turun slip gaji dan rekod gaji lain.',
  'Bank Giro': 'Giro Bank', 'Bank Payment List': 'Senarai Pembayaran Bank', 'Payment Schedule': 'Jadual Pembayaran', 'SOCSO + EIS': 'PERKESO + SIP', 'PCB Calculation': 'Pengiraan PCB', 'Statutory Contributions': 'Caruman Berkanun',
  'Preparing…': 'Menyediakan…', '{n} file(s) selected': '{n} fail dipilih', 'several files are downloaded together as one ZIP': 'beberapa fail dimuat turun bersama dalam satu ZIP',
  'No payroll saved for {month} yet.': 'Belum ada gaji disimpan untuk {month}.', 'Go to Payroll, calculate and press Save draft (or Finalize). The downloads below then become available.': 'Pergi ke Penggajian, kira dan tekan Simpan draf (atau Muktamad). Muat turun di bawah akan tersedia selepas itu.',
  'Tick the employees, then download their payment files.': 'Tandakan pekerja, kemudian muat turun fail pembayaran mereka.', 'Payment Schedule (PDF)': 'Jadual Pembayaran (PDF)', 
  'Search name, ID, position or branch': 'Cari nama, ID, jawatan atau cawangan', 'Select all': 'Pilih semua', '{n} selected of {total}': '{n} dipilih daripada {total}', 'No employee matches your search.': 'Tiada pekerja sepadan dengan carian anda.',
  'Search an employee, tick one or many, then download. Each PDF is named after the employee (NAME.pdf).': 'Cari pekerja, tandakan seorang atau ramai, kemudian muat turun. Setiap PDF dinamakan mengikut nama pekerja (NAMA.pdf).',
  'Download selected ({n}) as ZIP': 'Muat turun yang dipilih ({n}) sebagai ZIP', 'Download selected ({n})': 'Muat turun yang dipilih ({n})', 'Download all as ZIP': 'Muat turun semua sebagai ZIP', 'View': 'Lihat', 'Could not create the file: ': 'Tidak dapat mencipta fail: ',
  // summary panel
  'Payroll Summary': 'Ringkasan Penggajian', 'Summary': 'Ringkasan', 'Net Salaries': 'Gaji Bersih', 'Total Cost': 'Jumlah Kos',
  'Employee Contributions': 'Caruman Pekerja', 'Employer Contributions': 'Caruman Majikan', 'Total': 'Jumlah',
  'EPF': 'KWSP', 'SOCSO': 'PERKESO', 'EIS': 'SIP', 'PCB': 'PCB', 'HRDF': 'PSMB (HRDF)', 'Zakat': 'Zakat',
  'Draft': 'Draf', 'Finalized': 'Dimuktamadkan', 'draft': 'draf', 'finalized': 'dimuktamadkan',
  'Totals are exact sums of the employee amounts for {month} (no rounding).': 'Jumlah ialah hasil tambah tepat bagi amaun pekerja untuk {month} (tanpa pembundaran).',
  'No payroll for this month yet.': 'Belum ada gaji untuk bulan ini.', 'Employees paid': 'Pekerja dibayar',
  'Calculate to see the summary.': 'Klik Kira untuk melihat ringkasan.', 'Live calculation (not saved yet)': 'Pengiraan semasa (belum disimpan)',
  // payroll page
  'Payroll — {month} {year}': 'Penggajian — {month} {year}', 'Calculate': 'Kira', 'Save draft': 'Simpan draf', 'Finalize': 'Muktamadkan',
  'Employee': 'Pekerja', 'Basic': 'Gaji Pokok', 'Unpaid days': 'Hari tanpa gaji', 'Additions': 'Tambahan', 'Other ded.': 'Potongan lain',
  'EPF (Employee)': 'KWSP (Pekerja)', 'SOCSO (Employee)': 'PERKESO (Pekerja)', 'EIS (Employee)': 'SIP (Pekerja)', 'PCB / MTD': 'PCB / MTD',
  'EPF (Employer)': 'KWSP (Majikan)', 'SOCSO (Employer)': 'PERKESO (Majikan)', 'EIS (Employer)': 'SIP (Majikan)', 'HRDF (Employer)': 'PSMB (Majikan)',
  'ER cost': 'Kos Majikan', 'Admins only.': 'Admin sahaja.',
  'No employees to calculate. Import employees first (Employees → Import).': 'Tiada pekerja untuk dikira. Import pekerja dahulu (Pekerja → Import).',
  'Finalized — staff can now see their payslips.': 'Dimuktamadkan — kakitangan kini boleh melihat slip gaji mereka.', 'Draft saved.': 'Draf disimpan.',
  'Finalize? Staff will see payslips.': 'Muktamadkan? Kakitangan akan dapat melihat slip gaji.',
  'Unpaid leave = Basic ÷ 26 × days. Rates are loaded from Settings → Payroll Settings. Finalized payslips: Dashboard (staff) or Reports.': 'Cuti tanpa gaji = Gaji Pokok ÷ 26 × hari. Kadar dimuatkan dari Tetapan → Tetapan Penggajian. Slip gaji muktamad: Papan Pemuka (kakitangan) atau Laporan.',
  // payslip
  'Print / Save as PDF': 'Cetak / Simpan sebagai PDF', 'CONFIDENTIAL': 'SULIT', 'PAYSLIP': 'SLIP GAJI',
  'Name': 'Nama', 'Employee ID': 'ID Pekerja', 'NRIC/Passport': 'No. KP/Pasport', 'Position': 'Jawatan', 'Branch': 'Cawangan', 'EPF No.': 'No. KWSP', 'LHDN/PCB No.': 'No. LHDN/PCB',
  'Bank': 'Bank', 'Account Holder': 'Pemegang Akaun', 'Account No.': 'No. Akaun',
  'Earnings (RM)': 'Pendapatan (RM)', 'Deductions (RM)': 'Potongan (RM)', 'Basic Salary': 'Gaji Pokok', 'Overtime / Allowances / Incentives': 'Kerja Lebih Masa / Elaun / Insentif',
  'Unpaid Leave': 'Cuti Tanpa Gaji', 'Total Gross Pay': 'Jumlah Gaji Kasar', 'Other Deductions': 'Potongan Lain', 'Total Deductions': 'Jumlah Potongan',
  'NET PAY: RM {n}': 'GAJI BERSIH: RM {n}', 'Employer Contributions:': 'Caruman Majikan:', 'HRDF (1%)': 'PSMB (1%)', 'YTD:': 'Terkumpul Tahun Semasa:',
  'This is a computer-generated payslip and does not require a signature.': 'Ini adalah slip gaji janaan komputer dan tidak memerlukan tandatangan.',
  'Payslip not found, or you do not have access to it.': 'Slip gaji tidak ditemui, atau anda tiada akses kepadanya.',
  // reports
  'Payroll Summary (XLSX)': 'Ringkasan Gaji (XLSX)', 'Statutory Contributions (CSV)': 'Caruman Berkanun (CSV)', 'Bank Giro (CSV)': 'Giro Bank (CSV)',
  'Branch cost breakdown': 'Pecahan kos mengikut cawangan', 'Employer statutory': 'Berkanun majikan', 'Payslips': 'Slip Gaji',
  'Employee Contributions (details)': 'Caruman Pekerja (terperinci)', 'Employer Contributions (details)': 'Caruman Majikan (terperinci)',
  // employees
  '{a} active · {b} archived': '{a} aktif · {b} diarkib', '+ Add employee': '+ Tambah pekerja', 'Import XLSX/CSV': 'Import XLSX/CSV', 'Export': 'Eksport',
  'Active ({n})': 'Aktif ({n})', 'Archived ({n})': 'Diarkib ({n})', 'All ({n})': 'Semua ({n})', 'Search name, IC, ID, position…': 'Cari nama, KP, ID, jawatan…',
  'Import preview': 'Pratonton import', 'Confirm import of {n}': 'Sahkan import {n}', 'Cancel': 'Batal', 'Importing…': 'Mengimport…',
  '{n} employees found: {a} active, {b} archived. Existing people (same IC + start date) are updated, not duplicated.': '{n} pekerja ditemui: {a} aktif, {b} diarkib. Pekerja sedia ada (KP + tarikh mula sama) dikemas kini, tidak digandakan.',
  'Skipped — ': 'Dilangkau — ', 'ID': 'ID', 'IC': 'KP', 'Status': 'Status', 'Active': 'Aktif', 'Archived': 'Diarkib', 'Archived {d}': 'Diarkib {d}', 'Showing first 20 of {n}.': 'Menunjukkan 20 pertama daripada {n}.',
  '{n} selected': '{n} dipilih', 'Archive': 'Arkib', 'Restore to active': 'Pulihkan ke aktif', 'Restore': 'Pulihkan', 'Delete': 'Padam', 'Clear': 'Kosongkan',
  'Select all shown': 'Pilih semua yang dipaparkan', 'Basic (RM)': 'Gaji Pokok (RM)', 'Start': 'Mula', 'Last day / reason': 'Hari terakhir / sebab', 'Edit': 'Edit', 'Save': 'Simpan',
  'No employees match.': 'Tiada pekerja sepadan.', 'No employees yet — press Import XLSX/CSV and choose the PayrollPanda Employees.xlsx file.': 'Belum ada pekerja — tekan Import XLSX/CSV dan pilih fail Employees.xlsx PayrollPanda.',
  'Show more ({n} left)': 'Tunjuk lagi ({n} lagi)', 'Archive {n} employee(s)': 'Arkib {n} pekerja', 'Last working day': 'Hari bekerja terakhir', 'Reason': 'Sebab',
  'Archived staff are kept with all payslips, are not paid after the last day, and can be restored any time.': 'Kakitangan yang diarkib disimpan bersama semua slip gaji, tidak dibayar selepas hari terakhir, dan boleh dipulihkan bila-bila masa.',
  'Edit — {name}': 'Edit — {name}', 'Add employee': 'Tambah pekerja', 'Close': 'Tutup',
  'Dependent children (PCB relief)': 'Anak tanggungan (pelepasan PCB)', 'Age band': 'Kumpulan umur', 'Disabled?': 'OKU?', 'Studying': 'Belajar', 'PCB share %': '% bahagian PCB', 'Remove': 'Buang', '+ Add child': '+ Tambah anak',
  'Full name is required.': 'Nama penuh diperlukan.', 'Saved.': 'Disimpan.', 'Saving…': 'Menyimpan…', 'Archiving…': 'Mengarkib…', 'Restoring…': 'Memulihkan…', 'Deleting…': 'Memadam…', 'Checking payslips…': 'Menyemak slip gaji…',
  'Imported {n} employees ({a} active, {b} archived).': 'Berjaya import {n} pekerja ({a} aktif, {b} diarkib).',
  'Archived {n} employee(s) with last day {d}.': 'Diarkib {n} pekerja dengan hari terakhir {d}.', 'Restore {n} employee(s) to Active?': 'Pulihkan {n} pekerja ke Aktif?', 'Restored {n} employee(s).': 'Dipulihkan {n} pekerja.',
  'PERMANENTLY delete {n} employee(s)? This cannot be undone.': 'PADAM KEKAL {n} pekerja? Tindakan ini tidak boleh dibatalkan.', 'Deleted {n} employee(s).': 'Dipadam {n} pekerja.',
  'These employees have payslips, so they cannot be deleted (payroll records must be kept). Use Archive instead.': 'Pekerja ini mempunyai slip gaji, jadi tidak boleh dipadam (rekod gaji mesti disimpan). Sila guna Arkib.',
  // employee field groups & values
  'Personal': 'Peribadi', 'Contact': 'Hubungan', 'Payment': 'Pembayaran', 'Employment': 'Pekerjaan', 'Statutory': 'Berkanun', 'Group': 'Kumpulan',
  'Full Name': 'Nama Penuh', 'Email Address': 'Alamat E-mel', 'ID Type': 'Jenis ID', 'ID Number': 'Nombor ID', 'Date of Birth': 'Tarikh Lahir', 'Gender': 'Jantina', 'Race': 'Bangsa', 'Nationality': 'Warganegara',
  'Residential Status': 'Status Kediaman', 'Has PR?': 'Ada PR?', 'Ability Status': 'Status Keupayaan', 'Marital Status': 'Status Perkahwinan', "Spouse's Ability Status": 'Status Keupayaan Pasangan', "Spouse's Employment Status": 'Status Pekerjaan Pasangan',
  'Alternate Email': 'E-mel Alternatif', 'Phone Number': 'Nombor Telefon', 'Address Line 1': 'Alamat Baris 1', 'Address Line 2': 'Alamat Baris 2', 'Address Line 3': 'Alamat Baris 3', 'City': 'Bandar', 'Postcode': 'Poskod', 'State': 'Negeri',
  'Emergency Contact Name': 'Nama Hubungan Kecemasan', 'Emergency Contact Number': 'No. Hubungan Kecemasan', 'Emergency Contact Relation': 'Hubungan Kecemasan',
  'Payment Method': 'Kaedah Pembayaran', 'Bank Name': 'Nama Bank', 'Account Name': 'Nama Akaun', 'Account Number': 'Nombor Akaun',
  'Start Date': 'Tarikh Mula', 'Salary/Wage Amount (RM)': 'Jumlah Gaji/Upah (RM)', 'Salary/Wage Frequency': 'Kekerapan Gaji/Upah', 'Worker Status': 'Status Pekerja',
  'Contributing to EPF?': 'Mencarum KWSP?', 'Employee EPF Rate': 'Kadar KWSP Pekerja', 'Voluntary Employee EPF Rate': 'Kadar KWSP Sukarela Pekerja', 'Voluntary Employer EPF Rate': 'Kadar KWSP Sukarela Majikan', 'EPF Number': 'Nombor KWSP',
  'PCB Borne by Employer?': 'PCB Ditanggung Majikan?', 'PCB Number': 'Nombor PCB', 'SOCSO Contribution': 'Caruman PERKESO', 'Contributing to EIS?': 'Mencarum SIP?',
  'Department': 'Jabatan', 'Location': 'Lokasi', 'Schedule': 'Jadual', 'Payroll Policy': 'Polisi Gaji', 'Payroll Cycle': 'Kitaran Gaji', 'Last Day': 'Hari Terakhir', 'Reported To LHDN?': 'Dilaporkan ke LHDN?',
  'Yes': 'Ya', 'No': 'Tidak', 'Male': 'Lelaki', 'Female': 'Perempuan', 'Resident': 'Pemastautin', 'Non-resident': 'Bukan pemastautin', 'Non-disabled': 'Bukan OKU', 'Disabled': 'OKU',
  'Single': 'Bujang', 'Married': 'Berkahwin', 'Divorced or widowed': 'Bercerai atau janda/duda', 'Employed': 'Bekerja', 'Unemployed': 'Tidak bekerja', 'Resigned': 'Berhenti', 'Terminated': 'Ditamatkan', 'Redundant': 'Lebihan', 'Other': 'Lain-lain',
  'Under 18': 'Bawah 18', '18 or Over': '18 atau lebih', 'Diploma or higher (Malaysia)': 'Diploma atau lebih tinggi (Malaysia)', 'Degree or higher (Abroad)': 'Ijazah atau lebih tinggi (Luar negara)',
  'Passport': 'Pasport',
  // profile
  'Phone': 'Telefon', 'Address 1': 'Alamat 1', 'Address 2': 'Alamat 2', 'Address 3': 'Alamat 3', 'Emergency contact': 'Hubungan kecemasan', 'Emergency number': 'Nombor kecemasan', 'Relation': 'Hubungan',
  'Bank name': 'Nama bank', 'Account number': 'Nombor akaun', 'Marital status': 'Status perkahwinan', 'Basic salary: read-only': 'Gaji pokok: baca sahaja',
  'Name: {v}': 'Nama: {v}', 'Employee ID: {v}': 'ID Pekerja: {v}', 'Position: {v}': 'Jawatan: {v}', 'Save details': 'Simpan butiran', 'Change password': 'Tukar kata laluan',
  'New password (min 8)': 'Kata laluan baharu (min 8)', 'Update password': 'Kemas kini kata laluan', 'Password updated.': 'Kata laluan dikemas kini.',
  'This login is not linked to an employee record yet.': 'Log masuk ini belum dipautkan kepada rekod pekerja.', 'role: {v}': 'peranan: {v}',
  // leave
  'Leave & Holiday ': 'Cuti & Cuti Umum', '● Jibble reference link active': '● Pautan rujukan Jibble aktif',
  'Leave is managed in Jibble. Use unpaid-leave days from Jibble when running payroll.': 'Cuti diurus dalam Jibble. Gunakan hari cuti tanpa gaji dari Jibble semasa menjalankan gaji.', 'Open Jibble Time Off Calendar ↗': 'Buka Kalendar Cuti Jibble ↗',
  // forms
  'Click a form to open its section and upload your completed or submitted files (PDF, Excel, Word, text, images). Monthly figures to prepare them are under Reports.': 'Klik satu borang untuk membuka bahagiannya dan muat naik fail yang telah dilengkapkan atau dihantar (PDF, Excel, Word, teks, imej). Angka bulanan untuk menyediakannya ada di bawah Laporan.',
  '{n} file(s)': '{n} fail', 'Open & upload →': 'Buka & muat naik →', '← All forms': '← Semua borang', 'Upload file(s)': 'Muat naik fail', 'Max 20 MB each. Files are private to your admins.': 'Maksimum 20 MB setiap satu. Fail adalah peribadi untuk admin anda.',
  'File': 'Fail', 'Size': 'Saiz', 'Uploaded': 'Dimuat naik', 'Download': 'Muat turun', 'No files yet.': 'Belum ada fail.', 'Deleted.': 'Dipadam.', 'Unknown form.': 'Borang tidak diketahui.', 'Back to Forms': 'Kembali ke Borang',
  'Uploading {f}…': 'Memuat naik {f}…', 'Uploaded {n} file(s). ': 'Dimuat naik {n} fail. ', 'Delete "{f}"? This cannot be undone.': 'Padam "{f}"? Tindakan ini tidak boleh dibatalkan.',
  'LHDN Form E': 'Borang E LHDN', 'Annual employer return': 'Penyata tahunan majikan', 'C.P.8D': 'C.P.8D', 'Annual employee remuneration listing': 'Senarai saraan pekerja tahunan', 'EA Form': 'Borang EA', 'Per-employee annual statement': 'Penyata tahunan setiap pekerja',
  'EPF Borang A': 'Borang A KWSP', 'Monthly EPF contribution': 'Caruman KWSP bulanan', 'SOCSO Borang 8A': 'Borang 8A PERKESO', 'Monthly SOCSO': 'PERKESO bulanan', 'EIS Lampiran 1': 'Lampiran 1 SIP', 'Monthly EIS': 'SIP bulanan',
  'HRDF Levy': 'Levi PSMB (HRDF)', 'Monthly levy': 'Levi bulanan', 'LHDN Audit Files (.txt)': 'Fail Audit LHDN (.txt)', 'MASTER / PAYROLL / CHART files': 'Fail MASTER / PAYROLL / CHART',
  // settings
  'Company': 'Syarikat', 'Payroll rates': 'Kadar gaji', 'Manage users': 'Urus pengguna', 'Choose a tab above.': 'Pilih tab di atas.',
  'Company name': 'Nama syarikat', 'Reg No': 'No. Pendaftaran', 'EPF employer no': 'No. majikan KWSP', 'SOCSO employer no': 'No. majikan PERKESO', 'LHDN E-number': 'No. E LHDN', 'HRDF no': 'No. PSMB', 'Address': 'Alamat', 'Logo URL': 'URL Logo',
  'Save company': 'Simpan syarikat', 'Company name is required.': 'Nama syarikat diperlukan.', 'Branches': 'Cawangan', 'New branch name': 'Nama cawangan baharu', 'Add': 'Tambah', 'Type a branch name first.': 'Taip nama cawangan dahulu.', 'Branch added.': 'Cawangan ditambah.',
  'EPF rates/brackets, SOCSO/EIS rates & caps, HRDF %, unpaid-leave divisor, PCB reliefs and tax bands. Paste the official PERKESO table into socso.table as [{upTo, employeeCat1, employerCat1, employerCat2}].': 'Kadar/julat KWSP, kadar & had PERKESO/SIP, % PSMB, pembahagi cuti tanpa gaji, pelepasan PCB dan jalur cukai. Tampal jadual rasmi PERKESO ke dalam socso.table sebagai [{upTo, employeeCat1, employerCat1, employerCat2}].',
  'Save rates': 'Simpan kadar', 'Reset to defaults': 'Set semula ke lalai', 'Rates saved.': 'Kadar disimpan.', 'Not valid JSON: {m}': 'JSON tidak sah: {m}',
  'Jibble URL': 'URL Jibble', 'Webhook/API: placeholder for a later phase.': 'Webhook/API: ruang untuk fasa kemudian.', 'Role': 'Peranan', 'Linked employee': 'Pekerja dipautkan',
  'Add / update a login': 'Tambah / kemas kini log masuk', 'Step 1: create the person in Supabase → Authentication → Users (also used to reset passwords). Step 2: paste their User UID here.': 'Langkah 1: cipta pengguna dalam Supabase → Authentication → Users (juga untuk set semula kata laluan). Langkah 2: tampal User UID mereka di sini.',
  'Auth User UID': 'UID Pengguna Auth', 'Display name': 'Nama paparan', 'User (sees own payslips only)': 'Pengguna (hanya nampak slip gaji sendiri)', '— link employee —': '— pautkan pekerja —', 'Save login': 'Simpan log masuk', 'Login saved.': 'Log masuk disimpan.',
  'You cannot remove your own admin role.': 'Anda tidak boleh membuang peranan admin anda sendiri.', 'admin': 'admin', 'user': 'pengguna',
  'Paste the Auth User UID (from Supabase → Authentication → Users). It looks like 3f2a…-…-…': 'Tampal UID Pengguna Auth (dari Supabase → Authentication → Users). Bentuknya seperti 3f2a…-…-…',
};

type Vars = Record<string, string | number>;
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (s: string, v?: Vars) => string; months: string[]; locale: string }>({
  lang: 'en', setLang: () => {}, t: (s) => s, months: MONTHS_EN, locale: 'en-MY',
});
export const useT = () => useContext(Ctx);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setL] = useState<Lang>('en');
  useEffect(() => { try { const s = localStorage.getItem('nk_lang'); if (s === 'ms' || s === 'en') setL(s); } catch {} }, []);
  useEffect(() => { try { document.documentElement.lang = lang === 'ms' ? 'ms' : 'en'; } catch {} }, [lang]);
  const setLang = useCallback((l: Lang) => { setL(l); try { localStorage.setItem('nk_lang', l); } catch {} }, []);
  const t = useCallback((s: string, v?: Vars) => {
    let o = lang === 'ms' ? (MS[s] ?? s) : s;
    if (v) for (const k of Object.keys(v)) o = o.split('{' + k + '}').join(String(v[k]));
    return o;
  }, [lang]);
  const value = useMemo(() => ({ lang, setLang, t, months: lang === 'ms' ? MONTHS_MS : MONTHS_EN, locale: lang === 'ms' ? 'ms-MY' : 'en-MY' }), [lang, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
