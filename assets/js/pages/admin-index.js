/*
  داشبورد ادمین: شش گزارش آماری R1 تا R6 (FR-28)
  گزارش‌ها از داده‌ی موجود محاسبه می‌شوند (BR-33). فقط شناسه، دسته‌بندی و تعداد نمایش داده می‌شود؛
  عنوان یا محتوای مقاله‌ها هرگز نمایش داده نمی‌شود.
*/
PM.ready(function () {
  var f = document.getElementById("repFilter");
  var charts = {};
  var COLORS = ["#3b5bdb", "#f59f00", "#2f9e44", "#e03131", "#7048e8", "#0c8599", "#868e96"];
  Chart.defaults.font.family = "Vazirmatn, Tahoma, sans-serif";

  f.categoryId.innerHTML = '<option value="">همه</option>' + PM.db.categories.map(function (c) {
    return '<option value="' + c.id + '">' + PM.esc(c.name) + "</option>";
  }).join("");

  /* ---------- ابزارهای محاسبه ---------- */
  // تاریخ مرجع = جدیدترین تاریخ ثبت‌شده در داده‌ها (برای ثابت‌ماندن نمودارها)
  function refDate() {
    var max = "";
    ["users", "articles", "shares", "comments", "summaries"].forEach(function (t) {
      PM.db[t].forEach(function (r) { if (r.createdAt > max) max = r.createdAt; });
    });
    return new Date(max);
  }
  function monthKey(d) { return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0"); }
  function monthsList(n, ref) {
    var out = [];
    for (var i = n - 1; i >= 0; i--) out.push(monthKey(new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - i, 1))));
    return out;
  }
  function startOf(months, ref) {
    return months === 0 ? "" : new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - months + 1, 1)).toISOString();
  }
  function catName(id) { var c = PM.byId("categories", id); return c ? c.name : "—"; }
  function median(a) {
    if (!a.length) return 0;
    var s = a.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function round1(x) { return Math.round(x * 10) / 10; }
  function days(a, b) { return (new Date(b) - new Date(a)) / 86400000; }

  /* ---------- شش گزارش (ساختار خروجی مطابق API فاز ۱) ---------- */
  function R1(months, ref) {
    var keys = monthsList(months || 12, ref);
    var rows = keys.map(function (k) {
      return { month: k, newUsers: PM.db.users.filter(function (u) { return u.role === "USER" && monthKey(new Date(u.createdAt)) === k; }).length };
    });
    var users = PM.db.users.filter(function (u) { return u.role === "USER"; });
    return { rows: rows, active: users.filter(function (u) { return u.isActive; }).length, inactive: users.filter(function (u) { return !u.isActive; }).length };
  }
  function R2(start) {
    var arts = PM.db.articles.filter(function (a) { return !start || a.createdAt >= start; });
    var total = arts.length;
    return PM.db.categories.map(function (c) {
      var n = arts.filter(function (a) { return a.categoryId === c.id; }).length;
      return { categoryId: c.id, categoryName: c.name, count: n, percent: total ? round1(n * 100 / total) : 0 };
    }).sort(function (a, b) { return b.count - a.count; });
  }
  function R3(catId) {
    return PM.db.categories.filter(function (c) { return !catId || c.id === catId; }).map(function (c) {
      var items = PM.db.readingItems.filter(function (r) { var a = PM.byId("articles", r.articleId); return a && a.categoryId === c.id; });
      var q = items.filter(function (r) { return r.status === "QUEUED"; }).length;
      var rd = items.filter(function (r) { return r.status === "READING"; }).length;
      var dn = items.filter(function (r) { return r.status === "DONE"; }).length;
      return { categoryId: c.id, categoryName: c.name, queued: q, reading: rd, done: dn, completionRate: items.length ? round1(dn * 100 / items.length) : 0 };
    });
  }
  function R4(start, top) {
    return PM.db.users.filter(function (u) { return u.role === "USER"; }).map(function (u) {
      function cnt(t) { return PM.db[t].filter(function (r) { return r.authorId === u.id && (!start || r.createdAt >= start); }).length; }
      var arts = PM.db.articles.filter(function (a) { return a.ownerId === u.id && (!start || a.createdAt >= start); }).length;
      var s = cnt("summaries"), c = cnt("comments");
      return { userId: u.id, username: u.username, articles: arts, summaries: s, comments: c, total: arts + s + c };
    }).sort(function (a, b) { return b.total - a.total; }).slice(0, top);
  }
  function R5(months, ref) {
    var keys = monthsList(months || 12, ref);
    var byMonth = keys.map(function (k) {
      return { month: k, count: PM.db.shares.filter(function (s) { return monthKey(new Date(s.createdAt)) === k; }).length };
    });
    var view = PM.db.shares.filter(function (s) { return s.permission === "VIEW"; }).length;
    var top = {};
    PM.db.shares.forEach(function (s) { top[s.articleId] = (top[s.articleId] || 0) + 1; });
    var topArticles = Object.keys(top).map(function (id) {
      var a = PM.byId("articles", id);
      return { articleId: Number(id), categoryName: a ? catName(a.categoryId) : "—", recipients: top[id] };
    }).sort(function (a, b) { return b.recipients - a.recipients; }).slice(0, 10);
    return { byMonth: byMonth, permissionRatio: { VIEW: view, COMMENT: PM.db.shares.length - view }, topArticles: topArticles };
  }
  function R6(catId, start) {
    return PM.db.categories.filter(function (c) { return !catId || c.id === catId; }).map(function (c) {
      var d = PM.db.readingItems.filter(function (r) {
        var a = PM.byId("articles", r.articleId);
        return r.status === "DONE" && r.startedAt && r.finishedAt && a && a.categoryId === c.id && (!start || r.finishedAt >= start);
      }).map(function (r) { return days(r.startedAt, r.finishedAt); });
      var avg = d.length ? d.reduce(function (x, y) { return x + y; }, 0) / d.length : 0;
      return { categoryId: c.id, categoryName: c.name, avgDays: round1(avg), medianDays: round1(median(d)), samples: d.length };
    });
  }

  /* ---------- نمایش ---------- */
  function table(head, rows) {
    return '<div class="table-responsive"><table class="table table-sm table-striped mb-0"><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" + (rows.length ? rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("")
        : '<tr><td colspan="' + head.length + '" class="text-center text-muted">داده‌ای نیست</td></tr>') + "</tbody></table></div>";
  }
  function draw(id, cfg) {
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(document.getElementById(id), cfg);
  }
  var baseOpts = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } };

  function render() {
    var months = Number(f.months.value);
    var ref = refDate();
    var start = startOf(months, ref);
    var catId = f.categoryId.value ? Number(f.categoryId.value) : 0;
    var top = Math.min(50, Math.max(1, Number(f.top.value) || 10));
    f.top.value = top;

    var r1 = R1(months || 12, ref);
    draw("c1", { type: "line", data: { labels: r1.rows.map(function (r) { return r.month; }), datasets: [{ label: "ثبت‌نام جدید", data: r1.rows.map(function (r) { return r.newUsers; }), borderColor: COLORS[0], backgroundColor: "rgba(59,91,219,.15)", fill: true, tension: .3 }] },
      options: Object.assign({}, baseOpts, { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }) });
    document.getElementById("t1").innerHTML = '<p class="small mb-2">کاربران فعال: <strong>' + PM.num(r1.active) + "</strong> — غیرفعال: <strong>" + PM.num(r1.inactive) + "</strong></p>" +
      table(["ماه", "ثبت‌نام جدید"], r1.rows.map(function (r) { return [r.month, PM.num(r.newUsers)]; }));

    var r2 = R2(start);
    draw("c2", { type: "bar", data: { labels: r2.map(function (r) { return r.categoryName; }), datasets: [{ data: r2.map(function (r) { return r.count; }), backgroundColor: COLORS[0] }] },
      options: Object.assign({}, baseOpts, { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }) });
    document.getElementById("t2").innerHTML = table(["دسته‌بندی", "تعداد", "درصد"], r2.map(function (r) { return [PM.esc(r.categoryName), PM.num(r.count), PM.num(r.percent) + "٪"]; }));

    var r3 = R3(catId);
    draw("c3", { type: "bar", data: { labels: r3.map(function (r) { return r.categoryName; }), datasets: [
      { label: "در صف", data: r3.map(function (r) { return r.queued; }), backgroundColor: "#868e96" },
      { label: "در حال مطالعه", data: r3.map(function (r) { return r.reading; }), backgroundColor: COLORS[0] },
      { label: "تمام‌شده", data: r3.map(function (r) { return r.done; }), backgroundColor: COLORS[2] }] },
      options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
    document.getElementById("t3").innerHTML = table(["دسته‌بندی", "صف", "در حال مطالعه", "تمام‌شده", "نرخ تکمیل"],
      r3.map(function (r) { return [PM.esc(r.categoryName), PM.num(r.queued), PM.num(r.reading), PM.num(r.done), PM.num(r.completionRate) + "٪"]; }));

    var r4 = R4(start, top);
    document.getElementById("t4").innerHTML = table(["#", "نام کاربری", "مقاله", "خلاصه", "نظر", "مجموع"],
      r4.map(function (r, i) { return [PM.num(i + 1), '<span class="ltr d-inline-block">' + PM.esc(r.username) + "</span>", PM.num(r.articles), PM.num(r.summaries), PM.num(r.comments), "<strong>" + PM.num(r.total) + "</strong>"]; }));

    var r5 = R5(months || 12, ref);
    draw("c5", { type: "bar", data: { labels: r5.byMonth.map(function (r) { return r.month; }), datasets: [{ data: r5.byMonth.map(function (r) { return r.count; }), backgroundColor: COLORS[3] }] },
      options: Object.assign({}, baseOpts, { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }) });
    document.getElementById("t5").innerHTML = '<p class="small mb-2">سطح «مشاهده»: <strong>' + PM.num(r5.permissionRatio.VIEW) + "</strong> — «مشاهده و نظر»: <strong>" + PM.num(r5.permissionRatio.COMMENT) + "</strong></p>" +
      table(["شناسه‌ی مقاله", "دسته‌بندی", "تعداد گیرنده"], r5.topArticles.map(function (r) { return [PM.num(r.articleId), PM.esc(r.categoryName), PM.num(r.recipients)]; }));

    var r6 = R6(catId, start);
    document.getElementById("t6").innerHTML = table(["دسته‌بندی", "میانگین (روز)", "میانه (روز)", "تعداد نمونه"],
      r6.map(function (r) { return [PM.esc(r.categoryName), PM.num(r.avgDays), PM.num(r.medianDays), PM.num(r.samples)]; }));

    document.getElementById("kUsers").textContent = PM.num(PM.db.users.length);
    document.getElementById("kArticles").textContent = PM.num(PM.db.articles.length);
    document.getElementById("kShares").textContent = PM.num(PM.db.shares.length);
    document.getElementById("kComments").textContent = PM.num(PM.db.comments.length);
  }

  f.addEventListener("input", render);
  f.addEventListener("submit", function (e) { e.preventDefault(); });
  render();
});
