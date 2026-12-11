/* کتابخانه‌ی من: فهرست، جستجو، فیلتر، صفحه‌بندی (FR-07 تا FR-09، FR-06، FR-10) */
PM.ready(function (user) {
  var PER_PAGE = 6;
  var page = 1;
  var f = document.getElementById("filterForm");
  var list = document.getElementById("list");
  var pager = document.getElementById("pager");
  var count = document.getElementById("count");

  // گزینه‌های دسته‌بندی و سال
  f.categoryId.innerHTML = '<option value="">همه</option>' + PM.db.categories.map(function (c) {
    return '<option value="' + c.id + '">' + PM.esc(c.name) + (c.isActive ? "" : " (غیرفعال)") + "</option>";
  }).join("");
  var years = {};
  PM.accessibleArticles(user).forEach(function (a) { years[a.year] = 1; });
  f.year.innerHTML = '<option value="">همه</option>' + Object.keys(years).sort(function (a, b) { return b - a; })
    .map(function (y) { return '<option value="' + y + '">' + PM.esc(y) + "</option>"; }).join("");

  function mySummaryText(a) {
    var s = PM.db.summaries.find(function (x) { return x.articleId === a.id && x.authorId === user.id; });
    return s ? s.content : "";
  }

  function filtered() {
    var q = f.q.value.trim().toLowerCase();
    return PM.accessibleArticles(user).filter(function (a) {
      var level = PM.accessLevel(user, a);
      var item = PM.readingItem(user.id, a.id);
      if (q) {
        var hay = [a.title, a.authors, a.doi, a.keywords, a.abstract, mySummaryText(a)].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      if (f.categoryId.value && a.categoryId !== Number(f.categoryId.value)) return false;
      if (f.year.value && a.year !== Number(f.year.value)) return false;
      if (f.owner.value === "MINE" && level !== "OWNER") return false;
      if (f.owner.value === "SHARED" && level === "OWNER") return false;
      if (f.status.value === "NONE" && item) return false;
      if (f.status.value && f.status.value !== "NONE" && (!item || item.status !== f.status.value)) return false;
      return true;
    }).sort(function (x, y) { return y.updatedAt.localeCompare(x.updatedAt); });
  }

  function render() {
    var all = filtered();
    var info = PM.paginate(all, page, PER_PAGE);
    page = info.page;
    count.textContent = PM.num(info.total) + " مقاله یافت شد";
    if (!info.total) {
      list.innerHTML = '<div class="col-12"><div class="alert alert-info mb-0">مقاله‌ای با این شرایط پیدا نشد. فیلترها را تغییر دهید یا ' +
        '<a href="article-form.html">مقاله‌ی جدید ثبت کنید</a>.</div></div>';
    } else {
      list.innerHTML = info.rows.map(card).join("");
    }
    PM.renderPager(pager, info, function (p) { page = p; render(); });
  }

  function card(a) {
    var level = PM.accessLevel(user, a);
    var cat = PM.byId("categories", a.categoryId);
    var owner = PM.byId("users", a.ownerId);
    var item = PM.readingItem(user.id, a.id);
    var own = level === "OWNER";
    var badge = own ? '<span class="badge text-bg-primary">مال من</span>'
      : '<span class="badge text-bg-info">اشتراکی از ' + PM.esc(owner.fullName) + " — " + PM.PERM[level] + "</span>";
    var st = item ? '<span class="badge ' + PM.STATUS[item.status].cls + '">' + PM.STATUS[item.status].label + "</span>"
      : '<span class="badge text-bg-light border text-muted">در فهرست مطالعه نیست</span>';
    var btns = '<a class="btn btn-sm btn-primary" href="article.html?id=' + a.id + '">جزئیات</a>';
    if (!item) btns += ' <button class="btn btn-sm btn-outline-primary" data-act="add" data-id="' + a.id + '">افزودن به فهرست مطالعه</button>';
    if (own) {
      btns += ' <a class="btn btn-sm btn-outline-secondary" href="article-form.html?id=' + a.id + '">ویرایش</a>' +
        ' <button class="btn btn-sm btn-outline-danger" data-act="del" data-id="' + a.id + '">حذف</button>';
    }
    return '<div class="col-12 col-lg-6"><div class="card card-hover h-100"><div class="card-body d-flex flex-column">' +
      '<a class="article-title h6 mb-1 ltr" href="article.html?id=' + a.id + '">' + PM.esc(a.title) + "</a>" +
      '<div class="text-muted small mb-2 ltr">' + PM.esc(a.authors) + " · " + PM.esc(a.year) + "</div>" +
      '<div class="d-flex flex-wrap gap-1 mb-3"><span class="badge text-bg-light border">' + PM.esc(cat ? cat.name : "—") + "</span>" +
      (cat && !cat.isActive ? '<span class="badge text-bg-warning">دسته غیرفعال</span>' : "") + badge + st + "</div>" +
      '<div class="mt-auto d-flex flex-wrap gap-1">' + btns + "</div></div></div></div>";
  }

  f.addEventListener("input", function () { page = 1; render(); });
  f.addEventListener("submit", function (e) { e.preventDefault(); });
  document.getElementById("btnClear").addEventListener("click", function () { f.reset(); page = 1; render(); });

  list.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var a = PM.byId("articles", b.dataset.id);
    if (b.dataset.act === "add") {
      var r = PM.addToReading(user, a);
      PM.toast(r.msg, r.ok ? "success" : "warning");
      render();
    } else if (b.dataset.act === "del") {
      PM.confirm({ title: "حذف مقاله", message: "«" + a.title + "» برای همیشه حذف می‌شود؛ همراه با اشتراک‌ها، نظرها، خلاصه‌ها (و ضمیمه‌ها)، یادداشت‌ها و آیتم‌های فهرست مطالعه‌ی همه‌ی کاربران. این کار برگشت‌پذیر نیست.", okText: "حذف دائمی" })
        .then(function (ok) {
          if (!ok) return;
          PM.deleteArticle(a.id);
          PM.toast("مقاله حذف شد.");
          render();
        });
    }
  });

  render();
});
