lucide.createIcons();

let currentUserRole = "";
let currentPredictionData = null;
let historyIdToDelete = null;

document.addEventListener("DOMContentLoaded", () => {
  checkSession();
});

function updateGreeting(role) {
  const greeting = document.getElementById("dashboard-greeting");
  const subtitle = document.getElementById("dashboard-subtitle");
  const backBtn = document.getElementById("back-to-admin-btn");

  if (greeting && subtitle) {
    if (role === "admin") {
      greeting.innerHTML = `Halo, Administrator! 👑 <span class="text-[10px] sm:text-xs font-normal bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded ml-2 border border-rose-500/30 align-middle">Mode Uji Coba</span>`;
      subtitle.innerHTML =
        "Anda sedang menguji fungsionalitas pemindaian YOLO sebagai Administrator.";
      if (backBtn) backBtn.classList.remove("hidden");
    } else {
      greeting.innerHTML = `Halo, Pengepul/Pedagang Modern! 🍅`;
      subtitle.innerHTML =
        "Mulai klasifikasi tomat Anda hari ini untuk manajemen stok pascapanen terbaik.";
      if (backBtn) backBtn.classList.add("hidden");
    }
  }
}

function navigateTo(page) {
  document
    .querySelectorAll(".page")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".page-header")
    .forEach((h) => h.classList.add("hidden"));

  const targetPage = document.getElementById(page + "-page");
  const targetHeader = document.getElementById("header-" + page);

  if (targetPage) {
    targetPage.classList.add("active");
    lucide.createIcons();
    const mainContent = targetPage.querySelector("main");
    if (mainContent) mainContent.scrollTop = 0;

    if (page === "dashboard" || page === "riwayat") loadHistory();
    if (page === "dashboard") updateGreeting(currentUserRole);
    if (page === "admin-dashboard") loadAdminStats();
    if (page === "admin-history") loadGlobalHistory();
    if (page === "admin-users") loadAdminUsers();
  }

  if (targetHeader) targetHeader.classList.remove("hidden");
}

const loginBtn = document.getElementById("login-btn");
if (loginBtn) loginBtn.addEventListener("click", () => navigateTo("login"));

const aboutBtn = document.getElementById("about-btn");
if (aboutBtn) aboutBtn.addEventListener("click", () => navigateTo("tentang"));

const togglePassword = document.getElementById("toggle-password");
if (togglePassword) {
  togglePassword.addEventListener("click", function () {
    const pwdInput = document.getElementById("password-input");
    if (pwdInput.type === "password") {
      pwdInput.type = "text";
      this.innerHTML = '<i data-lucide="eye-off" class="w-5 h-5"></i>';
    } else {
      pwdInput.type = "password";
      this.innerHTML = '<i data-lucide="eye" class="w-5 h-5"></i>';
    }
    lucide.createIcons();
  });
}

async function checkSession() {
  try {
    const response = await fetch("/api/check_session");
    const data = await response.json();
    if (data.logged_in) {
      currentUserRole = data.role;
      updateGreeting(data.role);
      if (data.role === "admin") navigateTo("admin-dashboard");
      else navigateTo("dashboard");
    }
  } catch (error) {
    console.error("Gagal mengecek sesi:", error);
  }
}

const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.querySelector("#username-input").value;
    const password = document.getElementById("password-input").value;
    const btnSubmit = document.querySelector(
      '#login-form button[type="submit"]',
    );

    btnSubmit.innerHTML =
      '<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i> Memproses...';
    btnSubmit.disabled = true;

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();

      if (result.status === "success") {
        showToast("✅ Berhasil Login!");
        currentUserRole = result.role;
        updateGreeting(result.role);
        if (result.role === "admin") navigateTo("admin-dashboard");
        else navigateTo("dashboard");
      } else {
        showToast("❌ " + result.message);
      }
    } catch (error) {
      showToast("❌ Terjadi kesalahan server.");
    } finally {
      btnSubmit.innerHTML = "Masuk";
      btnSubmit.disabled = false;
      lucide.createIcons();
    }
  });
}

