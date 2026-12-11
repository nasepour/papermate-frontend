/* مدیریت کاربران (FR-25) — قوانین BR-03 و BR-04 */
PM.ready(function (admin) {
  var PER = 6, page = 1;
  var f = document.getElementById("uFilter");
  var body = document.getElementById("uBody");
  var pager = document.getElementById("pager");

  function rows() {
    var q = f.q.value.trim().toLowerCase();
    return PM.db.users.filter(function (u) {
      if (q && (u.username + " " + u.email + " " + u.fullName).toLowerCase().indexOf(q) < 0) return false;
      if (f.status.value === "ACTIVE" && !u.isActive) return false;
      if (f.status.value === "INACTIVE" && u.isActive) return false;
      return true;
    });
  }
  function activeAdmins() {
    return PM.db.users.filter(function (u) { return u.role === "ADMIN" && u.isActive; }).length;
  }

  function render() {
    var info = PM.paginate(rows(), page, PER);
    page = info.page;
    body.innerHTML = info.total ? info.rows.map(function (u) {
      var self = u.id === admin.id;
      var lastAdmin = u.role === "ADMIN" && u.isActive && activeAdmins() <= 1;
      var blocked = u.isActive && (self || lastAdmin);
      var title = self ? "ادمین نمی‌تواند حساب خودش را غیرفعال کند (BR-04)" : lastAdmin ? "آخرین ادمین فعال را نمی‌توان غیرفعال کرد (BR-04)" : "";
      return "<tr><td>" + PM.esc(u.fullName) + '</td><td class="ltr">' + PM.esc(u.username) + '</td><td class="ltr">' + PM.esc(u.email) + "</td>" +
        '<td><span class="badge ' + (u.role === "ADMIN" ? "text-bg-danger" : "text-bg-secondary") + '">' + (u.role === "ADMIN" ? "ادمین" : "کاربر") + "</span></td>" +
        "<td>" + PM.fmtDate(u.createdAt) + '</td><td><span class="badge ' + (u.isActive ? "text-bg-success" : "text-bg-warning") + '">' + (u.isActive ? "فعال" : "غیرفعال") + "</span></td>" +
        '<td><button class="btn btn-sm ' + (u.isActive ? "btn-outline-danger" : "btn-outline-success") + '" data-id="' + u.id + '" ' + (blocked ? "disabled" : "") +
        ' title="' + title + '">' + (u.isActive ? "غیرفعال‌سازی" : "فعال‌سازی") + "</button></td></tr>";
    }).join("") : '<tr><td colspan="7" class="text-center text-muted py-4">کاربری پیدا نشد.</td></tr>';
    document.getElementById("uCount").textContent = PM.num(info.total) + " کاربر";
    PM.renderPager(pager, info, function (p) { page = p; render(); });
  }

  f.addEventListener("input", function () { page = 1; render(); });
  f.addEventListener("submit", function (e) { e.preventDefault(); });

  body.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-id]");
    if (!b) return;
    var u = PM.byId("users", b.dataset.id);
    if (u.isActive && u.id === admin.id) { PM.toast("ادمین نمی‌تواند حساب خودش را غیرفعال کند.", "error"); return; }
    if (u.isActive && u.role === "ADMIN" && activeAdmins() <= 1) { PM.toast("آخرین ادمین فعال را نمی‌توان غیرفعال کرد.", "error"); return; }
    PM.confirm({
      title: u.isActive ? "غیرفعال‌سازی کاربر" : "فعال‌سازی کاربر",
      message: u.isActive ? "«" + u.fullName + "» دیگر نمی‌تواند وارد شود و مقاله‌هایش برای گیرندگان در دسترس نخواهد بود. داده‌های او حذف نمی‌شود." : "«" + u.fullName + "» دوباره می‌تواند وارد شود.",
      okText: u.isActive ? "غیرفعال‌سازی" : "فعال‌سازی", danger: u.isActive
    }).then(function (ok) {
      if (!ok) return;
      u.isActive = !u.isActive;
      PM.save();
      PM.toast(u.isActive ? "حساب فعال شد." : "حساب غیرفعال شد.");
      render();
    });
  });
  render();
});
