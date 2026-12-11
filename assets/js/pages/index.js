PM.ready(function (user) {
  var box = document.getElementById("heroActions");
  if (!user) {
    box.innerHTML = '<a class="btn btn-primary me-2" href="register.html">ثبت‌نام</a><a class="btn btn-outline-primary" href="login.html">ورود</a>';
  } else if (user.role === "ADMIN") {
    box.innerHTML = '<a class="btn btn-primary" href="admin/index.html">داشبورد ادمین</a>';
  } else {
    box.innerHTML = '<a class="btn btn-primary me-2" href="articles.html">کتابخانه‌ی من</a><a class="btn btn-outline-primary" href="article-form.html">مقاله‌ی جدید</a>';
  }
});
