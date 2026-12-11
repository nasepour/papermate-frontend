/*
  جزئیات مقاله با زبانه‌ها: مشخصات، خلاصه، یادداشت‌ها، نظرها، (صاحب) اشتراک و پیشرفت مطالعه
  FR-07, FR-10..FR-15, FR-16, FR-17, FR-19..FR-24
*/
PM.ready(function (user) {
  var article = PM.byId("articles", PM.qs("id"));
  var level = article ? PM.accessLevel(user, article) : null;
  if (!article || !level) {
    PM.denied("مقاله پیدا نشد یا به آن دسترسی ندارید. مقاله‌ها خصوصی‌اند و فقط از راه اشتراک دیده می‌شوند (BR-05).", user);
    return;
  }
  var isOwner = level === "OWNER";
  var owner = PM.byId("users", article.ownerId);
  var cat = PM.byId("categories", article.categoryId);
  var page = document.getElementById("page");
  var editingNote = null;
  var editingComment = null;

  var FILE_TYPES = ["application/pdf", "image/png", "image/jpeg", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
  var FILE_EXT = /\.(pdf|png|jpe?g|docx)$/i;

  function userName(id) {
    var u = PM.byId("users", id);
    return u ? PM.esc(u.fullName) + ' <span class="text-muted small">(' + PM.esc(u.username) + ")</span>" : "کاربر حذف‌شده";
  }

  /* ---------- اسکلت صفحه ---------- */
  page.innerHTML =
    '<div id="head" class="mb-3"></div>' +
    '<ul class="nav nav-tabs" id="tabs" role="tablist"></ul>' +
    '<div class="tab-content card border-top-0 rounded-top-0 p-3" id="panes"></div>';

  var tabDefs = [["details", "مشخصات"], ["summary", "خلاصه"], ["notes", "یادداشت‌ها"], ["comments", "نظرها"]];
  if (isOwner) tabDefs.push(["share", "اشتراک‌گذاری"], ["progress", "پیشرفت مطالعه"]);
  document.getElementById("tabs").innerHTML = tabDefs.map(function (t, i) {
    return '<li class="nav-item" role="presentation"><button class="nav-link ' + (i ? "" : "active") + '" data-bs-toggle="tab" data-bs-target="#pane-' + t[0] +
      '" type="button" role="tab" data-tab="' + t[0] + '">' + t[1] + "</button></li>";
  }).join("");
  document.getElementById("panes").innerHTML = tabDefs.map(function (t, i) {
    return '<div class="tab-pane fade ' + (i ? "" : "show active") + '" id="pane-' + t[0] + '" role="tabpanel"></div>';
  }).join("");
  document.getElementById("tabs").addEventListener("shown.bs.tab", function (e) {
    history.replaceState(null, "", "#" + e.target.dataset.tab);
  });
  var hash = location.hash.replace("#", "");
  var hashBtn = document.querySelector('[data-tab="' + hash + '"]');
  if (hashBtn) new bootstrap.Tab(hashBtn).show();

  function pane(name) { return document.getElementById("pane-" + name); }

  /* ---------- سربرگ ---------- */
  function renderHead() {
    var item = PM.readingItem(user.id, article.id);
    var h = '<div class="d-flex flex-wrap justify-content-between gap-2 align-items-start">' +
      '<div><h1 class="h4 mb-1 ltr">' + PM.esc(article.title) + "</h1>" +
      '<div class="text-muted ltr">' + PM.esc(article.authors) + " · " + PM.esc(article.year) + "</div>" +
      '<div class="mt-2 d-flex flex-wrap gap-1"><span class="badge text-bg-light border">' + PM.esc(cat ? cat.name : "—") + "</span>" +
      (isOwner ? '<span class="badge text-bg-primary">مال من</span>' : '<span class="badge text-bg-info">اشتراکی از ' + PM.esc(owner.fullName) + " — " + PM.PERM[level] + "</span>") + "</div></div>" +
      '<div class="d-flex flex-wrap gap-1">';
    if (isOwner) {
      h += '<a class="btn btn-sm btn-outline-secondary" href="article-form.html?id=' + article.id + '">ویرایش</a>' +
        '<button class="btn btn-sm btn-outline-danger" data-act="delArticle">حذف مقاله</button>';
    } else {
      h += '<button class="btn btn-sm btn-outline-danger" data-act="leave">ترک اشتراک</button>';
    }
    h += "</div></div>";

    h += '<div class="card mt-3"><div class="card-body py-2 d-flex flex-wrap align-items-center gap-2"><strong class="small">فهرست مطالعه‌ی من:</strong>';
    if (!item) {
      h += '<span class="text-muted small">در فهرست نیست</span> <button class="btn btn-sm btn-primary" data-act="addList">افزودن به فهرست مطالعه</button>';
    } else {
      h += '<span class="badge ' + PM.STATUS[item.status].cls + '">' + PM.STATUS[item.status].label + "</span>";
      PM.TRANSITIONS[item.status].forEach(function (to) {
        h += ' <button class="btn btn-sm btn-outline-primary" data-act="status" data-to="' + to + '">' + { READING: item.status === "DONE" ? "مطالعه‌ی دوباره" : "شروع مطالعه", DONE: "پایان مطالعه", QUEUED: "بازگشت به صف" }[to] + "</button>";
      });
      h += ' <button class="btn btn-sm btn-link text-danger" data-act="rmList">حذف از فهرست</button>';
    }
    h += "</div></div>";
    document.getElementById("head").innerHTML = h;
  }

  /* ---------- زبانه‌ی مشخصات ---------- */
  function renderDetails() {
    var kws = (article.keywords || "").split(",").map(function (k) { return k.trim(); }).filter(Boolean);
    pane("details").innerHTML =
      '<dl class="row mb-0">' +
      '<dt class="col-sm-3">چکیده</dt><dd class="col-sm-9 pre-wrap">' + (article.abstract ? PM.esc(article.abstract) : '<span class="text-muted">ثبت نشده</span>') + "</dd>" +
      '<dt class="col-sm-3">کلیدواژه‌ها</dt><dd class="col-sm-9">' + (kws.length ? kws.map(function (k) { return '<span class="badge text-bg-secondary me-1">' + PM.esc(k) + "</span>"; }).join("") : '<span class="text-muted">ثبت نشده</span>') + "</dd>" +
      '<dt class="col-sm-3">DOI</dt><dd class="col-sm-9 ltr">' + (article.doi ? PM.esc(article.doi) : "—") + "</dd>" +
      '<dt class="col-sm-3">لینک مقاله</dt><dd class="col-sm-9">' + (article.url ? '<a class="ltr d-inline-block" href="' + PM.esc(article.url) + '" target="_blank" rel="noopener noreferrer">' + PM.esc(article.url) + "</a>" : "—") + "</dd>" +
      '<dt class="col-sm-3">فایل مقاله</dt><dd class="col-sm-9">' + (article.filePath
        ? '<span class="ltr d-inline-block">' + PM.esc(article.filePath.split("/").pop()) + '</span> <button class="btn btn-sm btn-outline-primary" data-act="dlFile">دانلود</button>' : "—") + "</dd>" +
      '<dt class="col-sm-3">صاحب مقاله</dt><dd class="col-sm-9">' + PM.esc(owner.fullName) + "</dd>" +
      '<dt class="col-sm-3">سطح دسترسی من</dt><dd class="col-sm-9">' + (isOwner ? "صاحب مقاله" : PM.PERM[level]) + "</dd>" +
      '<dt class="col-sm-3">تاریخ ثبت / ویرایش</dt><dd class="col-sm-9">' + PM.fmtDate(article.createdAt) + " / " + PM.fmtDate(article.updatedAt) + "</dd></dl>";
  }

  /* ---------- زبانه‌ی خلاصه ---------- */
  function attachmentsHtml(sum, canEdit) {
    var list = PM.db.summaryAttachments.filter(function (a) { return a.summaryId === sum.id; });
    if (!list.length) return "";
    return '<ul class="list-unstyled mb-2">' + list.map(function (a) {
      return '<li class="small">📎 <span class="ltr d-inline-block">' + PM.esc(a.fileName) + "</span> (" + PM.fileSize(a.size) + ") " +
        '<button class="btn btn-sm btn-link p-0" data-act="dlAtt">دانلود</button>' +
        (canEdit ? ' <button class="btn btn-sm btn-link text-danger p-0" data-act="rmAtt" data-id="' + a.id + '">حذف</button>' : "") + "</li>";
    }).join("") + "</ul>";
  }
  function readOnlySummary(sum, title) {
    return '<div class="card mb-3"><div class="card-body"><h3 class="h6">' + title + '</h3><div class="pre-wrap mb-2">' + PM.esc(sum.content) + "</div>" +
      attachmentsHtml(sum, false) + '<div class="text-muted small">آخرین تغییر: ' + PM.fmtDate(sum.updatedAt) + "</div></div></div>";
  }
  function renderSummary() {
    var mine = PM.db.summaries.find(function (s) { return s.articleId === article.id && s.authorId === user.id; });
    var h = "";
    if (!isOwner) {
      var os = PM.db.summaries.find(function (s) { return s.articleId === article.id && s.authorId === article.ownerId; });
      h += os ? readOnlySummary(os, "خلاصه‌ی صاحب مقاله") : '<div class="alert alert-secondary">صاحب مقاله هنوز خلاصه‌ای ننوشته است.</div>';
    }
    h += '<div class="card mb-3"><div class="card-body"><h3 class="h6">خلاصه‌ی من' + (mine ? "" : ' <span class="text-muted small">(هنوز ننوشته‌اید)</span>') + "</h3>" +
      '<form id="sumForm" novalidate><div class="mb-2"><label class="form-label" for="sumContent">متن خلاصه</label>' +
      '<textarea class="form-control" id="sumContent" rows="6" maxlength="10000">' + PM.esc(mine ? mine.content : "") + "</textarea></div>" +
      (mine ? attachmentsHtml(mine, true) : "") +
      '<div class="mb-2"><label class="form-label" for="sumFiles">فایل جانبی (حداکثر ۳ فایل، هر کدام تا ۵ مگابایت؛ PDF، PNG، JPG یا DOCX)</label>' +
      '<input class="form-control" type="file" id="sumFiles" multiple accept=".pdf,.png,.jpg,.jpeg,.docx"></div>' +
      '<div class="d-flex gap-2"><button class="btn btn-primary" type="submit">' + (mine ? "ذخیره‌ی تغییرات" : "ذخیره‌ی خلاصه") + "</button>" +
      (mine ? '<button class="btn btn-outline-danger" type="button" data-act="delSummary">حذف خلاصه</button>' : "") + "</div></form></div></div>";
    if (isOwner) {
      var others = PM.db.summaries.filter(function (s) { return s.articleId === article.id && s.authorId !== user.id; });
      h += '<h3 class="h6 mt-4">خلاصه‌های گیرندگان</h3>' + (others.length
        ? others.map(function (s) { return readOnlySummary(s, userName(s.authorId)); }).join("")
        : '<p class="text-muted small">گیرنده‌ای خلاصه‌ای ننوشته است.</p>');
    }
    pane("summary").innerHTML = h;
  }

  function submitSummary(form) {
    var ta = form.querySelector("#sumContent");
    var filesInput = form.querySelector("#sumFiles");
    PM.clearErrs(form);
    var text = ta.value.trim();
    var mine = PM.db.summaries.find(function (s) { return s.articleId === article.id && s.authorId === user.id; });
    var existing = mine ? PM.db.summaryAttachments.filter(function (a) { return a.summaryId === mine.id; }).length : 0;
    var files = Array.prototype.slice.call(filesInput.files);
    var ok = true;
    if (!text) { PM.setErr(ta, "متن خلاصه نمی‌تواند خالی باشد."); ok = false; }
    if (text.length > 10000) { PM.setErr(ta, "خلاصه حداکثر ۱۰٬۰۰۰ نویسه است."); ok = false; }
    if (existing + files.length > 3) { PM.setErr(filesInput, "هر خلاصه حداکثر ۳ فایل جانبی دارد (اکنون " + PM.num(existing) + " فایل دارد)."); ok = false; }
    files.forEach(function (f) {
      if (!FILE_EXT.test(f.name) || (f.type && FILE_TYPES.indexOf(f.type) < 0)) { PM.setErr(filesInput, "نوع فایل «" + f.name + "» مجاز نیست."); ok = false; }
      else if (f.size > 5 * 1024 * 1024) { PM.setErr(filesInput, "حجم «" + f.name + "» بیش از ۵ مگابایت است."); ok = false; }
    });
    if (!ok) { PM.toast("خلاصه ذخیره نشد؛ خطاها را بررسی کنید.", "error"); return; }

    var now = PM.now();
    if (!mine) {
      mine = { id: PM.nextId("summaries"), articleId: article.id, authorId: user.id, content: text, createdAt: now, updatedAt: now };
      PM.db.summaries.push(mine);
    } else {
      mine.content = text;
      mine.updatedAt = now;
    }
    files.forEach(function (f) {
      PM.db.summaryAttachments.push({ id: PM.nextId("summaryAttachments"), summaryId: mine.id, fileName: f.name,
        storedPath: "uploads/attachments/" + Math.random().toString(16).slice(2, 8) + f.name.slice(f.name.lastIndexOf(".")),
        mimeType: f.type || "application/octet-stream", size: f.size });
    });
    PM.save();
    PM.toast("خلاصه ذخیره شد.");
    renderSummary();
  }

  /* ---------- زبانه‌ی یادداشت‌ها ---------- */
  function renderNotes() {
    var notes = PM.db.notes.filter(function (n) { return n.articleId === article.id && n.authorId === user.id; })
      .sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); });
    var h = '<div class="alert alert-light border small">یادداشت‌ها کاملاً خصوصی‌اند؛ فقط خودتان آن‌ها را می‌بینید (BR-23).</div>' +
      '<form id="noteForm" class="mb-3" novalidate><label class="form-label" for="noteText">یادداشت جدید</label>' +
      '<textarea class="form-control mb-2" id="noteText" rows="3" maxlength="2000"></textarea><button class="btn btn-primary btn-sm" type="submit">افزودن یادداشت</button></form>';
    h += notes.length ? notes.map(function (n) {
      if (editingNote === n.id) {
        return '<form class="card card-body mb-2" data-form="noteEdit" data-id="' + n.id + '" novalidate><textarea class="form-control mb-2" rows="3" maxlength="2000">' + PM.esc(n.content) +
          '</textarea><div class="d-flex gap-1"><button class="btn btn-primary btn-sm" type="submit">ذخیره</button><button class="btn btn-outline-secondary btn-sm" type="button" data-act="noteCancel">انصراف</button></div></form>';
      }
      return '<div class="card card-body mb-2"><div class="pre-wrap">' + PM.esc(n.content) + '</div><div class="d-flex justify-content-between align-items-center mt-2">' +
        '<span class="text-muted small">' + PM.fmtDate(n.updatedAt) + '</span><span><button class="btn btn-sm btn-outline-secondary" data-act="noteEdit" data-id="' + n.id +
        '">ویرایش</button> <button class="btn btn-sm btn-outline-danger" data-act="noteDel" data-id="' + n.id + '">حذف</button></span></div></div>';
    }).join("") : '<p class="text-muted">هنوز یادداشتی ندارید.</p>';
    pane("notes").innerHTML = h;
  }

  /* ---------- زبانه‌ی نظرها (گفتگوی مشترک، BR-34) ---------- */
  function ratingSelect(sel) {
    return '<option value="">بدون امتیاز</option>' + [1, 2, 3, 4, 5].map(function (n) {
      return '<option value="' + n + '"' + (sel === n ? " selected" : "") + ">" + PM.num(n) + " ستاره</option>";
    }).join("");
  }
  function renderComments() {
    var list = PM.db.comments.filter(function (c) { return c.articleId === article.id; })
      .sort(function (a, b) { return a.createdAt.localeCompare(b.createdAt); });
    var canWrite = PM.canComment(level);
    var h = list.length ? list.map(function (c) {
      var mine = c.authorId === user.id;
      if (editingComment === c.id) {
        return '<form class="card card-body mb-3" data-form="commentEdit" data-id="' + c.id + '" novalidate>' +
          '<textarea class="form-control mb-2" rows="3" maxlength="2000" name="content">' + PM.esc(c.content) + "</textarea>" +
          '<div class="row g-2 mb-2"><div class="col-sm-4"><select class="form-select" name="rating">' + ratingSelect(c.rating) + "</select></div>" +
          '<div class="col-sm-8"><input class="form-control" name="sectionRef" maxlength="100" placeholder="بخش یا صفحه (اختیاری)" value="' + PM.esc(c.sectionRef || "") + '"></div></div>' +
          '<div class="d-flex gap-1"><button class="btn btn-primary btn-sm" type="submit">ذخیره</button><button class="btn btn-outline-secondary btn-sm" type="button" data-act="cmCancel">انصراف</button></div></form>';
      }
      var canEdit = mine && canWrite;
      var canDel = mine || isOwner;
      return '<div class="comment-item ' + (mine ? "mine" : "") + ' mb-3"><div class="d-flex flex-wrap justify-content-between gap-2">' +
        "<div><strong>" + userName(c.authorId) + '</strong> <span class="text-muted small">' + PM.fmtDate(c.createdAt) + "</span>" +
        (c.isEdited ? ' <span class="badge text-bg-light border">ویرایش‌شده</span>' : "") +
        (c.rating ? ' <span class="stars" title="امتیاز ' + c.rating + ' از ۵">' + PM.stars(c.rating) + "</span>" : "") +
        (c.sectionRef ? ' <span class="badge text-bg-info">' + PM.esc(c.sectionRef) + "</span>" : "") + "</div><div>" +
        (canEdit ? '<button class="btn btn-sm btn-outline-secondary" data-act="cmEdit" data-id="' + c.id + '">ویرایش</button> ' : "") +
        (canDel ? '<button class="btn btn-sm btn-outline-danger" data-act="cmDel" data-id="' + c.id + '">حذف</button>' : "") +
        '</div></div><div class="pre-wrap mt-1">' + PM.esc(c.content) + "</div></div>";
    }).join("") : '<p class="text-muted">هنوز نظری ثبت نشده است.</p>';

    h += "<hr>";
    h += canWrite
      ? '<form id="commentForm" novalidate><h3 class="h6">ثبت نظر</h3><textarea class="form-control mb-2" name="content" rows="3" maxlength="2000" placeholder="نظر شما (۱ تا ۲۰۰۰ نویسه)"></textarea>' +
        '<div class="row g-2 mb-2"><div class="col-sm-4"><select class="form-select" name="rating" aria-label="امتیاز">' + ratingSelect(null) + "</select></div>" +
        '<div class="col-sm-8"><input class="form-control" name="sectionRef" maxlength="100" placeholder="ارتباط با بخش یا صفحه، مثلاً «صفحه‌ی ۷» (اختیاری)"></div></div>' +
        '<button class="btn btn-primary" type="submit">ثبت نظر</button></form>'
      : '<div class="alert alert-secondary mb-0">سطح دسترسی شما «مشاهده» است؛ فقط می‌توانید نظرها را بخوانید و نظرهای قبلی خودتان را حذف کنید (BR-19).</div>';
    pane("comments").innerHTML = h;
  }

  function ratedConflict(rating, exceptId) {
    return rating && PM.db.comments.some(function (c) {
      return c.articleId === article.id && c.authorId === user.id && c.rating && c.id !== exceptId;
    });
  }
  function readCommentForm(form) {
    PM.clearErrs(form);
    var ta = form.elements.content, sec = form.elements.sectionRef;
    var content = ta.value.trim();
    var rating = form.elements.rating.value ? Number(form.elements.rating.value) : null;
    var ok = true;
    if (!content || content.length > 2000) { PM.setErr(ta, "متن نظر باید بین ۱ تا ۲۰۰۰ نویسه باشد."); ok = false; }
    if (sec.value.length > 100) { PM.setErr(sec, "حداکثر ۱۰۰ نویسه."); ok = false; }
    return ok ? { content: content, rating: rating, sectionRef: sec.value.trim() || null } : null;
  }

  /* ---------- زبانه‌ی اشتراک‌گذاری (فقط صاحب) ---------- */
  function renderShare() {
    var shares = PM.db.shares.filter(function (s) { return s.articleId === article.id; });
    var h = '<form id="shareForm" class="row g-2 mb-3" novalidate><div class="col-md-5"><label class="form-label" for="shId">نام کاربری یا ایمیل گیرنده</label>' +
      '<input class="form-control ltr" id="shId" name="identifier" autocomplete="off"></div>' +
      '<div class="col-md-4"><label class="form-label" for="shPerm">سطح دسترسی</label><select class="form-select" id="shPerm" name="permission">' +
      '<option value="VIEW">مشاهده</option><option value="COMMENT">مشاهده و نظر</option></select></div>' +
      '<div class="col-md-3 d-flex align-items-end"><button class="btn btn-primary w-100" type="submit">اشتراک‌گذاری</button></div></form>';
    h += shares.length ? '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>گیرنده</th><th>سطح دسترسی</th><th>از تاریخ</th><th></th></tr></thead><tbody>' +
      shares.map(function (s) {
        return "<tr><td>" + userName(s.recipientId) + '</td><td><select class="form-select form-select-sm" data-perm="' + s.id + '" aria-label="سطح دسترسی">' +
          '<option value="VIEW"' + (s.permission === "VIEW" ? " selected" : "") + '>مشاهده</option><option value="COMMENT"' + (s.permission === "COMMENT" ? " selected" : "") + ">مشاهده و نظر</option></select></td><td>" +
          PM.fmtDate(s.createdAt) + '</td><td><button class="btn btn-sm btn-outline-danger" data-act="revoke" data-id="' + s.id + '">لغو اشتراک</button></td></tr>';
      }).join("") + "</tbody></table></div>" : '<p class="text-muted">این مقاله با کسی به اشتراک گذاشته نشده است.</p>';
    pane("share").innerHTML = h;
  }

  /* ---------- زبانه‌ی پیشرفت مطالعه (فقط صاحب، BR-17) ---------- */
  function renderProgress() {
    var shares = PM.db.shares.filter(function (s) { return s.articleId === article.id; });
    var h = shares.length ? '<div class="table-responsive"><table class="table align-middle"><thead><tr><th>گیرنده</th><th>وضعیت مطالعه</th><th>شروع</th><th>پایان</th></tr></thead><tbody>' +
      shares.map(function (s) {
        var it = PM.readingItem(s.recipientId, article.id);
        return "<tr><td>" + userName(s.recipientId) + "</td><td>" + (it ? '<span class="badge ' + PM.STATUS[it.status].cls + '">' + PM.STATUS[it.status].label + "</span>" : '<span class="text-muted small">هنوز به فهرست خود اضافه نکرده</span>') +
          "</td><td>" + (it ? PM.fmtDate(it.startedAt) : "—") + "</td><td>" + (it ? PM.fmtDate(it.finishedAt) : "—") + "</td></tr>";
      }).join("") + "</tbody></table></div>" : '<p class="text-muted">مقاله با کسی به اشتراک گذاشته نشده است.</p>';
    pane("progress").innerHTML = '<p class="small text-muted">فقط وضعیت گیرندگانی که مقاله را به فهرست خود افزوده‌اند نمایش داده می‌شود؛ گیرندگان وضعیت یکدیگر را نمی‌بینند.</p>' + h;
  }

  function renderAll() {
    renderHead(); renderDetails(); renderSummary(); renderNotes(); renderComments();
    if (isOwner) { renderShare(); renderProgress(); }
  }

  /* ---------- رویدادها ---------- */
  page.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var act = b.dataset.act, id = Number(b.dataset.id);
    var r;
    if (act === "addList") { r = PM.addToReading(user, article); PM.toast(r.msg, r.ok ? "success" : "warning"); renderAll(); }
    else if (act === "status") { r = PM.changeStatus(PM.readingItem(user.id, article.id), b.dataset.to); PM.toast(r.msg, r.ok ? "success" : "error"); renderAll(); }
    else if (act === "rmList") {
      PM.confirm({ title: "حذف از فهرست مطالعه", message: "فقط وضعیت مطالعه‌ی شما پاک می‌شود؛ خود مقاله، خلاصه و یادداشت‌هایتان می‌مانند." }).then(function (ok) {
        if (!ok) return;
        PM.remove("readingItems", function (x) { return x.userId === user.id && x.articleId === article.id; });
        PM.save(); PM.toast("مقاله از فهرست مطالعه حذف شد."); renderAll();
      });
    }
    else if (act === "delArticle") {
      PM.confirm({ title: "حذف مقاله", message: "مقاله همراه با اشتراک‌ها، نظرها، خلاصه‌ها (و ضمیمه‌ها)، یادداشت‌ها و آیتم‌های فهرست مطالعه‌ی همه‌ی کاربران برای همیشه حذف می‌شود.", okText: "حذف دائمی" }).then(function (ok) {
        if (!ok) return;
        PM.deleteArticle(article.id); PM.toast("مقاله حذف شد."); setTimeout(function () { location.href = "articles.html"; }, 700);
      });
    }
    else if (act === "leave") {
      var sh = PM.db.shares.find(function (s) { return s.articleId === article.id && s.recipientId === user.id; });
      PM.confirm({ title: "ترک اشتراک", message: "با ترک اشتراک دسترسی شما فوراً قطع می‌شود و آیتم فهرست مطالعه، خلاصه‌ها (و ضمیمه‌ها) و یادداشت‌هایتان روی این مقاله حذف می‌شود. نظرهای ثبت‌شده‌ی شما می‌ماند.", okText: "ترک اشتراک" }).then(function (ok) {
        if (!ok) return;
        PM.removeShare(sh); PM.toast("اشتراک را ترک کردید."); setTimeout(function () { location.href = "shared.html"; }, 700);
      });
    }
    else if (act === "dlFile" || act === "dlAtt") PM.toast("در این فاز فقط رابط کاربری ساخته می‌شود؛ دانلود واقعی فایل در فاز بک‌اند انجام می‌شود.", "info");
    else if (act === "delSummary") {
      var mine = PM.db.summaries.find(function (s) { return s.articleId === article.id && s.authorId === user.id; });
      var hasAtt = PM.db.summaryAttachments.some(function (a) { return a.summaryId === mine.id; });
      PM.confirm({ title: "حذف خلاصه", message: hasAtt ? "خلاصه و فایل‌های جانبی آن برای همیشه حذف می‌شوند." : "خلاصه‌ی شما برای همیشه حذف می‌شود.", okText: "حذف" }).then(function (ok) {
        if (!ok) return;
        PM.removeSummary(mine.id); PM.save(); PM.toast("خلاصه حذف شد."); renderSummary();
      });
    }
    else if (act === "rmAtt") {
      PM.confirm({ title: "حذف فایل جانبی", message: "این فایل برای همیشه حذف می‌شود." }).then(function (ok) {
        if (!ok) return;
        PM.remove("summaryAttachments", function (a) { return a.id === id; }); PM.save(); PM.toast("فایل حذف شد."); renderSummary();
      });
    }
    else if (act === "noteEdit") { editingNote = id; renderNotes(); }
    else if (act === "noteCancel") { editingNote = null; renderNotes(); }
    else if (act === "noteDel") {
      PM.confirm({ title: "حذف یادداشت", message: "این یادداشت برای همیشه حذف می‌شود." }).then(function (ok) {
        if (!ok) return;
        PM.remove("notes", function (n) { return n.id === id; }); PM.save(); PM.toast("یادداشت حذف شد."); renderNotes();
      });
    }
    else if (act === "cmEdit") { editingComment = id; renderComments(); }
    else if (act === "cmCancel") { editingComment = null; renderComments(); }
    else if (act === "cmDel") {
      PM.confirm({ title: "حذف نظر", message: "این نظر برای همیشه حذف می‌شود." }).then(function (ok) {
        if (!ok) return;
        PM.remove("comments", function (c) { return c.id === id; }); PM.save(); PM.toast("نظر حذف شد."); renderComments();
      });
    }
    else if (act === "revoke") {
      var share = PM.byId("shares", id);
      PM.confirm({ title: "لغو اشتراک", message: "با لغو اشتراک، آیتم فهرست مطالعه، خلاصه‌ها (و ضمیمه‌ها) و یادداشت‌های این گیرنده روی مقاله حذف می‌شود. نظرهای او می‌ماند و می‌توانید آن‌ها را حذف کنید.", okText: "لغو اشتراک" }).then(function (ok) {
        if (!ok) return;
        PM.removeShare(share); PM.toast("اشتراک لغو شد."); renderAll();
      });
    }
  });

  page.addEventListener("change", function (e) {
    var sel = e.target.closest("[data-perm]");
    if (!sel) return;
    var s = PM.byId("shares", sel.dataset.perm);
    s.permission = sel.value; s.updatedAt = PM.now(); PM.save();
    PM.toast("سطح دسترسی گیرنده به «" + PM.PERM[s.permission] + "» تغییر کرد.");
  });

  page.addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.target;
    if (form.id === "sumForm") return submitSummary(form);

    if (form.id === "noteForm") {
      var ta = form.querySelector("#noteText");
      var t = ta.value.trim();
      PM.clearErrs(form);
      if (!t || t.length > 2000) { PM.setErr(ta, "یادداشت باید بین ۱ تا ۲۰۰۰ نویسه باشد."); return; }
      PM.db.notes.push({ id: PM.nextId("notes"), articleId: article.id, authorId: user.id, content: t, createdAt: PM.now(), updatedAt: PM.now() });
      PM.save(); PM.toast("یادداشت افزوده شد."); renderNotes();
    }
    else if (form.dataset.form === "noteEdit") {
      var n = PM.byId("notes", form.dataset.id);
      var ta2 = form.querySelector("textarea");
      var t2 = ta2.value.trim();
      PM.clearErrs(form);
      if (!t2 || t2.length > 2000) { PM.setErr(ta2, "یادداشت باید بین ۱ تا ۲۰۰۰ نویسه باشد."); return; }
      n.content = t2; n.updatedAt = PM.now(); PM.save(); editingNote = null; PM.toast("یادداشت ویرایش شد."); renderNotes();
    }
    else if (form.id === "commentForm") {
      if (!PM.canComment(level)) { PM.toast("سطح دسترسی شما اجازه‌ی ثبت نظر نمی‌دهد.", "error"); return; }
      var d = readCommentForm(form);
      if (!d) return;
      if (ratedConflict(d.rating, 0)) { PM.setErr(form.elements.rating, "شما قبلاً روی این مقاله امتیاز داده‌اید؛ برای تغییر امتیاز همان نظر را ویرایش کنید (BR-25)."); return; }
      PM.db.comments.push({ id: PM.nextId("comments"), articleId: article.id, authorId: user.id, content: d.content, rating: d.rating,
        sectionRef: d.sectionRef, isEdited: false, createdAt: PM.now(), updatedAt: PM.now() });
      PM.save(); PM.toast("نظر ثبت شد."); renderComments();
    }
    else if (form.dataset.form === "commentEdit") {
      var c = PM.byId("comments", form.dataset.id);
      if (!PM.canComment(level) || c.authorId !== user.id) { PM.toast("ویرایش این نظر مجاز نیست.", "error"); return; }
      var d2 = readCommentForm(form);
      if (!d2) return;
      if (ratedConflict(d2.rating, c.id)) { PM.setErr(form.elements.rating, "شما قبلاً با نظر دیگری امتیاز داده‌اید (BR-25)."); return; }
      c.content = d2.content; c.rating = d2.rating; c.sectionRef = d2.sectionRef; c.isEdited = true; c.updatedAt = PM.now();
      PM.save(); editingComment = null; PM.toast("نظر ویرایش شد."); renderComments();
    }
    else if (form.id === "shareForm") {
      PM.clearErrs(form);
      var idv = form.elements.identifier.value.trim().toLowerCase();
      var input = form.elements.identifier;
      if (!idv) { PM.setErr(input, "نام کاربری یا ایمیل گیرنده را وارد کنید."); return; }
      var target = PM.db.users.find(function (u) { return u.username.toLowerCase() === idv || u.email.toLowerCase() === idv; });
      if (!target) { PM.setErr(input, "کاربری با این نام کاربری یا ایمیل ثبت‌نام نکرده است."); return; }
      if (target.id === user.id) { PM.setErr(input, "اشتراک با خودِ صاحب مقاله ممنوع است (BR-14)."); return; }
      if (target.role !== "USER") { PM.setErr(input, "این حساب امکان دریافت اشتراک ندارد."); return; }
      if (!target.isActive) { PM.setErr(input, "حساب این کاربر غیرفعال است (BR-13)."); return; }
      var perm = form.elements.permission.value;
      var ex = PM.db.shares.find(function (s) { return s.articleId === article.id && s.recipientId === target.id; });
      if (ex) {
        ex.permission = perm; ex.updatedAt = PM.now();
        PM.toast("این کاربر قبلاً گیرنده بوده؛ فقط سطح دسترسی به‌روزرسانی شد.", "info");
      } else {
        PM.db.shares.push({ id: PM.nextId("shares"), articleId: article.id, recipientId: target.id, permission: perm, createdAt: PM.now(), updatedAt: PM.now() });
        PM.toast("مقاله با " + target.fullName + " به اشتراک گذاشته شد.");
      }
      PM.save(); renderShare(); renderProgress();
    }
  });

  renderAll();
});