document.addEventListener("click", async (e) => {
  if (e.target.closest("#logout-btn")) logout();
});

async function logout() {
  try {
    await fetch("/api/logout", { method: "POST" });
    showToast("👋 Anda telah keluar.");
    currentUserRole = "";
    navigateTo("beranda");
    const passInput = document.getElementById("password-input");
    if (passInput) passInput.value = "";
  } catch (error) {
    console.error(error);
  }
}

const fileInput = document.getElementById("file-input");
if (fileInput) fileInput.addEventListener("change", handleImageUpload);

const cameraInput = document.getElementById("camera-input");
if (cameraInput) cameraInput.addEventListener("change", handleImageUpload);

async function handleImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    document.getElementById("preview-image").innerHTML = `
            <img src="${event.target.result}" class="w-full h-full object-cover z-10">
            <div class="absolute inset-0 bg-gradient-to-b from-transparent via-rose-500/30 to-transparent w-full h-1/2 animate-[scan_2s_ease-in-out_infinite] z-20 pointer-events-none"></div>`;

    navigateTo("hasil");
    document.getElementById("class-name").textContent = "Menganalisis...";
    document.getElementById("class-name").style.color = "#ffffff";

    const indicator = document.getElementById("class-indicator");
    if (indicator)
      indicator.className =
        "w-10 h-10 rounded-full bg-gray-700 border-4 border-black/50 animate-pulse";

    document.getElementById("confidence-text").textContent = "Menghitung...";
    document.getElementById("confidence-bar").style.width = "0%";
    document.getElementById("harvest-estimate").innerHTML = "Memproses data AI...";
  };
  reader.readAsDataURL(file);

  const formData = new FormData();
  formData.append("file_tomat", file);

  try {
    const response = await fetch("/api/predict", {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (result.status === "success") {
      const scanAnim = document.querySelector(
        ".animate-\\[scan_2s_ease-in-out_infinite\\]",
      );
      if (scanAnim) scanAnim.remove();

      currentPredictionData = result.data;
      updateResultUI(result.data);
      showToast("✅ Analisis selesai! Jangan lupa klik Simpan.");
    } else {
      showToast("❌ Gagal menganalisis: " + result.message);
      navigateTo("dashboard");
    }
  } catch (error) {
    console.error(error);
    showToast("❌ Error menghubungkan ke server AI.");
  }
  e.target.value = "";
}

function updateResultUI(data) {
  const previewImg = document.querySelector("#preview-image img");
  if (previewImg) previewImg.src = data.image_url + "?t=" + new Date().getTime();

  document.getElementById("class-name").textContent = data.kematangan;
  document.getElementById("class-name").style.color = "#ffffff";
  document.getElementById("class-name").style.fontSize = "1.1rem";

  const indicator = document.getElementById("class-indicator");
  if (indicator) {
    indicator.className = `w-10 h-10 rounded-full bg-rose-500 border-4 border-black/50`;
    indicator.style.boxShadow = `0 0 15px #f43f5e80`;
  }

  document.getElementById("confidence-text").textContent = data.akurasi;
  setTimeout(() => {
    document.getElementById("confidence-bar").style.width = data.akurasi;
  }, 300);
  
  document.getElementById("harvest-estimate").innerHTML = data.estimasi;
}

async function saveResult() {
  if (!currentPredictionData) {
    showToast("❌ Tidak ada data untuk disimpan.");
    return;
  }

  const cleanDataToSave = {
      ...currentPredictionData,
      estimasi: document.getElementById("harvest-estimate").innerText.replace(/\n/g, ' | ')
  };

  try {
    const response = await fetch("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cleanDataToSave),
    });

    const result = await response.json();
    if (result.status === "success") {
      showToast("✅ Data berhasil disimpan ke Riwayat!");
      currentPredictionData = null;
      navigateTo("riwayat");
    } else {
      showToast("❌ Gagal menyimpan data: " + result.message);
    }
  } catch (error) {
    console.error(error);
    showToast("❌ Terjadi kesalahan saat menyimpan data.");
  }
}

