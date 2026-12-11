/* مدیریت دسته‌بندی‌ها (FR-26) — BR-11 */
PM.ready(function () {
  var body = document.getElementById("cBody");
  var form = document.getElementById("catForm");
  var editing = null;

  function used(c) { return PM.db.articles.filter(function (a) { return a.categoryId === c.id; }).length; }
  function nameTaken(name, exceptId) {
    return PM.db.categories.some(function (c) { return c.id !== exceptId && c.name.trim().toLowerCase() === name.toLowerCase(); });
  }
  function validName(input, exceptId) {
    var v = input.value.trim();
    input.classList.remove("is-invalid");
    if (v.length < 2 || v.length > 60) { PM.setErr(input, "نام دسته‌بندی باید بین ۲ تا ۶۰ نویسه باشد."); return null; }
    if (nameTaken(v, exceptId)) { PM.setErr(input, "دسته‌بندی دیگری با این نام وجود دارد."); return null; }
    return v;
  }

  function render() {
    body.innerHTML = PM.db.categories.map(function (c) {
      var n = used(c);
      var nameCell = editing === c.id
        ? '<div class="input-group input-group-sm"><input class="form-control" id="editName" value="' + PM.esc(c.name) + '" maxlength="60"></div>'
        : PM.esc(c.name);
      var actions = editing === c.id
        ? '<button class="btn btn-sm btn-primary" data-act="save" data-id="' + c.id + '">ذخیره</button> <button class="btn btn-sm btn-outline-secondary" data-act="cancel">انصراف</button>'
        : '<button class="btn btn-sm btn-outline-secondary" data-act="edit" data-id="' + c.id + '">ویرایش</button> ' +
          '<button class="btn btn-sm btn-outline-warning" data-act="toggle" data-id="' + c.id + '">' + (c.isActive ? "غیرفعال‌سازی" : "فعال‌سازی") + "</button> " +
          '<button class="btn btn-sm btn-outline-danger" data-act="del" data-id="' + c.id + '" ' + (n ? 'disabled title="دسته‌بندی دارای مقاله حذف نمی‌شود؛ فقط غیرفعال کنید (BR-11)"' : "") + ">حذف</button>";
      return "<tr><td>" + nameCell + '</td><td><span class="badge ' + (c.isActive ? "text-bg-success" : "text-bg-secondary") + '">' + (c.isActive ? "فعال" : "غیرفعال") +
        "</span></td><td>" + PM.num(n) + '</td><td class="text-nowrap">' + actions + "</td></tr>";
    }).join("");
    var inp = document.getElementById("editName");
    if (inp) inp.focus();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = validName(form.name, 0);
    if (!v) return;
    PM.db.categories.push({ id: PM.nextId("categories"), name: v, isActive: true });
    PM.save();
    form.reset();
    PM.toast("دسته‌بندی «" + v + "» افزوده شد.");
    render();
  });

  body.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var c = b.dataset.id ? PM.byId("categories", b.dataset.id) : null;
    var act = b.dataset.act;
    if (act === "edit") { editing = c.id; render(); }
    else if (act === "cancel") { editing = null; render(); }
    else if (act === "save") {
      var v = validName(document.getElementById("editName"), c.id);
      if (!v) return;
      c.name = v; PM.save(); editing = null; PM.toast("دسته‌بندی ویرایش شد."); render();
    }
    else if (act === "toggle") {
      c.isActive = !c.isActive; PM.save();
      PM.toast(c.isActive ? "دسته‌بندی فعال شد." : "دسته‌بندی غیرفعال شد؛ مقاله‌های قبلی تغییر نمی‌کنند.");
      render();
    }
    else if (act === "del") {
      if (used(c)) { PM.toast("این دسته‌بندی مقاله دارد و حذف نمی‌شود.", "error"); return; }
      PM.confirm({ title: "حذف دسته‌بندی", message: "«" + c.name + "» برای همیشه حذف می‌شود.", okText: "حذف" }).then(function (ok) {
        if (!ok) return;
        PM.remove("categories", function (x) { return x.id === c.id; });
        PM.save(); PM.toast("دسته‌بندی حذف شد."); render();
      });
    }
  });
  render();
});
