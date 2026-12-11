/* ورود (FR-02، UC-02) */
PM.ready(function () {
  var f = document.getElementById("loginForm");
  var msg = document.getElementById("loginMsg");

  document.querySelectorAll("[data-demo]").forEach(function (b) {
    b.addEventListener("click", function () {
      var p = b.dataset.demo.split(":");
      f.identifier.value = p[0];
      f.password.value = p[1];
    });
  });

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

    var next = PM.qs("next");
    var safe = next && /^[A-Za-z0-9_\-\/]+\.html(\?[A-Za-z0-9_=&\-]*)?(#[A-Za-z]*)?$/.test(next);
    PM.toast("خوش آمدید " + r.user.fullName);
    location.href = safe ? next : PM.home(r.user).replace(PM.ROOT, "");
  });
});