async function loadAdminStats() {
  try {
    const response = await fetch("/api/admin/stats");
    const result = await response.json();
    if (result.status === "success") {
      const totalUsersElem = document.getElementById("stat-total-users");
      const totalScansElem = document.getElementById("stat-total-scans");
      if (totalUsersElem) totalUsersElem.textContent = result.data.total_users;
      if (totalScansElem) totalScansElem.textContent = result.data.total_scans;
    }
  } catch (error) {
    console.error("Gagal mengambil statistik admin:", error);
  }
}

async function loadHistory() {
  try {
    const response = await fetch("/api/history");
    const result = await response.json();
    if (result.status === "success") renderHistoryUI(result.data);
  } catch (error) {
    console.error("Gagal mengambil riwayat:", error);
  }
}

function renderHistoryUI(historyData) {
  const historyList = document.getElementById("history-list");
  const recentHistory = document.getElementById("recent-history");
  const totalCountElem = document.getElementById("total-history-count");

  if (!historyData || historyData.length === 0) {
    if (totalCountElem) totalCountElem.textContent = "0";

    const emptyHTML = `
          <div class="premium-card rounded-2xl p-8 text-center py-16">
            <div class="bg-white/5 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10">
               <i data-lucide="inbox" class="w-10 h-10 text-gray-500"></i>
            </div>
            <p class="text-gray-400 font-medium">Belum ada riwayat prediksi yang disimpan</p>
          </div>
        `;
    if (historyList) historyList.innerHTML = emptyHTML;
    if (recentHistory)
      recentHistory.innerHTML = `<div class="bg-white/5 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 border border-white/10"><i data-lucide="inbox" class="w-6 h-6 text-gray-500"></i></div><p class="text-xs">Belum ada riwayat prediksi hari ini.</p>`;
    lucide.createIcons();
    return;
  }

  if (totalCountElem) totalCountElem.textContent = historyData.length;

  if (historyList) {
    historyList.innerHTML = historyData
      .map(
        (p) => `
            <div class="premium-card rounded-2xl p-4 hover:border-white/20 transition-colors cursor-pointer group" onclick="this.querySelector('.history-detail').classList.toggle('hidden')">
              
              <!-- TAMPILAN RINGKAS (Atas) -->
              <div class="flex gap-4 items-center">
                <div class="w-20 h-20 sm:w-24 sm:h-24 bg-black/50 rounded-xl flex-shrink-0 flex items-center justify-center border border-white/10 overflow-hidden relative">
                  <img src="${p.image_url}" class="w-full h-full object-cover" onerror="this.src=''; this.parentElement.innerHTML='<i data-lucide=\\'image\\' class=\\'w-8 h-8 text-gray-600\\'></i>'">
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex justify-between items-start mb-1 gap-2">
                    <h4 class="font-medium text-sm sm:text-base text-white leading-snug line-clamp-2 group-hover:text-rose-400 transition-colors">${p.kematangan}</h4>
                    <span class="text-xs font-bold bg-white/10 px-2 py-0.5 rounded text-white flex-shrink-0">${p.akurasi}</span>
                  </div>
                  <p class="text-xs text-gray-500 mb-2 flex items-center gap-1"><i data-lucide="clock" class="w-3 h-3"></i> ${p.waktu_prediksi}</p>
                  
                  <div class="flex justify-between items-center mt-2">
                      <div class="inline-flex items-center gap-1.5 text-xs font-medium text-gray-300 bg-black/30 px-2.5 py-1 rounded-md border border-white/5 truncate max-w-[200px]">
                         <i data-lucide="calendar" class="w-3.5 h-3.5 text-rose-400 flex-shrink-0"></i> 
                         <span class="truncate">${p.estimasi_masa_simpan || "Estimasi"}</span>
                      </div>
                      <p class="text-[10px] text-gray-400 opacity-60 group-hover:opacity-100 transition-opacity flex items-center gap-1 flex-shrink-0">
                         Lihat Detail <i data-lucide="chevron-down" class="w-3 h-3"></i>
                      </p>
                  </div>
                </div>
              </div>
              
              <!-- TAMPILAN DETAIL / GAMBAR BESAR (Bawah, Tersembunyi Default) -->
              <div class="history-detail hidden mt-4 pt-4 border-t border-white/10 animate-[slideUp_0.3s_ease-out_forwards]">
                <p class="text-xs text-gray-400 mb-2 font-medium">Pratinjau Hasil Pemindaian (B-Box):</p>
                <div class="w-full bg-[#0d1117] rounded-xl overflow-hidden border border-white/5 p-2 flex justify-center">
                    <img src="${p.image_url}" class="w-full h-auto object-contain max-h-[500px] rounded-lg">
                </div>
              </div>

            </div>
          `
      )
      .join("");
  }

  if (recentHistory) {
    recentHistory.innerHTML = historyData
      .slice(0, 2)
      .map(
        (p) => `
            <div class="flex gap-3 items-center py-2 border-b border-white/5 last:border-b-0 last:pb-0">
              <div class="w-10 h-10 bg-black/50 rounded-lg flex-shrink-0 border border-white/10 overflow-hidden">
                <img src="${p.image_url}" class="w-full h-full object-cover" onerror="this.style.display='none'">
              </div>
              <div class="flex-1 text-left min-w-0">
                <p class="font-medium text-xs text-white truncate">${p.kematangan}</p>
                <p class="text-[10px] text-gray-500 truncate">${p.waktu_prediksi}</p>
              </div>
              <div class="text-right">
                 <span class="text-[10px] font-bold text-white bg-white/10 px-2 py-1 rounded">${p.akurasi}</span>
              </div>
            </div>
          `
      )
      .join("");
  }
  lucide.createIcons();
}

