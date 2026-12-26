import { request as api, sessionKey } from "./connection.js";
const paths = {
  book: "M12 6Q7 2 2 4v14q5-2 10 2 5-4 10-2V4q-5-2-10 2zm0 0v14",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01",
  home: "M2 11l10-8 10 8M5 10v11h5v-6h4v6h5V10",
  login: "M14 4h6v16h-6M3 12h12m-5-5 5 5-5 5",
  student: "M2 9l10-5 10 5-10 5zM6 11v5q6 5 12 0v-5m4-2v7",
  teacher:
    "M9 3h12v13h-7m1-9h3M3 21v-3a4 4 0 0 1 8 0v3M10 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  admin: "M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8.5 12l2.5 2.5 4.5-5",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 7 0 0 1 16 0v2",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2",
  eye: "M2 12q10-14 20 0-10 14-20 0zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  arrow: "M20 12H4m6-6-6 6 6 6",
  spark: "M12 2q1 8 8 10-7 1-8 10Q11 14 4 12q7-2 8-10",
  points: "M12 2l3.2 6.4 7 1-5.1 5 1.2 7-6.3-3.3L5.7 21l1.2-6.6-5.1-5 7-1z",
  gift: "M3 8h18v5H3zM5 13v8h14v-8M12 8v13m0-13Q3 10 5 5q3-5 7 3 4-8 7-3 2 5-7 3",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((x) => (x.innerHTML = icon(x.dataset.icon)));
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  num = (n) => Number(n).toLocaleString("ar"),
  roles = { student: "طالب", teacher: "آنسة", admin: "مشرفة" };
let role = "student",
  state = null,
  tab = "people",
  edit = 0,
  timer;
function message(s) {
  $("#toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3500);
}

function pop(content) {
  $("#dialogbody").innerHTML = content;
  if (!$("#modal").open) $("#modal").showModal();
}
$("#help").onclick = () =>
  pop(
    "<h2>المساعدة في الدخول</h2><p>اختر نوع حسابك وأدخل الاسم والرقم الخاص اللذين زوّدتك بهما المشرفة.</p>" +
      '<p class="tight">عند مواجهة أي مشكلة، يُرجى مراسلة الرقم التالي</p>' +
      '<a href="sms:0937626181" dir="ltr" style="display:inline-block;padding:10px 0;color:var(--accent);font-size:20px;font-weight:bold">0937626181</a>',
  );
document.body.classList.toggle(
  "dark",
  localStorage.getItem("mansour-theme") === "dark",
);
$("#theme").onclick = () => {
  localStorage.setItem(
    "mansour-theme",
    document.body.classList.toggle("dark") ? "dark" : "light",
  );
};
function info(i, title, desc) {
  return (
    '<div class="item"><span class="box">' +
    icon(i) +
    "</span><div><h3>" +
    title +
    "</h3><p>" +
    desc +
    "</p></div></div>"
  );
}
function login() {
  $("#current").textContent = "بوابة الدخول";
  $("#heroTitle").textContent = "بوابة الحلقة";
  $("#subtitle").textContent = "مساحتك لمتابعة الحفظ والتسميع في مكان واحد.";
  $("#view").innerHTML =
    '<div class="columns"><section class="card"><div class="cardhead"><span class="box">' +
    icon("login") +
    '</span><div><h2>تسجيل الدخول</h2><p>اختر نوع حسابك وأدخل بياناتك للمتابعة.</p></div></div><div class="fieldlabel loginlabel">نوع الحساب</div><div class="roles">' +
    Object.entries(roles)
      .map(
        ([k, v]) =>
          '<button data-role="' +
          k +
          '" class="role ' +
          (role === k ? "active" : "") +
          '" aria-pressed="' +
          (role === k) +
          '">' +
          icon(k) +
          v +
          "</button>",
      )
      .join("") +
    '</div><form id="login"><label for="name">الاسم</label><div class="entry"><span>' +
    icon("user") +
    '</span><input id="name" name="name" autocomplete="username" required placeholder="أدخل اسمك المسجّل"></div><label for="code">الرقم الخاص</label><div class="entry"><span>' +
    icon("lock") +
    '</span><input id="code" name="code" type="password" required autocomplete="current-password" placeholder="أدخل رقمك الخاص"><button type="button" class="eye" aria-label="إظهار الرقم الخاص">' +
    icon("eye") +
    '</button></div><p class="error" role="alert"></p><button class="primary wide">تسجيل الدخول ' +
    icon("arrow") +
    '</button></form></section><aside><section class="about"><div class="abouttitle">' +
    icon("spark") +
    "<h2>عن جامع المنصور</h2></div>" +
    info(
      "book",
      "متابعة الحفظ والتسميع",
      "تابع ما أتممت حفظه ووظيفتك القادمة.",
    ) +
    info("points", "النقاط والحضور", "اطّلع على رصيد نقاطك وسجل حضورك.") +
    info("gift", "متجر الهدايا", "استبدل نقاطك بهدايا من متجر الحلقة.") +
    '</section><div class="verse"><blockquote>﴿ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا ﴾</blockquote><small>سورة المزمل، الآية ٤</small></div></aside></div>';
  document.querySelectorAll("[data-role]").forEach(
    (b) =>
      (b.onclick = () => {
        role = b.dataset.role;
        login();
      }),
  );
  $(".eye").onclick = (e) => {
    let b = e.currentTarget,
      show = $("#code").type === "password";
    $("#code").type = show ? "text" : "password";
    b.setAttribute(
      "aria-label",
      show ? "إخفاء الرقم الخاص" : "إظهار الرقم الخاص",
    );
  };
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    let b = e.target.querySelector(".primary");
    b.disabled = true;
    try {
      state = await api("login", {
        role,
        ...Object.fromEntries(new FormData(e.target)),
      });
      tab = "people";
      dashboard();
    } catch (err) {
      $(".error").textContent = err.message;
    } finally {
      b.disabled = false;
    }
  };
}
const button = (act, label, id = 0, cls = "secondary") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  act +
  '" data-id="' +
  id +
  '">' +
  label +
  "</button>";
const input = (name, label, type = "text", value = "", extra = "required") =>
  "<label>" +
  label +
  '<input name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  extra +
  "></label>";
const card = (title, body) =>
  '<section class="card"><h2>' + title + "</h2>" + body + "</section>";
const empty = (s) => '<p class="muted tight">' + s + "</p>";
function history(id) {
  let rec = state.records.filter((x) => x.uid === id);
  return rec.length
    ? rec
        .map(
          (x) =>
            '<div class="listline">' +
            esc(x.note) +
            ' <small class="muted">' +
            esc(x.day) +
            "</small></div>",
        )
        .join("")
    : empty("لا يوجد تسميع مسجّل بعد.");
}
function cartKey() {
  return sessionKey + "-basket-" + state.me.id;
}
function cart() {
  const ids = JSON.parse(localStorage.getItem(cartKey()) || "[]");
  return state.gifts.filter(
    (g) => ids.includes(g.id) && !state.orders.some((o) => o.gid === g.id),
  );
}
function saveCart(items) {
  localStorage.setItem(cartKey(), JSON.stringify(items.map((g) => g.id)));
}
const cost = (items) => items.reduce((sum, g) => sum + g.price, 0);
const disabled = (label) =>
  '<button class="secondary" disabled>' + label + "</button>";
let browsing = false;
const imageCache = new Map();
let loadingPhotos = false;
function photoTag(key, name, cls = "") {
  const cached = imageCache.get(key);
  return (
    '<img class="' +
    cls +
    '" data-photo="' +
    esc(key) +
    '" alt="' +
    esc(name) +
    '" ' +
    (cached ? 'src="' + esc(cached) + '"' : "") +
    ">"
  );
}
async function loadVisiblePhotos() {
  if (loadingPhotos || !state || document.hidden) return;
  loadingPhotos = true;
  try {
    while (state && !document.hidden) {
      const nodes = Array.from(
        document.querySelectorAll("#view img[data-photo]:not([src])"),
      );
      const visible = nodes.filter((img) => {
        const rect = img.getBoundingClientRect();
        return rect.top < window.innerHeight + 250 && rect.bottom > -250;
      });
      const keys = [...new Set(visible.map((img) => img.dataset.photo))].slice(
        0,
        3,
      );
      if (!keys.length) break;
      const account = state.me.id;
      const { pictures } = await api("pictures", { keys });
      if (state?.me.id !== account) return;
      keys.forEach((key, i) => {
        if (pictures[i]) imageCache.set(key, pictures[i]);
        nodes
          .filter((img) => img.dataset.photo === key)
          .forEach((img) => {
            if (pictures[i]) img.src = pictures[i];
            else img.removeAttribute("data-photo");
          });
      });
      while (imageCache.size > 100)
        imageCache.delete(imageCache.keys().next().value);
    }
  } catch (err) {
    message(err.message);
  } finally {
    loadingPhotos = false;
  }
}
window.addEventListener("scroll", loadVisiblePhotos, { passive: true });
window.addEventListener("resize", loadVisiblePhotos);
function student() {
  const { me, awards, records, orders, gifts, shopOpen } = state;
  const abs = state.attendance.filter((x) => x.status === "غائب").length;
  const basket = cart(),
    total = cost(basket),
    latest = awards[0];
  const thanks = latest
    ? `شكراً يا ${esc(me.name)}! أنجزت ${num(latest.items.length)} من بنود الحلقة وحصلت على ${num(latest.total)} نقطة.`
    : records.length
      ? `أحسنت يا ${esc(me.name)}! أتممت ${num(records.length)} من مهام التسميع.`
      : "ابدأ رحلتك مع أول تسميع، وكل إنجاز يُقرّبك من هديتك.";
  const summary = `<section class="achievement"><span class="star">${icon("points")}</span><div><h3>${thanks}</h3>
 ${latest ? latest.items.map((r) => `<span class="chip">${esc(r.name)} +${num(r.value)}</span>`).join("") : ""}
 </div></section><div class="metrics">
 <div>${icon("points")} رصيدي<strong>${num(me.points)}</strong></div>
 <div>${icon("book")} التسميع<strong>${num(records.length)}</strong></div>
 <div>${icon("user")} الغياب<strong>${num(abs)}</strong></div></div>
 <section class="card task"><h3>وظيفة التسميع القادمة</h3><p>${esc(me.task || "لم تُحدّد وظيفة بعد.")}</p>
 <details id="progress"><summary>سجل التسميع والنقاط</summary>${history(me.id)}
 ${awards.map((x) => `<div class="listline">${esc(x.day)} · ${x.items.map((r) => esc(r.name)).join("، ")} <b>+${num(x.total)} نقطة</b></div>`).join("")}</details></section>`;
  const products =
    !shopOpen || !browsing
      ? ""
      : gifts
          .map((g) => {
            const chosen = basket.includes(g);
            const control = orders.some((o) => o.gid === g.id)
              ? disabled("تم الطلب")
              : !g.stock
                ? disabled("نفد المخزون")
                : !shopOpen
                  ? disabled("مغلق حالياً")
                  : chosen
                    ? button("drop", "إزالة من السلة", g.id)
                    : button("put", "أضف للسلة", g.id, "primary");
            return `<article class="product ${chosen ? "chosen" : ""}">${photoTag(g.photo, g.name)}<h3>${esc(g.name)}</h3><b>${num(g.price)} نقطة</b>${control}</article>`;
          })
          .join("");
  const unavailable = basket.some((g) => !g.stock);
  const basketView = `<section class="card" id="basket"><div class="between"><h2>سلّتي · ${num(basket.length)}</h2>${basket.length ? button("clear", "تفريغ السلة") : ""}</div>
 ${basket.map((g) => `<div class="between listline"><span>${esc(g.name)} · ${num(g.price)} نقطة ${!g.stock ? "(نفدت)" : ""}</span>${button("drop", "إزالة", g.id)}</div>`).join("") || empty("اختر هدية لإضافتها إلى سلّتك.")}
 ${basket.length ? `<div class="between tight"><b>المجموع ${num(total)} نقطة</b>${!shopOpen ? disabled("المتجر مغلق") : unavailable ? disabled("أزل الهدايا النافدة") : button("review", "مراجعة الطلب", 0, "primary")}</div><p class="muted">${total > me.points ? "ينقصك " + num(total - me.points) : "يتبقى لك " + num(me.points - total)} نقطة</p>` : ""}</section>`;
  return (
    summary +
    `<section class="card"><div class="between"><h2>${icon("gift")} متجر الهدايا</h2>${button("basket", "سلّتي (" + num(basket.length) + ")")}</div>
 ${shopOpen ? button("browse", browsing ? "إخفاء الهدايا" : "تصفّح الهدايا", 0, "primary tight") : disabled("المتجر مغلق") + empty("أغلقت المشرفة المتجر مؤقتاً. سلّتك محفوظة.")}${shopOpen && browsing ? '<div class="products">' + (products || empty("لا توجد هدايا حالياً.")) + "</div>" : ""}</section>` +
    basketView +
    (orders.length
      ? card(
          "طلباتي",
          orders
            .map(
              (o) =>
                `<div class="listline">${esc(o.gift)} · ${esc(o.day)}</div>`,
            )
            .join(""),
        )
      : "")
  );
}
function redraw() {
  const expanded = $("#progress")?.open;
  dashboard();
  if (expanded && $("#progress")) $("#progress").open = true;
}
function editCart(action, id) {
  let items = cart();
  const gift = state.gifts.find((g) => g.id === id);
  if (action === "put") {
    if (!state.shopOpen || !gift?.stock || items.includes(gift)) return;
    const short = cost(items) + gift.price - state.me.points;
    if (short > 0)
      return pop(
        `<h2>${gift.price > state.me.points ? "هذه الهدية لا تناسب رصيدك الحالي" : "نقاطك لا تكفي لمجموع السلة"}</h2><p>رصيدك ${num(state.me.points)} نقطة. ينقصك ${num(short)} نقطة ${items.length ? "مع باقي هدايا السلة" : ""}.</p>`,
      );
    items.push(gift);
    message("أُضيفت الهدية إلى سلّتك");
  } else items = action === "clear" ? [] : items.filter((g) => g.id !== id);
  saveCart(items);
  redraw();
}
function review() {
  const items = cart();
  if (!state.shopOpen || !items.length) return;
  if (cost(items) > state.me.points)
    return pop("<h2>نقاطك لا تكفي لهذه السلة</h2>");
  form(
    "تأكيد الطلب",
    items
      .map(
        (g) => `<p class="listline">${esc(g.name)} · ${num(g.price)} نقطة</p>`,
      )
      .join("") + `<h3>المجموع ${num(cost(items))} نقطة</h3>`,
    async () => {
      await mutate("checkout", {
        items: items.map(({ id, name, price }) => ({ id, name, price })),
      });
      saveCart([]);
      message("وصل طلبك للمشرفة!");
    },
    "تأكيد الطلب",
  );
  $("#editor").dataset.review = "yes";
}
function teacher() {
  return card(
    "طلاب حلقتي",
    state.people.length
      ? state.people
          .map(
            (p) =>
              '<div class="between listline"><div><h3>' +
              esc(p.name) +
              "</h3><small>" +
              num(p.points) +
              " نقطة · " +
              esc(
                state.attendance.find(
                  (a) =>
                    a.uid === p.id &&
                    a.day === new Date().toISOString().slice(0, 10),
                )?.status || "لم يُسجّل الحضور اليوم",
              ) +
              "</small></div>" +
              button("lesson", "متابعة الطالب", p.id) +
              "</div>",
          )
          .join("")
      : empty("لم تتم إضافة طلاب إلى حلقتك بعد."),
  );
}
function opts(sel = 0) {
  return state.people
    .filter((p) => p.role === "teacher")
    .map(
      (p) =>
        '<option value="' +
        p.id +
        '" ' +
        (sel === p.id ? "selected" : "") +
        ">" +
        esc(p.name) +
        "</option>",
    )
    .join("");
}
async function downloadBackup(button) {
  const account = state.me;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "جارٍ تجهيز النسخة…";
  try {
    const backup = await api("backup");
    const version = backup.version;
    backup.photos = [];
    for (let i = 0; i < backup.photoKeys.length; i += 3) {
      const keys = backup.photoKeys.slice(i, i + 3);
      const { pictures } = await api("pictures", { keys });
      keys.forEach((key, j) => backup.photos.push({ key, image: pictures[j] }));
    }
    await api("backup", { part: "check", version });
    if (state?.me.id !== account.id) return;
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.download =
      "جامع-المنصور-" +
      backup.createdAt.slice(0, 19).replaceAll(":", "-") +
      ".json";
    link.href = URL.createObjectURL(blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    message("النسخة جاهزة. احفظي الملف في مكان خاص.");
  } catch (err) {
    pop("<h2>تعذّر تنزيل النسخة</h2><p>" + esc(err.message) + "</p>");
  } finally {
    button.textContent = label;
    button.disabled = false;
  }
}
function restoreDialog() {
  form(
    "استعادة نسخة احتياطية",
    input(
      "backupFile",
      "ملف جامع المنصور",
      "file",
      "",
      "required accept='.json,application/json'",
    ),
    async ({ backupFile }) => {
      let data;
      try {
        data = JSON.parse(await backupFile.text());
      } catch {
        throw Error("تعذّرت قراءة الملف. اختاري نسخة JSON سليمة.");
      }
      if (
        data?.format !== "mansour-1" ||
        ![
          data.people,
          data.gifts,
          data.orders,
          data.rules,
          data.photos,
          data.lessons,
        ].every(Array.isArray) ||
        !Number.isFinite(Date.parse(data.createdAt))
      )
        throw Error("هذا الملف ليس نسخة صالحة لجامع المنصور");
      const { photos, ...file } = data;
      const lessons = file.lessons;
      const version = state.version;
      const summary = `<p>تاريخ النسخة ${new Date(file.createdAt).toLocaleString("ar")}</p>
 <p>${num(lessons.length)} طالب · ${num(file.people.length - lessons.length)} آنسة · ${num(file.gifts.length)} هدية · ${num(file.orders.length)} طلب</p>
 <p class="tight">ستُستبدل بيانات الحلقات والنقاط والمتجر الحالية بمحتوى النسخة، وقد تفقدين التغييرات الأحدث. تبقى حسابات المشرفين محفوظة. احتفظي بنسخة حديثة قبل المتابعة.</p>
 <label><input type="checkbox" required style="width:auto;min-height:auto"> أوافق على استبدال البيانات الحالية</label>
 <p id="restoreProgress" role="status"></p>`;
      form(
        "مراجعة الاستعادة",
        summary,
        async () => {
          const progress = $("#restoreProgress");
          const mapping = new Map();
          for (const { key, image } of photos) {
            progress.textContent =
              "تحميل الصور " +
              num(mapping.size + 1) +
              " / " +
              num(photos.length);
            const { photo } = await api("upload", {
              purpose: "restore",
              image,
            });
            mapping.set(key, photo);
          }
          function mapPhoto(row) {
            const photo = mapping.get(row.photo);
            if (!photo) throw Error("صورة مفقودة في النسخة الاحتياطية");
            return { ...row, photo };
          }
          progress.textContent = "جارٍ تثبيت النسخة…";
          const restored = await api("restore", {
            version,
            file: {
              ...file,
              gifts: file.gifts.map(mapPhoto),
              orders: file.orders.map(mapPhoto),
            },
          });
          $("#modal").close();
          state = restored;
          tab = state.missingCodes.length ? "supervisors" : "people";
          dashboard();
          message("تمت الاستعادة بنجاح");
        },
        "تأكيد الاستعادة",
      );
    },
    "معاينة النسخة",
  );
}
function admin() {
  let menu =
    '<div class="dashboard-tabs">' +
    [
      ["people", "الحلقات والطلاب"],
      ["gifts", "الهدايا والمخزون"],
      ["orders", "طلبات الهدايا"],
      ["rules", "بنود النقاط"],
      ["backup", "تنزيل نسخة احتياطية"],
      ...(state.owner
        ? [
            ["restore", "استعادة نسخة"],
            ["supervisors", "المشرفون"],
          ]
        : []),
    ]
      .map(([key, title]) =>
        button(key, title, 0, "secondary " + (key === tab ? "active" : "")),
      )
      .join("") +
    "</div>";
  if (tab === "supervisors" && state.owner) {
    const accounts = state.supervisors
      .map(
        (u) =>
          `<div class="between listline"><strong>${esc(u.name)}${u.id === 1 ? " · الحساب الأساسي" : ""}</strong>${button("supervisor", "تعديل الاسم والرقم", u.id)}</div>`,
      )
      .join("");
    const missing = state.missingCodes
      .map(
        (u) =>
          `<div class="between listline"><span>${roles[u.role]} · ${esc(u.name)}</span>${button("recover", "تعيين رقم", u.id)}</div>`,
      )
      .join("");
    return (
      menu +
      card(
        "المشرفون",
        button("supervisor", "إضافة مشرف", 0, "primary") + accounts,
      ) +
      (missing ? card("حسابات مستعادة تحتاج رقماً جديداً", missing) : "")
    );
  }
  if (tab === "orders")
    return (
      menu +
      card(
        "طلبات الهدايا",
        state.orders.length
          ? state.orders
              .map(
                (o) =>
                  '<div class="row listline">' +
                  photoTag(o.photo, o.gift, "thumb") +
                  "<div><h3>" +
                  esc(o.student) +
                  "</h3>" +
                  esc(o.gift) +
                  " · قطعة واحدة · " +
                  esc(o.day) +
                  "</div></div>",
              )
              .join("")
          : empty("لا توجد طلبات حتى الآن."),
      )
    );
  if (tab === "rules")
    return (
      menu +
      card(
        "بنود النقاط",
        button("rule", "إضافة بند", 0, "primary") +
          state.rules
            .map(
              (r) =>
                `<div class="between listline"><strong>${esc(r.name)} · ${num(r.value)} نقطة</strong><div>${button("rule", "تعديل", r.id)} ${button("deleteRule", "حذف", r.id)}</div></div>`,
            )
            .join(""),
      )
    );
  if (tab === "gifts")
    return (
      menu +
      card(
        "الهدايا والمخزون",
        `<div class="between shop"><strong>${state.shopOpen ? "التسوّق مفتوح" : "التسوّق مغلق"}</strong>${button("shop", state.shopOpen ? "إغلاق المتجر" : "فتح المتجر", 0, "primary")}</div>` +
          button("newgift", "إضافة هدية") +
          state.gifts
            .map(
              (g) =>
                `<div class="between listline"><div class="row">${photoTag(g.photo, g.name, "thumb")}<div><h3>${esc(g.name)}</h3>${num(g.price)} نقطة · المخزون ${num(g.stock)}</div></div><div>${button("newgift", "تعديل", g.id)} ${button("deleteGift", "حذف", g.id)}</div></div>`,
            )
            .join(""),
      )
    );
  return (
    menu +
    card(
      "إدارة الحلقات",
      '<div class="row">' +
        button("newteacher", "إضافة آنسة", 0, "primary") +
        button("newstudent", "إضافة طالب") +
        "</div>" +
        state.people
          .filter((p) => p.role === "teacher")
          .map(
            (t) =>
              '<section class="card"><div class="between"><h3>حلقة الآنسة ' +
              esc(t.name) +
              "</h3>" +
              button("remove", "حذف الآنسة", t.id) +
              "</div>" +
              state.people
                .filter((s) => s.teacher === t.id)
                .map(
                  (s) =>
                    '<div class="between listline"><span>' +
                    esc(s.name) +
                    '</span><div class="row">' +
                    button("transfer", "نقل", s.id) +
                    button("remove", "حذف", s.id) +
                    "</div></div>",
                )
                .join("") +
              "</section>",
          )
          .join(""),
    )
  );
}
function dashboard() {
  let m = state.me;
  $("#heroTitle").textContent = "أهلاً " + m.name;
  $("#subtitle").textContent = {
    student: "تابع حفظك ونقاطك وهداياك في الحلقة.",
    teacher: "تابعي طلاب حلقتك وسجّلي إنجازاتهم.",
    admin: "تابعي الحلقات والطلاب وطلبات الهدايا.",
  }[m.role];
  $("#current").textContent = "حساب " + roles[m.role];
  $("#view").innerHTML =
    '<div class="dash"><div class="between"><h2>' +
    { student: "ملخص الحلقة", teacher: "حلقتي", admin: "لوحة المشرفة" }[
      m.role
    ] +
    "</h2>" +
    '<div class="row">' +
    (m.role === "student" ? button("refresh", "تحديث") : "") +
    button("logout", "تسجيل الخروج") +
    "</div>" +
    '</div><div class="tight">' +
    { student, teacher, admin }[m.role]() +
    "</div></div>";
  if (!state.shopOpen) browsing = false;
  requestAnimationFrame(loadVisiblePhotos);
}
async function mutate(action, d) {
  const before = state;
  const result = await api(action, d);
  if (state?.me.id !== before.me.id) return;
  state = result;
  $("#modal").close();
  dashboard();
  message("تم الحفظ بنجاح");
}
function form(title, body, save, submit = "حفظ") {
  pop(
    '<form id="editor"><h2>' +
      title +
      "</h2>" +
      body +
      '<p class="error" role="alert"></p><button class="primary wide">' +
      submit +
      "</button></form>",
  );
  $("#editor").onsubmit = async (e) => {
    e.preventDefault();
    let b = e.target.querySelector(".primary");
    b.disabled = true;
    try {
      await save(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      e.target.querySelector(".error").textContent = err.message;
    } finally {
      b.disabled = false;
    }
  };
}
$("#view").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  let a = b.dataset.act,
    id = Number(b.dataset.id),
    p = state.people?.find((v) => v.id === id);
  try {
    if (a === "restore") return restoreDialog();
    if (a === "supervisor" || a === "recover") {
      const recovery = a === "recover";
      const account = state.supervisors.find((u) => u.id === id);
      const title = recovery
        ? "تعيين رقم جديد"
        : id
          ? "تعديل مشرف"
          : "إضافة مشرف";
      const body = recovery
        ? "<p>" + esc(p.name) + "</p>"
        : input(
            "name",
            "اسم المشرف",
            "text",
            account?.name || "",
            'required maxlength="80"',
          );
      return form(
        title,
        body +
          input(
            "code",
            account
              ? "رقم جديد (اتركيه فارغاً للاحتفاظ بالحالي)"
              : "الرقم الخاص (٦ إلى ٣٢ خانة بالأرقام 0–9)",
            "password",
            "",
            (account ? "" : "required ") +
              'inputmode="numeric" pattern="[0-9]{6,32}" autocomplete="new-password"',
          ),
        async (d) => {
          await mutate(a, { ...d, id });
          if (id === state.me.id && d.code) {
            sessionStorage.removeItem(sessionKey);
            state = null;
            login();
            message("تم تغيير رقمك. سجّلي الدخول بالرقم الجديد.");
          }
        },
      );
    }
    if (a === "backup") return downloadBackup(b);
    if (a === "refresh") {
      b.disabled = true;
      try {
        await refresh(true);
      } finally {
        b.disabled = false;
      }
      return;
    }
    if (a === "browse") {
      browsing = !browsing;
      redraw();
      return;
    }
    if (a === "logout") {
      browsing = false;
      imageCache.clear();
      await api("logout", {});
      state = null;
      return login();
    }
    if (["people", "gifts", "orders", "rules", "supervisors"].includes(a)) {
      tab = a;
      state = await api("state");
      return dashboard();
    }
    if (["put", "drop", "clear"].includes(a)) return editCart(a, id);
    if (a === "review") return review();
    if (a === "basket")
      return $("#basket").scrollIntoView({ behavior: "smooth" });
    if (a === "shop") {
      b.disabled = true;
      try {
        await mutate("shop", { open: !state.shopOpen });
      } finally {
        b.disabled = false;
      }
      return;
    }
    const gift = state.gifts.find((g) => g.id === id);
    const rule = state.rules.find((r) => r.id === id);
    if (a === "rule")
      return form(
        id ? "تعديل بند" : "إضافة بند",
        input("name", "اسم البند", "text", rule?.name || "") +
          input(
            "value",
            "عدد النقاط",
            "number",
            rule?.value || "",
            'required min="1" max="100000"',
          ),
        (d) => mutate("rule", { id, name: d.name, value: Number(d.value) }),
      );
    if (a === "deleteGift" || a === "deleteRule")
      return form(
        "تأكيد الحذف",
        "<p>هل تريدين حذف " +
          esc(a === "deleteGift" ? gift.name : rule.name) +
          "؟</p>",
        () => mutate(a, { id }),
        "حذف",
      );
    if (a === "lesson") {
      const requestId = crypto.randomUUID();
      const items = () =>
        state.rules.filter(
          (r) => $('#editor [data-rule="' + r.id + '"]').checked,
        );
      form(
        "متابعة " + esc(p.name),
        input("task", "الوظيفة القادمة", "text", p.task, 'maxlength="500"') +
          input("note", "ما تم تسميعه اليوم", "text", "", 'maxlength="500"') +
          '<label>حضور اليوم<select name="status"><option value="">دون تعديل</option><option>حاضر</option><option>غائب</option></select></label>' +
          '<h3 class="tight">بنود النقاط</h3><div class="checks">' +
          state.rules
            .map(
              (r) =>
                `<label><input type="checkbox" data-rule="${r.id}"><span>${esc(r.name)}<small>${num(r.value)} نقطة</small></span></label>`,
            )
            .join("") +
          '</div><div class="shop" id="sum" aria-live="polite"></div><details><summary>سجل التسميع</summary>' +
          history(id) +
          "</details>",
        (d) => mutate("lesson", { ...d, id, requestId, items: items() }),
        "حفظ وإرسال للطالب",
      );
      function sum() {
        const points = items().reduce((n, r) => n + r.value, 0);
        $("#sum").textContent =
          "المجموع +" +
          num(points) +
          " نقطة · الرصيد بعد الحفظ " +
          num(points + p.points);
      }
      $("#editor").onchange = sum;
      sum();
    }
    if (a === "newstudent" || a === "newteacher") {
      let r = a === "newstudent" ? "student" : "teacher";
      form(
        "إضافة " + roles[r],
        input("name", "الاسم") +
          input(
            "code",
            "الرقم الخاص (٦ إلى ٣٢ خانة بالأرقام 0–9)",
            "password",
          ) +
          (r === "student"
            ? '<label>الآنسة<select required name="teacher">' +
              opts() +
              "</select></label>"
            : ""),
        (d) => mutate("add", { ...d, role: r, teacher: Number(d.teacher) }),
      );
    }
    if (a === "remove")
      form(
        "تأكيد الحذف",
        "<p>هل تريدين حذف حساب " + esc(p.name) + " من الحلقة؟</p>",
        () => mutate("remove", { id }),
        "حذف الحساب",
      );
    if (a === "transfer")
      form(
        "نقل " + esc(p.name),
        '<label>الآنسة<select name="teacher">' +
          opts(p.teacher) +
          "</select></label>",
        (d) => mutate("transfer", { id, teacher: Number(d.teacher) }),
      );
    if (a === "newgift")
      form(
        gift ? "تعديل الهدية" : "إضافة هدية",
        input("name", "اسم الهدية", "text", gift?.name || "") +
          input(
            "price",
            "السعر بالنقاط",
            "number",
            gift?.price ?? "",
            'required min="1" max="100000"',
          ) +
          input(
            "stock",
            "عدد القطع",
            "number",
            gift?.stock ?? "",
            'required min="0" max="100000"',
          ) +
          input(
            "photo",
            "صورة الهدية",
            "file",
            "",
            gift ? 'accept="image/*"' : 'required accept="image/*"',
          ),
        async (d) => {
          const fields = {
            id,
            name: d.name,
            price: Number(d.price),
            stock: Number(d.stock),
            previousStock: gift?.stock,
          };
          if (!d.photo?.size) return mutate("gift", fields);
          let img = await createImageBitmap(d.photo),
            c = document.createElement("canvas"),
            scale = Math.min(1, 320 / Math.max(img.width, img.height));
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          img.close();
          const { photo } = await api("upload", {
            purpose: "gift",
            image: c.toDataURL("image/jpeg", 0.65),
          });
          await mutate("gift", { ...fields, photo });
        },
      );
  } catch (err) {
    message(err.message);
  }
});
login();
if (sessionStorage.getItem(sessionKey))
  api("state")
    .then((s) => {
      state = s;
      dashboard();
    })
    .catch(() => {});
let refreshing = false;
async function refresh(manual = false) {
  if (refreshing || !state || document.hidden) return;
  const before = state;
  refreshing = true;
  try {
    const next = await api("state", { version: before.version });
    if (state !== before) return;
    if (manual === true) message("تم تحديث البيانات");
    if (next.current) {
      loadVisiblePhotos();
      return;
    }
    if ($("#editor")?.dataset.review && $("#modal").open) {
      $("#modal").close();
      pop(
        "<h2>تحديث المتجر</h2><p>" +
          (next.shopOpen
            ? "تغيّرت البيانات، راجع سلّتك قبل التأكيد."
            : "أغلقت المشرفة المتجر مؤقتاً.") +
          "</p>",
      );
    } else if ($("#modal").open && before.me.role !== "student") return;
    state = next;
    redraw();
    if (next.me.points > before.me.points && next.me.role === "student")
      message(
        "أحسنت! أُضيفت " +
          num(next.me.points - before.me.points) +
          " نقطة لرصيدك",
      );
  } catch (err) {
    if (manual === true) message(err.message);
  } finally {
    refreshing = false;
  }
}
window.addEventListener("focus", refresh);
document.addEventListener("visibilitychange", refresh);
setInterval(() => {
  if (state?.me.role === "student") refresh();
}, 60000);
