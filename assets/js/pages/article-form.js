PM.ready(function (user) {
  var id = PM.qs("id");
  var article = id ? PM.byId("articles", id) : null;
  var f = document.getElementById("articleForm");

  if (id && (!article || article.ownerId !== user.id)) {
    PM.denied("این مقاله وجود ندارد یا شما صاحب آن نیستید؛ فقط صاحب مقاله می‌تواند آن را ویرایش کند.", user);
    return;
  }

  document.getElementById("formTitle").textContent = article ? "ویرایش مقاله" : "ثبت مقاله‌ی جدید";
  document.title = (article ? "ویرایش مقاله" : "مقاله‌ی جدید") + " — مقاله‌یار";

  f.categoryId.innerHTML = '<option value="">انتخاب کنید…</option>' + PM.db.categories.filter(function (c) {
    return c.isActive || (article && article.categoryId === c.id);
  }).map(function (c) {
    return '<option value="' + c.id + '">' + PM.esc(c.name) + (c.isActive ? "" : " (غیرفعال)") + "</option>";
  }).join("");

  var curBox = document.getElementById("currentFile");
  if (article && article.filePath) curBox.textContent = "فایل فعلی: " + article.filePath.split("/").pop();

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    PM.clearErrs(f);
    var ok = true;
    function bad(input, msg) { PM.setErr(input, msg); ok = false; }

    var title = f.title.value.trim();
    var authors = f.authors.value.trim();
    var year = Number(f.year.value);
    var doi = f.doi.value.trim();
    var url = f.url.value.trim();
    var file = f.file.files[0];
    var thisYear = new Date().getFullYear();

    if (!title || title.length > 300) bad(f.title, "عنوان الزامی است و حداکثر ۳۰۰ نویسه.");
    if (!authors || authors.length > 300) bad(f.authors, "نویسندگان الزامی است و حداکثر ۳۰۰ نویسه.");
    if (!f.year.value || !Number.isInteger(year) || year < 1900 || year > thisYear) bad(f.year, "سال انتشار باید عددی بین ۱۹۰۰ و " + thisYear + " باشد.");
    if (!f.categoryId.value) bad(f.categoryId, "انتخاب دسته‌بندی الزامی است.");
    if (doi && !PM.doiOk(doi)) bad(f.doi, "قالب DOI درست نیست (مثال: 10.1000/xyz123).");
    if (f.abstract.value.length > 5000) bad(f.abstract, "چکیده حداکثر ۵۰۰۰ نویسه است.");
    if (f.keywords.value.length > 200) bad(f.keywords, "کلیدواژه‌ها حداکثر ۲۰۰ نویسه.");
    if (url && !PM.urlOk(url)) bad(f.url, "لینک باید با http:// یا https:// شروع شود.");
    if (file) {
      if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== "application/pdf")) bad(f.file, "فقط فایل PDF مجاز است.");
      else if (file.size > 10 * 1024 * 1024) bad(f.file, "حجم فایل مقاله حداکثر ۱۰ مگابایت است.");
    }

    if (ok) {
      var dup = PM.db.articles.some(function (a) {
        if (a.ownerId !== user.id || (article && a.id === article.id)) return false;
        if (doi) return a.doiNorm === doi.toLowerCase();
        return !a.doi && a.titleNorm === PM.normTitle(title) && a.year === year;
      });
      if (dup) bad(doi ? f.doi : f.title, doi ? "مقاله‌ای با این DOI قبلاً در کتابخانه‌ی شما ثبت شده است." : "مقاله‌ای با همین عنوان و سال قبلاً ثبت شده است.");
    }

    if (!ok) { PM.toast("لطفاً خطاهای فرم را اصلاح کنید.", "error"); return; }

    var now = PM.now();
    var rec = article || { id: PM.nextId("articles"), ownerId: user.id, createdAt: now };
    rec.categoryId = Number(f.categoryId.value);
    rec.title = title;
    rec.titleNorm = PM.normTitle(title);
    rec.authors = authors;
    rec.year = year;
    rec.doi = doi || null;
    rec.doiNorm = doi ? doi.toLowerCase() : null;
    rec.abstract = f.abstract.value.trim() || null;
    rec.keywords = f.keywords.value.trim() || null;
    rec.url = url || null;
    rec.updatedAt = now;
    if (file) rec.filePath = "uploads/articles/" + file.name;
    else if (!article) rec.filePath = null;
    if (!article) PM.db.articles.push(rec);
    PM.save();
    PM.toast(article ? "مقاله ویرایش شد." : "مقاله ثبت شد.");
    setTimeout(function () { location.href = "article.html?id=" + rec.id; }, 900);
  });
});