async function loadGlobalHistory() {
  const tbody = document.getElementById("global-history-body");
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="6" class="text-center p-8 text-gray-400">Memuat data dari database... <i data-lucide="loader-2" class="w-5 h-5 animate-spin inline-block ml-2"></i></td></tr>`;
  lucide.createIcons();

  try {
    const response = await fetch("/api/admin/history");
    const result = await response.json();

    if (result.status === "success") renderGlobalHistoryUI(result.data);
    else
      tbody.innerHTML = `<tr><td colspan="6" class="text-center p-4 text-rose-400">Gagal memuat data: ${result.message}</td></tr>`;
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center p-4 text-rose-400">Terjadi kesalahan koneksi ke server.</td></tr>`;
  }
}

function renderGlobalHistoryUI(data) {
  const tbody = document.getElementById("global-history-body");
  if (!tbody) return;

  if (!data || data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center p-8 text-gray-400">Belum ada aktivitas pemindaian tomat di sistem.</td></tr>`;
    return;
  }

  tbody.innerHTML = data
    .map((item, index) => {
      const waktuSplit = item.waktu_deteksi_format
        ? item.waktu_deteksi_format.split(", ")
        : ["-", "-"];
      const tanggal = waktuSplit[0] || "-";
      const jam = waktuSplit[1] ? waktuSplit[1] + " WIB" : "-";

      return `
        <tr class="border-b border-white/5 hover:bg-white/5 transition-colors">
            <td class="p-4 text-center text-gray-400">${index + 1}</td>
            <td class="p-4"><p class="font-medium text-white">${item.nama_lengkap}</p><p class="text-xs text-gray-500">${item.username}</p></td>
            <td class="p-4 text-gray-300"><p>${tanggal}</p><p class="text-xs text-gray-500">${jam}</p></td>
            <td class="p-4"><div class="w-12 h-12 rounded-lg bg-black/50 border border-white/10 flex items-center justify-center overflow-hidden"><img src="${item.image_url}" class="w-full h-full object-cover" onerror="this.src=''; this.parentElement.innerHTML='<i data-lucide=\\'image\\' class=\\'w-5 h-5 text-gray-500\\'></i>'"></div></td>
            <td class="p-4"><p class="font-medium text-white text-xs mb-1 line-clamp-2">${item.hasil_klasifikasi}</p><span class="bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded text-[10px] font-medium border border-rose-500/20 inline-block mt-1">Akurasi: ${item.tingkat_kepercayaan}</span><div class="bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded text-[10px] font-medium border border-orange-500/20 mt-1 inline-block truncate max-w-[150px]" title="${item.estimasi_masa_simpan}">${item.estimasi_masa_simpan || "Estimasi"}</div></td>
            <td class="p-4 text-center">
                <button onclick="openDeleteHistoryModal(${item.id_riwayat})" class="p-2 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg text-rose-400 hover:text-rose-300 transition-colors" title="Hapus Riwayat"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </td>
        </tr>`;
    })
    .join("");
  lucide.createIcons();
}

