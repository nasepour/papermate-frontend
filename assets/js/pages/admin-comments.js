/* نظارت بر نظرها (FR-27) — ادمین عنوان مقاله را نمی‌بیند، فقط شناسه و دسته‌بندی */
PM.ready(function () {
  var PER = 6, page = 1;
  var f = document.getElementById("cmFilter");
  var list = document.getElementById("cmList");
  var pager = document.getElementById("pager");

  f.categoryId.innerHTML = '<option value="">همه</option>' + PM.db.categories.map(function (c) {
    return '<option value="' + c.id + '">' + PM.esc(c.name) + "</option>";
  }).join("");

  function rows() {
    var q = f.q.value.trim().toLowerCase();
    return PM.db.comments.filter(function (c) {
      var a = PM.byId("articles", c.articleId);
      var u = PM.byId("users", c.authorId);
      if (q && (c.content + " " + (u ? u.username : "")).toLowerCase().indexOf(q) < 0) return false;
      if (f.categoryId.value && (!a || a.categoryId !== Number(f.categoryId.value))) return false;
      if (f.rating.value === "ANY" && !c.rating) return false;
      if (f.rating.value && f.rating.value !== "ANY" && c.rating !== Number(f.rating.value)) return false;
      return true;
    }).sort(function (x, y) { return y.createdAt.localeCompare(x.createdAt); });
  }

  function render() {
    var info = PM.paginate(rows(), page, PER);
    page = info.page;
    document.getElementById("cmCount").textContent = PM.num(info.total) + " نظر";
    list.innerHTML = info.total ? info.rows.map(function (c) {
      var a = PM.byId("articles", c.articleId);
      var cat = a ? PM.byId("categories", a.categoryId) : null;
      var u = PM.byId("users", c.authorId);
      return '<div class="card mb-2"><div class="card-body"><div class="d-flex flex-wrap justify-content-between gap-2 mb-1">' +
        '<div class="small text-muted">مقاله‌ی شماره‌ی ' + PM.num(c.articleId) + " · " + PM.esc(cat ? cat.name : "—") + " · نویسنده: <strong>" + PM.esc(u ? u.username : "؟") + "</strong> · " + PM.fmtDate(c.createdAt) +
        (c.isEdited ? ' <span class="badge text-bg-light border">ویرایش‌شده</span>' : "") + (c.rating ? ' <span class="stars">' + PM.stars(c.rating) + "</span>" : "") + "</div>" +
        '<button class="btn btn-sm btn-outline-danger" data-id="' + c.id + '">حذف نظر</button></div><div class="pre-wrap">' + PM.esc(c.content) + "</div></div></div>";
    }).join("") : '<div class="alert alert-info">نظری با این شرایط پیدا نشد.</div>';
    PM.renderPager(pager, info, function (p) { page = p; render(); });
  }

  f.addEventListener("input", function () { page = 1; render(); });
  f.addEventListener("submit", function (e) { e.preventDefault(); });
  list.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-id]");
    if (!b) return;
    PM.confirm({ title: "حذف نظر نامناسب", message: "این نظر برای همیشه حذف می‌شود و قابل بازیابی نیست.", okText: "حذف" }).then(function (ok) {
      if (!ok) return;
      PM.remove("comments", function (c) { return c.id === Number(b.dataset.id); });
      PM.save(); PM.toast("نظر حذف شد."); render();
    });
  });
  render();
});
