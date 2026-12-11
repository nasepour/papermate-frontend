/* ثبت‌نام (FR-01، UC-01) — قوانین BR-01 و BR-02 */
PM.ready(function () {
  var f = document.getElementById("regForm");
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    PM.clearErrs(f);
    var ok = true;
    function bad(input, msg) { PM.setErr(input, msg); ok = false; }

    var fullName = f.fullName.value.trim();
    var username = f.username.value.trim();
    var email = f.email.value.trim();
    var pw = f.password.value;

    if (fullName.length < 2 || fullName.length > 80) bad(f.fullName, "نام کامل باید بین ۲ تا ۸۰ نویسه باشد.");

    if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
      bad(f.username, "نام کاربری ۳ تا ۳۰ نویسه و فقط شامل حرف انگلیسی، عدد و _ باشد.");
    } else if (PM.db.users.some(function (u) { return u.username.toLowerCase() === username.toLowerCase(); })) {
      bad(f.username, "این نام کاربری قبلاً ثبت شده است.");
    }

    if (!PM.emailOk(email)) {
      bad(f.email, "ایمیل معتبر وارد کنید.");
    } else if (PM.db.users.some(function (u) { return u.email.toLowerCase() === email.toLowerCase(); })) {
      bad(f.email, "این ایمیل قبلاً ثبت شده است.");
    }

    if (!PM.passwordOk(pw)) bad(f.password, "رمز عبور حداقل ۸ نویسه و شامل حرف و عدد باشد.");
    if (f.password2.value !== pw) bad(f.password2, "تکرار رمز عبور با رمز عبور یکسان نیست.");

    if (!ok) { PM.toast("لطفاً خطاهای فرم را اصلاح کنید.", "error"); return; }

    PM.db.users.push({ id: PM.nextId("users"), username: username, email: email, passwordHash: "mock$" + pw,
      fullName: fullName, role: "USER", isActive: true, createdAt: PM.now() });
    PM.save();
    PM.toast("ثبت‌نام انجام شد. اکنون وارد شوید.");
    setTimeout(function () { location.href = "login.html"; }, 1200);
  });
});