function showToast(message) {
  const oldToast = document.querySelector(".toast");
  if (oldToast) oldToast.remove();

  const toast = document.createElement("div");
  toast.className =
    "toast fixed top-6 left-1/2 -translate-x-1/2 bg-[#161b22] border border-white/10 text-white px-6 py-3 rounded-full shadow-2xl z-[100] font-medium flex items-center gap-2";
  toast.innerHTML = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "slideUp 0.3s ease-out reverse forwards";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

let webcamStream = null;

async function openWebcamModal() {
  const modal = document.getElementById("webcam-modal");
  const video = document.getElementById("webcam-video");
  const loading = document.getElementById("webcam-loading");

  if (!modal || !video || !loading) return;

  modal.classList.remove("hidden");
  video.classList.add("hidden");
  loading.style.display = "flex";

  try {
    webcamStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
  } catch (err) {
    try {
      webcamStream = await navigator.mediaDevices.getUserMedia({ video: true });
    } catch (errFallback) {
      console.error("Error akses kamera:", errFallback);
      loading.innerHTML =
        '<p class="text-rose-400 text-sm text-center px-4">Kamera tidak dapat diakses.<br>Pastikan Anda telah memberikan izin (Allow) pada browser.</p>';
      return;
    }
  }

  video.srcObject = webcamStream;
  video.onloadedmetadata = () => {
    loading.style.display = "none";
    video.classList.remove("hidden");
  };
}

function closeWebcamModal() {
  const modal = document.getElementById("webcam-modal");
  if (modal) modal.classList.add("hidden");

  if (webcamStream) {
    webcamStream.getTracks().forEach((track) => track.stop());
    webcamStream = null;
  }
}

function captureWebcam() {
  const video = document.getElementById("webcam-video");
  const canvas = document.getElementById("webcam-canvas");

  if (!webcamStream || !video || !canvas) return;

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  canvas.toBlob(
    (blob) => {
      const file = new File([blob], "webcam_capture.jpg", {
        type: "image/jpeg",
      });
      const mockEvent = { target: { files: [file], value: "" } };

      closeWebcamModal();
      handleImageUpload(mockEvent);
    },
    "image/jpeg",
    0.9,
  );
}

function openDeleteHistoryModal(id) {
  historyIdToDelete = id;
  document.getElementById("modal-delete-history").classList.remove("hidden");
}

async function executeDeleteHistory() {
  if (!historyIdToDelete) return;

  try {
    const response = await fetch(`/api/admin/history/${historyIdToDelete}`, {
      method: "DELETE",
    });

    const result = await response.json();

    if (result.status === "success") {
      showToast("✅ Data riwayat berhasil dihapus secara permanen!");
      loadGlobalHistory();
    } else {
      showToast("❌ Gagal menghapus: " + result.message);
    }
  } catch (error) {
    console.error(error);
    showToast("❌ Terjadi kesalahan saat menghapus data.");
  } finally {
    document.getElementById("modal-delete-history").classList.add("hidden");
    historyIdToDelete = null;
  }
}

async function loadAdminUsers() {
  const tbody = document.getElementById("user-table-body");
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="6" class="text-center p-8 text-gray-400">Memuat data pengguna... <i data-lucide="loader-2" class="w-5 h-5 animate-spin inline-block ml-2"></i></td></tr>`;
  lucide.createIcons();

  try {
    const response = await fetch("/api/admin/users");
    const result = await response.json();

    if (result.status === "success") renderAdminUsersUI(result.data);
    else
      tbody.innerHTML = `<tr><td colspan="6" class="text-center p-4 text-rose-400">Gagal memuat data: ${result.message}</td></tr>`;
  } catch (error) {
    console.error("Gagal mengambil data user:", error);
    tbody.innerHTML = `<tr><td colspan="6" class="text-center p-4 text-rose-400">Terjadi kesalahan koneksi ke server.</td></tr>`;
  }
}

function renderAdminUsersUI(users) {
  const tbody = document.getElementById("user-table-body");
  if (!tbody) return;

  if (!users || users.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center p-8 text-gray-400">Belum ada data pengguna.</td></tr>`;
    return;
  }

  tbody.innerHTML = users
    .map((user, index) => {
      const roleBadge =
        user.role === "admin"
          ? `<span class="bg-rose-500/20 text-rose-400 px-3 py-1 rounded-full text-xs font-medium border border-rose-500/20">Admin</span>`
          : `<span class="bg-blue-500/20 text-blue-400 px-3 py-1 rounded-full text-xs font-medium border border-blue-500/20">Pedagang</span>`;

      const statusBadge =
        user.status_akun === "aktif"
          ? `<span class="bg-green-500/20 text-green-400 px-3 py-1 rounded-full text-xs font-medium border border-green-500/20">Aktif</span>`
          : `<span class="bg-gray-500/20 text-gray-400 px-3 py-1 rounded-full text-xs font-medium border border-gray-500/20">Nonaktif</span>`;

      return `
        <tr class="border-b border-white/5 hover:bg-white/5 transition-colors">
            <td class="p-4 text-center text-gray-400">${index + 1}</td>
            <td class="p-4 font-medium text-white">${user.nama_lengkap}</td>
            <td class="p-4 text-gray-400">${user.username}</td>
            <td class="p-4 text-center">${roleBadge}</td>
            <td class="p-4 text-center">${statusBadge}</td>
            <td class="p-4 flex items-center justify-center gap-2">
                <button onclick="document.getElementById('edit-user-${user.id_user}').classList.toggle('hidden')" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-white text-xs font-medium shadow-md transition-colors flex items-center gap-1.5" title="Edit Data">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit
                </button>
                <button onclick="deleteUser(${user.id_user})" class="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 rounded-lg text-white text-xs font-medium shadow-md transition-colors flex items-center gap-1.5" title="Hapus Akun">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Hapus
                </button>
            </td>
        </tr>
        <tr id="edit-user-${user.id_user}" class="hidden bg-black/40 border-b border-white/10">
            <td colspan="6" class="p-0">
                <div class="p-5 border-l-4 border-blue-500 animate-slide-up">
                    <div class="flex items-center gap-2 mb-4 text-blue-400 font-medium text-sm">
                        <i data-lucide="pencil" class="w-4 h-4"></i> Mengedit Data: ${user.nama_lengkap}
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-400 mb-1">Nama Lengkap</label>
                            <input type="text" id="edit-nama-${user.id_user}" value="${user.nama_lengkap}" class="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-400 mb-1">No. WA / Username</label>
                            <input type="text" id="edit-username-${user.id_user}" value="${user.username}" class="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-400 mb-1">Password Baru (Opsional)</label>
                            <input type="password" id="edit-password-${user.id_user}" placeholder="Kosongkan jika tidak diubah" class="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-400 mb-1">Hak Akses</label>
                            <select id="edit-role-${user.id_user}" class="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
                                <option value="pedagang" ${user.role === "pedagang" ? "selected" : ""}>Pedagang</option>
                                <option value="admin" ${user.role === "admin" ? "selected" : ""}>Admin</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-400 mb-1">Status Akun</label>
                            <select id="edit-status-${user.id_user}" class="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
                                <option value="aktif" ${user.status_akun === "aktif" ? "selected" : ""}>Aktif</option>
                                <option value="nonaktif" ${user.status_akun === "nonaktif" ? "selected" : ""}>Nonaktif</option>
                            </select>
                        </div>
                        <div class="flex items-end gap-2">
                            <button onclick="document.getElementById('edit-user-${user.id_user}').classList.add('hidden')" class="px-4 py-2 w-1/2 bg-white/5 hover:bg-white/10 rounded-lg text-gray-300 text-sm font-medium transition-colors border border-white/10">Batal</button>
                            <button onclick="updateUser(${user.id_user})" class="px-4 py-2 w-1/2 bg-blue-600 hover:bg-blue-500 rounded-lg text-white text-sm font-medium shadow-md shadow-blue-500/20 transition-colors">Simpan</button>
                        </div>
                    </div>
                </div>
            </td>
        </tr>`;
    })
    .join("");

  lucide.createIcons();
}

