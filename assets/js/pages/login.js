PM.ready(function () {
  var f = document.getElementById("loginForm");
  var msg = document.getElementById("loginMsg");

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    PM.clearErrs(f);
    msg.hidden = true;
    var ok = true;
    if (!f.identifier.value.trim()) { PM.setErr(f.identifier, "نام کاربری یا ایمیل را وارد کنید."); ok = false; }
    if (!f.password.value) { PM.setErr(f.password, "رمز عبور را وارد کنید."); ok = false; }
    if (!ok) return;

    var r = PM.login(f.identifier.value, f.password.value);
    if (!r.ok) { msg.textContent = r.msg; msg.hidden = false; return; }
    location.href = PM.home(r.user).replace(PM.ROOT, "");
  });
});
