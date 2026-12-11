/*
  هسته‌ی مشترک مقاله‌یار (فاز ۲ — فقط فرانت‌اند)
  - بارگذاری داده‌ی نمایشی (Mock JSON) و نگهداری تغییرات در localStorage
  - نشست ساختگی (ورود/خروج) و کنترل دسترسی بر اساس نقش
  - هدر، فوتر و منوی مشترک
  - ابزارها: پیام (Toast)، پنجره‌ی تأیید، صفحه‌بندی، اعتبارسنجی
  - قوانین کسب‌وکار فاز ۱ که در رابط کاربری اعمال می‌شوند
*/
(function () {
  "use strict";

  var ROOT = document.body.dataset.root || "";
  var DB_KEY = "pm_db_v1";
  var SESSION_KEY = "pm_session_v1";
  var TABLES = ["users", "categories", "articles", "readingItems", "shares",
    "summaries", "summaryAttachments", "notes", "comments"];

  var STATUS = {
    QUEUED: { label: "در صف مطالعه", cls: "text-bg-secondary" },
    READING: { label: "در حال مطالعه", cls: "text-bg-primary" },
    DONE: { label: "تمام‌شده", cls: "text-bg-success" }
  };
  var PERM = { VIEW: "مشاهده", COMMENT: "مشاهده و نظر" };

  var PM = { ROOT: ROOT, db: null, STATUS: STATUS, PERM: PERM };
  window.PM = PM;

  /* ---------- ابزارهای عمومی ---------- */
  PM.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  PM.fmtDate = function (iso) {
    return iso ? new Date(iso).toLocaleDateString("fa-IR") : "—";
  };
  PM.num = function (n) { return Number(n).toLocaleString("fa-IR"); };
  PM.qs = function (name) { return new URLSearchParams(location.search).get(name); };
  PM.now = function () { return new Date().toISOString(); };
  PM.normTitle = function (t) { return String(t).trim().split(/\s+/).join(" ").toLowerCase(); };
  PM.stars = function (n) { return n ? "★".repeat(n) + "☆".repeat(5 - n) : ""; };
  PM.fileSize = function (b) {
    return b >= 1048576 ? PM.num((b / 1048576).toFixed(1)) + " مگابایت" : PM.num(Math.round(b / 1024)) + " کیلوبایت";
  };

  /* ---------- داده ---------- */
  PM.loadDb = function () {
    var saved = localStorage.getItem(DB_KEY);
    if (saved) {
      PM.db = JSON.parse(saved);
      return Promise.resolve();
    }
    return Promise.all(TABLES.map(function (t) {
      return fetch(ROOT + "data/" + t + ".json").then(function (r) {
        if (!r.ok) throw new Error(t);
        return r.json();
      });
    })).then(function (list) {
      PM.db = {};
      TABLES.forEach(function (t, i) { PM.db[t] = list[i]; });
      PM.save();
    });
  };
  PM.save = function () { localStorage.setItem(DB_KEY, JSON.stringify(PM.db)); };
  PM.resetDb = function () {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESSION_KEY);
  };
  PM.nextId = function (table) {
    return PM.db[table].reduce(function (m, r) { return Math.max(m, r.id); }, 0) + 1;
  };
  PM.byId = function (table, id) {
    return PM.db[table].find(function (r) { return r.id === Number(id); }) || null;
  };
  PM.remove = function (table, pred) {
    PM.db[table] = PM.db[table].filter(function (r) { return !pred(r); });
  };

  /* ---------- نشست ---------- */
  PM.currentUser = function () {
    var s = localStorage.getItem(SESSION_KEY);
    if (!s) return null;
    var u = PM.byId("users", JSON.parse(s).userId);
    if (!u || !u.isActive) { localStorage.removeItem(SESSION_KEY); return null; }
    return u;
  };
  PM.login = function (identifier, password) {
    var id = identifier.trim().toLowerCase();
    var u = PM.db.users.find(function (x) {
      return x.username.toLowerCase() === id || x.email.toLowerCase() === id;
    });
    if (!u || u.passwordHash !== "mock$" + password) return { ok: false, msg: "نام کاربری/ایمیل یا رمز عبور درست نیست." };
    if (!u.isActive) return { ok: false, msg: "این حساب غیرفعال شده است و امکان ورود ندارد." };
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: u.id }));
    return { ok: true, user: u };
  };
  PM.logout = function () { localStorage.removeItem(SESSION_KEY); };
  PM.home = function (u) { return ROOT + (u && u.role === "ADMIN" ? "admin/index.html" : "articles.html"); };

  /* ---------- دسترسی و قوانین کسب‌وکار ---------- */
  // سطح دسترسی کاربر به مقاله: OWNER | COMMENT | VIEW | null  (BR-05, BR-03, BR-15)
  PM.accessLevel = function (user, article) {
    if (!user || !article || user.role !== "USER") return null;
    if (article.ownerId === user.id) return "OWNER";
    var owner = PM.byId("users", article.ownerId);
    if (!owner || !owner.isActive) return null;
    var sh = PM.db.shares.find(function (s) { return s.articleId === article.id && s.recipientId === user.id; });
    return sh ? sh.permission : null;
  };
  PM.canComment = function (level) { return level === "OWNER" || level === "COMMENT"; };
  PM.accessibleArticles = function (user) {
    return PM.db.articles.filter(function (a) { return PM.accessLevel(user, a) !== null; });
  };
  PM.readingItem = function (userId, articleId) {
    return PM.db.readingItems.find(function (r) { return r.userId === userId && r.articleId === articleId; }) || null;
  };
  PM.addToReading = function (user, article) {
    if (!PM.accessLevel(user, article)) return { ok: false, msg: "به این مقاله دسترسی ندارید." };
    if (PM.readingItem(user.id, article.id)) return { ok: false, msg: "این مقاله از قبل در فهرست مطالعه‌ی شماست." };
    PM.db.readingItems.push({ id: PM.nextId("readingItems"), userId: user.id, articleId: article.id,
      status: "QUEUED", addedAt: PM.now(), startedAt: null, finishedAt: null });
    PM.save();
    return { ok: true, msg: "مقاله به فهرست مطالعه اضافه شد (در صف مطالعه)." };
  };
  // انتقال‌های مجاز وضعیت مطالعه (BR-29)
  PM.TRANSITIONS = { QUEUED: ["READING"], READING: ["DONE", "QUEUED"], DONE: ["READING"] };
  PM.changeStatus = function (item, to) {
    if (PM.TRANSITIONS[item.status].indexOf(to) < 0) return { ok: false, msg: "این تغییر وضعیت مجاز نیست (انتقال مستقیم از صف به تمام‌شده ممنوع است)." };
    if (to === "READING" && item.status === "QUEUED") item.startedAt = PM.now();
    if (to === "DONE") item.finishedAt = PM.now();
    if (to === "READING" && item.status === "DONE") item.finishedAt = null;
    item.status = to;
    PM.save();
    return { ok: true, msg: "وضعیت مطالعه به «" + STATUS[to].label + "» تغییر کرد." };
  };
  PM.removeSummary = function (summaryId) {
    PM.remove("summaryAttachments", function (x) { return x.summaryId === summaryId; });
    PM.remove("summaries", function (x) { return x.id === summaryId; });
  };
  // لغو یا ترک اشتراک: داده‌های گیرنده حذف می‌شود ولی نظرهایش می‌ماند (BR-18, BR-34)
  PM.removeShare = function (share) {
    var uid = share.recipientId, aid = share.articleId;
    PM.remove("shares", function (x) { return x.id === share.id; });
    PM.remove("readingItems", function (x) { return x.userId === uid && x.articleId === aid; });
    PM.db.summaries.filter(function (s) { return s.articleId === aid && s.authorId === uid; })
      .forEach(function (s) { PM.removeSummary(s.id); });
    PM.remove("notes", function (x) { return x.articleId === aid && x.authorId === uid; });
    PM.save();
  };
  // حذف مقاله و همه‌ی وابسته‌ها (BR-10)
  PM.deleteArticle = function (id) {
    PM.db.summaries.filter(function (s) { return s.articleId === id; })
      .forEach(function (s) { PM.removeSummary(s.id); });
    ["shares", "notes", "comments", "readingItems"].forEach(function (t) {
      PM.remove(t, function (x) { return x.articleId === id; });
    });
    PM.remove("articles", function (x) { return x.id === id; });
    PM.save();
  };

  /* ---------- پیام و پنجره‌ی تأیید ---------- */
  PM.toast = function (msg, type) {
    var box = document.getElementById("toastBox");
    if (!box) {
      box = document.createElement("div");
      box.id = "toastBox";
      box.className = "toast-container position-fixed top-0 start-0 p-3";
      document.body.appendChild(box);
    }
    var cls = { success: "text-bg-success", error: "text-bg-danger", warning: "text-bg-warning", info: "text-bg-primary" }[type || "success"];
    var el = document.createElement("div");
    el.className = "toast align-items-center border-0 " + cls;
    el.setAttribute("role", "alert");
    el.innerHTML = '<div class="d-flex"><div class="toast-body">' + PM.esc(msg) +
      '</div><button type="button" class="btn-close btn-close-white ms-2 m-auto" data-bs-dismiss="toast" aria-label="بستن"></button></div>';
    box.appendChild(el);
    var t = new bootstrap.Toast(el, { delay: 4000 });
    el.addEventListener("hidden.bs.toast", function () { el.remove(); });
    t.show();
  };
  PM.confirm = function (opts) {
    return new Promise(function (resolve) {
      var el = document.createElement("div");
      el.className = "modal fade";
      el.tabIndex = -1;
      el.innerHTML = '<div class="modal-dialog modal-dialog-centered"><div class="modal-content">' +
        '<div class="modal-header"><h2 class="modal-title fs-5">' + PM.esc(opts.title || "تأیید") + '</h2>' +
        '<button type="button" class="btn-close ms-0 me-auto" data-bs-dismiss="modal" aria-label="بستن"></button></div>' +
        '<div class="modal-body">' + PM.esc(opts.message) + '</div>' +
        '<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">انصراف</button>' +
        '<button type="button" class="btn ' + (opts.danger === false ? "btn-primary" : "btn-danger") + '" id="cfOk">' +
        PM.esc(opts.okText || "تأیید") + '</button></div></div></div>';
      document.body.appendChild(el);
      var m = new bootstrap.Modal(el);
      var answer = false;
      el.querySelector("#cfOk").addEventListener("click", function () { answer = true; m.hide(); });
      el.addEventListener("hidden.bs.modal", function () { el.remove(); resolve(answer); });
      m.show();
    });
  };

  /* ---------- صفحه‌بندی ---------- */
  PM.paginate = function (items, page, perPage) {
    var pages = Math.max(1, Math.ceil(items.length / perPage));
    page = Math.min(Math.max(1, page), pages);
    return { rows: items.slice((page - 1) * perPage, page * perPage), page: page, pages: pages, total: items.length };
  };
  PM.renderPager = function (el, info, onGo) {
    if (info.pages <= 1) { el.innerHTML = ""; return; }
    var h = '<nav aria-label="صفحه‌بندی"><ul class="pagination pagination-sm justify-content-center mb-0">';
    h += '<li class="page-item ' + (info.page === 1 ? "disabled" : "") + '"><a class="page-link" href="#" data-p="' + (info.page - 1) + '">قبلی</a></li>';
    for (var i = 1; i <= info.pages; i++) {
      h += '<li class="page-item ' + (i === info.page ? "active" : "") + '"><a class="page-link" href="#" data-p="' + i + '">' + PM.num(i) + '</a></li>';
    }
    h += '<li class="page-item ' + (info.page === info.pages ? "disabled" : "") + '"><a class="page-link" href="#" data-p="' + (info.page + 1) + '">بعدی</a></li></ul></nav>';
    el.innerHTML = h;
    el.querySelectorAll("a[data-p]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        if (!a.parentNode.classList.contains("disabled")) onGo(Number(a.dataset.p));
      });
    });
  };

  /* ---------- اعتبارسنجی فرم ---------- */
  PM.setErr = function (input, msg) {
    input.classList.add("is-invalid");
    var fb = input.parentNode.querySelector(".invalid-feedback");
    if (!fb) {
      fb = document.createElement("div");
      fb.className = "invalid-feedback";
      input.parentNode.appendChild(fb);
    }
    fb.textContent = msg;
  };
  PM.clearErrs = function (form) {
    form.querySelectorAll(".is-invalid").forEach(function (i) { i.classList.remove("is-invalid"); });
  };
  PM.emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); };
  PM.passwordOk = function (v) { return v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v); };
  PM.urlOk = function (v) { return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v); };
  PM.doiOk = function (v) { return /^10\.\d{4,9}\/\S+$/.test(v); };

  /* ---------- طرح‌بندی مشترک: هدر، منو، فوتر ---------- */
  function menuFor(user) {
    if (!user) return [["index.html", "خانه"], ["login.html", "ورود"], ["register.html", "ثبت‌نام"]];
    if (user.role === "ADMIN") {
      return [["index.html", "خانه"], ["admin/index.html", "داشبورد گزارش‌ها"], ["admin/users.html", "کاربران"],
        ["admin/categories.html", "دسته‌بندی‌ها"], ["admin/comments.html", "نظارت بر نظرها"]];
    }
    return [["index.html", "خانه"], ["articles.html", "کتابخانه‌ی من"], ["article-form.html", "مقاله‌ی جدید"],
      ["reading-list.html", "فهرست مطالعه"], ["shared.html", "اشتراکی با من"]];
  }

  function renderLayout(user) {
    var here = location.pathname.split("/").slice(-(ROOT ? 2 : 1)).join("/") || "index.html";
    var links = menuFor(user).map(function (m) {
      var active = here === m[0] || (m[0] === "article-form.html" && here === "article-form.html");
      return '<li class="nav-item"><a class="nav-link ' + (active ? "active" : "") + '" href="' + ROOT + m[0] + '"' +
        (active ? ' aria-current="page"' : "") + ">" + m[1] + "</a></li>";
    }).join("");
    var userBox = user
      ? '<div class="dropdown"><button class="btn btn-sm btn-outline-light dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">' +
        PM.esc(user.fullName) + '</button><ul class="dropdown-menu dropdown-menu-end">' +
        '<li><span class="dropdown-item-text small text-muted">' + (user.role === "ADMIN" ? "ادمین" : "کاربر") + " — " + PM.esc(user.username) + '</span></li>' +
        '<li><hr class="dropdown-divider"></li><li><button class="dropdown-item" id="btnLogout">خروج از حساب</button></li></ul></div>'
      : '<a class="btn btn-sm btn-warning" href="' + ROOT + 'login.html">ورود</a>';
    document.getElementById("app-header").innerHTML =
      '<nav class="navbar navbar-expand-lg navbar-pm navbar-dark"><div class="container">' +
      '<a class="navbar-brand" href="' + ROOT + 'index.html">📄 مقاله‌یار</a>' +
      '<button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="باز و بسته کردن منو"><span class="navbar-toggler-icon"></span></button>' +
      '<div class="collapse navbar-collapse" id="mainNav"><ul class="navbar-nav me-auto mb-2 mb-lg-0">' + links + '</ul>' + userBox + '</div></div></nav>' +
      '<div class="status-bar"><div class="container py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
      '<nav aria-label="مسیر صفحه"><ol class="breadcrumb mb-0">' + breadcrumb() + '</ol></nav>' +
      '<span class="badge ' + (user ? (user.role === "ADMIN" ? "text-bg-danger" : "text-bg-success") : "text-bg-secondary") + '">' +
      (user ? (user.role === "ADMIN" ? "ادمین" : "کاربر") + ": " + PM.esc(user.fullName) : "مهمان (وارد نشده‌اید)") + "</span></div></div>";
    document.getElementById("app-footer").innerHTML =
      '<footer class="site-footer mt-5 py-4"><div class="container d-flex flex-wrap justify-content-between gap-2">' +
      '<span>مقاله‌یار — پروژه‌ی درس طراحی وب، فاز دوم (فرانت‌اند) | سپیده ناصر پور</span>' +
      '<span><a href="' + ROOT + 'index.html">خانه</a> · <button class="btn btn-link btn-sm p-0 align-baseline" id="btnReset">بازنشانی داده‌های نمایشی</button></span></div></footer>';
    var lo = document.getElementById("btnLogout");
    if (lo) lo.addEventListener("click", function () { PM.logout(); location.href = ROOT + "login.html"; });
    document.getElementById("btnReset").addEventListener("click", function () {
      PM.confirm({ title: "بازنشانی داده‌ها", message: "همه‌ی تغییرات شما پاک می‌شود و داده‌های اولیه‌ی JSON دوباره بارگذاری می‌شود. ادامه می‌دهید؟", okText: "بازنشانی" })
        .then(function (ok) { if (ok) { PM.resetDb(); location.href = ROOT + "index.html"; } });
    });
  }

  function breadcrumb() {
    var title = document.body.dataset.title || document.title;
    var h = '<li class="breadcrumb-item"><a href="' + ROOT + 'index.html">خانه</a></li>';
    var parent = document.body.dataset.parent;
    if (parent) {
      var p = parent.split("|");
      h += '<li class="breadcrumb-item"><a href="' + ROOT + p[0] + '">' + p[1] + "</a></li>";
    }
    if (document.body.dataset.title) h += '<li class="breadcrumb-item active" aria-current="page">' + PM.esc(title) + "</li>";
    return h;
  }

  function denied(msg, user) {
    var page = document.getElementById("page");
    page.innerHTML = '<div class="container py-5"><div class="alert alert-warning"><h1 class="h5">' + PM.esc(msg) + "</h1>" +
      '<p class="mb-3">برای ادامه از یکی از مسیرهای زیر استفاده کنید.</p><a class="btn btn-primary me-2" href="' + (user ? PM.home(user) : ROOT + "login.html") + '">' +
      (user ? "بازگشت به صفحه‌ی اصلی من" : "رفتن به صفحه‌ی ورود") + '</a><a class="btn btn-outline-secondary" href="' + ROOT + 'index.html">خانه</a></div></div>';
  }
  PM.denied = denied;

  /* ---------- راه‌اندازی صفحه ---------- */
  // هر صفحه PM.ready(function(user){...}) را صدا می‌زند
  PM.ready = function (cb) {
    PM.loadDb().then(function () {
      var user = PM.currentUser();
      var access = document.body.dataset.access || "any";
      renderLayout(user);
      if (access === "guest" && user) { location.replace(PM.home(user)); return; }
      if ((access === "user" || access === "admin") && !user) {
        location.replace(ROOT + "login.html?next=" + encodeURIComponent(location.pathname.split("/").slice(-(ROOT ? 2 : 1)).join("/") + location.search));
        return;
      }
      if (access === "user" && user.role !== "USER") { denied("این صفحه مخصوص کاربران است. ادمین به محتوای مقاله‌ها دسترسی ندارد (BR-02).", user); return; }
      if (access === "admin" && user.role !== "ADMIN") { denied("این صفحه فقط برای ادمین است.", user); return; }
      cb(user);
    }).catch(function (e) {
      document.getElementById("page").innerHTML = '<div class="container py-5"><div class="alert alert-danger">' +
        "خواندن فایل‌های JSON ممکن نشد (" + PM.esc(e.message) + "). پروژه را با سرور محلی اجرا کنید: " +
        '<code class="ltr d-inline-block">python -m http.server 8000</code> و سپس <code class="ltr d-inline-block">http://localhost:8000</code> را باز کنید.</div></div>';
    });
  };
})();