async function addUser() {
  const nama_lengkap = document.getElementById("add-nama").value;
  const username = document.getElementById("add-username").value;
  const password = document.getElementById("add-password").value;
  const role = document.getElementById("add-role").value;
  const status_akun = document.getElementById("add-status").value;

  if (!nama_lengkap || !username || !password) {
    showToast("❌ Mohon lengkapi Nama, Username, dan Password!");
    return;
  }

  try {
    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nama_lengkap,
        username,
        password,
        role,
        status_akun,
      }),
    });
    const result = await response.json();
    if (result.status === "success") {
      showToast("✅ " + result.message);
      document.getElementById("form-tambah-user").classList.add("hidden");
      document.getElementById("add-nama").value = "";
      document.getElementById("add-username").value = "";
      document.getElementById("add-password").value = "";
      loadAdminUsers();
    } else {
      showToast("❌ " + result.message);
    }
  } catch (e) {
    showToast("❌ Terjadi kesalahan saat menyimpan data pengguna.");
  }
}

async function updateUser(id) {
  const nama_lengkap = document.getElementById(`edit-nama-${id}`).value;
  const username = document.getElementById(`edit-username-${id}`).value;
  const password = document.getElementById(`edit-password-${id}`).value;
  const role = document.getElementById(`edit-role-${id}`).value;
  const status_akun = document.getElementById(`edit-status-${id}`).value;

  if (!nama_lengkap || !username) {
    showToast("❌ Nama dan Username tidak boleh kosong!");
    return;
  }

  try {
    const response = await fetch(`/api/admin/users/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nama_lengkap,
        username,
        password,
        role,
        status_akun,
      }),
    });
    const result = await response.json();
    if (result.status === "success") {
      showToast("✅ " + result.message);
      loadAdminUsers();
    } else {
      showToast("❌ " + result.message);
    }
  } catch (e) {
    showToast("❌ Terjadi kesalahan saat memperbarui data.");
  }
}

async function deleteUser(id) {
  if (
    !confirm("Apakah Anda yakin ingin menghapus pengguna ini secara permanen?")
  )
    return;

  try {
    const response = await fetch(`/api/admin/users/${id}`, {
      method: "DELETE",
    });
    const result = await response.json();

    if (result.status === "success") {
      showToast("✅ " + result.message);
      loadAdminUsers();
    } else {
      showToast("❌ " + result.message);
    }
  } catch (e) {
    showToast("❌ Terjadi kesalahan saat menghapus data.");
  }
}