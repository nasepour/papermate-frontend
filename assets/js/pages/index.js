/* صفحه‌ی خانه: محتوا بر اساس نقش (مهمان / کاربر / ادمین) تغییر می‌کند */
PM.ready(function (user) {
  var actions = document.getElementById("heroActions");
  var stats = document.getElementById("userStats");
  var demo = document.getElementById("demoBox");

  if (!user) {
    actions.innerHTML = '<a class="btn btn-warning btn-lg me-2" href="register.html">ثبت‌نام رایگان</a>' +
      '<a class="btn btn-outline-light btn-lg" href="login.html">ورود</a>';
    demo.hidden = false;
    return;
  }

  if (user.role === "ADMIN") {
    actions.innerHTML = '<a class="btn btn-warning btn-lg me-2" href="admin/index.html">داشبورد گزارش‌ها</a>' +
      '<a class="btn btn-outline-light btn-lg" href="admin/users.html">مدیریت کاربران</a>';
    stats.innerHTML = tile(PM.db.users.length, "کاربر") + tile(PM.db.articles.length, "مقاله (فقط تعداد)") +
      tile(PM.db.categories.length, "دسته‌بندی") + tile(PM.db.comments.length, "نظر");
    stats.parentNode.hidden = false;
    return;
  }

  actions.innerHTML = '<a class="btn btn-warning btn-lg me-2" href="articles.html">کتابخانه‌ی من</a>' +
    '<a class="btn btn-outline-light btn-lg" href="article-form.html">ثبت مقاله‌ی جدید</a>';
  var mine = PM.db.articles.filter(function (a) { return a.ownerId === user.id; }).length;
  var items = PM.db.readingItems.filter(function (r) { return r.userId === user.id; });
  var reading = items.filter(function (r) { return r.status === "READING"; }).length;
  var shared = PM.db.shares.filter(function (s) { return s.recipientId === user.id; }).length;
  stats.innerHTML = tile(mine, "مقاله‌ی من") + tile(items.length, "در فهرست مطالعه") +
    tile(reading, "در حال مطالعه") + tile(shared, "اشتراکی با من");
  stats.parentNode.hidden = false;

  function tile(n, label) {
    return '<div class="col-6 col-md-3"><div class="card stat-tile"><div class="num">' + PM.num(n) +
      '</div><div class="text-muted small">' + label + "</div></div></div>";
  }
});
