/* اشتراکی با من (FR-18، FR-19) — ترک اشتراک با تأیید (BR-18، BR-33) */
PM.ready(function (user) {
  var PER = 6, page = 1;
  var f = document.getElementById("shFilter");
  var body = document.getElementById("shBody");
  var pager = document.getElementById("pager");
  var note = document.getElementById("hiddenNote");

  function rows() {
    var q = f.q.value.trim().toLowerCase();
    var out = [], hidden = 0;
    PM.db.shares.filter(function (s) { return s.recipientId === user.id; }).forEach(function (s) {
      var a = PM.byId("articles", s.articleId);
      var o = a ? PM.byId("users", a.ownerId) : null;
      if (!a || !o) return;
      if (!o.isActive) { hidden++; return; }
      if (q && a.title.toLowerCase().indexOf(q) < 0) return;
      if (f.permission.value && s.permission !== f.permission.value) return;
      out.push({ s: s, a: a, o: o });
    });
    note.hidden = !hidden;
    note.textContent = PM.num(hidden) + " مقاله‌ی اشتراکی چون صاحب آن‌ها موقتاً غیرفعال است در دسترس نیست (BR-03).";
    return out.sort(function (x, y) { return y.s.createdAt.localeCompare(x.s.createdAt); });
  }

  function render() {
    var info = PM.paginate(rows(), page, PER);
    page = info.page;
    if (!info.total) {
      body.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">مقاله‌ی اشتراکی‌ای پیدا نشد.</td></tr>';
    } else {
      body.innerHTML = info.rows.map(function (r) {
        var it = PM.readingItem(user.id, r.a.id);
        return '<tr><td><a class="article-title ltr d-inline-block" href="article.html?id=' + r.a.id + '">' + PM.esc(r.a.title) + "</a></td>" +
          "<td>" + PM.esc(r.o.fullName) + '</td><td><span class="badge text-bg-info">' + PM.PERM[r.s.permission] + "</span></td>" +
          "<td>" + PM.fmtDate(r.s.createdAt) + "</td><td>" +
          (it ? '<span class="badge ' + PM.STATUS[it.status].cls + '">' + PM.STATUS[it.status].label + "</span>" : '<span class="text-muted small">در فهرست نیست</span>') +
          '</td><td class="text-nowrap"><a class="btn btn-sm btn-primary" href="article.html?id=' + r.a.id + '">باز کردن</a> ' +
          (it ? "" : '<button class="btn btn-sm btn-outline-primary" data-act="add" data-id="' + r.a.id + '">افزودن به فهرست</button> ') +
          '<button class="btn btn-sm btn-outline-danger" data-act="leave" data-id="' + r.s.id + '">ترک اشتراک</button></td></tr>';
      }).join("");
    }
    PM.renderPager(pager, info, function (p) { page = p; render(); });
  }

  f.addEventListener("input", function () { page = 1; render(); });
  f.addEventListener("submit", function (e) { e.preventDefault(); });

  body.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "add") {
      var r = PM.addToReading(user, PM.byId("articles", b.dataset.id));
      PM.toast(r.msg, r.ok ? "success" : "warning");
      render();
    } else {
      var s = PM.byId("shares", b.dataset.id);
      PM.confirm({ title: "ترک اشتراک", message: "با ترک اشتراک، دسترسی شما قطع می‌شود و آیتم فهرست مطالعه، خلاصه‌ها (و ضمیمه‌ها) و یادداشت‌هایتان روی این مقاله حذف می‌شود. نظرهای ثبت‌شده‌ی شما می‌ماند.", okText: "ترک اشتراک" })
        .then(function (ok) {
          if (!ok) return;
          PM.removeShare(s);
          PM.toast("اشتراک را ترک کردید.");
          render();
        });
    }
  });
  render();
});
