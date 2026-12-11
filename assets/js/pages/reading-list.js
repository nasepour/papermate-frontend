/* فهرست مطالعه (FR-10، FR-11، FR-12) — انتقال‌های مجاز BR-29 */
PM.ready(function (user) {
  var board = document.getElementById("board");
  var sel = document.getElementById("addSelect");
  var search = document.getElementById("rlSearch");
  var COLS = [["QUEUED", "در صف مطالعه"], ["READING", "در حال مطالعه"], ["DONE", "تمام‌شده"]];
  var LABELS = { READING: "شروع مطالعه", DONE: "پایان مطالعه", QUEUED: "بازگشت به صف" };

  function fillSelect() {
    var avail = PM.accessibleArticles(user).filter(function (a) { return !PM.readingItem(user.id, a.id); });
    sel.innerHTML = '<option value="">مقاله‌ای را انتخاب کنید…</option>' + avail.map(function (a) {
      return '<option value="' + a.id + '">' + PM.esc(a.title) + "</option>";
    }).join("");
    document.getElementById("btnAdd").disabled = !avail.length;
  }

  function card(item) {
    var a = PM.byId("articles", item.articleId);
    var level = a ? PM.accessLevel(user, a) : null;
    if (!a || !level) {
      return '<div class="card mb-2"><div class="card-body p-2"><div class="text-muted small">مقاله در دسترس نیست (مالک غیرفعال یا اشتراک قطع شده).</div>' +
        '<button class="btn btn-sm btn-link text-danger p-0" data-act="rm" data-id="' + item.id + '">حذف از فهرست</button></div></div>';
    }
    var btns = PM.TRANSITIONS[item.status].map(function (to) {
      return '<button class="btn btn-sm ' + (to === "QUEUED" ? "btn-outline-secondary" : "btn-primary") + '" data-act="to" data-to="' + to + '" data-id="' + item.id + '">' +
        (item.status === "DONE" ? "مطالعه‌ی دوباره" : LABELS[to]) + "</button>";
    }).join(" ");
    if (item.status === "QUEUED") {
      btns += ' <button class="btn btn-sm btn-outline-secondary" disabled title="انتقال مستقیم از صف به تمام‌شده مجاز نیست (BR-29)">تمام‌شده</button>';
    }
    return '<div class="card mb-2 card-hover"><div class="card-body p-2">' +
      '<a class="article-title small d-block ltr mb-1" href="article.html?id=' + a.id + '">' + PM.esc(a.title) + "</a>" +
      '<div class="mb-2"><span class="badge ' + (level === "OWNER" ? "text-bg-primary" : "text-bg-info") + '">' + (level === "OWNER" ? "مال من" : "اشتراکی") + "</span></div>" +
      '<div class="text-muted small mb-2">افزوده‌شده: ' + PM.fmtDate(item.addedAt) +
      (item.startedAt ? "<br>شروع: " + PM.fmtDate(item.startedAt) : "") + (item.finishedAt ? "<br>پایان: " + PM.fmtDate(item.finishedAt) : "") + "</div>" +
      '<div class="d-flex flex-wrap gap-1">' + btns + ' <button class="btn btn-sm btn-link text-danger" data-act="rm" data-id="' + item.id + '">حذف از فهرست</button></div></div></div>';
  }

  function render() {
    var q = search.value.trim().toLowerCase();
    var items = PM.db.readingItems.filter(function (r) {
      if (r.userId !== user.id) return false;
      if (!q) return true;
      var a = PM.byId("articles", r.articleId);
      return a && a.title.toLowerCase().indexOf(q) >= 0;
    });
    board.innerHTML = COLS.map(function (c) {
      var list = items.filter(function (r) { return r.status === c[0]; });
      return '<div class="col-12 col-md-4"><div class="kanban-col"><h2 class="d-flex justify-content-between">' + c[1] +
        ' <span class="badge ' + PM.STATUS[c[0]].cls + '">' + PM.num(list.length) + "</span></h2>" +
        (list.length ? list.map(card).join("") : '<p class="text-muted small mb-0">موردی نیست.</p>') + "</div></div>";
    }).join("");
    fillSelect();
  }

  document.getElementById("addForm").addEventListener("submit", function (e) {
    e.preventDefault();
    PM.clearErrs(e.target);
    if (!sel.value) { PM.setErr(sel, "یک مقاله انتخاب کنید."); return; }
    var r = PM.addToReading(user, PM.byId("articles", sel.value));
    PM.toast(r.msg, r.ok ? "success" : "warning");
    render();
  });
  search.addEventListener("input", render);

  board.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var item = PM.byId("readingItems", b.dataset.id);
    if (b.dataset.act === "to") {
      var r = PM.changeStatus(item, b.dataset.to);
      PM.toast(r.msg, r.ok ? "success" : "error");
      render();
    } else {
      PM.confirm({ title: "حذف از فهرست مطالعه", message: "فقط وضعیت مطالعه‌ی شما پاک می‌شود؛ خود مقاله، خلاصه و یادداشت‌هایتان می‌مانند." }).then(function (ok) {
        if (!ok) return;
        PM.remove("readingItems", function (x) { return x.id === item.id; });
        PM.save();
        PM.toast("از فهرست مطالعه حذف شد.");
        render();
      });
    }
  });

  render();
});
